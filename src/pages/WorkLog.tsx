import React, { useEffect, useState } from 'react';
import {
  Container,
  Box,
  Card,
  Typography,
  TextField,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  CircularProgress,
  Alert,
  Grid,
  MenuItem,
} from '@mui/material';
import { Save as SaveIcon, CheckCircle as ApproveIcon, Cancel as RejectIcon } from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import { submitWorkLog, getUserWorkLogs, getAllWorkLogs, approveWorkLog, rejectWorkLog } from '@/services/workLogService';
import type { WorkLog } from '@/services/workLogService';
import { db } from '@/firebase/config';
import { collection, getDocs, query, where } from 'firebase/firestore';
import type { User } from '@/types';

const statusColor: Record<string, string> = {
  Pending: '#FFA726',
  Approved: '#4CAF50',
  Rejected: '#F44336',
};

const WorkLog: React.FC = () => {
  const { firebaseUser, currentUser } = useAuth();
  // Reviewer roles per the permission matrix: Admin, Manager, and Team Lead
  // all hold review_work_logs/approve_work_logs.
  const canReviewLogs =
    currentUser?.role === 'Admin' || currentUser?.role === 'Manager' || currentUser?.role === 'Team Lead';
  const [todaysLog, setTodaysLog] = useState<WorkLog | null>(null);
  const [history, setHistory] = useState<WorkLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [todaysWork, setTodaysWork] = useState('');
  const [hoursWorked, setHoursWorked] = useState('8');
  const [blockers, setBlockers] = useState('');
  const [tomorrowsPlan, setTomorrowsPlan] = useState('');

  // ADMIN: org-wide work log oversight — every Employee/Manager/Team Lead
  // submission lands in the same collection with no role filter, so this
  // already covers all three; the UI just needs to surface role + who's missing.
  const [allLogs, setAllLogs] = useState<WorkLog[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [logSearch, setLogSearch] = useState('');
  const [logRoleFilter, setLogRoleFilter] = useState('');
  const getUserName = (uid: string) => allUsers.find((u) => u.uid === uid)?.fullName || 'Unknown';
  const getUserRole = (uid: string) => allUsers.find((u) => u.uid === uid)?.role || 'Unknown';

  const load = async () => {
    if (!firebaseUser?.uid) return;
    try {
      setLoading(true);
      const logs = await getUserWorkLogs(firebaseUser.uid);
      const today = new Date().toISOString().split('T')[0];
      const todaysRecord = logs.find((l) => l.date === today);
      setTodaysLog(todaysRecord || null);
      setHistory(logs);

      if (todaysRecord) {
        setTodaysWork(todaysRecord.todaysWork);
        setHoursWorked(todaysRecord.hoursWorked.toString());
        setBlockers(todaysRecord.blockers);
        setTomorrowsPlan(todaysRecord.tomorrowsPlan);
      }

      if (canReviewLogs) {
        const [logsAll, users] = await Promise.all([
          getAllWorkLogs(firebaseUser.uid), // SECURITY: Pass callerUid for permission filtering
          getDocs(query(collection(db, 'users'), where('role', 'in', ['Employee', 'Manager', 'Team Lead']))),
        ]);
        setAllLogs(logsAll);
        setAllUsers(users.docs.map((d) => d.data() as User).filter((u) => u.status === 'Active'));
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid, canReviewLogs]);

  const handleApproveLog = async (logId: string) => {
    if (!firebaseUser?.uid) return;
    try {
      setActioningId(logId);
      await approveWorkLog(logId, firebaseUser.uid);
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActioningId(null);
    }
  };

  const handleRejectLog = async (logId: string) => {
    if (!firebaseUser?.uid) return;
    try {
      setActioningId(logId);
      await rejectWorkLog(logId, firebaseUser.uid);
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActioningId(null);
    }
  };

  const handleSave = async () => {
    if (!firebaseUser?.uid) return;
    try {
      setSaving(true);
      setError(null);
      await submitWorkLog(firebaseUser.uid, todaysWork, parseFloat(hoursWorked) || 0, blockers, tomorrowsPlan);
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const today = new Date().toISOString().split('T')[0];

  const notSubmittedToday = canReviewLogs
    ? allUsers.filter((u) => !allLogs.some((l) => l.uid === u.uid && l.date === today))
    : [];

  const filteredLogs = allLogs.filter((log) => {
    if (logRoleFilter && getUserRole(log.uid) !== logRoleFilter) return false;
    if (logSearch.trim() && !getUserName(log.uid).toLowerCase().includes(logSearch.toLowerCase())) return false;
    return true;
  });

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 3 }}>
        Daily Work Log
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* ADMIN/MANAGER: WHO HASN'T SUBMITTED TODAY — the check-and-balance view */}
      {canReviewLogs && !loading && (
        <Card sx={{ mb: 3, p: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>Today's Submission Status</Typography>
          <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
            {allUsers.length - notSubmittedToday.length} / {allUsers.length} submitted today
          </Typography>
          {notSubmittedToday.length === 0 ? (
            <Chip label="Everyone has submitted today" color="success" />
          ) : (
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {notSubmittedToday.map((u) => (
                <Chip key={u.uid} label={`${u.fullName} (${u.role})`} color="warning" variant="outlined" size="small" />
              ))}
            </Box>
          )}
        </Card>
      )}

      {/* ADMIN/MANAGER: ALL WORK LOGS — every Employee/Manager/Team Lead submission, for oversight */}
      {canReviewLogs && !loading && (
        <Card sx={{ mb: 3 }}>
          <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>All Work Logs ({filteredLogs.length})</Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <TextField
                placeholder="Search by employee name"
                size="small"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
              />
              <TextField select size="small" label="Role" value={logRoleFilter} onChange={(e) => setLogRoleFilter(e.target.value)} sx={{ minWidth: 150 }}>
                <MenuItem value="">All Roles</MenuItem>
                <MenuItem value="Employee">Employee</MenuItem>
                <MenuItem value="Manager">Manager</MenuItem>
                <MenuItem value="Team Lead">Team Lead</MenuItem>
              </TextField>
            </Box>
          </Box>
          <TableContainer sx={{ maxHeight: 500 }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Employee</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Role</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Hours</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Today's Work</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 700, textAlign: 'right' }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      No work logs match this filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLogs.map((log) => (
                    <TableRow key={log.id} hover>
                      <TableCell sx={{ fontWeight: 600 }}>{getUserName(log.uid)}</TableCell>
                      <TableCell>
                        <Chip label={getUserRole(log.uid)} size="small" sx={{ bgcolor: '#2563EB20', color: '#2563EB', fontWeight: 600 }} />
                      </TableCell>
                      <TableCell>{log.date}</TableCell>
                      <TableCell>{log.hoursWorked}h</TableCell>
                      <TableCell sx={{ maxWidth: 280, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {log.todaysWork}
                      </TableCell>
                      <TableCell>
                        <Chip label={log.status} size="small" sx={{ bgcolor: `${statusColor[log.status]}20`, color: statusColor[log.status], fontWeight: 600 }} />
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        {log.status === 'Pending' && (
                          <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                            <Button size="small" color="success" startIcon={<ApproveIcon />} disabled={actioningId === log.id} onClick={() => handleApproveLog(log.id)}>
                              Approve
                            </Button>
                            <Button size="small" color="error" startIcon={<RejectIcon />} disabled={actioningId === log.id} onClick={() => handleRejectLog(log.id)}>
                              Reject
                            </Button>
                          </Box>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          {/* Today's Log */}
          <Card sx={{ p: 4, mb: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                Today's Report — {today}
              </Typography>
              {todaysLog?.status && (
                <Chip
                  label={todaysLog.status}
                  sx={{ bgcolor: `${statusColor[todaysLog.status]}20`, color: statusColor[todaysLog.status], fontWeight: 600 }}
                />
              )}
            </Box>

            <Grid container spacing={2} sx={{ mb: 3 }}>
              <Grid item xs={12}>
                <TextField
                  label="Today's Work"
                  multiline
                  rows={3}
                  value={todaysWork}
                  onChange={(e) => setTodaysWork(e.target.value)}
                  placeholder="What did you accomplish today?"
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Hours Worked"
                  type="number"
                  value={hoursWorked}
                  onChange={(e) => setHoursWorked(e.target.value)}
                  inputProps={{ step: '0.5', min: '0', max: '24' }}
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Blockers"
                  multiline
                  rows={2}
                  value={blockers}
                  onChange={(e) => setBlockers(e.target.value)}
                  placeholder="Any blockers or challenges?"
                  fullWidth
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  label="Tomorrow's Plan"
                  multiline
                  rows={3}
                  value={tomorrowsPlan}
                  onChange={(e) => setTomorrowsPlan(e.target.value)}
                  placeholder="What's your plan for tomorrow?"
                  fullWidth
                />
              </Grid>
            </Grid>

            <Button variant="contained" startIcon={<SaveIcon />} onClick={handleSave} disabled={saving} fullWidth>
              {saving ? 'Saving...' : 'Save Report'}
            </Button>
          </Card>

          {/* History */}
          <Card>
            <Box sx={{ p: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                Report History
              </Typography>
            </Box>
            <TableContainer>
              <Table>
                <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Hours</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Today's Work</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Blockers</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {history.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                        No reports yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    history.map((log) => (
                      <TableRow key={log.id} hover>
                        <TableCell sx={{ fontWeight: 600 }}>{log.date}</TableCell>
                        <TableCell>{log.hoursWorked}h</TableCell>
                        <TableCell sx={{ maxWidth: 300, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {log.todaysWork}
                        </TableCell>
                        <TableCell sx={{ maxWidth: 200, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {log.blockers || '—'}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={log.status}
                            size="small"
                            sx={{ bgcolor: `${statusColor[log.status]}20`, color: statusColor[log.status], fontWeight: 600 }}
                          />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </>
      )}
    </Container>
  );
};

export default WorkLog;
