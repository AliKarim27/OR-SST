"""
WebSocket consumer for real-time STT streaming.
Handles audio chunks from client and returns partial transcriptions.
"""
import json
import numpy as np
import logging
import sys
from pathlib import Path
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async

# Add project root to path
PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from stt.factory import STTFactory
from stt.stt_whisper_streaming import StreamingWhisperSTT, StreamingTranscriptionManager
from .models import STTModel

logger = logging.getLogger(__name__)


class STTStreamingConsumer(AsyncWebsocketConsumer):
    """
    WebSocket consumer for real-time speech-to-text.
    
    Client sends:
        - {"type": "start", "model_type": "whisper-streaming", "model_name": "base", "device": "cpu"}
        - {"type": "audio", "data": [audio samples], "sample_rate": 16000}
        - {"type": "finish"}
    
    Server sends:
        - {"type": "ready"}
        - {"type": "partial", "text": "..."}
        - {"type": "final", "text": "..."}
        - {"type": "error", "message": "..."}
    """
    
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.stt = None
        self.transcription_manager = None
        self.model_info = None
        self.is_active = False
    
    async def connect(self):
        """Accept WebSocket connection"""
        await self.accept()
        logger.info(f"STT WebSocket connected: {self.channel_name}")
        print(f"[WebSocket] Client connected: {self.channel_name}")
    
    async def disconnect(self, close_code):
        """Handle disconnection - finalize and clean up"""
        if self.is_active:
            await self.finish_transcription()
        self.stt = None
        self.transcription_manager = None
        logger.info(f"STT WebSocket disconnected: {self.channel_name}")
    
    async def receive(self, text_data=None, bytes_data=None):
        """
        Receive message from WebSocket.
        Handles JSON commands and binary audio data.
        """
        try:
            if text_data:
                data = json.loads(text_data)
                message_type = data.get("type")
                
                if message_type == "start":
                    await self.start_transcription(data)
                elif message_type == "finish":
                    await self.finish_transcription()
                elif message_type == "ping":
                    await self.send(text_data=json.dumps({"type": "pong"}))
                else:
                    await self.send_error(f"Unknown message type: {message_type}")
            
            elif bytes_data:
                # Binary audio data
                if not self.is_active:
                    await self.send_error("Transcription not started. Send start message first.")
                    return
                
                await self.process_audio_chunk(bytes_data)
        
        except json.JSONDecodeError as e:
            await self.send_error(f"Invalid JSON: {e}")
        except Exception as e:
            logger.error(f"Error processing message: {e}")
            await self.send_error(f"Error: {str(e)}")
    
    async def start_transcription(self, config):
        """
        Initialize transcription session.
        
        Args:
            config: {
                "type": "start",
                "model_type": "whisper-streaming",
                "model_name": "base",
                "device": "cpu",
                "compute_type": "int8"
            }
        """
        try:
            model_type = config.get("model_type", "whisper-streaming")
            model_name = config.get("model_name", "base")
            device = config.get("device", "cpu")
            compute_type = config.get("compute_type", "int8")
            
            logger.info(f"Loading STT model: {model_type}/{model_name} on {device} with {compute_type}")
            
            # Load model in executor to avoid blocking
            self.stt = await self._load_stt_model(model_type, model_name, device, compute_type)
            
            if not self.stt:
                error_msg = f"Failed to load STT model: {model_type}/{model_name}"
                logger.error(error_msg)
                await self.send_error(error_msg)
                return
            
            if not isinstance(self.stt, StreamingWhisperSTT):
                error_msg = "Selected model does not support streaming. Use 'whisper-streaming' type."
                logger.error(error_msg)
                await self.send_error(error_msg)
                return
            
            # Initialize transcription manager with callback
            self.transcription_manager = StreamingTranscriptionManager(
                self.stt,
                on_partial=lambda text: self._queue_partial_result(text)
            )
            
            self.is_active = True
            self.model_info = {
                "type": model_type,
                "name": model_name,
                "device": device,
                "compute_type": compute_type
            }
            
            logger.info(f"Transcription started successfully: {model_type}/{model_name} on {device}")
            await self.send(text_data=json.dumps({
                "type": "ready",
                "model": self.model_info
            }))
        
        except Exception as e:
            error_msg = f"Failed to start transcription: {str(e)}"
            logger.error(error_msg, exc_info=True)
            await self.send_error(error_msg)
    
    async def process_audio_chunk(self, audio_bytes):
        """
        Process incoming audio chunk.
        
        Audio format is expected to be float32 PCM at 16kHz
        """
        try:
            # Convert bytes to numpy array (float32)
            audio_data = np.frombuffer(audio_bytes, dtype=np.float32)
            
            if len(audio_data) == 0:
                return
            
            # Add to transcription manager
            partial_text = await self._add_audio_chunk(audio_data)
            
            # Send partial result
            if partial_text:
                await self.send(text_data=json.dumps({
                    "type": "partial",
                    "text": partial_text
                }))
        
        except Exception as e:
            logger.error(f"Error processing audio chunk: {e}")
            await self.send_error(f"Audio processing error: {str(e)}")
    
    async def finish_transcription(self):
        """Finalize transcription and send final result"""
        if not self.is_active or not self.transcription_manager:
            return
        
        try:
            final_text = await self._finalize_transcription()
            self.is_active = False
            
            await self.send(text_data=json.dumps({
                "type": "final",
                "text": final_text
            }))
            
            logger.info("Transcription finished")
        
        except Exception as e:
            logger.error(f"Error finalizing transcription: {e}")
            await self.send_error(f"Finalization error: {str(e)}")
    
    async def send_error(self, message):
        """Send error message to client"""
        await self.send(text_data=json.dumps({
            "type": "error",
            "message": message
        }))
    
    # Helper methods (run in thread pool for blocking operations)
    
    @database_sync_to_async
    def _get_active_stt_model(self):
        """Get active STT model from database"""
        from django.core.cache import cache
        
        model = cache.get('active_stt_model')
        if model:
            return model.model_type, model.model_name, model.device, model.compute_type
        
        # Fallback to first available
        try:
            stt_model = STTModel.objects.first()
            if stt_model:
                return stt_model.model_type, stt_model.model_name, stt_model.device, stt_model.compute_type
        except:
            pass
        
        return "whisper-streaming", "base", "cpu", "int8"
    
    async def _load_stt_model(self, model_type, model_name, device, compute_type):
        """Load STT model in thread pool"""
        try:
            stt = STTFactory.create(model_type, model_name, device, compute_type)
            return stt
        except Exception as e:
            logger.error(f"Failed to load STT model: {e}")
            return None
    
    async def _add_audio_chunk(self, audio_data):
        """Add audio chunk in thread pool"""
        try:
            # Run STT processing in thread pool to avoid blocking
            loop = self._get_event_loop()
            result = await loop.run_in_executor(
                None,
                self.transcription_manager.add_audio,
                audio_data
            )
            return result
        except Exception as e:
            logger.error(f"Error adding audio chunk: {e}")
            return None
    
    async def _finalize_transcription(self):
        """Finalize transcription in thread pool"""
        try:
            loop = self._get_event_loop()
            result = await loop.run_in_executor(
                None,
                self.transcription_manager.finish
            )
            return result
        except Exception as e:
            logger.error(f"Error finalizing transcription: {e}")
            return ""
    
    def _get_event_loop(self):
        """Get current event loop for executor"""
        import asyncio
        try:
            return asyncio.get_event_loop()
        except RuntimeError:
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            return loop
    
    def _queue_partial_result(self, text):
        """Queue partial result for sending (called from thread)"""
        # This is called from a thread, so we use sync_to_async or queue
        # For simplicity, we'll just log it - actual sending happens in process_audio_chunk
        pass
