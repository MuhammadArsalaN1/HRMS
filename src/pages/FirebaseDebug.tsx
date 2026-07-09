import React, { useEffect, useState } from 'react';
import { Container, Box, Card, Typography, Alert, Button, TextField, CircularProgress } from '@mui/material';
import { auth } from '@/firebase/config';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';

const FirebaseDebug: React.FC = () => {
  const [status, setStatus] = useState<string>('Checking Firebase...');
  const [error, setError] = useState<string | null>(null);
  const [testEmail, setTestEmail] = useState('test@example.com');
  const [testPassword, setTestPassword] = useState('Test@12345');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Check if Firebase is initialized
    if (auth) {
      const config = auth.app.options;
      setStatus('✅ Firebase initialized successfully');
      console.log('Firebase Config:', config);
    } else {
      setError('❌ Firebase not initialized');
      setStatus('Error: Firebase not initialized');
    }
  }, []);

  const testSignup = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log('Attempting signup with:', testEmail);

      const result = await createUserWithEmailAndPassword(auth, testEmail, testPassword);
      setStatus(`✅ Signup successful! UID: ${result.user.uid}`);
      console.log('User created:', result.user);
    } catch (err: any) {
      const errorMessage = err.message || err.code;
      setError(`❌ Signup failed: ${errorMessage}`);
      console.error('Signup error:', err);
    } finally {
      setLoading(false);
    }
  };

  const testLogin = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log('Attempting login with:', testEmail);

      const result = await signInWithEmailAndPassword(auth, testEmail, testPassword);
      setStatus(`✅ Login successful! UID: ${result.user.uid}`);
      console.log('User logged in:', result.user);
    } catch (err: any) {
      const errorMessage = err.message || err.code;
      setError(`❌ Login failed: ${errorMessage}`);
      console.error('Login error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 2 }}>
          🔧 Firebase Debug
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Test Firebase configuration and authentication
        </Typography>
      </Box>

      <Card sx={{ p: 4, mb: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Firebase Status
        </Typography>
        <Alert severity={status.includes('✅') ? 'success' : 'error'} sx={{ mb: 2 }}>
          {status}
        </Alert>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <Typography variant="body2" sx={{ mt: 2, fontFamily: 'monospace', backgroundColor: '#f5f5f5', p: 2, borderRadius: 1 }}>
          {JSON.stringify(auth.app.options, null, 2)}
        </Typography>
      </Card>

      <Card sx={{ p: 4 }}>
        <Typography variant="h6" sx={{ mb: 3 }}>
          Test Authentication
        </Typography>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mb: 3 }}>
          <TextField
            label="Email"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            disabled={loading}
          />
          <TextField
            label="Password"
            type="password"
            value={testPassword}
            onChange={(e) => setTestPassword(e.target.value)}
            disabled={loading}
          />
        </Box>

        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button
            variant="contained"
            onClick={testSignup}
            disabled={loading}
          >
            {loading ? <CircularProgress size={20} sx={{ mr: 1 }} /> : null}
            Test Signup
          </Button>
          <Button
            variant="outlined"
            onClick={testLogin}
            disabled={loading}
          >
            {loading ? <CircularProgress size={20} sx={{ mr: 1 }} /> : null}
            Test Login
          </Button>
        </Box>

        <Alert severity="info" sx={{ mt: 3 }}>
          <strong>Troubleshooting Steps:</strong>
          <ol>
            <li>Check Firebase Console → Authentication → Sign-in method</li>
            <li>Ensure "Email/Password" is enabled</li>
            <li>Check API Key restrictions in Firebase Console → Settings → API keys</li>
            <li>If restricted, make sure your domain is whitelisted (localhost:3000)</li>
            <li>Clear browser cache and refresh the page</li>
          </ol>
        </Alert>
      </Card>
    </Container>
  );
};

export default FirebaseDebug;
