import React, { useState, useEffect, useRef } from "react";
import {
  Box,
  Button,
  Typography,
  Paper,
  Alert,
  CircularProgress,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  TextField,
  Chip,
  Card,
  CardContent,
  Divider,
  Grid,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  LinearProgress,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  List,
  ListItem,
  ListItemText,
  Snackbar,
  Tooltip,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import MicIcon from '@mui/icons-material/Mic';
import StopIcon from '@mui/icons-material/Stop';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import EditIcon from '@mui/icons-material/Edit';
import SaveIcon from '@mui/icons-material/Save';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import DeleteIcon from '@mui/icons-material/Delete';
import RefreshIcon from '@mui/icons-material/Refresh';
import SchoolIcon from '@mui/icons-material/School';
import AudioPlayer from 'react-h5-audio-player';
import 'react-h5-audio-player/lib/styles.css';
import NERApiService from '../../../services/nerApi';
import apiFetch from '../../../services/apiFetch';

const API_BASE = "http://localhost:8000/api";

// Default color for entities
const DEFAULT_COLOR = '#9e9e9e';

// Recording Visualizer Component
const RecordingVisualizer = ({ isRecording }) => {
  const theme = useTheme();
  const [barHeights, setBarHeights] = useState(Array(12).fill(0.3));

  useEffect(() => {
    if (!isRecording) {
      setBarHeights(Array(12).fill(0.3));
      return;
    }

    const interval = setInterval(() => {
      setBarHeights(prev => prev.map(() => Math.random() * 0.7 + 0.3));
    }, 100);

    return () => clearInterval(interval);
  }, [isRecording]);

  if (!isRecording) return null;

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
            height: `${height * 32}px`,
            bgcolor: theme.palette.primary.main,
            borderRadius: 1,
            transition: 'height 0.1s ease',
          }}
        />
      ))}
    </Box>
  );
};

function DataEngineering() {
  const theme = useTheme();
  const [activeStep, setActiveStep] = useState(0);
  const [error, setError] = useState("");
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  // Step 1: Audio Input
  const [audioSource, setAudioSource] = useState('upload'); // 'upload' or 'record'
  const [selectedFile, setSelectedFile] = useState(null);
  const [recording, setRecording] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState(null);
  const [recordedUrl, setRecordedUrl] = useState(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  // Step 2: STT Transcription
  const [transcribing, setTranscribing] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [sttModelInfo, setSttModelInfo] = useState(null);
  const [isEditingTranscript, setIsEditingTranscript] = useState(false);
  const [editedTranscript, setEditedTranscript] = useState("");

  // Step 3: NER Extraction
  const [extracting, setExtracting] = useState(false);
  const [rawEntities, setRawEntities] = useState([]);
  const [structuredOutput, setStructuredOutput] = useState(null);
  const [nerModelInfo, setNerModelInfo] = useState(null);

  // Step 4: Entity Correction
  const [tokens, setTokens] = useState([]);
  const [availableTags, setAvailableTags] = useState([]);
  const [entityTypes, setEntityTypes] = useState([]);
  const [isEditingEntities, setIsEditingEntities] = useState(false);

  // Step 5: Save & Training
  const [saving, setSaving] = useState(false);
  const [trainingStatus, setTrainingStatus] = useState('idle');
  const [trainingProgress, setTrainingProgress] = useState(null);
  const [trainingDialogOpen, setTrainingDialogOpen] = useState(false);

  // Fetch entity types and available tags on mount
  useEffect(() => {
    fetchEntityTypes();
    fetchAvailableTags();
  }, []);

  // Poll training status if training is running
  useEffect(() => {
    let interval;
    if (trainingStatus === 'running') {
      interval = setInterval(() => {
        fetchTrainingStatus();
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [trainingStatus]);

  const fetchEntityTypes = async () => {
    try {
      const response = await NERApiService.getEntityTypes();
      setEntityTypes(response.entity_types || []);
    } catch (e) {
      console.error("Failed to fetch entity types", e);
    }
  };

  const fetchAvailableTags = async () => {
    try {
      const response = await NERApiService.getAvailableTags();
      setAvailableTags(response.tags || []);
    } catch (e) {
      console.error("Failed to fetch available tags", e);
    }
  };

  const fetchTrainingStatus = async () => {
    try {
      const response = await NERApiService.getTrainingStatus();
      setTrainingStatus(response.status || 'idle');
      setTrainingProgress(response);
    } catch (e) {
      console.error("Failed to fetch training status", e);
    }
  };

  // Get color for entity type
  const getEntityColor = (entityType) => {
    if (!entityType) return DEFAULT_COLOR;
    const typeName = entityType.replace(/^[BI]-/, '').toUpperCase();
    const found = entityTypes.find(et => et.name.toUpperCase() === typeName);
    return found?.color || DEFAULT_COLOR;
  };

  // ==================== STEP 1: Audio Input ====================
  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    if (file) {
      setSelectedFile(file);
      setError("");
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setRecordedBlob(blob);
        setRecordedUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setRecording(true);
      setError("");
    } catch (e) {
      setError(`Microphone access denied: ${e.message}`);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  };

  const clearAudio = () => {
    setSelectedFile(null);
    setRecordedBlob(null);
    setRecordedUrl(null);
    setTranscript("");
    setRawEntities([]);
    setStructuredOutput(null);
    setTokens([]);
    setActiveStep(0);
  };

  // ==================== STEP 2: STT Transcription ====================
  const handleTranscribe = async () => {
    const audioData = audioSource === 'upload' ? selectedFile : recordedBlob;
    if (!audioData) {
      setError("No audio data to transcribe");
      return;
    }

    try {
      setTranscribing(true);
      setError("");

      const formData = new FormData();
      formData.append('audio', audioData, audioSource === 'upload' ? selectedFile.name : 'recording.webm');

      const res = await apiFetch(`${API_BASE}/transcribe_only/`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || `HTTP ${res.status}`);
      }

      const data = await res.json();
      setTranscript(data.transcript || "");
      setEditedTranscript(data.transcript || "");
      setSttModelInfo(data.model_info || null);
      setActiveStep(1);
      setSnackbar({ open: true, message: 'Transcription completed successfully', severity: 'success' });
    } catch (e) {
      setError(`Transcription failed: ${e.message}`);
    } finally {
      setTranscribing(false);
    }
  };

  const handleSaveTranscript = () => {
    setTranscript(editedTranscript);
    setIsEditingTranscript(false);
    setSnackbar({ open: true, message: 'Transcript updated', severity: 'success' });
  };

  // ==================== STEP 3: NER Extraction ====================
  const handleExtract = async () => {
    if (!transcript || !transcript.trim()) {
      setError("No transcript to extract entities from");
      return;
    }

    try {
      setExtracting(true);
      setError("");

      const response = await NERApiService.extractEntities(transcript);
      setRawEntities(response.raw_entities || []);
      setStructuredOutput(response.structured_output || null);
      setNerModelInfo(response.model_info || null);

      // Convert to token format for editing
      const words = transcript.split(/\s+/);
      const tokenData = words.map((word, idx) => {
        // Find if this word is part of an entity
        let tag = 'O';
        for (const entity of response.raw_entities || []) {
          const entityWords = entity.word.split(/\s+/);
          const entityStartIdx = words.findIndex((w, i) => {
            if (i + entityWords.length > words.length) return false;
            return entityWords.every((ew, j) => words[i + j].toLowerCase() === ew.toLowerCase());
          });
          
          if (entityStartIdx !== -1 && idx >= entityStartIdx && idx < entityStartIdx + entityWords.length) {
            tag = idx === entityStartIdx ? `B-${entity.entity_group}` : `I-${entity.entity_group}`;
            break;
          }
        }
        
        return { token: word, tag };
      });

      setTokens(tokenData);
      setActiveStep(2);
      setSnackbar({ open: true, message: 'Entity extraction completed', severity: 'success' });
    } catch (e) {
      setError(`Extraction failed: ${e.message}`);
    } finally {
      setExtracting(false);
    }
  };

  // ==================== STEP 4: Entity Correction ====================
  const handleTagChange = (index, newTag) => {
    const updatedTokens = [...tokens];
    updatedTokens[index].tag = newTag;
    setTokens(updatedTokens);
  };

  const handleStartEntityEditing = () => {
    setIsEditingEntities(true);
  };

  const handleCancelEntityEditing = () => {
    setIsEditingEntities(false);
  };

  const handleSaveEntityEdits = () => {
    setIsEditingEntities(false);
    setSnackbar({ open: true, message: 'Entity labels updated', severity: 'success' });
  };

  // ==================== STEP 5: Save & Training ====================
  const handleSaveToTrainingData = async () => {
    if (tokens.length === 0) {
      setError("No token data to save");
      return;
    }

    try {
      setSaving(true);
      setError("");

      const trainingEntry = {
        tokens: tokens.map(t => t.token),
        tags: tokens.map(t => t.tag),
      };

      await NERApiService.addTrainingEntry(trainingEntry);
      setSnackbar({ open: true, message: 'Successfully saved to training data', severity: 'success' });
      setActiveStep(3);
    } catch (e) {
      setError(`Failed to save training data: ${e.message}`);
      setSnackbar({ open: true, message: 'Failed to save training data', severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleStartTraining = async () => {
    try {
      await NERApiService.startTraining();
      setTrainingStatus('running');
      setTrainingDialogOpen(true);
      setSnackbar({ open: true, message: 'Training started', severity: 'success' });
    } catch (e) {
      setError(`Failed to start training: ${e.message}`);
      setSnackbar({ open: true, message: 'Failed to start training', severity: 'error' });
    }
  };

  const handleStopTraining = async () => {
    try {
      await NERApiService.stopTraining();
      setSnackbar({ open: true, message: 'Training stopped', severity: 'warning' });
      fetchTrainingStatus();
    } catch (e) {
      setError(`Failed to stop training: ${e.message}`);
    }
  };

  const handleResetWorkflow = () => {
    clearAudio();
    setError("");
    setSnackbar({ open: false, message: '', severity: 'success' });
  };

  // ==================== Render Functions ====================
  const renderAudioInput = () => (
    <Card sx={{ mb: 2 }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Audio Input
        </Typography>
        <Box sx={{ mb: 2 }}>
          <FormControl fullWidth>
            <InputLabel>Audio Source</InputLabel>
            <Select
              value={audioSource}
              onChange={(e) => setAudioSource(e.target.value)}
              label="Audio Source"
            >
              <MenuItem value="upload">Upload File</MenuItem>
              <MenuItem value="record">Record Audio</MenuItem>
            </Select>
          </FormControl>
        </Box>

        {audioSource === 'upload' ? (
          <Box>
            <Button
              variant="outlined"
              component="label"
              startIcon={<CloudUploadIcon />}
              fullWidth
            >
              Select Audio File
              <input
                type="file"
                hidden
                accept="audio/*"
                onChange={handleFileSelect}
              />
            </Button>
            {selectedFile && (
              <Alert severity="info" sx={{ mt: 2 }}>
                Selected: {selectedFile.name}
              </Alert>
            )}
          </Box>
        ) : (
          <Box>
            {!recording && !recordedUrl && (
              <Button
                variant="contained"
                color="error"
                startIcon={<MicIcon />}
                onClick={startRecording}
                fullWidth
              >
                Start Recording
              </Button>
            )}
            {recording && (
              <>
                <RecordingVisualizer isRecording={recording} />
                <Button
                  variant="contained"
                  color="secondary"
                  startIcon={<StopIcon />}
                  onClick={stopRecording}
                  fullWidth
                >
                  Stop Recording
                </Button>
              </>
            )}
            {recordedUrl && (
              <Box sx={{ mt: 2 }}>
                <Alert severity="success" sx={{ mb: 1 }}>
                  Recording completed
                </Alert>
                <AudioPlayer
                  src={recordedUrl}
                  className="minimal-player"
                  customAdditionalControls={[]}
                />
              </Box>
            )}
          </Box>
        )}

        <Box sx={{ mt: 2 }}>
          <Button
            variant="contained"
            color="primary"
            startIcon={transcribing ? <CircularProgress size={20} color="inherit" /> : <PlayArrowIcon />}
            onClick={handleTranscribe}
            disabled={transcribing || (!selectedFile && !recordedBlob)}
            fullWidth
          >
            {transcribing ? 'Transcribing...' : 'Transcribe Audio'}
          </Button>
        </Box>
      </CardContent>
    </Card>
  );

  const renderTranscript = () => (
    <Card sx={{ mb: 2 }}>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">
            Transcript
          </Typography>
          {transcript && (
            <Box>
              {!isEditingTranscript ? (
                <Button
                  startIcon={<EditIcon />}
                  onClick={() => {
                    setEditedTranscript(transcript);
                    setIsEditingTranscript(true);
                  }}
                >
                  Edit
                </Button>
              ) : (
                <>
                  <Button
                    startIcon={<SaveIcon />}
                    onClick={handleSaveTranscript}
                    sx={{ mr: 1 }}
                  >
                    Save
                  </Button>
                  <Button
                    onClick={() => setIsEditingTranscript(false)}
                  >
                    Cancel
                  </Button>
                </>
              )}
            </Box>
          )}
        </Box>

        {transcript ? (
          <>
            {isEditingTranscript ? (
              <TextField
                multiline
                rows={6}
                fullWidth
                value={editedTranscript}
                onChange={(e) => setEditedTranscript(e.target.value)}
                variant="outlined"
              />
            ) : (
              <Paper
                sx={{
                  p: 2,
                  backgroundColor: theme.palette.mode === 'dark' ? 'grey.900' : 'grey.50',
                  border: 1,
                  borderColor: 'divider',
                }}
              >
                <Typography>{transcript}</Typography>
              </Paper>
            )}

            {sttModelInfo && (
              <Alert severity="info" sx={{ mt: 2 }}>
                Model: {sttModelInfo.model_name} | Device: {sttModelInfo.device}
              </Alert>
            )}

            {!isEditingTranscript && (
              <Button
                variant="contained"
                color="primary"
                startIcon={extracting ? <CircularProgress size={20} color="inherit" /> : <PlayArrowIcon />}
                onClick={handleExtract}
                disabled={extracting}
                fullWidth
                sx={{ mt: 2 }}
              >
                {extracting ? 'Extracting Entities...' : 'Extract Entities'}
              </Button>
            )}
          </>
        ) : (
          <Alert severity="info">
            Transcribe audio first to see the transcript here
          </Alert>
        )}
      </CardContent>
    </Card>
  );

  const renderEntities = () => (
    <Card sx={{ mb: 2 }}>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">
            Extracted Entities
          </Typography>
          {rawEntities.length > 0 && (
            <Chip
              label={`${rawEntities.length} entities`}
              color="primary"
              size="small"
            />
          )}
        </Box>

        {rawEntities.length > 0 ? (
          <>
            <Box sx={{ mb: 2 }}>
              {rawEntities.map((entity, idx) => (
                <Chip
                  key={idx}
                  label={`${entity.word || ''} (${entity.entity_group || 'UNKNOWN'})`}
                  sx={{
                    m: 0.5,
                    backgroundColor: getEntityColor(entity.entity_group) + '40',
                    borderLeft: 4,
                    borderLeftColor: getEntityColor(entity.entity_group),
                  }}
                />
              ))}
            </Box>

            {nerModelInfo && (
              <Alert severity="info" sx={{ mb: 2 }}>
                Model: {nerModelInfo.model_name} | Device: {nerModelInfo.device}
              </Alert>
            )}

            <Accordion>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography>Structured Output (JSON)</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Paper
                  sx={{
                    p: 2,
                    backgroundColor: theme.palette.mode === 'dark' ? 'grey.900' : 'grey.50',
                    maxHeight: 400,
                    overflow: 'auto',
                  }}
                >
                  <pre style={{ margin: 0, fontSize: '0.875rem' }}>
                    {JSON.stringify(structuredOutput, null, 2)}
                  </pre>
                </Paper>
              </AccordionDetails>
            </Accordion>
          </>
        ) : (
          <Alert severity="info">
            Extract entities from the transcript to see results here
          </Alert>
        )}
      </CardContent>
    </Card>
  );

  const renderEntityCorrection = () => (
    <Card sx={{ mb: 2 }}>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">
            Entity Correction
          </Typography>
          {tokens.length > 0 && (
            <Box>
              {!isEditingEntities ? (
                <Button
                  startIcon={<EditIcon />}
                  onClick={handleStartEntityEditing}
                  variant="contained"
                >
                  Edit Labels
                </Button>
              ) : (
                <>
                  <Button
                    startIcon={<SaveIcon />}
                    onClick={handleSaveEntityEdits}
                    variant="contained"
                    sx={{ mr: 1 }}
                  >
                    Save Changes
                  </Button>
                  <Button
                    onClick={handleCancelEntityEditing}
                  >
                    Cancel
                  </Button>
                </>
              )}
            </Box>
          )}
        </Box>

        {tokens.length > 0 ? (
          <>
            <Alert severity="info" sx={{ mb: 2 }}>
              Review and correct entity labels. Use BIO tagging: B- for beginning, I- for inside, O for outside.
            </Alert>

            <TableContainer component={Paper} sx={{ maxHeight: 400 }}>
              <Table stickyHeader size="small">
                <TableHead>
                  <TableRow>
                    <TableCell><strong>#</strong></TableCell>
                    <TableCell><strong>Token</strong></TableCell>
                    <TableCell><strong>Label</strong></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {tokens.map((token, idx) => (
                    <TableRow key={idx}>
                      <TableCell>{idx + 1}</TableCell>
                      <TableCell>
                        <Typography variant="body2" fontFamily="monospace">
                          {token.token}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {isEditingEntities ? (
                          <Select
                            value={token.tag}
                            onChange={(e) => handleTagChange(idx, e.target.value)}
                            size="small"
                            fullWidth
                          >
                            {availableTags.map((tag) => (
                              <MenuItem key={tag} value={tag}>
                                {tag}
                              </MenuItem>
                            ))}
                          </Select>
                        ) : (
                          <Chip
                            label={token.tag}
                            size="small"
                            sx={{
                              backgroundColor: token.tag !== 'O' ? getEntityColor(token.tag) + '40' : 'default',
                              borderLeft: token.tag !== 'O' ? 4 : 0,
                              borderLeftColor: token.tag !== 'O' ? getEntityColor(token.tag) : 'transparent',
                            }}
                          />
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            {!isEditingEntities && (
              <Button
                variant="contained"
                color="success"
                startIcon={saving ? <CircularProgress size={20} color="inherit" /> : <SaveIcon />}
                onClick={handleSaveToTrainingData}
                disabled={saving}
                fullWidth
                sx={{ mt: 2 }}
              >
                {saving ? 'Saving...' : 'Save to Training Data'}
              </Button>
            )}
          </>
        ) : (
          <Alert severity="info">
            Extract entities first to enable correction
          </Alert>
        )}
      </CardContent>
    </Card>
  );

  const renderTrainingControls = () => (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Model Training
        </Typography>

        <Alert severity="info" sx={{ mb: 2 }}>
          Status: <strong>{trainingStatus.toUpperCase()}</strong>
        </Alert>

        {trainingProgress && trainingProgress.logs && trainingProgress.logs.length > 0 && (
          <Accordion sx={{ mb: 2 }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography>Training Logs</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Paper
                sx={{
                  p: 2,
                  backgroundColor: theme.palette.mode === 'dark' ? 'grey.900' : 'grey.50',
                  maxHeight: 300,
                  overflow: 'auto',
                }}
              >
                {trainingProgress.logs.map((log, idx) => (
                  <Typography key={idx} variant="body2" fontFamily="monospace" sx={{ mb: 0.5 }}>
                    {log}
                  </Typography>
                ))}
              </Paper>
            </AccordionDetails>
          </Accordion>
        )}

        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <Button
              variant="contained"
              color="primary"
              startIcon={<SchoolIcon />}
              onClick={handleStartTraining}
              disabled={trainingStatus === 'running'}
              fullWidth
            >
              Start Training
            </Button>
          </Grid>
          <Grid item xs={12} sm={6}>
            <Button
              variant="outlined"
              color="error"
              startIcon={<StopIcon />}
              onClick={handleStopTraining}
              disabled={trainingStatus !== 'running'}
              fullWidth
            >
              Stop Training
            </Button>
          </Grid>
          <Grid item xs={12}>
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={fetchTrainingStatus}
              fullWidth
            >
              Refresh Status
            </Button>
          </Grid>
          <Grid item xs={12}>
            <Button
              variant="contained"
              color="secondary"
              onClick={handleResetWorkflow}
              fullWidth
            >
              Start New Annotation
            </Button>
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  );

  const steps = [
    {
      label: 'Audio Input',
      description: 'Upload or record audio for transcription',
    },
    {
      label: 'STT Transcription',
      description: 'Convert audio to text using speech recognition',
    },
    {
      label: 'NER Extraction',
      description: 'Extract entities from the transcription',
    },
    {
      label: 'Save & Train',
      description: 'Save corrected data and retrain the model',
    },
  ];

  return (
    <Box>
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h4" gutterBottom>
          Data Engineering Workbench
        </Typography>
        <Typography color="text.secondary">
          End-to-end pipeline for testing STT/NER models, correcting data, and retraining
        </Typography>
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2 }}>
            <Stepper activeStep={activeStep} orientation="vertical">
              {steps.map((step, index) => (
                <Step key={step.label}>
                  <StepLabel>
                    <Typography variant="subtitle1">{step.label}</Typography>
                  </StepLabel>
                  <StepContent>
                    <Typography variant="body2" color="text.secondary">
                      {step.description}
                    </Typography>
                  </StepContent>
                </Step>
              ))}
            </Stepper>
          </Paper>
        </Grid>

        <Grid item xs={12} md={8}>
          {renderAudioInput()}
          {transcript && renderTranscript()}
          {rawEntities.length > 0 && renderEntities()}
          {tokens.length > 0 && renderEntityCorrection()}
          {activeStep >= 3 && renderTrainingControls()}
        </Grid>
      </Grid>

      {/* Training Progress Dialog */}
      <Dialog
        open={trainingDialogOpen}
        onClose={() => setTrainingDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Model Training in Progress
        </DialogTitle>
        <DialogContent>
          <Box sx={{ mb: 2 }}>
            <LinearProgress />
          </Box>
          <Alert severity="info" sx={{ mb: 2 }}>
            Training is running in the background. You can close this dialog and continue working.
          </Alert>
          {trainingProgress && trainingProgress.logs && (
            <Paper
              sx={{
                p: 2,
                backgroundColor: theme.palette.mode === 'dark' ? 'grey.900' : 'grey.50',
                maxHeight: 300,
                overflow: 'auto',
              }}
            >
              {trainingProgress.logs.map((log, idx) => (
                <Typography key={idx} variant="body2" fontFamily="monospace" sx={{ mb: 0.5 }}>
                  {log}
                </Typography>
              ))}
            </Paper>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTrainingDialogOpen(false)}>
            Close
          </Button>
          <Button onClick={handleStopTraining} color="error">
            Stop Training
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar for notifications */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default DataEngineering;
