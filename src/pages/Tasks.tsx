import React, { useEffect, useState } from 'react';
import {
  Container,
  Box,
  Card,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
  Alert,
  LinearProgress,
  Grid,
  Slider,
  TextField,
  Tabs,
  Tab,
  Snackbar,
} from '@mui/material';
import { CheckCircle as CompleteIcon, Edit as EditIcon, PlayArrow as StartIcon } from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import { updateTaskProgress, startTaskWork, submitTaskForCompletion } from '@/services/taskService';
import type { Task } from '@/types';
import { db } from '@/firebase/config';
import { collection, query, where, onSnapshot } from 'firebase/firestore';

const statusColor: Record<string, string> = {
  Todo: '#FF9800',
  InProgress: '#2196F3',
  Submitted: '#1976D2',
  Returned: '#FF6F00',
  Completed: '#4CAF50',
  Cancelled: '#757575',
  Reassigned: '#9C27B0',
};

const priorityColor: Record<string, string> = {
  Low: '#4CAF50',
  Medium: '#FF9800',
  High: '#F44336',
  Urgent: '#9C27B0',
};

const Tasks: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dialog, setDialog] = useState<null | 'progress' | 'submit'>(null);
  const [selected, setSelected] = useState<Task | null>(null);
  const [progress, setProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Submission form state
  // Submission form state
  const [completionSummary, setCompletionSummary] = useState('');
  const [workDescription, setWorkDescription] = useState('');
  const [githubLink, setGithubLink] = useState('');
  const [figmaLink, setFigmaLink] = useState('');
  const [googleDriveLink, setGoogleDriveLink] = useState('');
  const [timeSpent, setTimeSpent] = useState<number | ''>('');
  const [completionPercentage, setCompletionPercentage] = useState(100);

  // Tab filter
  const [activeTab, setActiveTab] = useState<string>('all');
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    type: 'info',
  });

  const showSnackbar = (message: string, type: 'success' | 'error' | 'info' = 'info', newTab?: string) => {
    setSnackbar({ open: true, message, type });
    if (newTab) {
      setActiveTab(newTab);
    }
  };

  const getFilteredTasks = (): Task[] => {
    switch (activeTab) {
      case 'todo':
        return tasks.filter((t) => t.status === 'Todo');
      case 'inprogress':
        return tasks.filter((t) => t.status === 'InProgress');
      case 'submitted':
        return tasks.filter((t) => t.status === 'Submitted');
      case 'returned':
        return tasks.filter((t) => t.status === 'Returned');
      case 'completed':
        return tasks.filter((t) => t.status === 'Completed');
      case 'cancelled':
        return tasks.filter((t) => t.status === 'Cancelled');
      case 'all':
      default:
        return tasks;
    }
  };

  // Realtime listener for assigned tasks - updates instantly when data changes
  useEffect(() => {
    if (!firebaseUser?.uid) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Set up realtime listener - data updates automatically
      const unsubscribe = onSnapshot(
        query(collection(db, 'tasks'), where('assignedTo', '==', firebaseUser.uid)),
        (snapshot) => {
          const t = snapshot.docs
            .map((d) => d.data() as Task)
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          setTasks(t);
          setLoading(false);
        },
        (error) => {
          console.error('Error listening to tasks:', error);
          setError(error.message);
          setLoading(false);
        }
      );

      // Cleanup: unsubscribe when component unmounts or uid changes
      return () => unsubscribe();
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  }, [firebaseUser?.uid]);

  const handleStartTask = async (task: Task) => {
    if (!firebaseUser?.uid) return;
    try {
      setSubmitting(true);
      await startTaskWork(task.id, firebaseUser.uid);
      // Realtime listener will automatically update UI
      showSnackbar('Task started! Now in progress', 'success', 'inprogress');
    } catch (err: any) {
      setError(err.message);
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateProgress = async () => {
    if (!selected || !firebaseUser?.uid) return;
    try {
      setSubmitting(true);
      await updateTaskProgress(selected.id, firebaseUser.uid, progress);
      // Realtime listener will automatically update UI
      setDialog(null);
      showSnackbar(`Progress updated to ${progress}%`, 'success');
    } catch (err: any) {
      setError(err.message);
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitTask = async () => {
    if (!selected || !firebaseUser?.uid || !completionSummary.trim() || !workDescription.trim()) {
      setError('Completion Summary and Work Description are required');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      // Build submission details without undefined values
      const submissionLinks: any = {};
      if (githubLink) submissionLinks.github = githubLink;
      if (figmaLink) submissionLinks.figma = figmaLink;
      if (googleDriveLink) submissionLinks.googleDrive = googleDriveLink;

      const submissionDetails: any = {
        completionSummary,
        workDescription,
        completionPercentage,
      };
      if (Object.keys(submissionLinks).length > 0) submissionDetails.submissionLinks = submissionLinks;
      if (timeSpent) submissionDetails.timeSpent = Number(timeSpent);

      await submitTaskForCompletion(selected.id, firebaseUser.uid, submissionDetails);
      // Realtime listener will automatically update UI
      setDialog(null);

      // Reset form
      setCompletionSummary('');
      setWorkDescription('');
      setGithubLink('');
      setFigmaLink('');
      setGoogleDriveLink('');
      setTimeSpent('');
      setCompletionPercentage(100);

      showSnackbar('Task submitted for review! Waiting for manager approval', 'success', 'submitted');
    } catch (err: any) {
      setError(err.message);
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openSubmitDialog = (task: Task) => {
    setSelected(task);
    setCompletionSummary('');
    setWorkDescription('');
    setGithubLink('');
    setFigmaLink('');
    setGoogleDriveLink('');
    setTimeSpent('');
    setCompletionPercentage(100);
    setDialog('submit');
  };

  const stats = {
    todo: tasks.filter((t) => t.status === 'Todo').length,
    inProgress: tasks.filter((t) => t.status === 'InProgress').length,
    done: tasks.filter((t) => t.status === 'Completed').length,
    cancelled: tasks.filter((t) => t.status === 'Cancelled').length,
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 3 }}>
        My Assigned Tasks
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Stats */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={3}>
          <Card sx={{ p: 2, textAlign: 'center', bgcolor: '#FF9800' + '20' }}>
            <Typography variant="body2" color="textSecondary">
              To Do
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 700, color: '#FF9800' }}>
              {stats.todo}
            </Typography>
          </Card>
        </Grid>
        <Grid item xs={12} sm={3}>
          <Card sx={{ p: 2, textAlign: 'center', bgcolor: '#2196F3' + '20' }}>
            <Typography variant="body2" color="textSecondary">
              In Progress
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 700, color: '#2196F3' }}>
              {stats.inProgress}
            </Typography>
          </Card>
        </Grid>
        <Grid item xs={12} sm={3}>
          <Card sx={{ p: 2, textAlign: 'center', bgcolor: '#4CAF50' + '20' }}>
            <Typography variant="body2" color="textSecondary">
              Completed
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 700, color: '#4CAF50' }}>
              {stats.done}
            </Typography>
          </Card>
        </Grid>
        <Grid item xs={12} sm={3}>
          <Card sx={{ p: 2, textAlign: 'center', bgcolor: '#757575' + '20' }}>
            <Typography variant="body2" color="textSecondary">
              Cancelled
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 700, color: '#757575' }}>
              {stats.cancelled}
            </Typography>
          </Card>
        </Grid>
      </Grid>

      {/* Tabs Filter */}
      <Card sx={{ mb: 2 }}>
        <Tabs
          value={activeTab}
          onChange={(_, newValue) => setActiveTab(newValue)}
          sx={{ borderBottom: '1px solid #e0e0e0' }}
        >
          <Tab label={`All (${tasks.length})`} value="all" />
          <Tab label={`To Do (${tasks.filter((t) => t.status === 'Todo').length})`} value="todo" />
          <Tab label={`In Progress (${tasks.filter((t) => t.status === 'InProgress').length})`} value="inprogress" />
          <Tab label={`Submitted (${tasks.filter((t) => t.status === 'Submitted').length})`} value="submitted" />
          <Tab label={`Needs Review (${tasks.filter((t) => t.status === 'Returned').length})`} value="returned" />
          <Tab label={`Completed (${tasks.filter((t) => t.status === 'Completed').length})`} value="completed" />
          <Tab label={`Cancelled (${tasks.filter((t) => t.status === 'Cancelled').length})`} value="cancelled" />
        </Tabs>
      </Card>

      {/* Tasks Table */}
      <Card>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
            <CircularProgress />
          </Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Project ID</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Title</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Priority</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Due Date</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Progress</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Google Drive Link</TableCell>
                  <TableCell sx={{ fontWeight: 700, textAlign: 'right' }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {getFilteredTasks().length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      {tasks.length === 0 ? 'No tasks assigned yet.' : 'No tasks in this category.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  getFilteredTasks().map((task) => (
                    <TableRow key={task.id} hover>
                      <TableCell sx={{ fontWeight: 700, color: '#2196F3' }}>
                        {task.projectNumber}
                      </TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>{task.title}</TableCell>
                      <TableCell>
                        <Chip
                          label={task.priority}
                          size="small"
                          sx={{
                            bgcolor: `${priorityColor[task.priority]}20`,
                            color: priorityColor[task.priority],
                            fontWeight: 600,
                          }}
                        />
                      </TableCell>
                      <TableCell>{task.dueDate}</TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 150 }}>
                          <LinearProgress
                            variant="determinate"
                            value={task.progress || 0}
                            sx={{ flexGrow: 1, height: 6, borderRadius: 1 }}
                          />
                          <Typography variant="caption" sx={{ fontWeight: 600 }}>
                            {task.progress || 0}%
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={task.status}
                          size="small"
                          sx={{
                            bgcolor: `${statusColor[task.status]}20`,
                            color: statusColor[task.status],
                            fontWeight: 600,
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        {task.googleDriveLink ? (
                          <a
                            href={task.googleDriveLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: '#2196F3', textDecoration: 'none', fontWeight: 600 }}
                          >
                            View
                          </a>
                        ) : (
                          <Typography variant="caption" color="textSecondary">
                            —
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        {task.status === 'Todo' && (
                          <Button
                            size="small"
                            startIcon={<StartIcon />}
                            onClick={() => handleStartTask(task)}
                            disabled={submitting}
                          >
                            Start
                          </Button>
                        )}
                        {task.status === 'InProgress' && (
                          <>
                            <Button
                              size="small"
                              startIcon={<EditIcon />}
                              onClick={() => {
                                setSelected(task);
                                setProgress(task.progress || 0);
                                setDialog('progress');
                              }}
                            >
                              Progress
                            </Button>
                            <Button
                              size="small"
                              startIcon={<CompleteIcon />}
                              color="success"
                              onClick={() => openSubmitDialog(task)}
                              disabled={submitting}
                            >
                              Submit
                            </Button>
                          </>
                        )}
                        {task.status === 'Returned' && (
                          <Button
                            size="small"
                            startIcon={<CompleteIcon />}
                            color="warning"
                            onClick={() => openSubmitDialog(task)}
                            disabled={submitting}
                          >
                            Resubmit
                          </Button>
                        )}
                        {task.status === 'Submitted' && (
                          <Chip
                            label="Waiting for Review"
                            size="small"
                            color="info"
                            variant="outlined"
                          />
                        )}
                        {task.status === 'Completed' && (
                          <Chip
                            label="Completed"
                            size="small"
                            color="success"
                            variant="outlined"
                          />
                        )}
                        {task.status === 'Cancelled' && (
                          <Chip
                            label="Cancelled"
                            size="small"
                            color="error"
                            variant="outlined"
                          />
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>

      {/* Progress Dialog */}
      <Dialog open={dialog === 'progress'} onClose={() => setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>Update Task Progress</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <Typography variant="body2" sx={{ mb: 1 }}>
              Progress: {progress}%
            </Typography>
            <Slider
              value={progress}
              onChange={(_, val) => setProgress(val as number)}
              min={0}
              max={100}
              step={5}
              marks
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleUpdateProgress}
            disabled={submitting}
          >
            Update
          </Button>
        </DialogActions>
      </Dialog>

      {/* Submit Task Dialog - Professional Submission with Details */}
      <Dialog open={dialog === 'submit'} onClose={() => setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 700 }}>
          Submit Task for Review
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: 2 }}>
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5, color: '#1976d2' }}>
                Project ID
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {selected?.projectNumber}
              </Typography>
            </Box>

            <TextField
              label="Completion Summary *"
              placeholder="Brief summary of what was accomplished"
              value={completionSummary}
              onChange={(e) => setCompletionSummary(e.target.value)}
              multiline
              rows={2}
              fullWidth
              required
            />

            <TextField
              label="Work Description *"
              placeholder="Detailed description of work completed, challenges faced, solutions implemented"
              value={workDescription}
              onChange={(e) => setWorkDescription(e.target.value)}
              multiline
              rows={3}
              fullWidth
              required
            />

            <Box sx={{ bgcolor: '#f5f5f5', p: 1.5, borderRadius: 1 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
                Submission Links (Optional)
              </Typography>

              <TextField
                label="GitHub Repository"
                placeholder="https://github.com/..."
                value={githubLink}
                onChange={(e) => setGithubLink(e.target.value)}
                fullWidth
                size="small"
                sx={{ mb: 1 }}
              />

              <TextField
                label="Figma Link"
                placeholder="https://figma.com/..."
                value={figmaLink}
                onChange={(e) => setFigmaLink(e.target.value)}
                fullWidth
                size="small"
                sx={{ mb: 1 }}
              />

              <TextField
                label="Google Drive"
                placeholder="https://drive.google.com/..."
                value={googleDriveLink}
                onChange={(e) => setGoogleDriveLink(e.target.value)}
                fullWidth
                size="small"
              />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
              <TextField
                label="Time Spent (hours)"
                type="number"
                value={timeSpent}
                onChange={(e) => setTimeSpent(e.target.value ? Number(e.target.value) : '')}
                fullWidth
                size="small"
              />

              <Box>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                  Completion: {completionPercentage}%
                </Typography>
                <Slider
                  value={completionPercentage}
                  onChange={(_, val) => setCompletionPercentage(val as number)}
                  min={0}
                  max={100}
                  step={5}
                  marks={[{ value: 100, label: '100%' }]}
                />
              </Box>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSubmitTask}
            disabled={submitting || !completionSummary.trim() || !workDescription.trim()}
          >
            Submit for Review
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar Notification with Alert */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.type}
          sx={{ width: '100%', fontWeight: 600 }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default Tasks;
