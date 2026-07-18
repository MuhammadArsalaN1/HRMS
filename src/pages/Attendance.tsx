import React, { useEffect, useState, useCallback } from 'react';
import {
  Container,
  Box,
  Card,
  Typography,
  Grid,
  Button,
  Chip,
  CircularProgress,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Tabs,
  Tab,
} from '@mui/material';
import {
  Login as ClockInIcon,
  Logout as ClockOutIcon,
  FreeBreakfast as BreakIcon,
  PlayArrow as ResumeIcon,
} from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import {
  clockIn,
  clockOut,
  startBreak,
  endBreak,
  getTodayAttendance,
  getMonthlyAttendance,
  computeWorkedHours,
  formatHours,
  getAllAttendanceToday,
  getAllMonthlyAttendance,
} from '@/services/attendanceService';
import { getDocs, query, collection, where } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { User } from '@/types';
import { logAction } from '@/services/auditService';
import { AttendanceRecord, ShiftType } from '@/types';

const SHIFTS: ShiftType[] = ['Morning', 'Evening', 'Night', 'Flexible'];
const todayStr = () => new Date().toISOString().split('T')[0];
const fmtTime = (iso?: string) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—');

const statusColor: Record<string, string> = {
  Present: '#4CAF50',
  Late: '#FFA726',
  Absent: '#F44336',
  'Half Day': '#2196F3',
};

const Attendance: React.FC = () => {
  const { firebaseUser, currentUser } = useAuth();
  const uid = firebaseUser?.uid || '';
  const canViewAll =
    currentUser?.role === 'Admin' || currentUser?.role === 'Manager' || currentUser?.role === 'Team Lead';

  const [viewMode, setViewMode] = useState<'personal' | 'team'>('personal');
  const [today, setToday] = useState<AttendanceRecord | null>(null);
  const [history, setHistory] = useState<AttendanceRecord[]>([]);
  const [teamRecords, setTeamRecords] = useState<Map<string, AttendanceRecord>>(new Map());
  const [teamHistory, setTeamHistory] = useState<AttendanceRecord[]>([]);
  const [teamMembers, setTeamMembers] = useState<User[]>([]);
  const [shift, setShift] = useState<ShiftType>('Morning');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!uid) return;
    try {
      setLoading(true);
      const now = new Date();
      const [t, month] = await Promise.all([
        getTodayAttendance(uid),
        getMonthlyAttendance(uid, now.getFullYear(), now.getMonth() + 1),
      ]);
      setToday(t);
      setHistory(month);
      if (t?.shift) setShift(t.shift);

      // Load all-employee attendance for Admin / Manager / Team Lead
      if (canViewAll) {
        const [allToday, allMonth, users] = await Promise.all([
          getAllAttendanceToday(),
          getAllMonthlyAttendance(now.getFullYear(), now.getMonth() + 1),
          getDocs(query(collection(db, 'users'), where('status', '==', 'Active'))),
        ]);
        setTeamRecords(allToday);
        setTeamHistory(allMonth);
        setTeamMembers(users.docs.map((d) => d.data() as User));
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load attendance');
    } finally {
      setLoading(false);
    }
  }, [uid, canViewAll]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn: () => Promise<void>, action: string) => {
    try {
      setBusy(true);
      setError(null);
      await fn();
      await logAction(uid, 'AttendanceEdited', action);
      await load();
    } catch (err: any) {
      setError(err.message || 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const onBreak = Boolean(today?.breakStart && !today?.breakEnd);
  const clockedIn = Boolean(today?.clockIn);
  const clockedOut = Boolean(today?.clockOut);

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Attendance
        </Typography>
      </Box>

      {canViewAll && (
        <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
          <Tabs value={viewMode} onChange={(_, v) => setViewMode(v as 'personal' | 'team')} aria-label="attendance-view">
            <Tab label="My Attendance" value="personal" />
            <Tab label="All Employees" value="team" />
          </Tabs>
        </Box>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
          <CircularProgress />
        </Box>
      ) : viewMode === 'personal' ? (
        <>
          {/* Today's card */}
          <Card sx={{ p: 3, mb: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                Today — {todayStr()}
              </Typography>
              {today?.status && (
                <Chip
                  label={today.status}
                  sx={{ bgcolor: `${statusColor[today.status]}20`, color: statusColor[today.status], fontWeight: 700 }}
                />
              )}
            </Box>

            <Grid container spacing={2} sx={{ mb: 3 }}>
              <Grid item xs={6} sm={3}>
                <Typography variant="caption" color="textSecondary">Clock In</Typography>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>{fmtTime(today?.clockIn)}</Typography>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Typography variant="caption" color="textSecondary">Clock Out</Typography>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>{fmtTime(today?.clockOut)}</Typography>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Typography variant="caption" color="textSecondary">Break</Typography>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  {today?.breakStart ? `${fmtTime(today.breakStart)}${today.breakEnd ? '–' + fmtTime(today.breakEnd) : ''}` : '—'}
                </Typography>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Typography variant="caption" color="textSecondary">Worked Hours</Typography>
                <Typography variant="h6" sx={{ fontWeight: 700, color: '#E91E63' }}>
                  {formatHours(computeWorkedHours(today))}
                </Typography>
              </Grid>
            </Grid>

            {/* Actions */}
            {!clockedIn ? (
              <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                <FormControl size="small" sx={{ minWidth: 140 }}>
                  <InputLabel>Shift</InputLabel>
                  <Select value={shift} label="Shift" onChange={(e) => setShift(e.target.value as ShiftType)}>
                    {SHIFTS.map((s) => (
                      <MenuItem key={s} value={s}>{s}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <Button
                  variant="contained"
                  startIcon={<ClockInIcon />}
                  disabled={busy}
                  onClick={() => run(() => clockIn(uid, shift).then(() => {}), `Clock in (${shift})`)}
                >
                  Clock In
                </Button>
              </Box>
            ) : clockedOut ? (
              <Alert severity="success">You have completed your attendance for today.</Alert>
            ) : (
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                {!onBreak ? (
                  <Button
                    variant="outlined"
                    startIcon={<BreakIcon />}
                    disabled={busy || Boolean(today?.breakEnd)}
                    onClick={() => run(() => startBreak(uid, todayStr()), 'Break start')}
                  >
                    Start Break
                  </Button>
                ) : (
                  <Button
                    variant="outlined"
                    color="secondary"
                    startIcon={<ResumeIcon />}
                    disabled={busy}
                    onClick={() => run(() => endBreak(uid, todayStr()), 'Break end')}
                  >
                    End Break
                  </Button>
                )}
                <Button
                  variant="contained"
                  color="error"
                  startIcon={<ClockOutIcon />}
                  disabled={busy || onBreak}
                  onClick={() => run(() => clockOut(uid, todayStr()), 'Clock out')}
                >
                  Clock Out
                </Button>
              </Box>
            )}
          </Card>

          {/* History */}
          <Card>
            <Box sx={{ p: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                This Month's History
              </Typography>
            </Box>
            <TableContainer>
              <Table>
                <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Shift</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Clock In</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Clock Out</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Hours</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {history.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                        No attendance records this month yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    history.map((r) => (
                      <TableRow key={r.id} hover>
                        <TableCell>{r.date}</TableCell>
                        <TableCell>{r.shift}</TableCell>
                        <TableCell>{fmtTime(r.clockIn)}</TableCell>
                        <TableCell>{fmtTime(r.clockOut)}</TableCell>
                        <TableCell>{formatHours(computeWorkedHours(r))}</TableCell>
                        <TableCell>
                          <Chip
                            label={r.status}
                            size="small"
                            sx={{ bgcolor: `${statusColor[r.status]}20`, color: statusColor[r.status], fontWeight: 600 }}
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
      ) : (
        <>
          {/* All Employees Attendance View */}
          <Card sx={{ mb: 3 }}>
            <Box sx={{ p: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                Today's Status (All Employees) — {todayStr()}
              </Typography>
            </Box>
            <TableContainer sx={{ maxHeight: 500 }}>
              <Table stickyHeader size="small">
                <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Employee</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Department</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Clock In</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Clock Out</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {teamMembers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                        No active employees found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    teamMembers.map((member) => {
                      const record = teamRecords.get(member.uid);
                      return (
                        <TableRow key={member.uid} hover>
                          <TableCell sx={{ fontWeight: 600 }}>{member.fullName}</TableCell>
                          <TableCell>{member.department || '—'}</TableCell>
                          <TableCell>{record?.clockIn ? fmtTime(record.clockIn) : '—'}</TableCell>
                          <TableCell>{record?.clockOut ? fmtTime(record.clockOut) : '—'}</TableCell>
                          <TableCell>
                            {record?.status ? (
                              <Chip
                                label={record.status}
                                size="small"
                                sx={{ bgcolor: `${statusColor[record.status]}20`, color: statusColor[record.status], fontWeight: 600 }}
                              />
                            ) : (
                              <Chip label="Absent" size="small" sx={{ bgcolor: `${statusColor['Absent']}20`, color: statusColor['Absent'], fontWeight: 600 }} />
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>

          {/* All Employees Monthly History */}
          <Card>
            <Box sx={{ p: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                This Month's History (All Employees)
              </Typography>
            </Box>
            <TableContainer sx={{ maxHeight: 500 }}>
              <Table stickyHeader size="small">
                <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Employee</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Shift</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Clock In</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Clock Out</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Hours</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {teamHistory.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                        No attendance records this month yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    teamHistory.map((r) => {
                      const member = teamMembers.find((m) => m.uid === r.uid);
                      return (
                        <TableRow key={r.id} hover>
                          <TableCell sx={{ fontWeight: 600 }}>{member?.fullName || 'Unknown'}</TableCell>
                          <TableCell>{r.date}</TableCell>
                          <TableCell>{r.shift}</TableCell>
                          <TableCell>{fmtTime(r.clockIn)}</TableCell>
                          <TableCell>{fmtTime(r.clockOut)}</TableCell>
                          <TableCell>{formatHours(computeWorkedHours(r))}</TableCell>
                          <TableCell>
                            <Chip
                              label={r.status}
                              size="small"
                              sx={{ bgcolor: `${statusColor[r.status]}20`, color: statusColor[r.status], fontWeight: 600 }}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })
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

export default Attendance;
