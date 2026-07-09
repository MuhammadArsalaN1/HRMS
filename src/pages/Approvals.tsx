import React, { useEffect, useState, useCallback } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Container,
  Box,
  Card,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Alert,
  CircularProgress,
} from '@mui/material';
import { CheckCircle as ApproveIcon, Cancel as RejectIcon } from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import { getPendingApprovals, setApprovalStatus } from '@/services/employeeService';
import { MAIN_ADMIN_EMAIL } from '@/constants/config';
import { User } from '@/types';

const Approvals: React.FC = () => {
  const { currentUser } = useAuth();
  const [pending, setPending] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actioningUid, setActioningUid] = useState<string | null>(null);

  const isMainAdmin = currentUser?.email?.toLowerCase() === MAIN_ADMIN_EMAIL;

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const list = await getPendingApprovals();
      setPending(list);
    } catch (err: any) {
      setError(err.message || 'Failed to load pending approvals');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isMainAdmin) load();
  }, [isMainAdmin, load]);

  // Only the main admin may access this page.
  if (currentUser && !isMainAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleAction = async (uid: string, status: 'approved' | 'rejected') => {
    try {
      setActioningUid(uid);
      await setApprovalStatus(uid, status);
      setPending((prev) => prev.filter((u) => u.uid !== uid));
    } catch (err: any) {
      setError(err.message || 'Failed to update approval');
    } finally {
      setActioningUid(null);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
            Role Approvals
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Approve or reject every new signup before they reach their dashboard
          </Typography>
        </Box>
        <Button variant="outlined" onClick={load} disabled={loading}>
          Refresh
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Card>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
            <CircularProgress />
          </Box>
        ) : pending.length === 0 ? (
          <Box sx={{ p: 6, textAlign: 'center' }}>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
              🎉 All caught up
            </Typography>
            <Typography variant="body2" color="textSecondary">
              There are no pending approval requests.
            </Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Employee ID</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Email</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Requested Role</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Department</TableCell>
                  <TableCell sx={{ fontWeight: 700, textAlign: 'center' }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {pending.map((user) => (
                  <TableRow key={user.uid} hover>
                    <TableCell sx={{ fontWeight: 600 }}>{user.fullName}</TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600, color: '#E91E63' }}>
                        {user.employeeId}
                      </Typography>
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      <Chip
                        label={user.role}
                        size="small"
                        sx={{ bgcolor: '#7C3AED20', color: '#7C3AED', fontWeight: 600 }}
                      />
                    </TableCell>
                    <TableCell>{user.department}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                        <Button
                          size="small"
                          variant="contained"
                          color="success"
                          startIcon={<ApproveIcon />}
                          disabled={actioningUid === user.uid}
                          onClick={() => handleAction(user.uid, 'approved')}
                        >
                          Approve
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          color="error"
                          startIcon={<RejectIcon />}
                          disabled={actioningUid === user.uid}
                          onClick={() => handleAction(user.uid, 'rejected')}
                        >
                          Reject
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>
    </Container>
  );
};

export default Approvals;
