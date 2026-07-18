import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Stack,
  Divider,
  Chip,
  Link,
  Card,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  TextField,
  MenuItem,
  CircularProgress,
  Alert,
} from '@mui/material';
import { Task, User } from '@/types';
import { OpenInNew as OpenNewIcon, Edit as EditIcon, Delete as DeleteIcon, Save as SaveIcon } from '@mui/icons-material';
import { editTask, deleteTask } from '@/services/taskService';

interface TaskDetailsModalProps {
  open: boolean;
  task: Task | null;
  onClose: () => void;
  allUsers: User[];
  currentUser?: User | null;
  onTaskUpdated?: () => void;
}

const TaskDetailsModal: React.FC<TaskDetailsModalProps> = ({
  open,
  task,
  onClose,
  allUsers,
  currentUser,
  onTaskUpdated,
}) => {
  const [isEditMode, setIsEditMode] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editData, setEditData] = useState<Partial<Task>>({});

  if (!task) return null;

  // Edit rights mirror the Firestore task-update rule (Team Lead and above);
  // delete stays Manager/Admin to match the delete rule and permission matrix.
  const canEdit =
    currentUser?.role === 'Admin' || currentUser?.role === 'Manager' || currentUser?.role === 'Team Lead';
  const canDelete = currentUser?.role === 'Admin' || currentUser?.role === 'Manager';

  const getUserName = (uid: string) =>
    allUsers.find((u) => u.uid === uid)?.fullName || uid;

  const handleEditClick = () => {
    setEditData({
      title: task.title,
      description: task.description,
      priority: task.priority,
      dueDate: task.dueDate,
      project: task.project,
      projectName: task.projectName,
      estimatedHours: task.estimatedHours,
    });
    setError(null);
    setIsEditMode(true);
  };

  const handleSave = async () => {
    if (!currentUser?.uid) {
      setError('User not authenticated. Please refresh and try again.');
      return;
    }
    try {
      setIsSaving(true);
      setError(null);
      console.log('Saving task:', { taskId: task.id, editData, currentUserId: currentUser.uid });
      await editTask(task.id, editData, currentUser.uid);
      console.log('Task saved successfully');
      setIsEditMode(false);
      onTaskUpdated?.();
    } catch (err: any) {
      console.error('Error saving task:', err);
      setError(err.message || 'Failed to update task. Check browser console for details.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!currentUser?.uid) {
      setError('User not authenticated. Please refresh and try again.');
      return;
    }
    if (!window.confirm('Are you sure you want to delete this task? This action cannot be undone.')) return;

    try {
      setIsSaving(true);
      setError(null);
      console.log('Deleting task:', { taskId: task.id, currentUserId: currentUser.uid });
      await deleteTask(task.id, currentUser.uid);
      console.log('Task deleted successfully');
      onTaskUpdated?.();
      onClose();
    } catch (err: any) {
      console.error('Error deleting task:', err);
      setError(err.message || 'Failed to delete task. Check browser console for details.');
    } finally {
      setIsSaving(false);
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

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

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, bgcolor: '#f5f5f5', display: 'flex', gap: 1, alignItems: 'center', justifyContent: 'space-between' }}>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flex: 1 }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            {task.projectNumber}
          </Typography>
          <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />
          <Typography variant="h6" sx={{ fontWeight: 700, flex: 1 }}>
            {task.title}
          </Typography>
        </Box>
        {canEdit && !isEditMode && (
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Tooltip title="Edit task details">
              <Button
                size="small"
                variant="outlined"
                startIcon={<EditIcon />}
                onClick={handleEditClick}
              >
                Edit
              </Button>
            </Tooltip>
            {canDelete && (
              <Tooltip title="Delete task permanently">
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  startIcon={<DeleteIcon />}
                  onClick={handleDelete}
                  disabled={isSaving}
                >
                  Delete
                </Button>
              </Tooltip>
            )}
          </Box>
        )}
      </DialogTitle>

      <DialogContent sx={{ mt: 2 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {isEditMode && (
          <Card sx={{ p: 2, bgcolor: '#f9f9f9', mb: 2, border: '2px solid #2196F3' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2 }}>
              ✏️ Edit Task Details
            </Typography>
            <Stack spacing={2}>
              <TextField
                label="Title"
                value={editData.title || ''}
                onChange={(e) => setEditData({ ...editData, title: e.target.value })}
                fullWidth
                disabled={isSaving}
              />
              <TextField
                label="Description"
                value={editData.description || ''}
                onChange={(e) => setEditData({ ...editData, description: e.target.value })}
                fullWidth
                multiline
                rows={3}
                disabled={isSaving}
              />
              <TextField
                label="Priority"
                select
                value={editData.priority || 'Medium'}
                onChange={(e) => setEditData({ ...editData, priority: e.target.value as any })}
                fullWidth
                disabled={isSaving}
              >
                <MenuItem value="Low">Low</MenuItem>
                <MenuItem value="Medium">Medium</MenuItem>
                <MenuItem value="High">High</MenuItem>
                <MenuItem value="Urgent">Urgent</MenuItem>
              </TextField>
              <TextField
                label="Due Date"
                type="date"
                value={editData.dueDate?.split('T')[0] || ''}
                onChange={(e) => setEditData({ ...editData, dueDate: e.target.value })}
                fullWidth
                disabled={isSaving}
                InputLabelProps={{ shrink: true }}
              />
              <TextField
                label="Project Name"
                value={editData.projectName || ''}
                onChange={(e) => setEditData({ ...editData, projectName: e.target.value })}
                fullWidth
                disabled={isSaving}
              />
              <TextField
                label="Estimated Hours"
                type="number"
                value={editData.estimatedHours || ''}
                onChange={(e) => setEditData({ ...editData, estimatedHours: Number(e.target.value) || undefined })}
                fullWidth
                disabled={isSaving}
              />
            </Stack>
          </Card>
        )}

        <Stack spacing={2.5}>
          {/* Status & Priority */}
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              📊 Status & Priority
            </Typography>
            <Stack direction="row" spacing={2}>
              <Box>
                <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mb: 0.5 }}>
                  Status
                </Typography>
                <Chip
                  label={task.status}
                  sx={{
                    bgcolor: statusColor[task.status] || '#999',
                    color: 'white',
                    fontWeight: 600,
                  }}
                />
              </Box>
              <Box>
                <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mb: 0.5 }}>
                  Priority
                </Typography>
                <Chip
                  label={task.priority}
                  sx={{
                    bgcolor: priorityColor[task.priority] || '#999',
                    color: 'white',
                    fontWeight: 600,
                  }}
                />
              </Box>
              <Box>
                <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mb: 0.5 }}>
                  Progress
                </Typography>
                <Chip label={`${task.progress || 0}%`} variant="outlined" />
              </Box>
            </Stack>
          </Box>

          <Divider />

          {/* Description */}
          {task.description && (
            <>
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                  📝 Description
                </Typography>
                <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                  {task.description}
                </Typography>
              </Box>
              <Divider />
            </>
          )}

          {/* Project & Category */}
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              🎯 Project Details
            </Typography>
            <Grid container spacing={2}>
              {task.projectName && (
                <Grid item xs={12} sm={6}>
                  <Box>
                    <Typography variant="caption" color="textSecondary">
                      Project Name
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {task.projectName}
                    </Typography>
                  </Box>
                </Grid>
              )}
              {task.project && (
                <Grid item xs={12} sm={6}>
                  <Box>
                    <Typography variant="caption" color="textSecondary">
                      Project
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {task.project}
                    </Typography>
                  </Box>
                </Grid>
              )}
              {task.department && (
                <Grid item xs={12} sm={6}>
                  <Box>
                    <Typography variant="caption" color="textSecondary">
                      Assigned Department
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {task.department}
                    </Typography>
                  </Box>
                </Grid>
              )}
              {task.team && (
                <Grid item xs={12} sm={6}>
                  <Box>
                    <Typography variant="caption" color="textSecondary">
                      Team
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {task.team}
                    </Typography>
                  </Box>
                </Grid>
              )}
            </Grid>
          </Box>

          <Divider />

          {/* Timeline */}
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              📅 Timeline
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Box>
                  <Typography variant="caption" color="textSecondary">
                    Created Date
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {formatDate(task.createdAt)}
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Box>
                  <Typography variant="caption" color="textSecondary">
                    Due Date
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: 600,
                      color: new Date(task.dueDate) < new Date() && task.status !== 'Completed' ? '#F44336' : 'inherit',
                    }}
                  >
                    {formatDate(task.dueDate)}
                    {new Date(task.dueDate) < new Date() && task.status !== 'Completed' && ' ⚠️ OVERDUE'}
                  </Typography>
                </Box>
              </Grid>
              {task.startedAt && (
                <Grid item xs={12} sm={6}>
                  <Box>
                    <Typography variant="caption" color="textSecondary">
                      Started Date
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {formatDate(task.startedAt)}
                    </Typography>
                  </Box>
                </Grid>
              )}
              {task.completedAt && (
                <Grid item xs={12} sm={6}>
                  <Box>
                    <Typography variant="caption" color="textSecondary">
                      Completed Date
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {formatDate(task.completedAt)}
                    </Typography>
                  </Box>
                </Grid>
              )}
            </Grid>
          </Box>

          <Divider />

          {/* Work Requirements */}
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              ⚙️ Work Requirements
            </Typography>
            <Grid container spacing={2}>
              {task.estimatedHours && (
                <Grid item xs={12} sm={6}>
                  <Box>
                    <Typography variant="caption" color="textSecondary">
                      Estimated Duration
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {task.estimatedHours} hours
                    </Typography>
                  </Box>
                </Grid>
              )}
              {task.googleDriveLink && (
                <Grid item xs={12} sm={6}>
                  <Box>
                    <Typography variant="caption" color="textSecondary">
                      Google Drive Link
                    </Typography>
                    <Link
                      href={task.googleDriveLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="body2"
                      sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontWeight: 600, mt: 0.3 }}
                    >
                      View Files <OpenNewIcon sx={{ fontSize: '1rem' }} />
                    </Link>
                  </Box>
                </Grid>
              )}
            </Grid>
          </Box>

          {/* Assignment Information */}
          {(task.assignedBy || task.assignedTo) && (
            <>
              <Divider />
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                  👥 Assignment
                </Typography>
                <Grid container spacing={2}>
                  {task.assignedTo && (
                    <Grid item xs={12} sm={6}>
                      <Box>
                        <Typography variant="caption" color="textSecondary">
                          Assigned To
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {getUserName(task.assignedTo)}
                        </Typography>
                      </Box>
                    </Grid>
                  )}
                  {task.assignedBy && (
                    <Grid item xs={12} sm={6}>
                      <Box>
                        <Typography variant="caption" color="textSecondary">
                          Assigned By
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {getUserName(task.assignedBy)}
                        </Typography>
                      </Box>
                    </Grid>
                  )}
                </Grid>
              </Box>
            </>
          )}

          {/* Assignment History */}
          {task.assignmentHistory && task.assignmentHistory.length > 0 && (
            <>
              <Divider />
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                  📋 Assignment History
                </Typography>
                <Table size="small" sx={{ bgcolor: '#f9f9f9', borderRadius: 1, overflow: 'hidden' }}>
                  <TableHead>
                    <TableRow sx={{ bgcolor: '#e0e0e0' }}>
                      <TableCell sx={{ fontWeight: 600 }}>Type</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Assigned To</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Date</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {task.assignmentHistory.map((history) => (
                      <TableRow key={history.id}>
                        <TableCell>
                          {history.isInitialAssignment ? (
                            <Chip label="Initial" size="small" color="primary" variant="outlined" />
                          ) : (
                            <Chip label="Reassigned" size="small" color="warning" variant="outlined" />
                          )}
                        </TableCell>
                        <TableCell>{history.assigneeName || history.assigneeUid}</TableCell>
                        <TableCell>{formatDate(history.assignedAt)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            </>
          )}

          {/* Manager Review */}
          {(task.rating || task.managerComments) && (
            <>
              <Divider />
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                  ⭐ Manager Review
                </Typography>
                <Stack spacing={1}>
                  {task.rating && (
                    <Box>
                      <Typography variant="caption" color="textSecondary">
                        Rating
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {'⭐'.repeat(task.rating)} ({task.rating}/5)
                      </Typography>
                    </Box>
                  )}
                  {task.managerComments && (
                    <Box>
                      <Typography variant="caption" color="textSecondary">
                        Comments
                      </Typography>
                      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                        {task.managerComments}
                      </Typography>
                    </Box>
                  )}
                </Stack>
              </Box>
            </>
          )}

          {/* Submission Details */}
          {task.submissionDetails && (
            <>
              <Divider />
              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                  ✅ Submission Details
                </Typography>
                <Stack spacing={1}>
                  {task.submissionDetails.completionSummary && (
                    <Box>
                      <Typography variant="caption" color="textSecondary">
                        Completion Summary
                      </Typography>
                      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                        {task.submissionDetails.completionSummary}
                      </Typography>
                    </Box>
                  )}
                  {task.submissionDetails.workDescription && (
                    <Box>
                      <Typography variant="caption" color="textSecondary">
                        Work Description
                      </Typography>
                      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                        {task.submissionDetails.workDescription}
                      </Typography>
                    </Box>
                  )}
                  {task.submissionDetails.submissionLinks && (
                    <Box>
                      <Typography variant="caption" color="textSecondary">
                        Submission Links
                      </Typography>
                      <Stack direction="row" spacing={1} sx={{ mt: 0.5, flexWrap: 'wrap' }}>
                        {task.submissionDetails.submissionLinks.github && (
                          <Link
                            href={task.submissionDetails.submissionLinks.github}
                            target="_blank"
                            rel="noopener noreferrer"
                            variant="body2"
                            sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
                          >
                            GitHub <OpenNewIcon sx={{ fontSize: '0.85rem' }} />
                          </Link>
                        )}
                        {task.submissionDetails.submissionLinks.figma && (
                          <Link
                            href={task.submissionDetails.submissionLinks.figma}
                            target="_blank"
                            rel="noopener noreferrer"
                            variant="body2"
                            sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
                          >
                            Figma <OpenNewIcon sx={{ fontSize: '0.85rem' }} />
                          </Link>
                        )}
                        {task.submissionDetails.submissionLinks.googleDrive && (
                          <Link
                            href={task.submissionDetails.submissionLinks.googleDrive}
                            target="_blank"
                            rel="noopener noreferrer"
                            variant="body2"
                            sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
                          >
                            Google Drive <OpenNewIcon sx={{ fontSize: '0.85rem' }} />
                          </Link>
                        )}
                      </Stack>
                    </Box>
                  )}
                </Stack>
              </Box>
            </>
          )}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ p: 2, bgcolor: '#f5f5f5' }}>
        {isEditMode ? (
          <>
            <Button
              onClick={() => setIsEditMode(false)}
              disabled={isSaving}
              size="large"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              variant="contained"
              startIcon={isSaving ? <CircularProgress size={20} /> : <SaveIcon />}
              disabled={isSaving}
              size="large"
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </>
        ) : (
          <Button onClick={onClose} variant="contained" size="large">
            Close
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default TaskDetailsModal;
