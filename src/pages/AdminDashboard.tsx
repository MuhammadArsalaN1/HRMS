import React, { useEffect, useState } from 'react';
import { Container, Box, Grid, Card, Typography, Button, CircularProgress } from '@mui/material';
import {
  People as PeopleIcon,
  TrendingUp as TrendingUpIcon,
  WarningAmber as WarningIcon,
  HourglassTop as PendingIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { getAdminStats, AdminStats } from '@/services/statsService';
import { MAIN_ADMIN_EMAIL } from '@/constants/config';
import LatestSalarySlipWidget from '@/components/LatestSalarySlipWidget';
import LeadPipelineWidget from '@/components/LeadPipelineWidget';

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
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);

  const isMainAdmin = currentUser?.email?.toLowerCase() === MAIN_ADMIN_EMAIL;

  useEffect(() => {
    getAdminStats()
      .then(setStats)
      .catch((e) => console.error('Failed to load admin stats:', e))
      .finally(() => setLoading(false));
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
      </Grid>
    </Container>
  );
};

export default AdminDashboard;
