import React from 'react';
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
} from '@mui/material';
import { Task, User } from '@/types';
import { OpenInNew as OpenNewIcon } from '@mui/icons-material';

interface TaskDetailsModalProps {
  open: boolean;
  task: Task | null;
  onClose: () => void;
  employees: User[];
}

const TaskDetailsModal: React.FC<TaskDetailsModalProps> = ({
  open,
  task,
  onClose,
  employees,
}) => {
  if (!task) return null;

  const getEmployeeName = (uid: string) =>
    employees.find((e) => e.uid === uid)?.fullName || uid;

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
      <DialogTitle sx={{ fontWeight: 700, bgcolor: '#f5f5f5', display: 'flex', gap: 1, alignItems: 'center' }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>
          {task.projectNumber}
        </Typography>
        <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />
        <Typography variant="h6" sx={{ fontWeight: 700, flex: 1 }}>
          {task.title}
        </Typography>
      </DialogTitle>

      <DialogContent sx={{ mt: 2 }}>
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
                          {getEmployeeName(task.assignedTo)}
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
                          {getEmployeeName(task.assignedBy)}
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
        <Button onClick={onClose} variant="contained" size="large">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default TaskDetailsModal;
