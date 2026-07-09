import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Card,
  TextField,
  Button,
  Typography,
  Grid,
  Alert,
  CircularProgress,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
} from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { createEmployeeAccount } from '@/services/adminUserService';
import { formatCNIC, isValidCNIC } from '@/utils/cnicFormatter';
import { DEPARTMENTS, EMPLOYMENT_TYPES, GENDERS, USER_ROLES } from '@/constants/departments';

interface RegistrationFormData {
  fullName: string;
  fatherName: string;
  cnic: string;
  email: string;
  password: string;
  phone: string;
  gender: string;
  dateOfBirth: string;
  department: string;
  role: string;
  joiningDate: string;
  emergencyContact: string;
  emergencyPhone: string;
  employmentType: string;
}

const EmployeeRegistration: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [cnicFormatted, setCNICFormatted] = useState('');

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    watch,
    setValue,
    reset,
  } = useForm<RegistrationFormData>({
    mode: 'onBlur',
    defaultValues: {
      employmentType: 'Permanent',
      gender: 'Male',
      role: 'Employee',
      department: 'Software Development',
      joiningDate: new Date().toISOString().split('T')[0],
    },
  });

  const cnicValue = watch('cnic');

  // Format CNIC automatically
  React.useEffect(() => {
    if (cnicValue) {
      const formatted = formatCNIC(cnicValue);
      setCNICFormatted(formatted);
      setValue('cnic', formatted);
    }
  }, [cnicValue, setValue]);

  const onSubmit = async (data: RegistrationFormData) => {
    try {
      setLoading(true);
      setError(null);
      setSuccess(null);

      // Validate CNIC format (client-side)
      if (!isValidCNIC(data.cnic)) {
        setError('CNIC must be exactly 13 digits (format: 12345-1234567-1)');
        return;
      }

      // Create the employee's auth account + profile without signing the admin
      // out (handled by the secondary Firebase app in adminUserService).
      const employee = await createEmployeeAccount({
        email: data.email,
        password: data.password,
        fullName: data.fullName,
        fatherName: data.fatherName,
        cnic: data.cnic,
        phone: data.phone,
        gender: data.gender as any,
        dateOfBirth: data.dateOfBirth,
        department: data.department,
        role: data.role as any,
        joiningDate: data.joiningDate,
        emergencyContact: data.emergencyContact,
        emergencyPhone: data.emergencyPhone,
        employmentType: data.employmentType as any,
      });

      setSuccess(`Employee registered successfully! Employee ID: ${employee.employeeId}`);
      reset();
      setCNICFormatted('');
    } catch (err: any) {
      if (err.code === 'auth/email-already-in-use') {
        setError('This email is already registered in the system');
      } else if (err.code === 'auth/weak-password') {
        setError('Password is too weak. Use at least 6 characters.');
      } else {
        setError(err.message || 'Failed to register employee');
      }
      console.error('Registration error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Box sx={{ mb: 4 }}>
        <Typography
          variant="h4"
          sx={{
            fontWeight: 700,
            marginBottom: 1,
            background: 'linear-gradient(135deg, #E91E63 0%, #7C3AED 100%)',
            backgroundClip: 'text',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          Employee Registration
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Register a new employee in the system
        </Typography>
      </Box>

      <Card sx={{ p: 4, boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
        {error && (
          <Alert severity="error" sx={{ marginBottom: 3 }}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ marginBottom: 3 }}>
            {success}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate>
          {/* Personal Information Section */}
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 600, color: '#E91E63' }}>
            Personal Information
          </Typography>

          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Full Name"
                placeholder="John Doe"
                {...register('fullName', {
                  required: 'Full name is required',
                  minLength: { value: 2, message: 'Full name must be at least 2 characters' },
                })}
                error={!!errors.fullName}
                helperText={errors.fullName?.message}
                disabled={loading}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Father Name"
                placeholder="Father Name"
                {...register('fatherName', {
                  required: 'Father name is required',
                })}
                error={!!errors.fatherName}
                helperText={errors.fatherName?.message}
                disabled={loading}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="CNIC"
                placeholder="12345-1234567-1"
                value={cnicFormatted}
                {...register('cnic', {
                  required: 'CNIC is required',
                  validate: (value) => {
                    if (!isValidCNIC(value)) {
                      return 'CNIC must be 13 digits (format: 12345-1234567-1)';
                    }
                    return true;
                  },
                })}
                error={!!errors.cnic}
                helperText={errors.cnic?.message || 'Format: 12345-1234567-1 (automatically formatted)'}
                disabled={loading}
                onChange={(e) => {
                  const formatted = formatCNIC(e.target.value);
                  setCNICFormatted(formatted);
                }}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <Controller
                name="gender"
                control={control}
                rules={{ required: 'Gender is required' }}
                render={({ field }) => (
                  <FormControl fullWidth error={!!errors.gender}>
                    <InputLabel>Gender</InputLabel>
                    <Select {...field} label="Gender" disabled={loading}>
                      {GENDERS.map((gender) => (
                        <MenuItem key={gender} value={gender}>
                          {gender}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Date of Birth"
                type="date"
                InputLabelProps={{ shrink: true }}
                {...register('dateOfBirth', {
                  required: 'Date of birth is required',
                })}
                error={!!errors.dateOfBirth}
                helperText={errors.dateOfBirth?.message}
                disabled={loading}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Phone Number"
                placeholder="+92-300-1234567"
                {...register('phone', {
                  required: 'Phone number is required',
                  pattern: {
                    value: /^[\d\s\-+()]+$/,
                    message: 'Invalid phone number format',
                  },
                })}
                error={!!errors.phone}
                helperText={errors.phone?.message}
                disabled={loading}
              />
            </Grid>
          </Grid>

          {/* Employment Information Section */}
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 600, color: '#E91E63' }}>
            Employment Information
          </Typography>

          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Email Address"
                type="email"
                placeholder="employee@company.com"
                {...register('email', {
                  required: 'Email is required',
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: 'Invalid email format',
                  },
                })}
                error={!!errors.email}
                helperText={errors.email?.message}
                disabled={loading}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Password"
                type="password"
                {...register('password', {
                  required: 'Password is required',
                  minLength: { value: 8, message: 'Password must be at least 8 characters' },
                })}
                error={!!errors.password}
                helperText={errors.password?.message}
                disabled={loading}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <Controller
                name="department"
                control={control}
                rules={{ required: 'Department is required' }}
                render={({ field }) => (
                  <FormControl fullWidth error={!!errors.department}>
                    <InputLabel>Department</InputLabel>
                    <Select {...field} label="Department" disabled={loading}>
                      {DEPARTMENTS.map((dept) => (
                        <MenuItem key={dept} value={dept}>
                          {dept}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <Controller
                name="role"
                control={control}
                rules={{ required: 'Role is required' }}
                render={({ field }) => (
                  <FormControl fullWidth error={!!errors.role}>
                    <InputLabel>Role</InputLabel>
                    <Select {...field} label="Role" disabled={loading}>
                      {USER_ROLES.map((role) => (
                        <MenuItem key={role} value={role}>
                          {role}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Joining Date"
                type="date"
                InputLabelProps={{ shrink: true }}
                {...register('joiningDate', {
                  required: 'Joining date is required',
                })}
                error={!!errors.joiningDate}
                helperText={errors.joiningDate?.message}
                disabled={loading}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <Controller
                name="employmentType"
                control={control}
                rules={{ required: 'Employment type is required' }}
                render={({ field }) => (
                  <FormControl fullWidth error={!!errors.employmentType}>
                    <InputLabel>Employment Type</InputLabel>
                    <Select {...field} label="Employment Type" disabled={loading}>
                      {EMPLOYMENT_TYPES.map((type) => (
                        <MenuItem key={type} value={type}>
                          {type}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              />
            </Grid>
          </Grid>

          {/* Emergency Contact Section */}
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 600, color: '#E91E63' }}>
            Emergency Contact
          </Typography>

          <Grid container spacing={2} sx={{ mb: 4 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Emergency Contact Name"
                placeholder="Contact Name"
                {...register('emergencyContact', {
                  required: 'Emergency contact name is required',
                })}
                error={!!errors.emergencyContact}
                helperText={errors.emergencyContact?.message}
                disabled={loading}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Emergency Contact Phone"
                placeholder="+92-300-1234567"
                {...register('emergencyPhone', {
                  required: 'Emergency contact phone is required',
                  pattern: {
                    value: /^[\d\s\-+()]+$/,
                    message: 'Invalid phone number format',
                  },
                })}
                error={!!errors.emergencyPhone}
                helperText={errors.emergencyPhone?.message}
                disabled={loading}
              />
            </Grid>
          </Grid>

          {/* Submit Buttons */}
          <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
            <Button
              variant="outlined"
              onClick={() => navigate('/dashboard')}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              color="primary"
              type="submit"
              disabled={loading}
              sx={{
                minWidth: 150,
              }}
            >
              {loading ? (
                <>
                  <CircularProgress size={20} sx={{ mr: 1 }} />
                  Registering...
                </>
              ) : (
                'Register Employee'
              )}
            </Button>
          </Box>
        </Box>
      </Card>
    </Container>
  );
};

export default EmployeeRegistration;
