import React, { useEffect, useState } from 'react';
import {
  Container,
  Box,
  Card,
  Typography,
  TextField,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  CircularProgress,
  Alert,
  Checkbox,
  FormControlLabel,
  FormGroup,
  Rating,
  IconButton,
  Tooltip,
  Link,
  Tabs,
  Tab,
  Snackbar,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  SwapHoriz as ReassignIcon,
  CheckCircle as ApproveIcon,
} from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import { createTask, editTask, deleteTask, reassignTaskToEmployee, requestTaskRevision, cancelTaskWork, approveTaskSubmission } from '@/services/taskService';
import { getNextProjectNumber } from '@/services/projectService';
import { onSnapshot, getDocs, collection, query, where } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { User, Task } from '@/types';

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

const TaskManagement: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [employees, setEmployees] = useState<User[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dialog, setDialog] = useState<null | 'create' | 'bulk' | 'edit' | 'reassign' | 'rate'>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignTo, setAssignTo] = useState('');
  const [priority, setPriority] = useState<'Low' | 'Medium' | 'High' | 'Urgent'>('Medium');
  const [dueDate, setDueDate] = useState('');
  const [project, setProject] = useState('');
  const [googleDriveLink, setGoogleDriveLink] = useState('');
  const [rating, setRating] = useState(5);
  const [ratingNotes, setRatingNotes] = useState('');
  const [activeTab, setActiveTab] = useState<string>('all');
  const [previewProjectNumber, setPreviewProjectNumber] = useState<string>('');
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
      case 'revision':
        return tasks.filter((t) => t.status === 'Returned');
      case 'completed':
        return tasks.filter((t) => t.status === 'Completed');
      case 'cancelled':
        return tasks.filter((t) => t.status === 'Cancelled');
      case 'reassigned':
        return tasks.filter((t) => t.status === 'Reassigned');
      case 'all':
      default:
        return tasks;
    }
  };

  // Realtime listener for tasks created by this manager - updates instantly
  useEffect(() => {
    if (!firebaseUser?.uid) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Fetch employees once (can be cached)
      const fetchEmployees = async () => {
        try {
          const empSnapshot = await getDocs(query(collection(db, 'users'), where('role', '==', 'Employee')));
          const emps = empSnapshot.docs.map((d) => d.data() as User);
          setEmployees(emps);
        } catch (err) {
          console.error('Error fetching employees:', err);
        }
      };

      fetchEmployees();

      // Set up realtime listener for tasks created by this manager
      const unsubscribe = onSnapshot(
        query(collection(db, 'tasks'), where('assignedBy', '==', firebaseUser.uid)),
        (snapshot) => {
          const createdTasks = snapshot.docs
            .map((d) => d.data() as Task)
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          setTasks(createdTasks);
          setLoading(false);
        },
        (error) => {
          console.error('Error listening to tasks:', error);
          setError(error.message);
          setLoading(false);
        }
      );

      // Cleanup
      return () => unsubscribe();
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  }, [firebaseUser?.uid]);

  const handleCreateTask = async () => {
    if (!firebaseUser?.uid || !title || !assignTo || !dueDate) {
      setError('Please fill in all required fields');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      await createTask(title, description, assignTo, firebaseUser.uid, dueDate, priority, project, googleDriveLink);
      // Realtime listener will automatically update UI
      resetForm();
      setDialog(null);
      showSnackbar('Task created successfully!', 'success');
    } catch (err: any) {
      setError(err.message);
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkAssign = async () => {
    if (!firebaseUser?.uid || !title || selectedEmployees.length === 0 || !dueDate) {
      setError('Please fill in required fields and select at least one employee');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      for (const empId of selectedEmployees) {
        await createTask(title, description, empId, firebaseUser.uid, dueDate, priority, project, googleDriveLink);
      }

      // Realtime listener will automatically update UI
      resetForm();
      setSelectedEmployees([]);
      setDialog(null);
      showSnackbar(`Tasks created for ${selectedEmployees.length} employees!`, 'success');
    } catch (err: any) {
      setError(err.message);
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditTask = async () => {
    if (!selectedTask || !firebaseUser?.uid) return;

    try {
      setSubmitting(true);
      setError(null);
      await editTask(selectedTask.id, { title, description, priority, dueDate, project, googleDriveLink }, firebaseUser.uid);
      // Realtime listener will automatically update UI
      setDialog(null);
      showSnackbar('Task updated successfully!', 'success');
    } catch (err: any) {
      setError(err.message);
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReassign = async () => {
    if (!selectedTask || !firebaseUser?.uid || !assignTo) return;

    const reason = prompt('Enter reason for reassignment (optional):');

    try {
      setSubmitting(true);
      setError(null);
      await reassignTaskToEmployee(selectedTask.id, assignTo, firebaseUser.uid, reason || undefined);
      // Realtime listener will automatically update UI
      setDialog(null);
      showSnackbar('Task reassigned successfully!', 'success');
    } catch (err: any) {
      setError(err.message);
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveTask = async () => {
    if (!selectedTask || !firebaseUser?.uid) return;

    try {
      setSubmitting(true);
      setError(null);
      await approveTaskSubmission(selectedTask.id, firebaseUser.uid, rating, ratingNotes);
      // Realtime listener will automatically update UI
      setDialog(null);
      setRating(5);
      setRatingNotes('');
      showSnackbar('Task approved and marked as completed', 'success', 'completed');
    } catch (err: any) {
      setError(err.message);
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!confirm('Are you sure you want to delete this task?')) return;

    try {
      await deleteTask(taskId, firebaseUser?.uid || '');
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRequestRevision = async (task: Task) => {
    const revisionNotes = prompt('Enter revision notes for the employee:');
    if (!revisionNotes || !firebaseUser?.uid) return;

    try {
      setSubmitting(true);
      setError(null);
      await requestTaskRevision(task.id, firebaseUser.uid, revisionNotes);
      // Realtime listener will automatically update UI
      showSnackbar('Task moved to revision request', 'success', 'revision');
    } catch (err: any) {
      setError(err.message);
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelTask = async (task: Task) => {
    const cancelReason = prompt('Enter reason for cancelling this task:');
    if (!cancelReason || !firebaseUser?.uid) return;

    try {
      setSubmitting(true);
      setError(null);
      await cancelTaskWork(task.id, firebaseUser.uid, cancelReason);
      // Realtime listener will automatically update UI
      showSnackbar('Task cancelled', 'success', 'cancelled');
    } catch (err: any) {
      setError(err.message);
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setAssignTo('');
    setPriority('Medium');
    setDueDate('');
    setProject('');
    setGoogleDriveLink('');
  };

  const getEmployeeName = (uid: string): string => {
    return employees.find((e) => e.uid === uid)?.fullName || uid;
  };

  const openEditDialog = (task: Task) => {
    setSelectedTask(task);
    setTitle(task.title);
    setDescription(task.description || '');
    setPriority(task.priority);
    setDueDate(task.dueDate);
    setProject(task.project || '');
    setGoogleDriveLink(task.googleDriveLink || '');
    setDialog('edit');
  };

  const openReassignDialog = (task: Task) => {
    setSelectedTask(task);
    setAssignTo(task.assignedTo);
    setDialog('reassign');
  };

  const openRateDialog = (task: Task) => {
    setSelectedTask(task);
    setRating(task.rating || 5);
    setRatingNotes(task.revisionNotes || '');
    setDialog('rate');
  };

  const openCreateDialog = async () => {
    try {
      const nextProjectNumber = await getNextProjectNumber();
      setPreviewProjectNumber(nextProjectNumber);
      setTitle('');
      setDescription('');
      setAssignTo('');
      setPriority('Medium');
      setDueDate('');
      setProject('');
      setGoogleDriveLink('');
      setDialog('create');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const openBulkDialog = async () => {
    try {
      const nextProjectNumber = await getNextProjectNumber();
      setPreviewProjectNumber(nextProjectNumber);
      setTitle('');
      setDescription('');
      setSelectedEmployees([]);
      setPriority('Medium');
      setDueDate('');
      setProject('');
      setGoogleDriveLink('');
      setDialog('bulk');
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Task Management
        </Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={openCreateDialog}>
            Create Task
          </Button>
          <Button variant="outlined" startIcon={<AddIcon />} onClick={openBulkDialog}>
            Bulk Assign
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          <Card sx={{ mb: 2 }}>
            <Tabs
              value={activeTab}
              onChange={(_, newValue) => setActiveTab(newValue)}
              sx={{ borderBottom: '1px solid #e0e0e0' }}
            >
              <Tab label={`All (${tasks.length})`} value="all" />
              <Tab label={`Todo (${tasks.filter((t) => t.status === 'Todo').length})`} value="todo" />
              <Tab label={`In Progress (${tasks.filter((t) => t.status === 'InProgress').length})`} value="inprogress" />
              <Tab label={`Submitted (${tasks.filter((t) => t.status === 'Submitted').length})`} value="submitted" />
              <Tab label={`Needs Review (${tasks.filter((t) => t.status === 'Returned').length})`} value="revision" />
              <Tab label={`Completed (${tasks.filter((t) => t.status === 'Completed').length})`} value="completed" />
              <Tab label={`Cancelled (${tasks.filter((t) => t.status === 'Cancelled').length})`} value="cancelled" />
              <Tab label={`Reassigned (${tasks.filter((t) => t.status === 'Reassigned').length})`} value="reassigned" />
            </Tabs>
          </Card>

          <Card>
            <TableContainer>
            <Table>
              <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Project ID</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Title</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Assigned To</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Priority</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Due Date</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Google Drive Link</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Rating</TableCell>
                  <TableCell sx={{ fontWeight: 700, textAlign: 'right' }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {getFilteredTasks().length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      {tasks.length === 0 ? 'No tasks created yet.' : 'No tasks in this category.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  getFilteredTasks().map((task) => (
                    <TableRow key={task.id} hover>
                      <TableCell sx={{ fontWeight: 700, color: '#2196F3' }}>
                        {task.projectNumber}
                      </TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>{task.title}</TableCell>
                      <TableCell>{getEmployeeName(task.assignedTo)}</TableCell>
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
                          <Link
                            href={task.googleDriveLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            sx={{ color: '#2196F3', textDecoration: 'none', fontWeight: 600, '&:hover': { textDecoration: 'underline' } }}
                          >
                            View
                          </Link>
                        ) : (
                          <Typography variant="caption" color="textSecondary">
                            —
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        {task.rating ? (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <Rating value={task.rating} readOnly size="small" />
                            <Typography variant="caption">({task.rating}/5)</Typography>
                          </Box>
                        ) : (
                          <Typography variant="caption" color="textSecondary">
                            —
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        {/* Show action buttons based on task status */}
                        {task.status === 'Submitted' && (
                          <>
                            <Tooltip title="Approve">
                              <IconButton
                                size="small"
                                color="success"
                                onClick={() => openRateDialog(task)}
                              >
                                <ApproveIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Request Revision">
                              <IconButton
                                size="small"
                                color="warning"
                                onClick={() => handleRequestRevision(task)}
                              >
                                <EditIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Reassign">
                              <IconButton
                                size="small"
                                onClick={() => openReassignDialog(task)}
                              >
                                <ReassignIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Cancel">
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => handleCancelTask(task)}
                              >
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </>
                        )}

                        {/* Edit button always available for Todo/InProgress */}
                        {(task.status === 'Todo' || task.status === 'InProgress') && (
                          <Tooltip title="Edit Task">
                            <IconButton size="small" onClick={() => openEditDialog(task)}>
                              <EditIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}

                        {/* Delete button for all statuses */}
                        {task.status !== 'Completed' && task.status !== 'Cancelled' && (
                          <Tooltip title="Delete Task">
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => handleDeleteTask(task.id)}
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
        </>
      )}

      {/* CREATE TASK DIALOG */}
      <Dialog open={dialog === 'create'} onClose={() => setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>Create & Assign Task</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            {previewProjectNumber && (
              <Box sx={{ bgcolor: '#e3f2fd', p: 1.5, borderRadius: 1, borderLeft: '4px solid #1976d2' }}>
                <Typography variant="caption" sx={{ display: 'block', color: '#666', fontWeight: 600 }}>
                  PROJECT ID (Auto-Generated)
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 700, color: '#1976d2', mt: 0.5 }}>
                  {previewProjectNumber}
                </Typography>
              </Box>
            )}
            <TextField label="Task Title *" value={title} onChange={(e) => setTitle(e.target.value)} fullWidth />
            <TextField label="Description" value={description} onChange={(e) => setDescription(e.target.value)} multiline rows={3} fullWidth />
            <FormControl fullWidth>
              <InputLabel>Assign To *</InputLabel>
              <Select value={assignTo} onChange={(e) => setAssignTo(e.target.value)} label="Assign To *">
                <MenuItem value=""><em>Select</em></MenuItem>
                {employees.map((e) => (
                  <MenuItem key={e.uid} value={e.uid}>{e.fullName} ({e.employeeId})</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth>
              <InputLabel>Priority</InputLabel>
              <Select value={priority} onChange={(e) => setPriority(e.target.value as any)} label="Priority">
                <MenuItem value="Low">Low</MenuItem>
                <MenuItem value="Medium">Medium</MenuItem>
                <MenuItem value="High">High</MenuItem>
                <MenuItem value="Urgent">Urgent</MenuItem>
              </Select>
            </FormControl>
            <TextField label="Due Date *" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} fullWidth InputLabelProps={{ shrink: true }} />
            <TextField label="Project" value={project} onChange={(e) => setProject(e.target.value)} fullWidth />
            <TextField label="Google Drive Link" value={googleDriveLink} onChange={(e) => setGoogleDriveLink(e.target.value)} fullWidth placeholder="https://drive.google.com/..." />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreateTask} disabled={submitting}>
            Create
          </Button>
        </DialogActions>
      </Dialog>

      {/* BULK ASSIGN DIALOG */}
      <Dialog open={dialog === 'bulk'} onClose={() => setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>Bulk Assign Task</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            {previewProjectNumber && (
              <Box sx={{ bgcolor: '#e3f2fd', p: 1.5, borderRadius: 1, borderLeft: '4px solid #1976d2' }}>
                <Typography variant="caption" sx={{ display: 'block', color: '#666', fontWeight: 600 }}>
                  PROJECT ID (Auto-Generated)
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 700, color: '#1976d2', mt: 0.5 }}>
                  {previewProjectNumber}
                </Typography>
              </Box>
            )}
            <TextField label="Task Title *" value={title} onChange={(e) => setTitle(e.target.value)} fullWidth />
            <TextField label="Description" value={description} onChange={(e) => setDescription(e.target.value)} multiline rows={3} fullWidth />
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Select Employees *</Typography>
            <FormGroup sx={{ border: '1px solid #e0e0e0', p: 2, borderRadius: 1, maxHeight: 250, overflow: 'auto' }}>
              {employees.map((e) => (
                <FormControlLabel
                  key={e.uid}
                  control={
                    <Checkbox
                      checked={selectedEmployees.includes(e.uid)}
                      onChange={(ev) => {
                        if (ev.target.checked) {
                          setSelectedEmployees([...selectedEmployees, e.uid]);
                        } else {
                          setSelectedEmployees(selectedEmployees.filter((id) => id !== e.uid));
                        }
                      }}
                    />
                  }
                  label={`${e.fullName} (${e.employeeId})`}
                />
              ))}
            </FormGroup>
            <FormControl fullWidth>
              <InputLabel>Priority</InputLabel>
              <Select value={priority} onChange={(e) => setPriority(e.target.value as any)} label="Priority">
                <MenuItem value="Low">Low</MenuItem>
                <MenuItem value="Medium">Medium</MenuItem>
                <MenuItem value="High">High</MenuItem>
                <MenuItem value="Urgent">Urgent</MenuItem>
              </Select>
            </FormControl>
            <TextField label="Due Date *" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} fullWidth InputLabelProps={{ shrink: true }} />
            <TextField label="Project" value={project} onChange={(e) => setProject(e.target.value)} fullWidth />
            <TextField label="Google Drive Link" value={googleDriveLink} onChange={(e) => setGoogleDriveLink(e.target.value)} fullWidth placeholder="https://drive.google.com/..." />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleBulkAssign} disabled={submitting || selectedEmployees.length === 0}>
            Assign to {selectedEmployees.length}
          </Button>
        </DialogActions>
      </Dialog>

      {/* EDIT DIALOG */}
      <Dialog open={dialog === 'edit'} onClose={() => setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>Edit Task</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            {selectedTask?.projectNumber && (
              <Box sx={{ bgcolor: '#e3f2fd', p: 1.5, borderRadius: 1, borderLeft: '4px solid #1976d2' }}>
                <Typography variant="caption" sx={{ display: 'block', color: '#666', fontWeight: 600 }}>
                  PROJECT ID
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 700, color: '#1976d2', mt: 0.5 }}>
                  {selectedTask.projectNumber}
                </Typography>
              </Box>
            )}
            <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} fullWidth />
            <TextField label="Description" value={description} onChange={(e) => setDescription(e.target.value)} multiline rows={3} fullWidth />
            <FormControl fullWidth>
              <InputLabel>Priority</InputLabel>
              <Select value={priority} onChange={(e) => setPriority(e.target.value as any)} label="Priority">
                <MenuItem value="Low">Low</MenuItem>
                <MenuItem value="Medium">Medium</MenuItem>
                <MenuItem value="High">High</MenuItem>
                <MenuItem value="Urgent">Urgent</MenuItem>
              </Select>
            </FormControl>
            <TextField label="Due Date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} fullWidth InputLabelProps={{ shrink: true }} />
            <TextField label="Google Drive Link" value={googleDriveLink} onChange={(e) => setGoogleDriveLink(e.target.value)} fullWidth placeholder="https://drive.google.com/..." />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleEditTask} disabled={submitting}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* REASSIGN DIALOG */}
      <Dialog open={dialog === 'reassign'} onClose={() => setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>Reassign Task</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <FormControl fullWidth>
              <InputLabel>Reassign To</InputLabel>
              <Select value={assignTo} onChange={(e) => setAssignTo(e.target.value)} label="Reassign To">
                {employees.map((e) => (
                  <MenuItem key={e.uid} value={e.uid}>{e.fullName} ({e.employeeId})</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleReassign} disabled={submitting}>
            Reassign
          </Button>
        </DialogActions>
      </Dialog>

      {/* RATE & COMPLETE DIALOG */}
      <Dialog open={dialog === 'rate'} onClose={() => setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>Rate & Complete Task</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="body2">Task: <strong>{selectedTask?.title}</strong></Typography>
            <Box>
              <Typography variant="body2" sx={{ mb: 1 }}>Rate Performance (1-5 stars)</Typography>
              <Rating value={rating} onChange={(_, val) => setRating(val || 5)} size="large" />
            </Box>
            <TextField
              label="Notes"
              multiline
              rows={2}
              value={ratingNotes}
              onChange={(e) => setRatingNotes(e.target.value)}
              placeholder="Optional feedback..."
              fullWidth
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button variant="contained" color="success" onClick={handleRateAndComplete} disabled={submitting}>
            Complete & Rate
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

export default TaskManagement;
