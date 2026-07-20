import React, { useEffect, useState } from 'react';
import {
  Container,
  Box,
  Card,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  CircularProgress,
  Alert,
  Grid,
  Chip,
  TextField,
  MenuItem,
  IconButton,
  Divider,
  Snackbar,
  ToggleButton,
  ToggleButtonGroup,
  Avatar,
  Tabs,
  Tab,
} from '@mui/material';
import { Add as AddIcon, Delete as DeleteIcon, TrendingUp as IncrementIcon, Visibility as ViewIcon, Download as DownloadIcon, Print as PrintIcon, Payments as PayrollIcon, Insights as OverviewIcon } from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import {
  getEmployeeSalary,
  setSalary,
  applyIncrement,
  getSalaryIncrements,
  calculateMonthlySalary,
  MonthlySalaryCalculation,
} from '@/services/payrollService';
import { setEmployeeShift, getEmployeeShift, getMonthlyAttendance, setAttendanceExcused } from '@/services/attendanceService';
import { getEmployeeSalarySlips } from '@/services/salarySlipService';
import { downloadSalarySlipPdf, printSalarySlipPdf } from '@/utils/salarySlipPdf';
import SalarySlipPreview from '@/components/SalarySlipPreview';
import PayrollSlipManager from '@/components/PayrollSlipManager';
import PayrollOverview from '@/components/PayrollOverview';
import { db } from '@/firebase/config';
import { collection, getDocs, query, where } from 'firebase/firestore';
import type { Salary, SalarySlip, SalaryIncrement, User, EmployeeShiftAssignment, AttendanceRecord, ShiftType } from '@/types';
import { Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';

const formatCurrency = (amount: number) => `Rs. ${amount.toLocaleString('en-US', { minimumFractionDigits: 0 })}`;

const paymentStatusColor: Record<string, string> = {
  Pending: '#D97706',
  Paid: '#16A34A',
  Hold: '#6B7280',
  Cancelled: '#DC2626',
};

const DAYS = [
  { label: 'Sun', value: 0 },
  { label: 'Mon', value: 1 },
  { label: 'Tue', value: 2 },
  { label: 'Wed', value: 3 },
  { label: 'Thu', value: 4 },
  { label: 'Fri', value: 5 },
  { label: 'Sat', value: 6 },
];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

type KVRow = { key: string; value: string };
const objToRows = (obj?: Record<string, number>): KVRow[] =>
  Object.entries(obj || {}).map(([key, value]) => ({ key, value: String(value) }));
const rowsToObj = (rows: KVRow[]): Record<string, number> => {
  const obj: Record<string, number> = {};
  rows.forEach((r) => {
    if (r.key.trim() && r.value !== '') obj[r.key.trim()] = Number(r.value) || 0;
  });
  return obj;
};

const SalaryPage: React.FC = () => {
  const { firebaseUser, currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'Admin';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; type: 'success' | 'error' }>({
    open: false,
    message: '',
    type: 'success',
  });
  const showSnackbar = (message: string, type: 'success' | 'error' = 'success') => setSnackbar({ open: true, message, type });

  // ADMIN ONLY: which tab is active — Overview lands first and stays clean,
  // Generate Payroll holds the employee-selection workflow that used to be
  // dumped straight onto the page.
  const [activeTab, setActiveTab] = useState<'overview' | 'generate'>('overview');

  // Employee-facing data (own salary) — used directly for non-admins, and
  // re-used for whichever employee the admin has selected below.
  const [salary, setSalaryState] = useState<Salary | null>(null);
  const [salarySlips, setSalarySlips] = useState<SalarySlip[]>([]);
  const [viewSlip, setViewSlip] = useState<SalarySlip | null>(null);
  const [increments, setIncrements] = useState<SalaryIncrement[]>([]);
  const [shift, setShift] = useState<EmployeeShiftAssignment | null>(null);

  // ADMIN ONLY state
  const [employees, setEmployees] = useState<User[]>([]);
  const [selectedUid, setSelectedUid] = useState('');
  const [baseSalaryInput, setBaseSalaryInput] = useState('');
  const [additionRows, setAdditionRows] = useState<KVRow[]>([]);
  const [deductionRows, setDeductionRows] = useState<KVRow[]>([]);
  const [savingSalary, setSavingSalary] = useState(false);

  const [incrementPct, setIncrementPct] = useState('');
  const [incrementReason, setIncrementReason] = useState('');
  const [applyingIncrement, setApplyingIncrement] = useState(false);

  const [shiftType, setShiftType] = useState<ShiftType>('Morning');
  const [shiftStart, setShiftStart] = useState('09:00');
  const [shiftEnd, setShiftEnd] = useState('17:00');
  const [workingDays, setWorkingDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [savingShift, setSavingShift] = useState(false);

  const now = new Date();
  const [payrollMonth, setPayrollMonth] = useState(now.getMonth() + 1);
  const [payrollYear, setPayrollYear] = useState(now.getFullYear());
  const [calculating, setCalculating] = useState(false);
  const [calculation, setCalculation] = useState<MonthlySalaryCalculation | null>(null);
  const [monthRecords, setMonthRecords] = useState<AttendanceRecord[]>([]);

  const selectedEmployee = employees.find((e) => e.uid === selectedUid) || null;

  // Initial load: employees list (admin) or own salary (everyone)
  useEffect(() => {
    const load = async () => {
      if (!firebaseUser?.uid) return;
      try {
        setLoading(true);
        if (isAdmin) {
          const snapshot = await getDocs(query(collection(db, 'users'), where('role', 'in', ['Employee', 'Team Lead', 'Manager'])));
          setEmployees(snapshot.docs.map((d) => d.data() as User));
        } else {
          const [s, slips, inc, sh] = await Promise.all([
            getEmployeeSalary(firebaseUser.uid, firebaseUser.uid),
            getEmployeeSalarySlips(firebaseUser.uid, firebaseUser.uid),
            getSalaryIncrements(firebaseUser.uid, firebaseUser.uid),
            getEmployeeShift(firebaseUser.uid),
          ]);
          setSalaryState(s);
          setSalarySlips(slips);
          setIncrements(inc);
          setShift(sh);
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [firebaseUser?.uid, isAdmin]);

  // When admin selects an employee, load everything for them
  const loadEmployeeData = async (uid: string) => {
    if (!firebaseUser?.uid) return;
    try {
      setLoading(true);
      setError(null);
      setCalculation(null);
      const [s, inc, sh] = await Promise.all([
        getEmployeeSalary(firebaseUser.uid, uid),
        getSalaryIncrements(firebaseUser.uid, uid),
        getEmployeeShift(uid),
      ]);
      setSalaryState(s);
      setIncrements(inc);
      setShift(sh);
      setBaseSalaryInput(s?.baseSalary ? String(s.baseSalary) : '');
      setAdditionRows(objToRows(s?.additions));
      setDeductionRows(objToRows(s?.deductions));
      if (sh) {
        setShiftType(sh.shiftType);
        setShiftStart(sh.startTime);
        setShiftEnd(sh.endTime);
        setWorkingDays(sh.workingDays);
      } else {
        setShiftType('Morning');
        setShiftStart('09:00');
        setShiftEnd('17:00');
        setWorkingDays([1, 2, 3, 4, 5]);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectEmployee = (uid: string) => {
    setSelectedUid(uid);
    if (uid) loadEmployeeData(uid);
  };

  const handleSaveSalary = async () => {
    if (!firebaseUser?.uid || !selectedUid) return;
    const base = Number(baseSalaryInput);
    if (!base || base <= 0) {
      showSnackbar('Enter a valid base salary', 'error');
      return;
    }
    try {
      setSavingSalary(true);
      const s = await setSalary(firebaseUser.uid, selectedUid, base, rowsToObj(deductionRows), rowsToObj(additionRows));
      setSalaryState(s);
      showSnackbar('Salary saved');
    } catch (err: any) {
      showSnackbar(err.message, 'error');
    } finally {
      setSavingSalary(false);
    }
  };

  const handleApplyIncrement = async () => {
    if (!firebaseUser?.uid || !selectedUid) return;
    const pct = Number(incrementPct);
    if (!pct || pct <= 0) {
      showSnackbar('Enter a valid increment percentage', 'error');
      return;
    }
    try {
      setApplyingIncrement(true);
      const { salary: updated } = await applyIncrement(firebaseUser.uid, selectedUid, pct, incrementReason);
      setSalaryState(updated);
      setBaseSalaryInput(String(updated.baseSalary));
      const inc = await getSalaryIncrements(firebaseUser.uid, selectedUid);
      setIncrements(inc);
      setIncrementPct('');
      setIncrementReason('');
      showSnackbar(`Increment applied — new base salary ${formatCurrency(updated.baseSalary)}`);
    } catch (err: any) {
      showSnackbar(err.message, 'error');
    } finally {
      setApplyingIncrement(false);
    }
  };

  const handleSaveShift = async () => {
    if (!firebaseUser?.uid || !selectedUid) return;
    if (workingDays.length === 0) {
      showSnackbar('Select at least one working day', 'error');
      return;
    }
    try {
      setSavingShift(true);
      const sh = await setEmployeeShift(firebaseUser.uid, selectedUid, shiftType, shiftStart, shiftEnd, workingDays);
      setShift(sh);
      showSnackbar('Shift schedule saved');
    } catch (err: any) {
      showSnackbar(err.message, 'error');
    } finally {
      setSavingShift(false);
    }
  };

  const handleCalculatePayroll = async () => {
    if (!firebaseUser?.uid || !selectedUid) return;
    try {
      setCalculating(true);
      setError(null);
      const [calc, records] = await Promise.all([
        calculateMonthlySalary(firebaseUser.uid, selectedUid, payrollMonth, payrollYear),
        getMonthlyAttendance(selectedUid, payrollYear, payrollMonth),
      ]);
      setCalculation(calc);
      setMonthRecords(records.filter((r) => r.status === 'Late' || r.status === 'Absent' || r.status === 'Half Day'));
    } catch (err: any) {
      setCalculation(null);
      showSnackbar(err.message, 'error');
    } finally {
      setCalculating(false);
    }
  };

  const handleToggleExcuse = async (record: AttendanceRecord) => {
    if (!firebaseUser?.uid) return;
    try {
      await setAttendanceExcused(firebaseUser.uid, record.uid, record.date, !record.excused);
      showSnackbar(record.excused ? 'Un-excused' : 'Excused — recalculating');
      await handleCalculatePayroll();
    } catch (err: any) {
      showSnackbar(err.message, 'error');
    }
  };

  if (loading && !isAdmin) {
    return (
      <Container maxWidth="lg" sx={{ py: 4, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      {isAdmin ? (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            mb: 3,
            p: 3,
            borderRadius: 3,
            background: 'linear-gradient(135deg, #2563EB 0%, #1E40AF 100%)',
            color: 'white',
            boxShadow: '0 8px 24px rgba(37,99,235,0.25)',
          }}
        >
          <Avatar sx={{ bgcolor: 'rgba(255,255,255,0.18)', width: 52, height: 52 }}>
            <PayrollIcon />
          </Avatar>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 800, lineHeight: 1.2 }}>Payroll Management</Typography>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.85)' }}>
              Generate slips, track payments, and manage salary structures across the organization
            </Typography>
          </Box>
        </Box>
      ) : (
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 3 }}>
          Salary & Payslips
        </Typography>
      )}

      {isAdmin && (
        <Tabs
          value={activeTab}
          onChange={(_, v) => setActiveTab(v)}
          sx={{
            mb: 3,
            bgcolor: 'white',
            borderRadius: 3,
            boxShadow: '0 1px 3px rgba(23,43,77,0.08)',
            px: 1,
            minHeight: 52,
            '& .MuiTab-root': { minHeight: 52, fontWeight: 600, textTransform: 'none' },
          }}
        >
          <Tab value="overview" icon={<OverviewIcon fontSize="small" />} iconPosition="start" label="Overview" />
          <Tab value="generate" icon={<PayrollIcon fontSize="small" />} iconPosition="start" label="Generate Payroll" />
        </Tabs>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {isAdmin && activeTab === 'overview' && <PayrollOverview />}

      {isAdmin && activeTab === 'generate' && (
        <>
          <Card sx={{ p: 3, mb: 3, borderRadius: 3, boxShadow: '0 1px 3px rgba(23,43,77,0.08)' }}>
            <TextField
              select
              label="Select Employee"
              value={selectedUid}
              onChange={(e) => handleSelectEmployee(e.target.value)}
              fullWidth
            >
              <MenuItem value="">— Select an employee —</MenuItem>
              {employees.map((emp) => (
                <MenuItem key={emp.uid} value={emp.uid}>
                  {emp.fullName} ({emp.employeeId})
                </MenuItem>
              ))}
            </TextField>
          </Card>

          {!selectedUid && (
            <Alert severity="info">Select an employee above to manage their salary, shift, and payroll.</Alert>
          )}

          {selectedEmployee && (
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2, color: '#2563EB' }}>
              Managing: {selectedEmployee.fullName} ({selectedEmployee.employeeId}) — {selectedEmployee.department}
            </Typography>
          )}
        </>
      )}

      {(!isAdmin || (activeTab === 'generate' && selectedUid)) && (
        <>
          {/* ADMIN: SET BASE SALARY */}
          {isAdmin && (
            <Card sx={{ p: 3, mb: 3, borderRadius: 3, boxShadow: '0 1px 3px rgba(23,43,77,0.08)' }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                Base Salary
              </Typography>
              <Grid container spacing={2} sx={{ mb: 2 }}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    label="Base Salary"
                    type="number"
                    value={baseSalaryInput}
                    onChange={(e) => setBaseSalaryInput(e.target.value)}
                    fullWidth
                  />
                </Grid>
              </Grid>

              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                Additions (allowances, bonuses)
              </Typography>
              {additionRows.map((row, idx) => (
                <Box key={idx} sx={{ display: 'flex', gap: 1, mb: 1 }}>
                  <TextField
                    placeholder="Label (e.g. Transport)"
                    value={row.key}
                    onChange={(e) => setAdditionRows((prev) => prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r)))}
                    size="small"
                    fullWidth
                  />
                  <TextField
                    placeholder="Amount"
                    type="number"
                    value={row.value}
                    onChange={(e) => setAdditionRows((prev) => prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r)))}
                    size="small"
                    sx={{ width: 150 }}
                  />
                  <IconButton size="small" onClick={() => setAdditionRows((prev) => prev.filter((_, i) => i !== idx))}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Box>
              ))}
              <Button size="small" startIcon={<AddIcon />} onClick={() => setAdditionRows((prev) => [...prev, { key: '', value: '' }])}>
                Add Addition
              </Button>

              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, mt: 3 }}>
                Deductions
              </Typography>
              {deductionRows.map((row, idx) => (
                <Box key={idx} sx={{ display: 'flex', gap: 1, mb: 1 }}>
                  <TextField
                    placeholder="Label (e.g. Tax)"
                    value={row.key}
                    onChange={(e) => setDeductionRows((prev) => prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r)))}
                    size="small"
                    fullWidth
                  />
                  <TextField
                    placeholder="Amount"
                    type="number"
                    value={row.value}
                    onChange={(e) => setDeductionRows((prev) => prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r)))}
                    size="small"
                    sx={{ width: 150 }}
                  />
                  <IconButton size="small" onClick={() => setDeductionRows((prev) => prev.filter((_, i) => i !== idx))}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Box>
              ))}
              <Button size="small" startIcon={<AddIcon />} onClick={() => setDeductionRows((prev) => [...prev, { key: '', value: '' }])}>
                Add Deduction
              </Button>

              <Box sx={{ mt: 3 }}>
                <Button variant="contained" onClick={handleSaveSalary} disabled={savingSalary}>
                  {savingSalary ? <CircularProgress size={24} /> : 'Save Salary'}
                </Button>
              </Box>
            </Card>
          )}

          {/* ADMIN: INCREMENT */}
          {isAdmin && (
            <Card sx={{ p: 3, mb: 3, borderRadius: 3, boxShadow: '0 1px 3px rgba(23,43,77,0.08)' }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                Salary Increment
              </Typography>
              <Grid container spacing={2} alignItems="center">
                <Grid item xs={12} sm={3}>
                  <TextField
                    label="Increment %"
                    type="number"
                    value={incrementPct}
                    onChange={(e) => setIncrementPct(e.target.value)}
                    fullWidth
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    label="Reason (optional)"
                    value={incrementReason}
                    onChange={(e) => setIncrementReason(e.target.value)}
                    fullWidth
                  />
                </Grid>
                <Grid item xs={12} sm={3}>
                  <Button
                    variant="contained"
                    startIcon={<IncrementIcon />}
                    onClick={handleApplyIncrement}
                    disabled={applyingIncrement}
                    fullWidth
                  >
                    {applyingIncrement ? <CircularProgress size={24} /> : 'Apply'}
                  </Button>
                </Grid>
              </Grid>

              {increments.length > 0 && (
                <TableContainer sx={{ mt: 2 }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Date</TableCell>
                        <TableCell align="right">%</TableCell>
                        <TableCell align="right">Previous</TableCell>
                        <TableCell align="right">New</TableCell>
                        <TableCell>Reason</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {increments.map((inc) => (
                        <TableRow key={inc.id}>
                          <TableCell>{new Date(inc.appliedAt).toLocaleDateString()}</TableCell>
                          <TableCell align="right">+{inc.percentage}%</TableCell>
                          <TableCell align="right">{formatCurrency(inc.previousBase)}</TableCell>
                          <TableCell align="right">{formatCurrency(inc.newBase)}</TableCell>
                          <TableCell>{inc.reason || '-'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Card>
          )}

          {/* ADMIN: SHIFT ASSIGNMENT */}
          {isAdmin && (
            <Card sx={{ p: 3, mb: 3, borderRadius: 3, boxShadow: '0 1px 3px rgba(23,43,77,0.08)' }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                Shift Schedule
              </Typography>
              <Grid container spacing={2} sx={{ mb: 2 }}>
                <Grid item xs={12} sm={4}>
                  <TextField select label="Shift Type" value={shiftType} onChange={(e) => setShiftType(e.target.value as ShiftType)} fullWidth>
                    {(['Morning', 'Evening', 'Night', 'Flexible'] as ShiftType[]).map((s) => (
                      <MenuItem key={s} value={s}>{s}</MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid item xs={6} sm={4}>
                  <TextField label="Start Time" type="time" value={shiftStart} onChange={(e) => setShiftStart(e.target.value)} fullWidth InputLabelProps={{ shrink: true }} />
                </Grid>
                <Grid item xs={6} sm={4}>
                  <TextField label="End Time" type="time" value={shiftEnd} onChange={(e) => setShiftEnd(e.target.value)} fullWidth InputLabelProps={{ shrink: true }} />
                </Grid>
              </Grid>

              <Typography variant="body2" sx={{ mb: 1 }}>Working Days</Typography>
              <ToggleButtonGroup
                value={workingDays}
                onChange={(_, value) => setWorkingDays(value)}
                sx={{ flexWrap: 'wrap', mb: 2 }}
              >
                {DAYS.map((d) => (
                  <ToggleButton key={d.value} value={d.value} size="small">
                    {d.label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>

              <Box>
                <Button variant="contained" onClick={handleSaveShift} disabled={savingShift}>
                  {savingShift ? <CircularProgress size={24} /> : 'Save Shift'}
                </Button>
              </Box>
            </Card>
          )}

          {/* ADMIN: ATTENDANCE ADJUSTMENTS — excuse a Late/Absent day before
              generating the slip below, so the auto-fetched attendance
              summary in the wizard already reflects the correction */}
          {isAdmin && (
            <Card sx={{ p: 3, mb: 3, borderRadius: 3, boxShadow: '0 1px 3px rgba(23,43,77,0.08)' }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                Attendance Adjustments
              </Typography>
              <Grid container spacing={2} alignItems="center" sx={{ mb: 2 }}>
                <Grid item xs={6} sm={3}>
                  <TextField select label="Month" value={payrollMonth} onChange={(e) => setPayrollMonth(Number(e.target.value))} fullWidth>
                    {MONTHS.map((m, idx) => (
                      <MenuItem key={m} value={idx + 1}>{m}</MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <TextField label="Year" type="number" value={payrollYear} onChange={(e) => setPayrollYear(Number(e.target.value))} fullWidth />
                </Grid>
                <Grid item xs={12} sm={3}>
                  <Button variant="outlined" onClick={handleCalculatePayroll} disabled={calculating} fullWidth>
                    {calculating ? <CircularProgress size={24} /> : 'Calculate'}
                  </Button>
                </Grid>
              </Grid>

              {calculation && (
                <>
                  <Grid container spacing={2} sx={{ mb: 2 }}>
                    {[
                      { label: 'Scheduled Days', value: calculation.scheduledDays },
                      { label: 'Present', value: calculation.presentDays, color: '#4CAF50' },
                      { label: 'Late', value: calculation.lateDays, color: '#FFA726' },
                      { label: 'Absent', value: calculation.absentDays, color: '#F44336' },
                      { label: 'Half Day', value: calculation.halfDays, color: '#2196F3' },
                      { label: 'Deducted Days', value: calculation.deductedDays },
                    ].map((s) => (
                      <Grid item xs={6} sm={4} md={2} key={s.label}>
                        <Box sx={{ textAlign: 'center', p: 1.5, borderRadius: 2, bgcolor: '#F4F6FA' }}>
                          <Typography variant="h6" sx={{ fontWeight: 700, color: s.color || 'inherit' }}>{s.value}</Typography>
                          <Typography variant="caption" color="textSecondary">{s.label}</Typography>
                        </Box>
                      </Grid>
                    ))}
                  </Grid>

                  <Divider sx={{ my: 2 }} />

                  <Grid container spacing={2} sx={{ mb: 2 }}>
                    <Grid item xs={6} sm={3}>
                      <Typography variant="body2" color="textSecondary">Daily Rate</Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{formatCurrency(calculation.dailyRate)}</Typography>
                    </Grid>
                    <Grid item xs={6} sm={3}>
                      <Typography variant="body2" color="textSecondary">Attendance Deduction</Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#F44336' }}>
                        -{formatCurrency(calculation.attendanceDeduction)}
                      </Typography>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Typography variant="body2" color="textSecondary">Net Salary (this month)</Typography>
                      <Typography variant="h6" sx={{ fontWeight: 700, color: '#2563EB' }}>{formatCurrency(calculation.netSalary)}</Typography>
                    </Grid>
                  </Grid>

                  {monthRecords.length > 0 && (
                    <>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                        Late / Absent / Half Day Records — excuse to remove from deduction
                      </Typography>
                      <TableContainer sx={{ mb: 2 }}>
                        <Table size="small">
                          <TableHead>
                            <TableRow>
                              <TableCell>Date</TableCell>
                              <TableCell>Status</TableCell>
                              <TableCell align="right">Action</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {monthRecords.map((r) => (
                              <TableRow key={r.date}>
                                <TableCell>{r.date}</TableCell>
                                <TableCell>
                                  <Chip
                                    label={r.excused ? `${r.status} (Excused)` : r.status}
                                    size="small"
                                    color={r.excused ? 'success' : r.status === 'Absent' ? 'error' : 'warning'}
                                  />
                                </TableCell>
                                <TableCell align="right">
                                  <Button size="small" onClick={() => handleToggleExcuse(r)}>
                                    {r.excused ? 'Un-excuse' : 'Excuse'}
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </>
                  )}
                </>
              )}
            </Card>
          )}

          {/* ADMIN: PROFESSIONAL SALARY SLIP GENERATION + HISTORY */}
          {isAdmin && (
            <Box sx={{ mb: 3 }}>
              <PayrollSlipManager employees={employees} />
            </Box>
          )}

          {/* CURRENT SALARY (both admin preview + employee view) */}
          {salary ? (
            <Card sx={{ p: 4, mb: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 3 }}>
                Current Salary Structure
              </Typography>

              <Grid container spacing={3}>
                <Grid item xs={12} sm={6} md={3}>
                  <Card variant="outlined" sx={{ p: 2, textAlign: 'center', bgcolor: '#2563EB12' }}>
                    <Typography variant="body2" color="textSecondary">Base Salary</Typography>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#2563EB', mt: 1 }}>
                      {formatCurrency(salary.baseSalary)}
                    </Typography>
                  </Card>
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <Card variant="outlined" sx={{ p: 2, textAlign: 'center', bgcolor: '#4CAF5012' }}>
                    <Typography variant="body2" color="textSecondary">Additions</Typography>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#4CAF50', mt: 1 }}>
                      {formatCurrency(Object.values(salary.additions || {}).reduce((a, b) => a + b, 0))}
                    </Typography>
                  </Card>
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <Card variant="outlined" sx={{ p: 2, textAlign: 'center', bgcolor: '#F4433612' }}>
                    <Typography variant="body2" color="textSecondary">Deductions</Typography>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#F44336', mt: 1 }}>
                      {formatCurrency(Object.values(salary.deductions || {}).reduce((a, b) => a + b, 0))}
                    </Typography>
                  </Card>
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <Card variant="outlined" sx={{ p: 2, textAlign: 'center', bgcolor: '#2563EB12' }}>
                    <Typography variant="body2" color="textSecondary">Net Salary</Typography>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#2563EB', mt: 1 }}>
                      {formatCurrency(salary.netSalary || 0)}
                    </Typography>
                  </Card>
                </Grid>
              </Grid>

              {Object.keys(salary.additions || {}).length > 0 && (
                <Box sx={{ mt: 3 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Allowances & Bonuses</Typography>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    {Object.entries(salary.additions || {}).map(([key, val]) => (
                      <Chip key={key} label={`${key}: ${formatCurrency(val)}`} variant="outlined" />
                    ))}
                  </Box>
                </Box>
              )}

              {Object.keys(salary.deductions || {}).length > 0 && (
                <Box sx={{ mt: 3 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Deductions</Typography>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    {Object.entries(salary.deductions || {}).map(([key, val]) => (
                      <Chip key={key} label={`${key}: ${formatCurrency(val)}`} variant="outlined" color="error" />
                    ))}
                  </Box>
                </Box>
              )}

              {shift && (
                <Box sx={{ mt: 3 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Shift Schedule</Typography>
                  <Typography variant="body2" color="textSecondary">
                    {shift.shiftType} · {shift.startTime}–{shift.endTime} · {shift.workingDays.map((d) => DAYS[d].label).join(', ')}
                  </Typography>
                </Box>
              )}

              {!isAdmin && increments.length > 0 && (
                <Box sx={{ mt: 3 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Increment History</Typography>
                  {increments.map((inc) => (
                    <Typography key={inc.id} variant="body2" color="textSecondary">
                      {new Date(inc.appliedAt).toLocaleDateString()} — +{inc.percentage}% ({formatCurrency(inc.previousBase)} → {formatCurrency(inc.newBase)})
                    </Typography>
                  ))}
                </Box>
              )}
            </Card>
          ) : (
            !isAdmin && (
              <Alert severity="info" sx={{ mb: 3 }}>
                No salary structure configured yet. Please contact your admin.
              </Alert>
            )
          )}

          {/* EMPLOYEE: MY SALARY SLIPS (admin sees full history via PayrollSlipManager above) */}
          {!isAdmin && (
            <Card>
              <Box sx={{ p: 2 }}>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>My Salary Slips</Typography>
              </Box>
              <TableContainer>
                <Table>
                  <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Period</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Invoice No.</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Net Salary</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Payment</TableCell>
                      <TableCell sx={{ fontWeight: 700, textAlign: 'right' }}>Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {salarySlips.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                          No salary slips available yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      salarySlips.map((slip) => (
                        <TableRow key={slip.id} hover>
                          <TableCell sx={{ fontWeight: 600 }}>
                            {MONTHS[slip.salaryMonth - 1]} {slip.salaryYear}
                          </TableCell>
                          <TableCell>{slip.invoiceNumber}</TableCell>
                          <TableCell sx={{ fontWeight: 600, color: '#2563EB' }}>{formatCurrency(slip.netSalary)}</TableCell>
                          <TableCell>
                            <Chip label={slip.status} size="small" color={slip.status === 'Finalized' ? 'success' : 'warning'} />
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={slip.paymentStatus}
                              size="small"
                              sx={{ bgcolor: `${paymentStatusColor[slip.paymentStatus]}18`, color: paymentStatusColor[slip.paymentStatus], fontWeight: 600 }}
                            />
                          </TableCell>
                          <TableCell sx={{ textAlign: 'right' }}>
                            <IconButton size="small" onClick={() => setViewSlip(slip)}><ViewIcon fontSize="small" /></IconButton>
                            <IconButton size="small" onClick={() => downloadSalarySlipPdf(slip)}><DownloadIcon fontSize="small" /></IconButton>
                            <IconButton size="small" onClick={() => printSalarySlipPdf(slip)}><PrintIcon fontSize="small" /></IconButton>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Card>
          )}
        </>
      )}

      <Dialog open={!!viewSlip} onClose={() => setViewSlip(null)} maxWidth="md" fullWidth>
        <DialogTitle>Salary Slip</DialogTitle>
        <DialogContent dividers>{viewSlip && <SalarySlipPreview slip={viewSlip} />}</DialogContent>
        <DialogActions>
          {viewSlip && (
            <>
              <Button startIcon={<DownloadIcon />} onClick={() => downloadSalarySlipPdf(viewSlip)}>Download PDF</Button>
              <Button startIcon={<PrintIcon />} onClick={() => printSalarySlipPdf(viewSlip)}>Print</Button>
            </>
          )}
          <Button onClick={() => setViewSlip(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
        message={snackbar.message}
      />
    </Container>
  );
};

export default SalaryPage;
