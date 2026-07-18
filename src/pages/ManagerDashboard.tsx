import React, { useEffect, useState } from 'react';
import { Container, Box, Grid, Card, Typography, Button, CircularProgress } from '@mui/material';
import {
  Group as GroupIcon,
  CheckCircle as CheckCircleIcon,
  AccessTime as AccessTimeIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { getManagerStats, ManagerStats } from '@/services/statsService';
import LatestSalarySlipWidget from '@/components/LatestSalarySlipWidget';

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
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<ManagerStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser?.department) {
      setLoading(false);
      return;
    }
    getManagerStats(currentUser.department)
      .then(setStats)
      .catch((e) => console.error('Failed to load manager stats:', e))
      .finally(() => setLoading(false));
  }, [currentUser?.department]);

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
      </Grid>
    </Container>
  );
};

export default ManagerDashboard;
