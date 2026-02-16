"""
Streaming Whisper STT implementation for live transcription.
Supports real-time audio chunk processing with partial results.
"""
import numpy as np
import librosa
from .base_stt import BaseSTT, postprocess_for_ner
from faster_whisper import WhisperModel
import threading
from typing import Callable, Optional
import logging

TARGET_SR = 16000
CHUNK_DURATION = 2.0  # Process every 2 seconds of audio
VORBIS_PATIENCE_THRESHOLD = 5  # Number of consecutive silent chunks before finalizing segment

logger = logging.getLogger(__name__)


class StreamingWhisperSTT(BaseSTT):
    """
    Streaming Whisper STT implementation for real-time transcription.
    
    Processes audio in overlapping chunks, maintaining context for better
    transcription accuracy while providing partial results immediately.
    """
    
    def __init__(self, model_name="base", device="cpu", compute_type="int8"):
        super().__init__(model_name, device, compute_type)
        try:
            self.model = WhisperModel(model_name, device=device, compute_type=compute_type)
        except Exception as e:
            raise RuntimeError(f"Failed to load Faster-Whisper model '{model_name}': {e}")
        
        # Streaming state
        self.audio_buffer = np.array([], dtype=np.float32)
        self.lock = threading.Lock()
        self.min_chunk_size = int(TARGET_SR * CHUNK_DURATION)
        self.accumulated_text = ""
        self.last_finalized_text = ""

    def is_available(self) -> bool:
        """
        Check if Whisper streaming is available (dependencies installed).
        
        Returns:
            True if faster-whisper library is available
        """
        try:
            import faster_whisper
            return True
        except ImportError:
            return False

    def preprocess(self, audio_tuple):
        """Convert audio to 16kHz mono float32"""
        if audio_tuple is None:
            return None
        sr, audio = audio_tuple
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        audio = audio.astype(np.float32)
        audio = librosa.resample(audio, orig_sr=sr, target_sr=TARGET_SR)
        mx = float(np.max(np.abs(audio))) if len(audio) else 0.0
        if mx > 0:
            audio = audio / mx
        return audio

    def add_audio_chunk(self, audio_chunk: np.ndarray) -> Optional[str]:
        """
        Add a chunk of audio and return partial transcription if available.
        
        Args:
            audio_chunk: Audio chunk in 16kHz mono float32 format
            
        Returns:
            Partial transcription text or None if not enough audio
        """
        with self.lock:
            self.audio_buffer = np.concatenate([self.audio_buffer, audio_chunk])
            
            # Only process if we have enough audio
            if len(self.audio_buffer) < self.min_chunk_size:
                return None
            
            # Process accumulated audio
            partial_text = self._transcribe_buffer()
            return partial_text

    def _transcribe_buffer(self) -> str:
        """
        Transcribe current buffer and return new text.
        Maintains overlap between chunks for context.
        """
        if len(self.audio_buffer) < self.min_chunk_size:
            return self.accumulated_text
        
        # Transcribe everything in buffer
        try:
            segments, info = self.model.transcribe(
                self.audio_buffer,
                language="en",
                beam_size=5
            )
            
            new_text = " ".join(s.text for s in segments).strip()
            
            # Keep 50% overlap for next chunk
            overlap_samples = len(self.audio_buffer) // 2
            self.audio_buffer = self.audio_buffer[-overlap_samples:] if overlap_samples > 0 else np.array([], dtype=np.float32)
            
            self.accumulated_text = new_text
            return new_text
            
        except Exception as e:
            logger.error(f"Transcription error: {e}")
            return self.accumulated_text

    def reset(self):
        """Reset streaming state for a new transcription session"""
        with self.lock:
            self.audio_buffer = np.array([], dtype=np.float32)
            self.accumulated_text = ""
            self.last_finalized_text = ""

    def finalize(self, postprocess: bool = True) -> str:
        """
        Finalize transcription and flush remaining audio.
        
        Args:
            postprocess: Apply NER preprocessing to output
            
        Returns:
            Complete transcription text
        """
        with self.lock:
            # Process any remaining audio in buffer
            if len(self.audio_buffer) > 0:
                try:
                    segments, info = self.model.transcribe(self.audio_buffer, language="en")
                    remaining_text = " ".join(s.text for s in segments).strip()
                    self.accumulated_text = remaining_text
                except Exception as e:
                    logger.error(f"Final transcription error: {e}")
            
            # Reset for next session
            self.audio_buffer = np.array([], dtype=np.float32)
            final_text = self.accumulated_text
            self.accumulated_text = ""
            
        if postprocess:
            final_text = postprocess_for_ner(final_text)
        
        return final_text

    def transcribe(self, audio_16k: np.ndarray, language="en", postprocess: bool = True) -> str:
        """
        Standard batch transcription (for backward compatibility).
        
        Args:
            audio_16k: Complete audio in 16kHz format
            language: Language code
            postprocess: Apply NER preprocessing
            
        Returns:
            Complete transcription
        """
        try:
            segments, info = self.model.transcribe(audio_16k, language=language, beam_size=5)
            text = " ".join(s.text for s in segments).strip()
            
            if postprocess:
                text = postprocess_for_ner(text)
            
            return text
            
        except Exception as e:
            logger.error(f"Transcription error: {e}")
            return ""


class StreamingTranscriptionManager:
    """
    Manages an active streaming transcription session.
    Handles buffering, partial results, and finalization.
    """
    
    def __init__(self, stt: StreamingWhisperSTT, on_partial: Optional[Callable[[str], None]] = None):
        """
        Initialize transcription manager.
        
        Args:
            stt: StreamingWhisperSTT instance
            on_partial: Callback function for partial results
        """
        self.stt = stt
        self.on_partial = on_partial
        self.stt.reset()
        
    def add_audio(self, audio_chunk: np.ndarray) -> str:
        """
        Add audio chunk and trigger callback if partial text available.
        
        Args:
            audio_chunk: Audio chunk in 16kHz mono float32
            
        Returns:
            Current accumulated text
        """
        result = self.stt.add_audio_chunk(audio_chunk)
        if result and self.on_partial:
            self.on_partial(result)
        return result or ""
    
    def finish(self) -> str:
        """
        Finalize transcription.
        
        Returns:
            Complete transcription text
        """
        return self.stt.finalize()

