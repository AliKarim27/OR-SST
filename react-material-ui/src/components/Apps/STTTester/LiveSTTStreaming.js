import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Button,
  Typography,
  Paper,
  Alert,
  CircularProgress,
  Chip,
  Card,
  CardContent,
  Divider,
  LinearProgress,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import MicIcon from '@mui/icons-material/Mic';
import StopIcon from '@mui/icons-material/Stop';
import LoopIcon from '@mui/icons-material/Loop';

const WS_URL = 'ws://localhost:8000/ws/stt/stream/';
const SAMPLE_RATE = 16000;
const CHUNK_SIZE = SAMPLE_RATE * 0.5; // 0.5 seconds

// Recording Visualizer Component
const RecordingVisualizer = ({ isRecording, audioContext }) => {
  const theme = useTheme();
  const [barHeights, setBarHeights] = useState(Array(12).fill(0.3));
  const animationRef = useRef(null);
  const analyserRef = useRef(null);
  const sourceRef = useRef(null);

  useEffect(() => {
    if (!isRecording || !audioContext) {
      setBarHeights(Array(12).fill(0.3));
      return;
    }

    // Setup visualizer if audio context exists
    const animate = () => {
      if (!analyserRef.current) {
        setBarHeights(prev => prev.map(() => Math.random() * 0.7 + 0.3));
      } else {
        const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(dataArray);
        const step = Math.floor(dataArray.length / 12);
        const newHeights = [];
        for (let i = 0; i < 12; i++) {
          newHeights.push((dataArray[i * step] || 0) / 255);
        }
        setBarHeights(newHeights);
      }
      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isRecording, audioContext]);

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 0.5,
        height: 40,
        py: 1,
      }}
    >
      {barHeights.map((height, i) => (
        <Box
          key={i}
          sx={{
            width: 3,
            height: `${Math.max(height * 32, 4)}px`,
            bgcolor: theme.palette.primary.main,
            borderRadius: 1,
            transition: 'height 0.1s ease',
          }}
        />
      ))}
    </Box>
  );
};

function LiveSTTStreaming() {
  const theme = useTheme();
  const [error, setError] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);

  // WebSocket state
  const wsRef = useRef(null);
  const [partialText, setPartialText] = useState('');
  const [finalText, setFinalText] = useState('');
  const [modelInfo, setModelInfo] = useState(null);

  // Audio recording state
  const audioContextRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioProcessorRef = useRef(null);
  const scriptProcessorRef = useRef(null);
  const sourceRef = useRef(null);

  // Model config
  const [modelType] = useState('whisper-streaming');
  const [modelName] = useState('base');
  const [device] = useState('cpu');
  const [computeType] = useState('int8');

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  // Auto-connect WebSocket on component mount
  useEffect(() => {
    console.log('[WS] Component mounted, auto-connecting...');
    connectWebSocket().catch((err) => {
      console.error('[WS] Auto-connect failed:', err);
      setError(`Failed to auto-connect: ${err.message}`);
    });
  }, []); // Empty dependency array = run once on mount

  const connectWebSocket = async () => {
    return new Promise((resolve, reject) => {
      try {
        console.log(`[WS] Connecting to: ${WS_URL}`);
        wsRef.current = new WebSocket(WS_URL);

        wsRef.current.onopen = () => {
          console.log('[WS] Connection opened');
          setIsConnected(true);
          setError('');
          console.log('WebSocket connected');

          // Send start message
          const startMsg = {
            type: 'start',
            model_type: modelType,
            model_name: modelName,
            device: device,
            compute_type: computeType,
          };
          console.log('[WS] Sending start message:', startMsg);
          wsRef.current.send(JSON.stringify(startMsg));
          resolve();
        };

        wsRef.current.onmessage = (event) => {
          try {
            console.log('[WS] Message received:', event.data);
            const data = JSON.parse(event.data);

            switch (data.type) {
              case 'ready':
                console.log('STT model ready:', data.model);
                setModelInfo(data.model);
                break;

              case 'partial':
                console.log('Partial result:', data.text);
                setPartialText(data.text);
                break;

              case 'final':
                console.log('Final result:', data.text);
                setFinalText(data.text);
                setPartialText('');
                setIsTranscribing(false);
                break;

              case 'error':
                console.error('Server error:', data.message);
                setError(`Server error: ${data.message}`);
                setIsTranscribing(false);
                break;

              default:
                console.log('Unknown message type:', data.type);
            }
          } catch (e) {
            console.error('Error parsing WebSocket message:', e);
          }
        };

        wsRef.current.onerror = (event) => {
          console.error('[WS] WebSocket error:', event);
          setError('WebSocket error occurred');
          setIsConnected(false);
          reject(new Error('WebSocket error'));
        };

        wsRef.current.onclose = () => {
          console.log('[WS] WebSocket closed');
          setIsConnected(false);
          if (isRecording) {
            setError('Connection lost during recording');
            setIsRecording(false);
          }
        };
      } catch (e) {
        console.error('[WS] Connection error:', e);
        setError(`Failed to connect: ${e.message}`);
        reject(e);
      }
    });
  };

  const startLiveTranscription = async () => {
    try {
      setError('');
      setPartialText('');
      setFinalText('');

      // Connect WebSocket if not already connected
      if (!isConnected) {
        await connectWebSocket();
      } else {
        // Reset for new transcription
        setPartialText('');
        setFinalText('');
      }

      setIsTranscribing(true);

      // Request microphone access
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          'Microphone access is not supported in this browser'
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: SAMPLE_RATE,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      mediaStreamRef.current = stream;

      // Create audio context
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext ||
          window.webkitAudioContext)();
      }

      const audioContext = audioContextRef.current;
      const sampleRate = audioContext.sampleRate;

      // Create source from stream
      sourceRef.current = audioContext.createMediaStreamSource(stream);

      // Create script processor for audio processing
      scriptProcessorRef.current = audioContext.createScriptProcessor(
        4096,
        1,
        1
      );

      scriptProcessorRef.current.onaudioprocess = (e) => {
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
          return;
        }

        const inputData = e.inputBuffer.getChannelData(0);
        wsRef.current.send(Float32Array.from(inputData));
      };

      sourceRef.current.connect(scriptProcessorRef.current);
      scriptProcessorRef.current.connect(audioContext.destination);

      setIsRecording(true);
      console.log('Live transcription started');
    } catch (e) {
      console.error('Error starting live transcription:', e);
      setError(`Failed to start: ${e.message}`);
      setIsTranscribing(false);

      // Cleanup on error
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
        mediaStreamRef.current = null;
      }
    }
  };

  const stopLiveTranscription = async () => {
    try {
      setIsRecording(false);

      // Disconnect audio nodes
      if (sourceRef.current) {
        sourceRef.current.disconnect();
      }
      if (scriptProcessorRef.current) {
        scriptProcessorRef.current.disconnect();
      }

      // Stop media stream
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
        mediaStreamRef.current = null;
      }

      // Send finish message and wait for final result
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'finish' }));
        // Wait a bit for final message
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      setIsTranscribing(false);
      console.log('Live transcription stopped');
    } catch (e) {
      console.error('Error stopping live transcription:', e);
      setError(`Error stopping: ${e.message}`);
    }
  };

  const handleStartStop = () => {
    if (isRecording) {
      stopLiveTranscription();
    } else {
      startLiveTranscription();
    }
  };

  const handleReset = () => {
    setPartialText('');
    setFinalText('');
    setError('');
  };

  return (
    <Box sx={{ p: 3, maxWidth: 1200, mx: 'auto' }}>
      <Typography variant="h4" gutterBottom>
        Live STT Streaming
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Real-time speech-to-text transcription with instant partial results
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <Paper sx={{ p: 3, mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
          <Typography variant="subtitle1">Connection Status:</Typography>
          <Chip
            label={isConnected ? 'Connected' : 'Disconnected'}
            color={isConnected ? 'success' : 'default'}
            size="small"
          />
          {isRecording && (
            <Chip 
              label="Recording" 
              color="error" 
              icon={<LoopIcon />}
              size="small"
            />
          )}
        </Box>

        {modelInfo && (
          <Box sx={{ mb: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Chip
              label={`Model: ${modelInfo.name}`}
              size="small"
              color="primary"
            />
            <Chip label={`Type: ${modelInfo.type}`} size="small" />
            <Chip label={`Device: ${modelInfo.device}`} size="small" />
          </Box>
        )}

        <Divider sx={{ my: 2 }} />

        <Typography variant="h6" gutterBottom>
          Recording Controls
        </Typography>

        <RecordingVisualizer
          isRecording={isRecording}
          audioContext={audioContextRef.current}
        />

        <Box sx={{ display: 'flex', gap: 2, mt: 3 }}>
          <Button
            variant="contained"
            size="large"
            onClick={handleStartStop}
            disabled={!isConnected && !isRecording}
            startIcon={
              isTranscribing && !isRecording ? (
                <CircularProgress size={20} />
              ) : isRecording ? (
                <StopIcon />
              ) : (
                <MicIcon />
              )
            }
            color={isRecording ? 'error' : 'primary'}
          >
            {isRecording ? 'Stop Recording' : 'Start Recording'}
          </Button>

          <Button
            variant="outlined"
            size="large"
            onClick={handleReset}
            disabled={!finalText && !partialText}
          >
            Clear Results
          </Button>
        </Box>
      </Paper>

      {/* Results Section */}
      {(isTranscribing || partialText || finalText) && (
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Transcription Results
          </Typography>

          {isTranscribing && !finalText && (
            <Box sx={{ mb: 2 }}>
              <LinearProgress />
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                Transcribing in progress...
              </Typography>
            </Box>
          )}

          {/* Partial Results */}
          {partialText && (
            <Box sx={{ mb: 3 }}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                Partial Result (Live):
              </Typography>
              <Card variant="outlined">
                <CardContent>
                  <Typography
                    variant="body1"
                    sx={{
                      fontFamily: 'monospace',
                      color: theme.palette.text.secondary,
                      minHeight: 60,
                      fontStyle: 'italic',
                    }}
                  >
                    {partialText || 'Listening...'}
                  </Typography>
                </CardContent>
              </Card>
            </Box>
          )}

          {/* Final Results */}
          {finalText && (
            <Box>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                Final Result:
              </Typography>
              <Card variant="outlined" sx={{ bgcolor: 'success.lighter' }}>
                <CardContent>
                  <Typography
                    variant="body1"
                    sx={{
                      fontFamily: 'monospace',
                      whiteSpace: 'pre-wrap',
                      minHeight: 60,
                    }}
                  >
                    {finalText}
                  </Typography>
                </CardContent>
              </Card>
            </Box>
          )}
        </Paper>
      )}
    </Box>
  );
}

export default LiveSTTStreaming;
