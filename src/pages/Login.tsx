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
  IconButton,
} from '@mui/material';
import { Visibility, VisibilityOff, Email as EmailIcon, Lock as LockIcon } from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import { useForm } from 'react-hook-form';
import { LoginFormData } from '@/types';

const Login: React.FC = () => {
  const navigate = useNavigate();
  const { login, error: authError } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>();

  const onSubmit = async (data: LoginFormData) => {
    try {
      setLoading(true);
      await login(data.email, data.password);
      navigate('/dashboard');
    } catch (error) {
      console.error('Login error:', error);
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
      }}
    >
      <Container maxWidth="sm">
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
              Enterprise HRMS
            </Typography>
          </Box>

          {/* Login Card */}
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
                  Welcome Back
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  Sign in to your account to continue
                </Typography>
              </Box>

              {/* Error Alert */}
              {authError && (
                <Alert severity="error" sx={{ marginBottom: 2 }}>
                  {authError}
                </Alert>
              )}

              {/* Form */}
              <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate>
                {/* Email Field */}
                <TextField
                  fullWidth
                  label="Email Address"
                  type="email"
                  placeholder="you@example.com"
                  margin="normal"
                  variant="outlined"
                  {...register('email', {
                    required: 'Email is required',
                    pattern: {
                      value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                      message: 'Invalid email address',
                    },
                  })}
                  error={!!errors.email}
                  helperText={errors.email?.message}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <EmailIcon sx={{ color: '#E91E63', marginRight: 1 }} />
                      </InputAdornment>
                    ),
                  }}
                  disabled={loading}
                />

                {/* Password Field */}
                <TextField
                  fullWidth
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  margin="normal"
                  variant="outlined"
                  {...register('password', {
                    required: 'Password is required',
                    minLength: {
                      value: 6,
                      message: 'Password must be at least 6 characters',
                    },
                  })}
                  error={!!errors.password}
                  helperText={errors.password?.message}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <LockIcon sx={{ color: '#E91E63', marginRight: 1 }} />
                      </InputAdornment>
                    ),
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          onClick={() => setShowPassword(!showPassword)}
                          edge="end"
                          disabled={loading}
                        >
                          {showPassword ? <VisibilityOff /> : <Visibility />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  }}
                  disabled={loading}
                />

                {/* Remember & Forgot Password */}
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    marginTop: 1,
                    marginBottom: 3,
                  }}
                >
                  <Link
                    to="/forgot-password"
                    style={{
                      textDecoration: 'none',
                      color: '#E91E63',
                      fontSize: '0.875rem',
                      fontWeight: 600,
                      transition: 'opacity 0.3s',
                    }}
                  >
                    Forgot Password?
                  </Link>
                </Box>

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
                    position: 'relative',
                  }}
                >
                  {loading ? (
                    <>
                      <CircularProgress size={24} sx={{ mr: 1 }} />
                      Signing in...
                    </>
                  ) : (
                    'Sign In'
                  )}
                </Button>

                {/* Signup Link */}
                <Box sx={{ textAlign: 'center', marginTop: 3 }}>
                  <Typography variant="body2" color="textSecondary">
                    Don't have an account?{' '}
                    <Link
                      to="/signup"
                      style={{
                        color: '#E91E63',
                        textDecoration: 'none',
                        fontWeight: 700,
                      }}
                    >
                      Sign Up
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

export default Login;
