import React from 'react';
import { Container, Box, Card, Typography, Grid, Avatar, Chip, Divider, Button } from '@mui/material';
import {
  Badge as BadgeIcon,
  Business as BusinessIcon,
  Email as EmailIcon,
  Phone as PhoneIcon,
  Cake as CakeIcon,
  Wc as GenderIcon,
  CreditCard as CnicIcon,
  CalendarMonth as CalendarIcon,
  WorkOutline as WorkIcon,
  ContactEmergency as EmergencyIcon,
  Person as PersonIcon,
  Logout as LogoutIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { formatCNIC } from '@/utils/cnicFormatter';

const getInitials = (name?: string): string => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase();
};

const InfoRow: React.FC<{ icon: React.ReactNode; label: string; value?: string | null }> = ({
  icon,
  label,
  value,
}) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 1.5 }}>
    <Box
      sx={{
        width: 40,
        height: 40,
        borderRadius: 2,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: '#E91E6312',
        color: '#E91E63',
        flexShrink: 0,
      }}
    >
      {icon}
    </Box>
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="textSecondary" sx={{ display: 'block' }}>
        {label}
      </Typography>
      <Typography variant="body1" sx={{ fontWeight: 600 }} noWrap>
        {value || '—'}
      </Typography>
    </Box>
  </Box>
);

const Profile: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, firebaseUser, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const name = currentUser?.fullName || firebaseUser?.email || 'User';

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 3 }}>
        My Profile
      </Typography>

      <Grid container spacing={3}>
        {/* Left: Identity card */}
        <Grid item xs={12} md={4}>
          <Card sx={{ p: 4, textAlign: 'center', position: 'relative', overflow: 'visible' }}>
            <Box
              sx={{
                height: 90,
                mx: -4,
                mt: -4,
                mb: 6,
                borderRadius: '12px 12px 0 0',
                background: 'linear-gradient(135deg, #E91E63 0%, #7C3AED 100%)',
              }}
            />
            <Avatar
              sx={{
                width: 96,
                height: 96,
                bgcolor: '#E91E63',
                fontSize: '2rem',
                fontWeight: 700,
                border: '4px solid white',
                position: 'absolute',
                top: 42,
                left: '50%',
                transform: 'translateX(-50%)',
              }}
            >
              {getInitials(name)}
            </Avatar>

            <Typography variant="h6" sx={{ fontWeight: 700, mt: 1 }}>
              {name}
            </Typography>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
              {currentUser?.designation || currentUser?.role || 'Employee'}
            </Typography>

            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', flexWrap: 'wrap', mb: 2 }}>
              <Chip
                label={currentUser?.role || 'Employee'}
                size="small"
                sx={{ bgcolor: '#7C3AED20', color: '#7C3AED', fontWeight: 600 }}
              />
              <Chip
                label={currentUser?.status || 'Active'}
                size="small"
                sx={{ bgcolor: '#4CAF5020', color: '#4CAF50', fontWeight: 600 }}
              />
            </Box>

            <Divider sx={{ my: 2 }} />

            <Box sx={{ textAlign: 'left' }}>
              <Typography variant="caption" color="textSecondary">
                Employee ID
              </Typography>
              <Typography variant="h6" sx={{ fontWeight: 700, color: '#E91E63', mb: 1 }}>
                {currentUser?.employeeId || '—'}
              </Typography>
              <Typography variant="caption" color="textSecondary">
                Department
              </Typography>
              <Typography variant="body1" sx={{ fontWeight: 600 }}>
                {currentUser?.department || '—'}
              </Typography>
            </Box>

            <Button
              fullWidth
              variant="outlined"
              color="error"
              startIcon={<LogoutIcon />}
              onClick={handleLogout}
              sx={{ mt: 3 }}
            >
              Logout
            </Button>
          </Card>
        </Grid>

        {/* Right: Details */}
        <Grid item xs={12} md={8}>
          {/* Employment */}
          <Card sx={{ p: 3, mb: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, color: '#E91E63', mb: 1 }}>
              Employment Information
            </Typography>
            <Divider sx={{ mb: 1 }} />
            <Grid container spacing={1}>
              <Grid item xs={12} sm={6}>
                <InfoRow icon={<BadgeIcon />} label="Employee ID" value={currentUser?.employeeId} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <InfoRow icon={<BusinessIcon />} label="Department" value={currentUser?.department} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <InfoRow icon={<PersonIcon />} label="Role" value={currentUser?.role} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <InfoRow icon={<WorkIcon />} label="Employment Type" value={currentUser?.employmentType} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <InfoRow icon={<CalendarIcon />} label="Joining Date" value={currentUser?.joiningDate} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <InfoRow icon={<WorkIcon />} label="Status" value={currentUser?.status} />
              </Grid>
            </Grid>
          </Card>

          {/* Personal */}
          <Card sx={{ p: 3, mb: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, color: '#E91E63', mb: 1 }}>
              Personal Information
            </Typography>
            <Divider sx={{ mb: 1 }} />
            <Grid container spacing={1}>
              <Grid item xs={12} sm={6}>
                <InfoRow icon={<PersonIcon />} label="Full Name" value={currentUser?.fullName} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <InfoRow icon={<PersonIcon />} label="Father Name" value={currentUser?.fatherName} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <InfoRow
                  icon={<CnicIcon />}
                  label="CNIC"
                  value={currentUser?.cnic ? formatCNIC(currentUser.cnic) : ''}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <InfoRow icon={<GenderIcon />} label="Gender" value={currentUser?.gender} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <InfoRow icon={<CakeIcon />} label="Date of Birth" value={currentUser?.dateOfBirth} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <InfoRow icon={<EmailIcon />} label="Email" value={currentUser?.email} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <InfoRow icon={<PhoneIcon />} label="Phone" value={currentUser?.phone} />
              </Grid>
            </Grid>
          </Card>

          {/* Emergency */}
          <Card sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, color: '#E91E63', mb: 1 }}>
              Emergency Contact
            </Typography>
            <Divider sx={{ mb: 1 }} />
            <Grid container spacing={1}>
              <Grid item xs={12} sm={6}>
                <InfoRow icon={<EmergencyIcon />} label="Contact Name" value={currentUser?.emergencyContact} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <InfoRow icon={<PhoneIcon />} label="Contact Phone" value={currentUser?.emergencyPhone} />
              </Grid>
            </Grid>
          </Card>
        </Grid>
      </Grid>
    </Container>
  );
};

export default Profile;
