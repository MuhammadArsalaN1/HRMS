import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Card, Typography, Button, Chip } from '@mui/material';
import { HourglassTop as HourglassIcon, Block as BlockIcon, Logout as LogoutIcon } from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import { MAIN_ADMIN_EMAIL } from '@/constants/config';

const PendingApproval: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, logout } = useAuth();

  const rejected = currentUser?.approvalStatus === 'rejected';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #E91E63 0%, #7C3AED 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 2,
      }}
    >
      <Card sx={{ maxWidth: 480, width: '100%', p: 4, textAlign: 'center' }}>
        <Box
          sx={{
            width: 80,
            height: 80,
            borderRadius: '50%',
            mx: 'auto',
            mb: 3,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: rejected ? '#F4433618' : '#FFA72618',
            color: rejected ? '#F44336' : '#FFA726',
          }}
        >
          {rejected ? <BlockIcon sx={{ fontSize: 44 }} /> : <HourglassIcon sx={{ fontSize: 44 }} />}
        </Box>

        <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
          {rejected ? 'Account Not Approved' : 'Awaiting Approval'}
        </Typography>

        <Chip
          label={currentUser?.role || 'Employee'}
          size="small"
          sx={{ mb: 2, bgcolor: '#7C3AED20', color: '#7C3AED', fontWeight: 600 }}
        />

        {rejected ? (
          <Typography variant="body1" color="textSecondary" sx={{ mb: 3 }}>
            Your request for a <strong>{currentUser?.role}</strong> account was not approved. Please
            contact the administrator if you believe this is a mistake.
          </Typography>
        ) : (
          <Typography variant="body1" color="textSecondary" sx={{ mb: 3 }}>
            Your <strong>{currentUser?.role}</strong> account has been created and is pending approval
            from the administrator. You'll get full access once{' '}
            <strong>{MAIN_ADMIN_EMAIL}</strong> approves your request.
          </Typography>
        )}

        {currentUser?.employeeId && (
          <Typography variant="body2" sx={{ mb: 3 }}>
            Your Employee ID:{' '}
            <strong style={{ color: '#E91E63' }}>{currentUser.employeeId}</strong>
          </Typography>
        )}

        <Button variant="outlined" color="error" startIcon={<LogoutIcon />} onClick={handleLogout} fullWidth>
          Logout
        </Button>
      </Card>
    </Box>
  );
};

export default PendingApproval;
