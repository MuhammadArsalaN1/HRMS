import React, { useState } from 'react';
import {
  Container,
  Box,
  Card,
  Button,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Alert,
  CircularProgress,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from '@mui/material';
import { Visibility, VisibilityOff, FileCopy as FileCopyIcon } from '@mui/icons-material';
import { createEmployeeAccount } from '@/services/adminUserService';

interface DemoUser {
  fullName: string;
  fatherName: string;
  cnic: string;
  email: string;
  password: string;
  phone: string;
  gender: 'Male' | 'Female' | 'Other';
  dateOfBirth: string;
  department: string;
  role: 'Admin' | 'Manager' | 'Team Lead' | 'Employee';
  joiningDate: string;
  emergencyContact: string;
  emergencyPhone: string;
  employmentType: 'Permanent' | 'Contract' | 'Intern';
}

interface CreatedUser {
  name: string;
  email: string;
  password: string;
  employeeId: string;
  role: string;
  department: string;
  showPassword: boolean;
}

const demoUsersData: DemoUser[] = [
  {
    fullName: 'Muhammad Ali',
    fatherName: 'Ahmad Ali',
    cnic: '4210112345671',
    email: 'ali@itcorp.com',
    password: 'Employee@123',
    phone: '+92-300-1234567',
    gender: 'Male',
    dateOfBirth: '1995-05-15',
    department: 'Software Development',
    role: 'Employee',
    joiningDate: '2024-01-15',
    emergencyContact: 'Fatima Ali',
    emergencyPhone: '+92-321-9876543',
    employmentType: 'Permanent',
  },
  {
    fullName: 'Ayesha Khan',
    fatherName: 'Khan Muhammad',
    cnic: '4210187654321',
    email: 'ayesha@itcorp.com',
    password: 'Employee@456',
    phone: '+92-300-2345678',
    gender: 'Female',
    dateOfBirth: '1993-08-22',
    department: 'Web Development',
    role: 'Employee',
    joiningDate: '2024-02-20',
    emergencyContact: 'Sarah Khan',
    emergencyPhone: '+92-321-8765432',
    employmentType: 'Permanent',
  },
  {
    fullName: 'Hassan Raza',
    fatherName: 'Raza Muhammad',
    cnic: '4210145678901',
    email: 'hassan@itcorp.com',
    password: 'TeamLead@789',
    phone: '+92-300-3456789',
    gender: 'Male',
    dateOfBirth: '1990-03-10',
    department: 'Mobile Development',
    role: 'Team Lead',
    joiningDate: '2023-06-01',
    emergencyContact: 'Amina Raza',
    emergencyPhone: '+92-321-7654321',
    employmentType: 'Permanent',
  },
  {
    fullName: 'Zainab Ahmed',
    fatherName: 'Ahmed Hassan',
    cnic: '4210156789012',
    email: 'admin@itcorp.com',
    password: 'Admin@2024',
    phone: '+92-300-4567890',
    gender: 'Female',
    dateOfBirth: '1988-12-05',
    department: 'HR',
    role: 'Admin',
    joiningDate: '2022-01-01',
    emergencyContact: 'Hasan Ahmed',
    emergencyPhone: '+92-321-6543210',
    employmentType: 'Permanent',
  },
];

const DemoUsers: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [createdUsers, setCreatedUsers] = useState<CreatedUser[]>([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedUser, setSelectedUser] = useState<CreatedUser | null>(null);

  const handleCreateDemoUsers = async () => {
    try {
      setLoading(true);
      setError(null);
      setCreatedUsers([]);

      const created: CreatedUser[] = [];

      for (const demoUser of demoUsersData) {
        try {
          // Create auth account + employee profile without disturbing the
          // current admin session (secondary Firebase app under the hood).
          const employee = await createEmployeeAccount({
            email: demoUser.email,
            password: demoUser.password,
            fullName: demoUser.fullName,
            fatherName: demoUser.fatherName,
            cnic: demoUser.cnic,
            phone: demoUser.phone,
            gender: demoUser.gender,
            dateOfBirth: demoUser.dateOfBirth,
            department: demoUser.department,
            role: demoUser.role,
            joiningDate: demoUser.joiningDate,
            emergencyContact: demoUser.emergencyContact,
            emergencyPhone: demoUser.emergencyPhone,
            employmentType: demoUser.employmentType,
            // Seed/test accounts are usable immediately (skip approval queue)
            approvalStatus: 'approved',
          });

          created.push({
            name: demoUser.fullName,
            email: demoUser.email,
            password: demoUser.password,
            employeeId: employee.employeeId,
            role: demoUser.role,
            department: demoUser.department,
            showPassword: false,
          });
        } catch (err: any) {
          console.error(`Error creating user ${demoUser.email}:`, err);
          if (err.code === 'auth/email-already-in-use') {
            setError(`${demoUser.email} already exists. Skipping...`);
          }
        }
      }

      if (created.length > 0) {
        setCreatedUsers(created);
        setSuccess(true);
      } else {
        setError('Failed to create any demo users. Some may already exist.');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to create demo users');
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const togglePasswordVisibility = (index: number) => {
    const updated = [...createdUsers];
    updated[index].showPassword = !updated[index].showPassword;
    setCreatedUsers(updated);
  };

  const copyToClipboard = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    alert(`${type} copied to clipboard!`);
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
          Demo Users Generator
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Create 4 pre-configured dummy users for testing (2 Employees, 1 Team Lead, 1 Admin)
        </Typography>
      </Box>

      {/* Alerts */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 2 }}>
          ✅ Demo users created successfully! See their credentials below.
        </Alert>
      )}

      {/* Create Button */}
      <Card sx={{ p: 3, mb: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
              Create Demo Users
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Click the button below to create 4 dummy users with all required fields
            </Typography>
          </Box>
          <Button
            variant="contained"
            color="primary"
            onClick={handleCreateDemoUsers}
            disabled={loading}
            size="large"
          >
            {loading ? (
              <>
                <CircularProgress size={20} sx={{ mr: 1 }} />
                Creating Users...
              </>
            ) : (
              'Generate Demo Users'
            )}
          </Button>
        </Box>
      </Card>

      {/* Created Users Table */}
      {createdUsers.length > 0 && (
        <Card>
          <TableContainer>
            <Table>
              <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Employee ID</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Email</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Password</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Role</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Department</TableCell>
                  <TableCell sx={{ fontWeight: 700, textAlign: 'center' }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {createdUsers.map((user, index) => (
                  <TableRow key={index} sx={{ '&:hover': { backgroundColor: '#f9f9f9' } }}>
                    <TableCell sx={{ fontWeight: 600 }}>{user.name}</TableCell>
                    <TableCell>
                      <Typography
                        variant="body2"
                        sx={{
                          backgroundColor: '#E91E6320',
                          padding: '4px 8px',
                          borderRadius: '4px',
                          fontWeight: 600,
                          color: '#E91E63',
                        }}
                      >
                        {user.employeeId}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2">{user.email}</Typography>
                        <IconButton
                          size="small"
                          onClick={() => copyToClipboard(user.email, 'Email')}
                        >
                          <FileCopyIcon fontSize="small" />
                        </IconButton>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography
                          variant="body2"
                          sx={{
                            fontFamily: 'monospace',
                            backgroundColor: '#f0f0f0',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            letterSpacing: user.showPassword ? '0.05em' : '-0.3em',
                          }}
                        >
                          {user.showPassword ? user.password : '••••••••••'}
                        </Typography>
                        <IconButton
                          size="small"
                          onClick={() => togglePasswordVisibility(index)}
                        >
                          {user.showPassword ? (
                            <VisibilityOff fontSize="small" />
                          ) : (
                            <Visibility fontSize="small" />
                          )}
                        </IconButton>
                        <IconButton
                          size="small"
                          onClick={() => copyToClipboard(user.password, 'Password')}
                        >
                          <FileCopyIcon fontSize="small" />
                        </IconButton>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Typography
                        variant="body2"
                        sx={{
                          backgroundColor:
                            user.role === 'Admin'
                              ? '#F4433620'
                              : user.role === 'Team Lead'
                                ? '#2196F320'
                                : '#4CAF5020',
                          color:
                            user.role === 'Admin'
                              ? '#F44336'
                              : user.role === 'Team Lead'
                                ? '#2196F3'
                                : '#4CAF50',
                          padding: '4px 8px',
                          borderRadius: '4px',
                          fontWeight: 600,
                          textAlign: 'center',
                        }}
                      >
                        {user.role}
                      </Typography>
                    </TableCell>
                    <TableCell>{user.department}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => {
                          setSelectedUser(user);
                          setOpenDialog(true);
                        }}
                      >
                        Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}

      {/* User Details Dialog */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>User Details</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          {selectedUser && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TextField
                fullWidth
                label="Name"
                value={selectedUser.name}
                InputProps={{ readOnly: true }}
                variant="outlined"
              />
              <TextField
                fullWidth
                label="Employee ID"
                value={selectedUser.employeeId}
                InputProps={{ readOnly: true }}
                variant="outlined"
              />
              <TextField
                fullWidth
                label="Email"
                value={selectedUser.email}
                InputProps={{ readOnly: true }}
                variant="outlined"
              />
              <TextField
                fullWidth
                label="Password"
                value={selectedUser.password}
                type={selectedUser.showPassword ? 'text' : 'password'}
                InputProps={{ readOnly: true }}
                variant="outlined"
              />
              <TextField
                fullWidth
                label="Role"
                value={selectedUser.role}
                InputProps={{ readOnly: true }}
                variant="outlined"
              />
              <TextField
                fullWidth
                label="Department"
                value={selectedUser.department}
                InputProps={{ readOnly: true }}
                variant="outlined"
              />
              <Typography variant="caption" color="textSecondary" sx={{ mt: 2 }}>
                💡 Tip: Use these credentials to login and test the application
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Instructions Card */}
      <Card sx={{ mt: 4, p: 3, backgroundColor: '#E91E6310', border: '2px solid #E91E63' }}>
        <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
          📋 Demo Users Information
        </Typography>
        <Typography variant="body2" sx={{ mb: 2 }}>
          Click "Generate Demo Users" to create these 4 demo accounts:
        </Typography>
        <Box sx={{ ml: 2 }}>
          <Typography variant="body2" sx={{ mb: 1 }}>
            <strong>👤 Employee 1:</strong> Muhammad Ali (ali@itcorp.com) - Software Development
          </Typography>
          <Typography variant="body2" sx={{ mb: 1 }}>
            <strong>👤 Employee 2:</strong> Ayesha Khan (ayesha@itcorp.com) - Web Development
          </Typography>
          <Typography variant="body2" sx={{ mb: 1 }}>
            <strong>👨‍💼 Team Lead:</strong> Hassan Raza (hassan@itcorp.com) - Mobile Development
          </Typography>
          <Typography variant="body2">
            <strong>👑 Admin:</strong> Zainab Ahmed (admin@itcorp.com) - HR Department
          </Typography>
        </Box>
        <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 2 }}>
          ℹ️ All users will have complete profiles with CNIC, emergency contacts, and auto-generated employee IDs
        </Typography>
      </Card>
    </Container>
  );
};

export default DemoUsers;
