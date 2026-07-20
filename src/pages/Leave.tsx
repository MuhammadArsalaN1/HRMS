import React, { useEffect, useState } from 'react';
import {
  Container,
  Box,
  Card,
  Typography,
  TextField,
  Button,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import { Add as AddIcon, Cancel as CancelIcon, CheckCircle as ApproveIcon, Cancel as RejectIcon, SwapHoriz as AlternateIcon } from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import {
  applyLeave,
  getUserLeaves,
  getLeaveBalance,
  cancelLeave,
  getAllLeaves,
  approveLeave,
  rejectLeave,
  suggestAlternateLeave,
  respondToAlternateLeave,
  getAllLeaveUsageSummaries,
  setLeaveQuota,
  getLeaveQuota,
  DEFAULT_LEAVE_QUOTAS,
  LeaveUsageSummary,
} from '@/services/leaveService';
import { db } from '@/firebase/config';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { LeaveRequest, LeaveType, User } from '@/types';

const LEAVE_TYPES: LeaveType[] = ['Casual', 'Annual', 'Medical', 'Emergency', 'Half Day'];
const statusColor: Record<string, string> = {
  Pending: '#FFA726',
  Approved: '#4CAF50',
  Rejected: '#F44336',
  Cancelled: '#9E9E9E',
  AlternateSuggested: '#2563EB',
};

const Leave: React.FC = () => {
  const { firebaseUser, currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'Admin';

  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [balance, setBalance] = useState<Record<LeaveType, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dialog, setDialog] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [type, setType] = useState<LeaveType>('Casual');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // ADMIN: org-wide leave requests + employee name resolution
  const [allLeaves, setAllLeaves] = useState<LeaveRequest[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const getUserName = (uid: string) => allUsers.find((u) => u.uid === uid)?.fullName || 'Unknown';

  // ADMIN: suggest-alternate dialog
  const [altDialogLeave, setAltDialogLeave] = useState<LeaveRequest | null>(null);
  const [altStart, setAltStart] = useState('');
  const [altEnd, setAltEnd] = useState('');
  const [altNote, setAltNote] = useState('');
  const [actioningId, setActioningId] = useState<string | null>(null);

  // ADMIN: category-wise usage summary + per-employee quota management
  const [usageSummaries, setUsageSummaries] = useState<Record<string, LeaveUsageSummary>>({});
  const [quotaUid, setQuotaUid] = useState('');
  const [quotaValues, setQuotaValues] = useState<Record<LeaveType, string>>({
    Annual: '', Casual: '', Medical: '', Emergency: '', 'Half Day': '',
  });
  const [savingQuota, setSavingQuota] = useState(false);

  const load = async () => {
    if (!firebaseUser?.uid) return;
    try {
      setLoading(true);
      const [l, b] = await Promise.all([getUserLeaves(firebaseUser.uid), getLeaveBalance(firebaseUser.uid)]);
      setLeaves(l.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setBalance(b);
      if (isAdmin) {
        const [all, users, summaries] = await Promise.all([
          getAllLeaves(firebaseUser.uid), // SECURITY: Pass callerUid for permission filtering
          getDocs(query(collection(db, 'users'), where('role', 'in', ['Employee', 'Manager', 'Team Lead']))),
          getAllLeaveUsageSummaries(firebaseUser.uid), // SECURITY: Pass callerUid for permission filtering
        ]);
        setAllLeaves(all);
        setAllUsers(users.docs.map((d) => d.data() as User));
        setUsageSummaries(summaries);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectQuotaEmployee = async (uid: string) => {
    setQuotaUid(uid);
    if (!uid) return;
    const custom = await getLeaveQuota(uid);
    const source = custom || DEFAULT_LEAVE_QUOTAS;
    setQuotaValues({
      Annual: String(source.Annual),
      Casual: String(source.Casual),
      Medical: String(source.Medical),
      Emergency: String(source.Emergency),
      'Half Day': String(source['Half Day']),
    });
  };

  const handleSaveQuota = async () => {
    if (!firebaseUser?.uid || !quotaUid) return;
    try {
      setSavingQuota(true);
      const quotas: Record<LeaveType, number> = {
        Annual: Number(quotaValues.Annual) || 0,
        Casual: Number(quotaValues.Casual) || 0,
        Medical: Number(quotaValues.Medical) || 0,
        Emergency: Number(quotaValues.Emergency) || 0,
        'Half Day': Number(quotaValues['Half Day']) || 0,
      };
      await setLeaveQuota(firebaseUser.uid, quotaUid, quotas);
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSavingQuota(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid, isAdmin]);

  const handleApply = async () => {
    if (!firebaseUser?.uid || !startDate || !endDate || !reason.trim()) {
      setError('All fields are required');
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      await applyLeave(firebaseUser.uid, startDate, endDate, type, reason);
      setDialog(false);
      setStartDate('');
      setEndDate('');
      setReason('');
      setType('Casual');
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (leaveId: string) => {
    if (!firebaseUser?.uid) return;
    try {
      await cancelLeave(leaveId, firebaseUser.uid);
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRespondAlternate = async (leaveId: string, accept: boolean) => {
    if (!firebaseUser?.uid) return;
    try {
      await respondToAlternateLeave(leaveId, firebaseUser.uid, accept);
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleApprove = async (leaveId: string) => {
    if (!firebaseUser?.uid) return;
    try {
      setActioningId(leaveId);
      await approveLeave(leaveId, firebaseUser.uid);
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActioningId(null);
    }
  };

  const handleReject = async (leaveId: string) => {
    if (!firebaseUser?.uid) return;
    try {
      setActioningId(leaveId);
      await rejectLeave(leaveId, firebaseUser.uid);
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActioningId(null);
    }
  };

  const handleSuggestAlternate = async () => {
    if (!firebaseUser?.uid || !altDialogLeave || !altStart || !altEnd) return;
    try {
      setActioningId(altDialogLeave.id);
      await suggestAlternateLeave(altDialogLeave.id, firebaseUser.uid, altStart, altEnd, altNote);
      setAltDialogLeave(null);
      setAltStart('');
      setAltEnd('');
      setAltNote('');
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActioningId(null);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Leave Management
        </Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDialog(true)}>
          Apply Leave
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* ADMIN: ALL LEAVE REQUESTS — approve / reject / suggest alternate */}
      {isAdmin && (
        <Card sx={{ mb: 3 }}>
          <Box sx={{ p: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>All Leave Requests</Typography>
          </Box>
          <TableContainer>
            <Table>
              <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Employee</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Type</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Duration</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Reason</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 700, textAlign: 'right' }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {allLeaves.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      No leave requests yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  allLeaves.map((l) => (
                    <TableRow key={l.id} hover>
                      <TableCell sx={{ fontWeight: 600 }}>{getUserName(l.uid)}</TableCell>
                      <TableCell>{l.type}</TableCell>
                      <TableCell>
                        <Typography variant="body2">{l.startDate} to {l.endDate}</Typography>
                        {l.status === 'AlternateSuggested' && l.alternateStartDate && (
                          <Typography variant="caption" color="textSecondary">
                            Suggested: {l.alternateStartDate} to {l.alternateEndDate}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell sx={{ maxWidth: 180, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {l.reason}
                      </TableCell>
                      <TableCell>
                        <Chip label={l.status} sx={{ bgcolor: `${statusColor[l.status]}20`, color: statusColor[l.status], fontWeight: 600 }} size="small" />
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        {l.status === 'Pending' && (
                          <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                            <Button size="small" color="success" startIcon={<ApproveIcon />} disabled={actioningId === l.id} onClick={() => handleApprove(l.id)}>
                              Approve
                            </Button>
                            <Button size="small" color="error" startIcon={<RejectIcon />} disabled={actioningId === l.id} onClick={() => handleReject(l.id)}>
                              Reject
                            </Button>
                            <Button
                              size="small"
                              startIcon={<AlternateIcon />}
                              disabled={actioningId === l.id}
                              onClick={() => {
                                setAltDialogLeave(l);
                                setAltStart(l.startDate);
                                setAltEnd(l.endDate);
                              }}
                            >
                              Suggest Alternate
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

      {/* ADMIN: CATEGORY-WISE LEAVE USAGE SUMMARY */}
      {isAdmin && (
        <Card sx={{ mb: 3 }}>
          <Box sx={{ p: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>Leave Usage by Category</Typography>
            <Typography variant="body2" color="textSecondary">Days used / quota, per employee per leave type</Typography>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Employee</TableCell>
                  {LEAVE_TYPES.map((t) => (
                    <TableCell key={t} sx={{ fontWeight: 700 }} align="center">{t}</TableCell>
                  ))}
                  <TableCell sx={{ fontWeight: 700 }} align="center">Total Used</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {Object.keys(usageSummaries).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={LEAVE_TYPES.length + 2} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      No leave activity yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  Object.entries(usageSummaries).map(([uid, summary]) => {
                    const totalUsed = LEAVE_TYPES.reduce((sum, t) => sum + (summary.used[t] || 0), 0);
                    return (
                      <TableRow key={uid} hover>
                        <TableCell sx={{ fontWeight: 600 }}>{getUserName(uid)}</TableCell>
                        {LEAVE_TYPES.map((t) => (
                          <TableCell key={t} align="center">
                            {summary.used[t] || 0} / {summary.quota[t]}
                          </TableCell>
                        ))}
                        <TableCell align="center" sx={{ fontWeight: 700 }}>{totalUsed}</TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}

      {/* ADMIN: PER-EMPLOYEE LEAVE QUOTAS */}
      {isAdmin && (
        <Card sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Set Leave Quota</Typography>
          <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
            Not everyone needs the same allowance — set a custom quota per employee based on role, experience, etc.
            Leaves without a custom quota use the org default ({DEFAULT_LEAVE_QUOTAS.Annual} Annual / {DEFAULT_LEAVE_QUOTAS.Casual} Casual / {DEFAULT_LEAVE_QUOTAS.Medical} Medical / {DEFAULT_LEAVE_QUOTAS.Emergency} Emergency / {DEFAULT_LEAVE_QUOTAS['Half Day']} Half Day).
          </Typography>
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid item xs={12} sm={4}>
              <TextField select label="Employee" value={quotaUid} onChange={(e) => handleSelectQuotaEmployee(e.target.value)} fullWidth>
                <MenuItem value="">— Select —</MenuItem>
                {allUsers.map((u) => (
                  <MenuItem key={u.uid} value={u.uid}>{u.fullName} ({u.role})</MenuItem>
                ))}
              </TextField>
            </Grid>
            {LEAVE_TYPES.map((t) => (
              <Grid item xs={6} sm={1.6} key={t}>
                <TextField
                  label={t}
                  type="number"
                  size="small"
                  fullWidth
                  disabled={!quotaUid}
                  value={quotaValues[t]}
                  onChange={(e) => setQuotaValues((prev) => ({ ...prev, [t]: e.target.value }))}
                />
              </Grid>
            ))}
          </Grid>
          <Button variant="contained" onClick={handleSaveQuota} disabled={!quotaUid || savingQuota}>
            {savingQuota ? <CircularProgress size={24} /> : 'Save Quota'}
          </Button>
        </Card>
      )}

      {/* Leave Balance */}
      {balance && (
        <Card sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
            Leave Balance
          </Typography>
          <Grid container spacing={2}>
            {Object.entries(balance).map(([type, days]) => (
              <Grid item xs={12} sm={6} md={2.4} key={type}>
                <Card sx={{ p: 2, textAlign: 'center', bgcolor: '#f5f5f5' }}>
                  <Typography variant="body2" color="textSecondary">
                    {type}
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 700, color: days > 0 ? '#4CAF50' : '#F44336' }}>
                    {days.toFixed(1)}
                  </Typography>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Card>
      )}

      {/* My Leave Requests Table */}
      <Card>
        <Box sx={{ p: 2 }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            My Leave Requests
          </Typography>
        </Box>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
            <CircularProgress />
          </Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Type</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Duration</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Days</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Reason</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 700, textAlign: 'right' }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {leaves.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      No leave requests yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  leaves.map((l) => (
                    <TableRow key={l.id} hover>
                      <TableCell sx={{ fontWeight: 600 }}>{l.type}</TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {l.startDate} to {l.endDate}
                        </Typography>
                        {l.status === 'AlternateSuggested' && l.alternateStartDate && (
                          <Typography variant="caption" color="#2563EB" sx={{ display: 'block' }}>
                            Admin suggested: {l.alternateStartDate} to {l.alternateEndDate}
                            {l.alternateNote ? ` — ${l.alternateNote}` : ''}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>{l.dayCount}</TableCell>
                      <TableCell sx={{ maxWidth: 200, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {l.reason}
                      </TableCell>
                      <TableCell>
                        <Chip label={l.status} sx={{ bgcolor: `${statusColor[l.status]}20`, color: statusColor[l.status], fontWeight: 600 }} />
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        {l.status === 'Pending' && (
                          <Button size="small" startIcon={<CancelIcon />} onClick={() => handleCancel(l.id)} color="error">
                            Cancel
                          </Button>
                        )}
                        {l.status === 'AlternateSuggested' && (
                          <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                            <Button size="small" color="success" onClick={() => handleRespondAlternate(l.id, true)}>
                              Accept
                            </Button>
                            <Button size="small" color="error" onClick={() => handleRespondAlternate(l.id, false)}>
                              Decline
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
        )}
      </Card>

      {/* Apply Leave Dialog */}
      <Dialog open={dialog} onClose={() => setDialog(false)} fullWidth maxWidth="sm">
        <DialogTitle>Apply for Leave</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
            <FormControl fullWidth>
              <InputLabel>Leave Type</InputLabel>
              <Select value={type} label="Leave Type" onChange={(e) => setType(e.target.value as LeaveType)}>
                {LEAVE_TYPES.map((t) => (
                  <MenuItem key={t} value={t}>
                    {t}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Start Date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
              fullWidth
            />
            <TextField
              label="End Date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
              fullWidth
            />
            <TextField
              label="Reason"
              multiline
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Personal appointment, Medical checkup"
              fullWidth
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleApply} disabled={submitting}>
            {submitting ? <CircularProgress size={20} /> : 'Apply'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ADMIN: Suggest Alternate Dates Dialog */}
      <Dialog open={!!altDialogLeave} onClose={() => setAltDialogLeave(null)} fullWidth maxWidth="sm">
        <DialogTitle>Suggest Alternate Dates</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
            <TextField
              label="Alternate Start Date"
              type="date"
              value={altStart}
              onChange={(e) => setAltStart(e.target.value)}
              InputLabelProps={{ shrink: true }}
              fullWidth
            />
            <TextField
              label="Alternate End Date"
              type="date"
              value={altEnd}
              onChange={(e) => setAltEnd(e.target.value)}
              InputLabelProps={{ shrink: true }}
              fullWidth
            />
            <TextField
              label="Note (optional)"
              value={altNote}
              onChange={(e) => setAltNote(e.target.value)}
              placeholder="Why these dates work better"
              fullWidth
              multiline
              rows={2}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAltDialogLeave(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleSuggestAlternate} disabled={!altStart || !altEnd || actioningId === altDialogLeave?.id}>
            {actioningId === altDialogLeave?.id ? <CircularProgress size={20} /> : 'Send Suggestion'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default Leave;
