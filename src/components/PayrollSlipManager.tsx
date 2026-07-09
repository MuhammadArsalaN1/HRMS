import React, { useEffect, useState } from 'react';
import {
  Box,
  Card,
  Typography,
  Grid,
  TextField,
  MenuItem,
  Button,
  CircularProgress,
  Stepper,
  Step,
  StepLabel,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  IconButton,
  Tooltip,
  Menu,
  ListItemIcon,
  ListItemText,
  Avatar,
} from '@mui/material';
import {
  Download as DownloadIcon,
  Print as PrintIcon,
  Visibility as ViewIcon,
  Lock as LockIcon,
  Replay as RegenerateIcon,
  PlaylistAddCheck as BulkIcon,
  MoreVert as MoreVertIcon,
  CheckCircle as PaidIcon,
  HourglassEmpty as PendingIcon,
  PauseCircle as HoldIcon,
  Cancel as CancelledIcon,
  Payments as PayrollIcon,
  History as HistoryIcon,
} from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import {
  generateSalarySlip,
  finalizeSalarySlip,
  regenerateSalarySlip,
  getAllSalarySlips,
  buildAttendanceSummary,
  generateAllPayroll,
  updatePaymentStatus,
  BulkGenerateResult,
} from '@/services/salarySlipService';
import { getEmployeeSalary } from '@/services/payrollService';
import { downloadSalarySlipPdf, printSalarySlipPdf } from '@/utils/salarySlipPdf';
import SalarySlipPreview from '@/components/SalarySlipPreview';
import type { SalarySlip, SalarySlipEarnings, SalarySlipDeductions, SalarySlipAttendanceSummary, PaymentStatus, User } from '@/types';

const PAYMENT_STATUSES: PaymentStatus[] = ['Pending', 'Paid', 'Hold', 'Cancelled'];

const paymentStatusColor: Record<PaymentStatus, string> = {
  Pending: '#D97706',
  Paid: '#16A34A',
  Hold: '#6B7280',
  Cancelled: '#DC2626',
};

const paymentStatusIcon: Record<PaymentStatus, React.ReactElement> = {
  Pending: <PendingIcon fontSize="small" />,
  Paid: <PaidIcon fontSize="small" />,
  Hold: <HoldIcon fontSize="small" />,
  Cancelled: <CancelledIcon fontSize="small" />,
};

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const EARNING_FIELDS: { key: keyof SalarySlipEarnings; label: string }[] = [
  { key: 'basicSalary', label: 'Basic Salary' },
  { key: 'houseRentAllowance', label: 'House Rent Allowance' },
  { key: 'medicalAllowance', label: 'Medical Allowance' },
  { key: 'transportAllowance', label: 'Transport Allowance' },
  { key: 'bonus', label: 'Bonus' },
  { key: 'overtime', label: 'Overtime' },
  { key: 'otherAllowances', label: 'Other Allowances' },
];

const DEDUCTION_FIELDS: { key: keyof SalarySlipDeductions; label: string }[] = [
  { key: 'tax', label: 'Tax' },
  { key: 'lateDeductions', label: 'Late Deductions' },
  { key: 'leaveDeductions', label: 'Leave Deductions' },
  { key: 'advanceSalary', label: 'Advance Salary' },
  { key: 'loan', label: 'Loan' },
  { key: 'providentFund', label: 'Provident Fund' },
  { key: 'otherDeductions', label: 'Other Deductions' },
];

const emptyEarnings: SalarySlipEarnings = {
  basicSalary: 0, houseRentAllowance: 0, medicalAllowance: 0, transportAllowance: 0, bonus: 0, overtime: 0, otherAllowances: 0,
};
const emptyDeductions: SalarySlipDeductions = {
  tax: 0, lateDeductions: 0, leaveDeductions: 0, advanceSalary: 0, loan: 0, providentFund: 0, otherDeductions: 0,
};

const formatCurrency = (n: number) => `Rs. ${n.toLocaleString('en-US', { minimumFractionDigits: 0 })}`;

const PayrollSlipManager: React.FC<{ employees: User[] }> = ({ employees }) => {
  const { firebaseUser } = useAuth();
  const now = new Date();

  const [snackbar, setSnackbar] = useState('');

  // ── WIZARD STATE ──────────────────────────────────────────────────
  const [step, setStep] = useState(0);
  const [wizardUid, setWizardUid] = useState('');
  const [wizardMonth, setWizardMonth] = useState(now.getMonth() + 1);
  const [wizardYear, setWizardYear] = useState(now.getFullYear());
  const [fetchingDetails, setFetchingDetails] = useState(false);
  const [wizardEmployee, setWizardEmployee] = useState<User | null>(null);
  const [earnings, setEarnings] = useState<SalarySlipEarnings>(emptyEarnings);
  const [deductions, setDeductions] = useState<SalarySlipDeductions>(emptyDeductions);
  const [attendanceSummary, setAttendanceSummary] = useState<SalarySlipAttendanceSummary>({
    workingDays: 0, present: 0, absent: 0, paidLeaves: 0, unpaidLeaves: 0, overtimeHours: 0,
  });
  const [remarks, setRemarks] = useState('');
  const [generating, setGenerating] = useState(false);

  // ── HISTORY STATE ─────────────────────────────────────────────────
  const [history, setHistory] = useState<SalarySlip[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<string>('All');
  const [viewSlip, setViewSlip] = useState<SalarySlip | null>(null);
  const [busySlipId, setBusySlipId] = useState<string | null>(null);

  const [paymentMenuAnchor, setPaymentMenuAnchor] = useState<null | HTMLElement>(null);
  const [paymentMenuSlip, setPaymentMenuSlip] = useState<SalarySlip | null>(null);

  // ── BULK GENERATE STATE ───────────────────────────────────────────
  const [openBulkModal, setOpenBulkModal] = useState(false);
  const [bulkMonth, setBulkMonth] = useState(now.getMonth() + 1);
  const [bulkYear, setBulkYear] = useState(now.getFullYear());
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkResult, setBulkResult] = useState<BulkGenerateResult | null>(null);

  const loadHistory = async () => {
    if (!firebaseUser?.uid) return;
    try {
      setLoadingHistory(true);
      const slips = await getAllSalarySlips(firebaseUser.uid);
      setHistory(slips);
    } catch (err: any) {
      setSnackbar(err.message);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid]);

  const resetWizard = () => {
    setStep(0);
    setWizardUid('');
    setWizardEmployee(null);
    setEarnings(emptyEarnings);
    setDeductions(emptyDeductions);
    setAttendanceSummary({ workingDays: 0, present: 0, absent: 0, paidLeaves: 0, unpaidLeaves: 0, overtimeHours: 0 });
    setRemarks('');
  };

  // STEP 1 → 2: fetch employee details + existing salary + attendance summary
  const handleFetchAndProceed = async () => {
    if (!wizardUid || !firebaseUser?.uid) return;
    const emp = employees.find((e) => e.uid === wizardUid);
    if (!emp) return;
    try {
      setFetchingDetails(true);
      setWizardEmployee(emp);
      const [salary, summary] = await Promise.all([
        getEmployeeSalary(firebaseUser.uid, wizardUid),
        buildAttendanceSummary(wizardUid, wizardMonth, wizardYear),
      ]);
      setEarnings({ ...emptyEarnings, basicSalary: salary?.baseSalary || 0 });
      setDeductions(emptyDeductions);
      setAttendanceSummary(summary);
      setStep(1);
    } catch (err: any) {
      setSnackbar(err.message);
    } finally {
      setFetchingDetails(false);
    }
  };

  const grossSalary = Object.values(earnings).reduce((a, b) => a + (Number(b) || 0), 0);
  const totalDeductions = Object.values(deductions).reduce((a, b) => a + (Number(b) || 0), 0);
  const netSalary = Math.max(grossSalary - totalDeductions, 0);

  const previewSlip: SalarySlip | null = wizardEmployee
    ? {
        id: 'preview',
        invoiceNumber: 'INV-PREVIEW',
        payrollSlipNumber: 'PAY-PREVIEW',
        version: 1,
        employeeId: wizardEmployee.employeeId,
        uid: wizardEmployee.uid,
        employeeName: wizardEmployee.fullName,
        department: wizardEmployee.department,
        designation: wizardEmployee.designation || '',
        email: wizardEmployee.email,
        cellNumber: wizardEmployee.phone,
        cnic: wizardEmployee.cnic,
        joiningDate: wizardEmployee.joiningDate,
        salaryMonth: wizardMonth,
        salaryYear: wizardYear,
        earnings,
        deductions,
        grossSalary,
        totalDeductions,
        netSalary,
        attendanceSummary,
        status: 'Draft',
        paymentStatus: 'Pending',
        generatedBy: firebaseUser?.uid || '',
        generatedDate: new Date().toISOString(),
        remarks,
        verificationToken: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    : null;

  const handleGenerate = async (finalize: boolean) => {
    if (!firebaseUser?.uid || !wizardEmployee) return;
    try {
      setGenerating(true);
      const slip = await generateSalarySlip(firebaseUser.uid, {
        uid: wizardEmployee.uid,
        employeeId: wizardEmployee.employeeId,
        employeeName: wizardEmployee.fullName,
        department: wizardEmployee.department,
        designation: wizardEmployee.designation || '',
        email: wizardEmployee.email,
        cellNumber: wizardEmployee.phone,
        cnic: wizardEmployee.cnic,
        joiningDate: wizardEmployee.joiningDate,
        salaryMonth: wizardMonth,
        salaryYear: wizardYear,
        earnings,
        deductions,
        attendanceSummary,
        remarks,
      });
      if (finalize) {
        await finalizeSalarySlip(firebaseUser.uid, slip.id);
      }
      setSnackbar(finalize ? 'Salary slip generated and finalized' : 'Salary slip saved as draft');
      resetWizard();
      await loadHistory();
    } catch (err: any) {
      setSnackbar(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleFinalize = async (slip: SalarySlip) => {
    if (!firebaseUser?.uid) return;
    try {
      setBusySlipId(slip.id);
      await finalizeSalarySlip(firebaseUser.uid, slip.id);
      setSnackbar('Slip finalized and locked');
      await loadHistory();
    } catch (err: any) {
      setSnackbar(err.message);
    } finally {
      setBusySlipId(null);
    }
  };

  const handleRegenerate = async (slip: SalarySlip) => {
    if (!firebaseUser?.uid) return;
    const reason = window.prompt('What are you correcting? (kept for the version history)') || '';
    try {
      setBusySlipId(slip.id);
      await regenerateSalarySlip(firebaseUser.uid, slip.id, { remarks: reason });
      setSnackbar('New draft version created — edit and re-finalize when ready');
      await loadHistory();
    } catch (err: any) {
      setSnackbar(err.message);
    } finally {
      setBusySlipId(null);
    }
  };

  const handleOpenPaymentMenu = (e: React.MouseEvent<HTMLElement>, slip: SalarySlip) => {
    setPaymentMenuAnchor(e.currentTarget);
    setPaymentMenuSlip(slip);
  };

  const handleClosePaymentMenu = () => {
    setPaymentMenuAnchor(null);
    setPaymentMenuSlip(null);
  };

  const handleQuickPaymentStatus = async (status: PaymentStatus) => {
    if (!firebaseUser?.uid || !paymentMenuSlip) return;
    try {
      setBusySlipId(paymentMenuSlip.id);
      await updatePaymentStatus(firebaseUser.uid, paymentMenuSlip.id, status);
      setSnackbar(`Payment marked ${status}`);
      await loadHistory();
    } catch (err: any) {
      setSnackbar(err.message);
    } finally {
      setBusySlipId(null);
      handleClosePaymentMenu();
    }
  };

  const handleBulkGenerate = async () => {
    if (!firebaseUser?.uid) return;
    try {
      setBulkRunning(true);
      setBulkResult(null);
      const result = await generateAllPayroll(firebaseUser.uid, employees, bulkMonth, bulkYear);
      setBulkResult(result);
      await loadHistory();
    } catch (err: any) {
      setSnackbar(err.message);
    } finally {
      setBulkRunning(false);
    }
  };

  const filteredHistory = history.filter((s) => {
    if (paymentFilter !== 'All' && s.paymentStatus !== paymentFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      s.employeeId.toLowerCase().includes(q) ||
      s.employeeName.toLowerCase().includes(q) ||
      s.payrollSlipNumber.toLowerCase().includes(q) ||
      s.invoiceNumber.toLowerCase().includes(q) ||
      s.department.toLowerCase().includes(q) ||
      `${MONTHS[s.salaryMonth - 1]} ${s.salaryYear}`.toLowerCase().includes(q)
    );
  });

  const payrollStats = {
    total: history.length,
    paid: history.filter((s) => s.paymentStatus === 'Paid').length,
    pending: history.filter((s) => s.paymentStatus === 'Pending').length,
    hold: history.filter((s) => s.paymentStatus === 'Hold').length,
    cancelled: history.filter((s) => s.paymentStatus === 'Cancelled').length,
    paidValue: history.filter((s) => s.paymentStatus === 'Paid').reduce((sum, s) => sum + s.netSalary, 0),
    pendingValue: history
      .filter((s) => s.paymentStatus === 'Pending' || s.paymentStatus === 'Hold')
      .reduce((sum, s) => sum + s.netSalary, 0),
  };

  const exportCsv = () => {
    const headers = ['Invoice No', 'Payroll Slip No', 'Employee ID', 'Employee', 'Department', 'Month', 'Year', 'Gross', 'Deductions', 'Net', 'Status', 'Payment Status'];
    const rows = filteredHistory.map((s) => [
      s.invoiceNumber, s.payrollSlipNumber, s.employeeId, s.employeeName, s.department,
      MONTHS[s.salaryMonth - 1], s.salaryYear, s.grossSalary, s.totalDeductions, s.netSalary, s.status, s.paymentStatus,
    ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `payroll_history_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Box>
      {snackbar && (
        <Box
          sx={{
            mb: 2,
            px: 2,
            py: 1.25,
            borderRadius: 2,
            bgcolor: '#EFF4FF',
            border: '1px solid #DCE6FB',
            cursor: 'pointer',
          }}
          onClick={() => setSnackbar('')}
        >
          <Typography variant="body2" sx={{ color: '#2563EB', fontWeight: 600 }}>{snackbar}</Typography>
        </Box>
      )}

      {/* PAYROLL OVERVIEW */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {[
          { label: 'Total Slips', value: payrollStats.total, color: '#2563EB' },
          { label: 'Paid', value: payrollStats.paid, color: paymentStatusColor.Paid },
          { label: 'Pending', value: payrollStats.pending, color: paymentStatusColor.Pending },
          { label: 'On Hold', value: payrollStats.hold, color: paymentStatusColor.Hold },
          { label: 'Cancelled', value: payrollStats.cancelled, color: paymentStatusColor.Cancelled },
          { label: 'Paid Out', value: formatCurrency(payrollStats.paidValue), color: paymentStatusColor.Paid },
        ].map((s) => (
          <Grid item xs={6} sm={4} md={2} key={s.label}>
            <Card
              sx={{
                p: 1.75,
                textAlign: 'center',
                borderRadius: 3,
                background: `linear-gradient(135deg, ${s.color}18 0%, ${s.color}08 100%)`,
                border: `1px solid ${s.color}30`,
              }}
            >
              <Typography variant="h6" sx={{ fontWeight: 800, color: s.color }}>{s.value}</Typography>
              <Typography variant="caption" color="textSecondary">{s.label}</Typography>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* GENERATE WIZARD */}
      <Card sx={{ p: 3, mb: 3, borderRadius: 3, boxShadow: '0 1px 3px rgba(23,43,77,0.08)' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Avatar sx={{ bgcolor: '#2563EB15', color: '#2563EB', width: 40, height: 40 }}>
              <PayrollIcon fontSize="small" />
            </Avatar>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>Generate Salary Slip</Typography>
              <Typography variant="caption" color="textSecondary">Create a new payslip with auto-fetched attendance</Typography>
            </Box>
          </Box>
          <Button size="small" variant="outlined" startIcon={<BulkIcon />} onClick={() => setOpenBulkModal(true)}>
            Generate All Payroll
          </Button>
        </Box>

        <Stepper activeStep={step} sx={{ mb: 3 }}>
          <Step><StepLabel>Select Employee</StepLabel></Step>
          <Step><StepLabel>Salary Details</StepLabel></Step>
          <Step><StepLabel>Preview & Generate</StepLabel></Step>
        </Stepper>

        {step === 0 && (
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={5}>
              <TextField select label="Employee" value={wizardUid} onChange={(e) => setWizardUid(e.target.value)} fullWidth>
                <MenuItem value="">— Select —</MenuItem>
                {employees.map((emp) => (
                  <MenuItem key={emp.uid} value={emp.uid}>{emp.fullName} ({emp.employeeId}) — {emp.department}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={6} sm={3}>
              <TextField select label="Salary Month" value={wizardMonth} onChange={(e) => setWizardMonth(Number(e.target.value))} fullWidth>
                {MONTHS.map((m, idx) => <MenuItem key={m} value={idx + 1}>{m}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={6} sm={2}>
              <TextField label="Salary Year" type="number" value={wizardYear} onChange={(e) => setWizardYear(Number(e.target.value))} fullWidth />
            </Grid>
            <Grid item xs={12} sm={2}>
              <Button variant="contained" onClick={handleFetchAndProceed} disabled={!wizardUid || fetchingDetails} fullWidth>
                {fetchingDetails ? <CircularProgress size={24} /> : 'Next'}
              </Button>
            </Grid>
          </Grid>
        )}

        {step === 1 && wizardEmployee && (
          <Box>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
              {wizardEmployee.fullName} · {wizardEmployee.email} · {wizardEmployee.phone} · CNIC {wizardEmployee.cnic} · Joined {wizardEmployee.joiningDate}
            </Typography>

            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: '#16A34A' }}>Earnings</Typography>
            <Grid container spacing={2} sx={{ mb: 2 }}>
              {EARNING_FIELDS.map((f) => (
                <Grid item xs={6} sm={4} md={3} key={f.key}>
                  <TextField
                    label={f.label}
                    type="number"
                    size="small"
                    fullWidth
                    value={earnings[f.key]}
                    onChange={(e) => setEarnings((prev) => ({ ...prev, [f.key]: Number(e.target.value) || 0 }))}
                  />
                </Grid>
              ))}
            </Grid>
            <Typography variant="body2" sx={{ mb: 3 }}>Total Earnings: <strong>{formatCurrency(grossSalary)}</strong></Typography>

            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: '#DC2626' }}>Deductions</Typography>
            <Grid container spacing={2} sx={{ mb: 2 }}>
              {DEDUCTION_FIELDS.map((f) => (
                <Grid item xs={6} sm={4} md={3} key={f.key}>
                  <TextField
                    label={f.label}
                    type="number"
                    size="small"
                    fullWidth
                    value={deductions[f.key]}
                    onChange={(e) => setDeductions((prev) => ({ ...prev, [f.key]: Number(e.target.value) || 0 }))}
                  />
                </Grid>
              ))}
            </Grid>
            <Typography variant="body2" sx={{ mb: 3 }}>Total Deductions: <strong>{formatCurrency(totalDeductions)}</strong></Typography>

            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Attendance Summary (auto-fetched)</Typography>
            <Grid container spacing={1} sx={{ mb: 2 }}>
              {[
                ['Working Days', attendanceSummary.workingDays],
                ['Present', attendanceSummary.present],
                ['Absent', attendanceSummary.absent],
                ['Paid Leaves', attendanceSummary.paidLeaves],
                ['Unpaid Leaves', attendanceSummary.unpaidLeaves],
                ['Overtime Hrs', attendanceSummary.overtimeHours],
              ].map(([label, value]) => (
                <Grid item xs={4} sm={2} key={label as string}>
                  <Box sx={{ textAlign: 'center', p: 1, bgcolor: '#F4F6FA', borderRadius: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{value}</Typography>
                    <Typography variant="caption" color="textSecondary">{label}</Typography>
                  </Box>
                </Grid>
              ))}
            </Grid>

            <TextField label="Remarks (optional)" value={remarks} onChange={(e) => setRemarks(e.target.value)} fullWidth multiline rows={2} sx={{ mb: 2 }} />

            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button onClick={() => setStep(0)}>Back</Button>
              <Button variant="contained" onClick={() => setStep(2)}>Next: Preview</Button>
            </Box>
          </Box>
        )}

        {step === 2 && previewSlip && (
          <Box>
            <Card variant="outlined" sx={{ mb: 3 }}>
              <SalarySlipPreview slip={previewSlip} />
            </Card>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Button onClick={() => setStep(1)}>Back / Edit</Button>
              <Button variant="outlined" onClick={() => handleGenerate(false)} disabled={generating}>
                {generating ? <CircularProgress size={20} /> : 'Save as Draft'}
              </Button>
              <Button variant="contained" onClick={() => handleGenerate(true)} disabled={generating}>
                {generating ? <CircularProgress size={20} /> : 'Generate & Finalize'}
              </Button>
            </Box>
          </Box>
        )}
      </Card>

      {/* PAYROLL HISTORY */}
      <Card sx={{ p: 3, borderRadius: 3, boxShadow: '0 1px 3px rgba(23,43,77,0.08)' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Avatar sx={{ bgcolor: '#2563EB15', color: '#2563EB', width: 40, height: 40 }}>
              <HistoryIcon fontSize="small" />
            </Avatar>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>Payroll History</Typography>
          </Box>
          <Button size="small" variant="outlined" startIcon={<DownloadIcon />} onClick={exportCsv}>Export CSV</Button>
        </Box>
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <TextField
            placeholder="Search by Employee ID, Name, Slip No., Invoice No., Month, or Department"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            fullWidth
            size="small"
            sx={{ flex: 1, minWidth: 260 }}
          />
          <TextField
            select
            label="Payment Status"
            size="small"
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            sx={{ minWidth: 170 }}
          >
            <MenuItem value="All">All Payment Statuses</MenuItem>
            {PAYMENT_STATUSES.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
          </TextField>
        </Box>

        {loadingHistory ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress /></Box>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ backgroundColor: '#F4F6FA' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Invoice No.</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Slip No.</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Employee</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Period</TableCell>
                  <TableCell sx={{ fontWeight: 700 }} align="right">Net Salary</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Payment</TableCell>
                  <TableCell sx={{ fontWeight: 700 }} align="center">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredHistory.length === 0 ? (
                  <TableRow><TableCell colSpan={8} align="center" sx={{ py: 3, color: 'text.secondary' }}>No payroll records found.</TableCell></TableRow>
                ) : (
                  filteredHistory.map((slip) => (
                    <TableRow key={slip.id} hover>
                      <TableCell>{slip.invoiceNumber}</TableCell>
                      <TableCell>{slip.payrollSlipNumber}</TableCell>
                      <TableCell>{slip.employeeName}</TableCell>
                      <TableCell>{MONTHS[slip.salaryMonth - 1]} {slip.salaryYear}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>{formatCurrency(slip.netSalary)}</TableCell>
                      <TableCell>
                        <Chip label={slip.status} size="small" color={slip.status === 'Finalized' ? 'success' : 'warning'} />
                      </TableCell>
                      <TableCell>
                        <Chip
                          icon={paymentStatusIcon[slip.paymentStatus]}
                          label={slip.paymentStatus}
                          size="small"
                          sx={{
                            bgcolor: `${paymentStatusColor[slip.paymentStatus]}18`,
                            color: paymentStatusColor[slip.paymentStatus],
                            fontWeight: 600,
                            '& .MuiChip-icon': { color: paymentStatusColor[slip.paymentStatus] },
                          }}
                        />
                      </TableCell>
                      <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                        <Tooltip title="View">
                          <IconButton size="small" onClick={() => setViewSlip(slip)}><ViewIcon fontSize="small" /></IconButton>
                        </Tooltip>
                        <Tooltip title="Download PDF">
                          <IconButton size="small" onClick={() => downloadSalarySlipPdf(slip)}><DownloadIcon fontSize="small" /></IconButton>
                        </Tooltip>
                        <Tooltip title="Print">
                          <IconButton size="small" onClick={() => printSalarySlipPdf(slip)}><PrintIcon fontSize="small" /></IconButton>
                        </Tooltip>
                        {slip.status === 'Draft' && (
                          <Tooltip title="Finalize & Lock">
                            <IconButton size="small" onClick={() => handleFinalize(slip)} disabled={busySlipId === slip.id}>
                              <LockIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        <Tooltip title="Regenerate (correction)">
                          <IconButton size="small" onClick={() => handleRegenerate(slip)} disabled={busySlipId === slip.id}>
                            <RegenerateIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Payment Status">
                          <IconButton size="small" onClick={(e) => handleOpenPaymentMenu(e, slip)} disabled={busySlipId === slip.id}>
                            <MoreVertIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>

      {/* PAYMENT STATUS QUICK MENU */}
      <Menu anchorEl={paymentMenuAnchor} open={Boolean(paymentMenuAnchor)} onClose={handleClosePaymentMenu}>
        {PAYMENT_STATUSES.map((s) => (
          <MenuItem key={s} onClick={() => handleQuickPaymentStatus(s)} disabled={paymentMenuSlip?.paymentStatus === s}>
            <ListItemIcon sx={{ color: paymentStatusColor[s] }}>{paymentStatusIcon[s]}</ListItemIcon>
            <ListItemText>Mark {s}</ListItemText>
          </MenuItem>
        ))}
      </Menu>

      {/* VIEW SLIP MODAL */}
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

      {/* BULK GENERATE MODAL */}
      <Dialog open={openBulkModal} onClose={() => !bulkRunning && setOpenBulkModal(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Generate All Payroll</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
            Creates a Draft slip for every employee with a configured base salary, using their current salary
            settings and auto-fetched attendance. Review and finalize each one afterward — this doesn't
            auto-finalize or send anything.
          </Typography>
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid item xs={6}>
              <TextField select label="Month" value={bulkMonth} onChange={(e) => setBulkMonth(Number(e.target.value))} fullWidth>
                {MONTHS.map((m, idx) => <MenuItem key={m} value={idx + 1}>{m}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={6}>
              <TextField label="Year" type="number" value={bulkYear} onChange={(e) => setBulkYear(Number(e.target.value))} fullWidth />
            </Grid>
          </Grid>

          {bulkResult && (
            <Box>
              <Typography variant="body2" sx={{ color: '#16A34A', mb: 1 }}>✓ {bulkResult.succeeded.length} generated</Typography>
              {bulkResult.failed.length > 0 && (
                <Box>
                  <Typography variant="body2" sx={{ color: '#DC2626', mb: 0.5 }}>✗ {bulkResult.failed.length} skipped:</Typography>
                  {bulkResult.failed.map((f, i) => (
                    <Typography key={i} variant="caption" color="textSecondary" sx={{ display: 'block' }}>
                      {f.employeeName}: {f.error}
                    </Typography>
                  ))}
                </Box>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setOpenBulkModal(false); setBulkResult(null); }} disabled={bulkRunning}>Close</Button>
          <Button variant="contained" onClick={handleBulkGenerate} disabled={bulkRunning}>
            {bulkRunning ? <CircularProgress size={20} /> : 'Run'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default PayrollSlipManager;
