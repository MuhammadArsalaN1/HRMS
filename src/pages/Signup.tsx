import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Container,
  Box,
  Card,
  TextField,
  Button,
  Typography,
  Alert,
  CircularProgress,
  InputAdornment,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import {
  Email as EmailIcon,
  Lock as LockIcon,
  Person as PersonIcon,
  Phone as PhoneIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '@/firebase/config';
import { createEmployee, isCNICUnique } from '@/services/employeeService';
import { formatCNIC, isValidCNIC } from '@/utils/cnicFormatter';
import { DEPARTMENTS, EMPLOYMENT_TYPES, GENDERS, USER_ROLES } from '@/constants/departments';
import { useAuth } from '@/context/AuthContext';
import { User } from '@/types';

interface SignupFormData {
  fullName: string;
  fatherName: string;
  cnic: string;
  email: string;
  password: string;
  confirmPassword: string;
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

const Signup: React.FC = () => {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cnicFormatted, setCNICFormatted] = useState('');

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    watch,
    setValue,
  } = useForm<SignupFormData>({
    mode: 'onBlur',
    defaultValues: {
      employmentType: 'Permanent',
      gender: 'Male',
      role: 'Employee',
      department: 'Software Development',
      joiningDate: new Date().toISOString().split('T')[0],
    },
  });

  const password = watch('password');
  const cnicValue = watch('cnic');

  // Format CNIC automatically
  React.useEffect(() => {
    if (cnicValue) {
      const formatted = formatCNIC(cnicValue);
      setCNICFormatted(formatted);
      setValue('cnic', formatted);
    }
  }, [cnicValue, setValue]);

  const passwordStrength = (pwd: string) => {
    if (!pwd) return 0;
    let strength = 0;
    if (pwd.length >= 8) strength++;
    if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) strength++;
    if (/\d/.test(pwd)) strength++;
    if (/[^A-Za-z0-9]/.test(pwd)) strength++;
    return strength;
  };

  const strength = passwordStrength(password);

  const onSubmit = async (data: SignupFormData) => {
    try {
      setLoading(true);
      setError(null);

      // Validate CNIC format (client-side, no Firestore needed)
      if (!isValidCNIC(data.cnic)) {
        setError('CNIC must be exactly 13 digits (format: 12345-1234567-1)');
        return;
      }

      // Create Firebase auth user FIRST so the session is authenticated.
      // Firestore rules require auth, so uniqueness checks must run after this.
      // Firebase Auth also enforces email uniqueness natively (auth/email-already-in-use).
      const authResult = await createUserWithEmailAndPassword(auth, data.email, data.password);

      // Now authenticated — check CNIC uniqueness. If duplicate, roll back the auth user.
      const cnicUnique = await isCNICUnique(data.cnic);
      if (!cnicUnique) {
        await authResult.user.delete();
        setError('This CNIC is already registered in the system');
        return;
      }

      // Create employee document with all fields
      const employeeData: Partial<User> = {
        email: data.email,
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
      };

      await createEmployee(authResult.user.uid, employeeData);
      // Load the freshly-written profile into context so routing sees the real
      // role/approvalStatus (the auth listener ran before the doc existed).
      await refreshUser();
      navigate('/dashboard');
    } catch (err: any) {
      // Friendlier message for the most common Firebase Auth errors
      if (err.code === 'auth/email-already-in-use') {
        setError('This email is already registered. Please sign in instead.');
      } else if (err.code === 'auth/weak-password') {
        setError('Password is too weak. Use at least 6 characters.');
      } else {
        setError(err.message || 'Failed to create account');
      }
      console.error('Signup error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #E91E63 0%, #7C3AED 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 2,
        py: 4,
      }}
    >
      <Container maxWidth="md">
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 3,
          }}
        >
          {/* Logo Section */}
          <Box sx={{ textAlign: 'center', color: 'white' }}>
            <Typography
              variant="h3"
              sx={{
                fontWeight: 700,
                marginBottom: 1,
                textShadow: '0 2px 10px rgba(0,0,0,0.2)',
              }}
            >
              ITCORP
            </Typography>
            <Typography
              variant="h6"
              sx={{
                fontWeight: 300,
                opacity: 0.9,
                textShadow: '0 1px 5px rgba(0,0,0,0.2)',
              }}
            >
              Join Our Team
            </Typography>
          </Box>

          {/* Signup Card */}
          <Card
            sx={{
              width: '100%',
              borderRadius: '16px',
              boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
              overflow: 'hidden',
            }}
          >
            <Box sx={{ p: { xs: 3, sm: 4 } }}>
              {/* Header */}
              <Box sx={{ marginBottom: 4 }}>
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
                  Create Employee Account
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  Complete registration with all required information
                </Typography>
              </Box>

              {/* Error Alert */}
              {error && (
                <Alert severity="error" sx={{ marginBottom: 3 }}>
                  {error}
                </Alert>
              )}

              {/* Form */}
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
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <PersonIcon sx={{ color: '#E91E63', mr: 1 }} />
                          </InputAdornment>
                        ),
                      }}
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
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <PhoneIcon sx={{ color: '#E91E63', mr: 1 }} />
                          </InputAdornment>
                        ),
                      }}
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
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <EmailIcon sx={{ color: '#E91E63', mr: 1 }} />
                          </InputAdornment>
                        ),
                      }}
                    />
                  </Grid>

                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Password"
                      type="password"
                      {...register('password', {
                        required: 'Password is required',
                        minLength: {
                          value: 8,
                          message: 'Password must be at least 8 characters',
                        },
                      })}
                      error={!!errors.password}
                      helperText={errors.password?.message}
                      disabled={loading}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <LockIcon sx={{ color: '#E91E63', mr: 1 }} />
                          </InputAdornment>
                        ),
                      }}
                    />
                  </Grid>

                  {password && (
                    <Grid item xs={12}>
                      <Box sx={{ display: 'flex', gap: 0.5 }}>
                        {[0, 1, 2, 3].map((i) => (
                          <Box
                            key={i}
                            sx={{
                              height: 4,
                              flex: 1,
                              borderRadius: 2,
                              backgroundColor: i < strength ? '#4CAF50' : '#E0E0E0',
                              transition: 'background-color 0.3s',
                            }}
                          />
                        ))}
                      </Box>
                      <Typography variant="caption" color="textSecondary" sx={{ mt: 0.5, display: 'block' }}>
                        Password strength
                      </Typography>
                    </Grid>
                  )}

                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Confirm Password"
                      type="password"
                      {...register('confirmPassword', {
                        required: 'Please confirm your password',
                        validate: (value) => value === password || 'Passwords do not match',
                      })}
                      error={!!errors.confirmPassword}
                      helperText={errors.confirmPassword?.message}
                      disabled={loading}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <LockIcon sx={{ color: '#E91E63', mr: 1 }} />
                          </InputAdornment>
                        ),
                      }}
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

                {/* Terms & Conditions */}
                <Typography variant="caption" sx={{ display: 'block', marginBottom: 2, color: 'textSecondary' }}>
                  By signing up, you agree to our{' '}
                  <Link to="/terms" style={{ color: '#E91E63', textDecoration: 'none' }}>
                    Terms of Service
                  </Link>
                  {' '}and{' '}
                  <Link to="/privacy" style={{ color: '#E91E63', textDecoration: 'none' }}>
                    Privacy Policy
                  </Link>
                </Typography>

                {/* Submit Button */}
                <Button
                  fullWidth
                  variant="contained"
                  color="primary"
                  size="large"
                  type="submit"
                  disabled={loading}
                  sx={{
                    py: 1.5,
                    fontSize: '1rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                  }}
                >
                  {loading ? (
                    <>
                      <CircularProgress size={24} sx={{ mr: 1 }} />
                      Creating Account...
                    </>
                  ) : (
                    'Create Account'
                  )}
                </Button>

                {/* Login Link */}
                <Box sx={{ textAlign: 'center', marginTop: 3 }}>
                  <Typography variant="body2" color="textSecondary">
                    Already have an account?{' '}
                    <Link
                      to="/login"
                      style={{
                        color: '#E91E63',
                        textDecoration: 'none',
                        fontWeight: 700,
                      }}
                    >
                      Sign In
                    </Link>
                  </Typography>
                </Box>
              </Box>
            </Box>
          </Card>

          {/* Footer */}
          <Typography variant="caption" sx={{ color: 'white', opacity: 0.7 }}>
            © 2024 ITCORP Inc. All rights reserved.
          </Typography>
        </Box>
      </Container>
    </Box>
  );
};

export default Signup;
