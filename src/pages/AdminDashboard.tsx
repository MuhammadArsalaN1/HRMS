import React, { useEffect, useState } from 'react';
import { Container, Box, Grid, Card, Typography, Button, CircularProgress, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip } from '@mui/material';
import {
  People as PeopleIcon,
  TrendingUp as TrendingUpIcon,
  WarningAmber as WarningIcon,
  HourglassTop as PendingIcon,
  Assignment as TaskIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useTaskDetails } from '@/context/TaskDetailsContext';
import { getAdminStats, AdminStats } from '@/services/statsService';
import { MAIN_ADMIN_EMAIL } from '@/constants/config';
import LatestSalarySlipWidget from '@/components/LatestSalarySlipWidget';
import LeadPipelineWidget from '@/components/LeadPipelineWidget';
import { Task } from '@/types';
import { getDocs, query, collection, limit } from 'firebase/firestore';
import { db } from '@/firebase/config';

const DashboardCard: React.FC<{
  title: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  color: string;
  onClick?: () => void;
}> = ({ title, value, icon, color, onClick }) => (
  <Card
    onClick={onClick}
    sx={{
      p: 3,
      background: `linear-gradient(135deg, ${color}20 0%, ${color}10 100%)`,
      border: `2px solid ${color}40`,
      cursor: onClick ? 'pointer' : 'default',
      transition: 'all 0.3s ease',
      '&:hover': onClick ? { transform: 'translateY(-4px)', boxShadow: `0 12px 24px ${color}30` } : {},
    }}
  >
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <Box>
        <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
          {title}
        </Typography>
        <Typography variant="h4" sx={{ fontWeight: 700, color }}>
          {value}
        </Typography>
      </Box>
      <Box sx={{ fontSize: 40, opacity: 0.3, color }}>{icon}</Box>
    </Box>
  </Card>
);

const AdminDashboard: React.FC = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const { openTaskDetails } = useTaskDetails();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recentTasks, setRecentTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [tasksLoading, setTasksLoading] = useState(true);

  const isMainAdmin = currentUser?.email?.toLowerCase() === MAIN_ADMIN_EMAIL;

  useEffect(() => {
    getAdminStats()
      .then(setStats)
      .catch((e: any) => console.error('Failed to load admin stats:', e))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    getDocs(query(collection(db, 'tasks'), limit(10)))
      .then((snapshot) => {
        const tasks = snapshot.docs.map((doc) => doc.data() as Task);
        setRecentTasks(tasks.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      })
      .catch((error: any) => console.error('Failed to load tasks:', error))
      .finally(() => setTasksLoading(false));
  }, []);

  const cell = (value: number | undefined) =>
    loading ? <CircularProgress size={22} /> : (value ?? 0);

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
          Admin Dashboard
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Welcome back, {currentUser?.fullName}! Live overview of your organization.
        </Typography>
      </Box>

      {/* Real-time metrics from Firestore */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <DashboardCard title="Total Employees" value={cell(stats?.totalEmployees)} icon={<PeopleIcon />} color="#E91E63" onClick={() => navigate('/employees')} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <DashboardCard title="Present Today" value={cell(stats?.presentToday)} icon={<TrendingUpIcon />} color="#4CAF50" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <DashboardCard title="Absent Today" value={cell(stats?.absentToday)} icon={<WarningIcon />} color="#FF9800" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <DashboardCard
            title="Pending Approvals"
            value={cell(stats?.pendingApprovals)}
            icon={<PendingIcon />}
            color="#2196F3"
            onClick={isMainAdmin ? () => navigate('/approvals') : undefined}
          />
        </Grid>
      </Grid>

      {/* Actions */}
      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card sx={{ p: 4 }}>
            <Typography variant="h6" sx={{ mb: 3, fontWeight: 600 }}>
              Employee Management
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Button variant="contained" color="primary" fullWidth onClick={() => navigate('/employees')}>
                Manage Employees
              </Button>
              <Button variant="outlined" color="primary" fullWidth onClick={() => navigate('/register-employee')}>
                Register New Employee
              </Button>
              <Button variant="outlined" color="primary" fullWidth onClick={() => navigate('/attendance')}>
                My Attendance
              </Button>
            </Box>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ p: 4 }}>
            <Typography variant="h6" sx={{ mb: 3, fontWeight: 600 }}>
              System Management
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {isMainAdmin && (
                <Button variant="contained" color="secondary" fullWidth onClick={() => navigate('/approvals')}>
                  Role Approvals {stats?.pendingApprovals ? `(${stats.pendingApprovals})` : ''}
                </Button>
              )}
              <Button variant="outlined" color="primary" fullWidth onClick={() => navigate('/profile')}>
                My Profile
              </Button>
            </Box>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <LatestSalarySlipWidget />
        </Grid>

        <Grid item xs={12} md={6}>
          <LeadPipelineWidget />
        </Grid>

        <Grid item xs={12}>
          <Card sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
              <TaskIcon sx={{ mr: 2, color: '#E91E63', fontSize: 28 }} />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                Recent Tasks
              </Typography>
            </Box>
            {tasksLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
                <CircularProgress />
              </Box>
            ) : recentTasks.length === 0 ? (
              <Typography variant="body2" color="textSecondary" sx={{ textAlign: 'center', p: 2 }}>
                No tasks in the system.
              </Typography>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: '#f5f5f5' }}>
                      <TableCell>Task</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Priority</TableCell>
                      <TableCell>Project</TableCell>
                      <TableCell align="right">Due Date</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {recentTasks.map((task) => (
                      <TableRow
                        key={task.id}
                        hover
                        onClick={() => openTaskDetails(task)}
                        sx={{ cursor: 'pointer', '&:hover': { bgcolor: '#fafafa' } }}
                      >
                        <TableCell sx={{ fontWeight: 500, maxWidth: 200 }}>{task.title}</TableCell>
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
                        <TableCell>{task.projectName || '—'}</TableCell>
                        <TableCell align="right">
                          {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
            {recentTasks.length > 0 && (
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

export default AdminDashboard;
