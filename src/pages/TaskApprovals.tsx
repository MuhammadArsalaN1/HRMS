import React, { useEffect, useState } from 'react';
import {
  Container,
  Box,
  Card,
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Chip,
  CircularProgress,
  Alert,
  Divider,
} from '@mui/material';
import { CheckCircle as ApproveIcon, Edit as ReviseIcon, Close as RejectIcon } from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import { db } from '@/firebase/config';
import { onSnapshot, query, collection, where } from 'firebase/firestore';
import { approveTaskSubmission, requestTaskRevision, getTaskComments, addTaskComment } from '@/services/taskService';
import type { Task, TaskComment } from '@/types';

const TaskApprovals: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [comments, setComments] = useState<Map<string, TaskComment[]>>(new Map());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dialog, setDialog] = useState<null | 'approve' | 'revision' | 'reject'>(null);
  const [selected, setSelected] = useState<Task | null>(null);
  const [feedback, setFeedback] = useState('');
  const [commentText, setCommentText] = useState('');

  // Realtime listener for submitted tasks - updates instantly
  useEffect(() => {
    if (!firebaseUser?.uid) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Set up realtime listener for submitted tasks
      const unsubscribe = onSnapshot(
        query(collection(db, 'tasks'), where('status', '==', 'Submitted')),
        async (snapshot) => {
          const submittedTasks = snapshot.docs.map((d) => d.data() as Task);
          setTasks(submittedTasks);

          // Fetch comments for each task
          const commentsMap = new Map<string, TaskComment[]>();
          try {
            for (const task of submittedTasks) {
              const comms = await getTaskComments(task.id);
              commentsMap.set(task.id, comms);
            }
            setComments(commentsMap);
          } catch (err) {
            console.error('Error fetching comments:', err);
          }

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

  const handleApprove = async () => {
    if (!selected || !firebaseUser?.uid) return;
    try {
      setSubmitting(true);
      await approveTaskSubmission(selected.id, firebaseUser.uid, undefined, feedback);
      // Realtime listener will automatically update UI
      setDialog(null);
      setFeedback('');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevision = async () => {
    if (!selected || !firebaseUser?.uid || !feedback) return;
    try {
      setSubmitting(true);
      await requestTaskRevision(selected.id, firebaseUser.uid, feedback);
      // Realtime listener will automatically update UI
      setDialog(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!selected || !firebaseUser?.uid || !feedback) return;
    try {
      setSubmitting(true);
      await requestTaskRevision(selected.id, firebaseUser.uid, feedback);
      await load();
      setDialog(null);
      setFeedback('');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddComment = async (taskId: string) => {
    if (!firebaseUser?.uid || !commentText) return;
    try {
      await addTaskComment(taskId, firebaseUser.uid, commentText);
      setCommentText('');
      // Realtime listener will automatically fetch and display new comment
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 3 }}>
        Task Approvals & Reviews
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
          <CircularProgress />
        </Box>
      ) : tasks.length === 0 ? (
        <Alert severity="info">No tasks submitted for review.</Alert>
      ) : (
        tasks.map((task) => (
          <Card key={task.id} sx={{ mb: 3, p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', mb: 2 }}>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  {task.title}
                </Typography>
                <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5 }}>
                  {task.description}
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
                  <Chip label={`Priority: ${task.priority}`} size="small" />
                  <Chip label={`Progress: ${task.progress}%`} size="small" />
                </Box>
              </Box>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button
                  size="small"
                  startIcon={<ApproveIcon />}
                  color="success"
                  variant="contained"
                  onClick={() => {
                    setSelected(task);
                    setDialog('approve');
                  }}
                >
                  Approve
                </Button>
                <Button
                  size="small"
                  startIcon={<ReviseIcon />}
                  color="warning"
                  variant="contained"
                  onClick={() => {
                    setSelected(task);
                    setDialog('revision');
                  }}
                >
                  Revision
                </Button>
                <Button
                  size="small"
                  startIcon={<RejectIcon />}
                  color="error"
                  variant="contained"
                  onClick={() => {
                    setSelected(task);
                    setDialog('reject');
                  }}
                >
                  Reject
                </Button>
              </Box>
            </Box>

            <Divider sx={{ my: 2 }} />

            {/* Comments Section */}
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2 }}>
              Discussion
            </Typography>

            <Box sx={{ bgcolor: '#f5f5f5', p: 2, borderRadius: 1, mb: 2, maxHeight: 200, overflow: 'auto' }}>
              {comments.get(task.id)?.length === 0 ? (
                <Typography variant="body2" color="textSecondary">
                  No comments yet.
                </Typography>
              ) : (
                comments.get(task.id)?.map((comment) => (
                  <Box key={comment.id} sx={{ mb: 1.5 }}>
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>
                      {comment.authorId}
                    </Typography>
                    <Typography variant="body2">{comment.text}</Typography>
                    <Typography variant="caption" color="textSecondary">
                      {new Date(comment.timestamp).toLocaleString()}
                    </Typography>
                  </Box>
                ))
              )}
            </Box>

            {/* Add Comment */}
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField
                size="small"
                placeholder="Add comment..."
                fullWidth
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
              />
              <Button
                variant="contained"
                onClick={() => handleAddComment(task.id)}
                disabled={!commentText}
              >
                Comment
              </Button>
            </Box>
          </Card>
        ))
      )}

      {/* Approve Dialog */}
      <Dialog open={dialog === 'approve'} onClose={() => setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>Approve Task</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <Typography variant="body2">
              Approve task: <strong>{selected?.title}</strong>
            </Typography>
            <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 1 }}>
              This will mark the task as Approved and Completed.
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button variant="contained" color="success" onClick={handleApprove} disabled={submitting}>
            Approve
          </Button>
        </DialogActions>
      </Dialog>

      {/* Revision Dialog */}
      <Dialog open={dialog === 'revision'} onClose={() => setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>Request Revision</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <Typography variant="body2" sx={{ mb: 2 }}>
              Task: <strong>{selected?.title}</strong>
            </Typography>
            <TextField
              label="Revision Notes"
              multiline
              rows={4}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="What changes are needed?"
              fullWidth
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button
            variant="contained"
            color="warning"
            onClick={handleRevision}
            disabled={submitting || !feedback}
          >
            Request Revision
          </Button>
        </DialogActions>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={dialog === 'reject'} onClose={() => setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>Reject Task</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <Typography variant="body2" sx={{ mb: 2 }}>
              Task: <strong>{selected?.title}</strong>
            </Typography>
            <TextField
              label="Rejection Reason"
              multiline
              rows={4}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Why is this task being rejected?"
              fullWidth
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleReject}
            disabled={submitting || !feedback}
          >
            Reject
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default TaskApprovals;
