import React, { useEffect, useState } from 'react';
import { Container, Box, Grid, Card, Typography, Button, Chip, CircularProgress } from '@mui/material';
import {
  TodayOutlined as TodayIcon,
  Person as PersonIcon,
  AccessTime as AccessTimeIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { getTodayAttendance, computeWorkedHours, formatHours } from '@/services/attendanceService';
import LatestSalarySlipWidget from '@/components/LatestSalarySlipWidget';
import { AttendanceRecord } from '@/types';

const fmtTime = (iso?: string) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';

const statusColor: Record<string, string> = {
  Present: '#4CAF50',
  Late: '#FFA726',
  Absent: '#F44336',
  'Half Day': '#2196F3',
};

const EmployeeDashboard: React.FC = () => {
  const { currentUser, firebaseUser } = useAuth();
  const navigate = useNavigate();
  const [today, setToday] = useState<AttendanceRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser?.uid) return;
    getTodayAttendance(firebaseUser.uid)
      .then(setToday)
      .catch((e) => console.error('Failed to load attendance:', e))
      .finally(() => setLoading(false));
  }, [firebaseUser?.uid]);

  const StatBox: React.FC<{ label: string; value: React.ReactNode; color: string }> = ({ label, value, color }) => (
    <Card sx={{ p: 3, textAlign: 'center', background: `linear-gradient(135deg, ${color}20 0%, ${color}10 100%)`, border: `2px solid ${color}30` }}>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
        {label}
      </Typography>
      <Typography variant="h5" sx={{ fontWeight: 700, color }}>
        {value}
      </Typography>
    </Card>
  );

  const statusValue = loading ? (
    <CircularProgress size={20} />
  ) : today?.status ? (
    <Chip label={today.status} sx={{ bgcolor: `${statusColor[today.status]}20`, color: statusColor[today.status], fontWeight: 700 }} />
  ) : (
    'Not clocked in'
  );

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
          Welcome, {currentUser?.fullName}!
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Employee ID: {currentUser?.employeeId} • Department: {currentUser?.department}
        </Typography>
      </Box>

      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatBox label="Today's Status" value={statusValue} color="#4CAF50" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatBox label="Clock In" value={loading ? <CircularProgress size={20} /> : fmtTime(today?.clockIn)} color="#2196F3" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatBox label="Worked Hours" value={loading ? <CircularProgress size={20} /> : formatHours(computeWorkedHours(today))} color="#E91E63" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatBox label="Shift" value={loading ? <CircularProgress size={20} /> : today?.shift || '—'} color="#FF9800" />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card sx={{ p: 4 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
              <TodayIcon sx={{ mr: 2, color: '#E91E63', fontSize: 28 }} />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                Attendance
              </Typography>
            </Box>
            <Box sx={{ mb: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="body2">Clock In</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{fmtTime(today?.clockIn)}</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2">Clock Out</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{fmtTime(today?.clockOut)}</Typography>
              </Box>
            </Box>
            <Button variant="contained" color="primary" fullWidth startIcon={<AccessTimeIcon />} onClick={() => navigate('/attendance')}>
              {today?.clockIn ? 'Manage Attendance' : 'Clock In Now'}
            </Button>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ p: 4 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
              <PersonIcon sx={{ mr: 2, color: '#7C3AED', fontSize: 28 }} />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                Quick Links
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Button variant="outlined" fullWidth onClick={() => navigate('/attendance')}>
                Attendance History
              </Button>
              <Button variant="outlined" fullWidth onClick={() => navigate('/profile')}>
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

export default EmployeeDashboard;
