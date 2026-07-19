import React, { useEffect, useState } from 'react';
import { Container, Box, Grid, Card, Typography, Button, CircularProgress, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip } from '@mui/material';
import {
  Group as GroupIcon,
  CheckCircle as CheckCircleIcon,
  AccessTime as AccessTimeIcon,
  Assignment as TaskIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useTaskDetails } from '@/context/TaskDetailsContext';
import { getManagerStats, ManagerStats } from '@/services/statsService';
import { getCreatedTasks } from '@/services/taskService';
import LatestSalarySlipWidget from '@/components/LatestSalarySlipWidget';
import { Task } from '@/types';

const StatCard: React.FC<{ title: string; value: React.ReactNode; icon: React.ReactNode; color: string }> = ({
  title,
  value,
  icon,
  color,
}) => (
  <Card sx={{ p: 3, textAlign: 'center', background: `linear-gradient(135deg, ${color}20 0%, ${color}10 100%)` }}>
    <Box sx={{ mb: 2, fontSize: 32, color }}>{icon}</Box>
    <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
      {title}
    </Typography>
    <Typography variant="h4" sx={{ fontWeight: 700, color }}>
      {value}
    </Typography>
  </Card>
);

const ManagerDashboard: React.FC = () => {
  const { currentUser, firebaseUser } = useAuth();
  const navigate = useNavigate();
  const { openTaskDetails } = useTaskDetails();
  const [stats, setStats] = useState<ManagerStats | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [tasksLoading, setTasksLoading] = useState(true);

  useEffect(() => {
    if (!currentUser?.department) {
      setLoading(false);
      return;
    }
    getManagerStats(currentUser.department)
      .then(setStats)
      .catch((e: any) => console.error('Failed to load manager stats:', e))
      .finally(() => setLoading(false));
  }, [currentUser?.department]);

  useEffect(() => {
    if (!firebaseUser?.uid) return;
    getCreatedTasks(firebaseUser.uid)
      .then((createdTasks: Task[]) => {
        setTasks(createdTasks.slice(0, 10)); // Show top 10
      })
      .catch((error: any) => console.error('Failed to load tasks:', error))
      .finally(() => setTasksLoading(false));
  }, [firebaseUser?.uid]);

  const cell = (v?: number) => (loading ? <CircularProgress size={22} /> : (v ?? 0));

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
          Manager Dashboard
        </Typography>
        <Typography variant="body2" color="textSecondary">
          {currentUser?.department} department • Welcome, {currentUser?.fullName}
        </Typography>
      </Box>

      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={4}>
          <StatCard title="Team Members" value={cell(stats?.teamMembers)} icon={<GroupIcon />} color="#E91E63" />
        </Grid>
        <Grid item xs={12} sm={4}>
          <StatCard title="Present Today" value={cell(stats?.presentToday)} icon={<CheckCircleIcon />} color="#4CAF50" />
        </Grid>
        <Grid item xs={12} sm={4}>
          <StatCard title="Pending Leaves" value={cell(stats?.pendingLeaves)} icon={<AccessTimeIcon />} color="#FF9800" />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card sx={{ p: 4 }}>
            <Typography variant="h6" sx={{ mb: 3, fontWeight: 600 }}>
              Quick Actions
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 360 }}>
              <Button variant="contained" color="primary" fullWidth onClick={() => navigate('/attendance')}>
                My Attendance
              </Button>
              <Button variant="outlined" color="primary" fullWidth onClick={() => navigate('/profile')}>
                My Profile
              </Button>
            </Box>
          </Card>
        </Grid>
        <Grid item xs={12} md={6}>
          <LatestSalarySlipWidget />
        </Grid>

        <Grid item xs={12}>
          <Card sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
              <TaskIcon sx={{ mr: 2, color: '#E91E63', fontSize: 28 }} />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                Assigned Tasks ({tasks.length})
              </Typography>
            </Box>
            {tasksLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
                <CircularProgress />
              </Box>
            ) : tasks.length === 0 ? (
              <Typography variant="body2" color="textSecondary" sx={{ textAlign: 'center', p: 2 }}>
                No active tasks assigned.
              </Typography>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: '#f5f5f5' }}>
                      <TableCell>Task</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Priority</TableCell>
                      <TableCell align="right">Due Date</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {tasks.map((task) => (
                      <TableRow
                        key={task.id}
                        hover
                        onClick={() => openTaskDetails(task)}
                        sx={{ cursor: 'pointer', '&:hover': { bgcolor: '#fafafa' } }}
                      >
                        <TableCell sx={{ fontWeight: 500 }}>{task.title}</TableCell>
                        <TableCell>
                          <Chip label={task.status} size="small" variant="outlined" />
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={task.priority || 'Medium'}
                            size="small"
                            sx={{
                              bgcolor:
                                task.priority === 'High'
                                  ? '#ff5252'
                                  : task.priority === 'Low'
                                    ? '#4caf50'
                                    : '#ff9800',
                              color: '#fff',
                            }}
                          />
                        </TableCell>
                        <TableCell align="right">
                          {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
            {tasks.length > 0 && (
              <Box sx={{ mt: 2, textAlign: 'center' }}>
                <Button variant="text" onClick={() => navigate('/task-management')}>
                  View Task Management
                </Button>
              </Box>
            )}
          </Card>
        </Grid>
      </Grid>
    </Container>
  );
};

export default ManagerDashboard;
