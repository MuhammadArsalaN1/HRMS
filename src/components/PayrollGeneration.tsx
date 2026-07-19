import React, { useEffect, useState } from 'react';
import {
  Box,
  Card,
  Typography,
  Button,
  Alert,
  CircularProgress,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stepper,
  Step,
  StepLabel,
  TextField,
  Paper,
  LinearProgress,
} from '@mui/material';
import {
  PlayArrow as GenerateIcon,
  CheckCircle as CheckIcon,
  Download as DownloadIcon,
  Close as CloseIcon,
} from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import {
  createPayrollPeriod,
  getPayrollPeriod,
  generateEmployeePayroll,
  updatePayrollPeriodStatus,
} from '@/services/enterprisePayrollService';
import { getAllEmployees } from '@/services/employeeService';
import { getAttendanceSummary } from '@/services/enhancedAttendanceService';
import { isPrimaryAdmin, formatCurrency, formatPayrollPeriod, getCurrentPayrollPeriod } from '@/utils/payrollUtils';
import { User, EmployeePayroll } from '@/types';

const PAYROLL_STEPS = ['Select Period', 'Preview Calculations', 'Generate', 'Approve', 'Publish'];

interface GenerationState {
  selectedYear: number;
  selectedMonth: number;
  employees: User[];
  selectedEmployees: Set<string>;
  payrollData: Map<string, EmployeePayroll>;
  status: 'idle' | 'generating' | 'success' | 'error';
  error: string | null;
}

const PayrollGeneration: React.FC = () => {
  const { currentUser, firebaseUser } = useAuth();
  const [step, setStep] = useState(0);
  const [state, setState] = useState<GenerationState>({
    selectedYear: getCurrentPayrollPeriod().year,
    selectedMonth: getCurrentPayrollPeriod().month,
    employees: [],
    selectedEmployees: new Set(),
    payrollData: new Map(),
    status: 'idle',
    error: null,
  });
  const [loading, setLoading] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<string | null>(null);

  const isPrimary = isPrimaryAdmin(currentUser);

  // Load employees on mount
  useEffect(() => {
    const loadEmployees = async () => {
      try {
        setLoading(true);
        const users = await getAllEmployees();
        const activeUsers = users.filter((u) => u.status === 'active');
        setState((prev) => ({
          ...prev,
          employees: activeUsers,
          selectedEmployees: new Set(activeUsers.map((u) => u.uid)),
        }));
      } catch (err: any) {
        setState((prev) => ({ ...prev, error: 'Failed to load employees' }));
      } finally {
        setLoading(false);
      }
    };

    loadEmployees();
  }, []);

  const handleSelectEmployee = (uid: string, selected: boolean) => {
    setState((prev) => {
      const newSelected = new Set(prev.selectedEmployees);
      if (selected) {
        newSelected.add(uid);
      } else {
        newSelected.delete(uid);
      }
      return { ...prev, selectedEmployees: newSelected };
    });
  };

  const handleSelectAll = (selected: boolean) => {
    setState((prev) => ({
      ...prev,
      selectedEmployees: selected ? new Set(prev.employees.map((e) => e.uid)) : new Set(),
    }));
  };

  const handleGeneratePayroll = async () => {
    if (!firebaseUser?.uid || state.selectedEmployees.size === 0) {
      setState((prev) => ({
        ...prev,
        error: 'Please select at least one employee',
      }));
      return;
    }

    try {
      setState((prev) => ({ ...prev, status: 'generating', error: null }));

      // Create payroll period if not exists
      const periodId = `payroll_${state.selectedYear}_${String(state.selectedMonth).padStart(2, '0')}`;

      let period = await getPayrollPeriod(firebaseUser.uid, periodId);
      if (!period) {
        await createPayrollPeriod(firebaseUser.uid, state.selectedYear, state.selectedMonth);
      }

      const payrollMap = new Map<string, EmployeePayroll>();

      // Generate payroll for each selected employee
      for (const empUid of state.selectedEmployees) {
        const emp = state.employees.find((e) => e.uid === empUid);
        if (!emp) continue;

        try {
          // Get attendance summary for the month
          const monthStart = new Date(state.selectedYear, state.selectedMonth - 1, 1).toISOString().split('T')[0];
          const monthEnd = new Date(state.selectedYear, state.selectedMonth, 0).toISOString().split('T')[0];
          const attendanceSummary = await getAttendanceSummary(
            empUid,
            monthStart,
            monthEnd
          );

          const baseSalary = emp.salary || 0;
          const payrollData: EmployeePayroll = {
            uid: empUid,
            payrollPeriod: periodId,
            baseSalary,
            allowances: 0,
            bonuses: 0,
            overtime: 0,
            standardDeductions: 0,
            lateDeduction: attendanceSummary?.lateMinutes ? Math.floor(attendanceSummary.lateMinutes / 60) * (baseSalary / 22 / 8) : 0,
            leaveDeduction: 0,
            otherDeductions: 0,
            grossSalary: baseSalary,
            totalDeductions: attendanceSummary?.lateMinutes ? Math.floor(attendanceSummary.lateMinutes / 60) * (baseSalary / 22 / 8) : 0,
            netSalary: baseSalary - (attendanceSummary?.lateMinutes ? Math.floor(attendanceSummary.lateMinutes / 60) * (baseSalary / 22 / 8) : 0),
            attendanceData: attendanceSummary || undefined,
            status: 'Draft',
            version: 1,
            createdAt: new Date().toISOString(),
            createdBy: firebaseUser.uid,
          };

          await generateEmployeePayroll(
            firebaseUser.uid,
            empUid,
            state.selectedYear,
            state.selectedMonth,
            payrollData
          );

          payrollMap.set(empUid, payrollData);
        } catch (err: any) {
          console.error(`Failed to generate payroll for ${emp.fullName}:`, err);
        }
      }

      setState((prev) => ({
        ...prev,
        payrollData: payrollMap,
        status: 'success',
      }));

      setStep(2); // Move to success step
    } catch (err: any) {
      setState((prev) => ({
        ...prev,
        status: 'error',
        error: err.message || 'Failed to generate payroll',
      }));
    }
  };

  const handleApprovePayroll = async () => {
    if (!firebaseUser?.uid) return;

    try {
      setLoading(true);
      const periodId = `payroll_${state.selectedYear}_${String(state.selectedMonth).padStart(2, '0')}`;
      await updatePayrollPeriodStatus(firebaseUser.uid, periodId, 'Approved');
      setStep(3);
    } catch (err: any) {
      setState((prev) => ({
        ...prev,
        error: err.message || 'Failed to approve payroll',
      }));
    } finally {
      setLoading(false);
    }
  };

  const handlePublishPayroll = async () => {
    if (!firebaseUser?.uid) return;

    try {
      setLoading(true);
      const periodId = `payroll_${state.selectedYear}_${String(state.selectedMonth).padStart(2, '0')}`;
      await updatePayrollPeriodStatus(firebaseUser.uid, periodId, 'Published');
      setStep(4);
    } catch (err: any) {
      setState((prev) => ({
        ...prev,
        error: err.message || 'Failed to publish payroll',
      }));
    } finally {
      setLoading(false);
    }
  };

  if (!isPrimary) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">
          Access Denied: Only the Primary Administrator can generate payroll.
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>
          Payroll Generation Workflow
        </Typography>
        <Stepper activeStep={step}>
          {PAYROLL_STEPS.map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>
      </Box>

      {state.error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {state.error}
        </Alert>
      )}

      {state.status === 'success' && (
        <Alert severity="success" sx={{ mb: 3 }}>
          Payroll generated successfully for {state.payrollData.size} employees
        </Alert>
      )}

      {/* Step 1: Select Period & Employees */}
      {step === 0 && (
        <Card sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 3 }}>
            Select Payroll Period & Employees
          </Typography>

          <Grid container spacing={3} sx={{ mb: 4 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Year"
                type="number"
                value={state.selectedYear}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    selectedYear: parseInt(e.target.value),
                  }))
                }
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Month"
                type="number"
                inputProps={{ min: 1, max: 12 }}
                value={state.selectedMonth}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    selectedMonth: parseInt(e.target.value),
                  }))
                }
              />
            </Grid>
          </Grid>

          <Box sx={{ mb: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Employees ({state.selectedEmployees.size}/{state.employees.length})
              </Typography>
              <Button
                size="small"
                onClick={() => handleSelectAll(true)}
              >
                Select All
              </Button>
              <Button
                size="small"
                onClick={() => handleSelectAll(false)}
              >
                Deselect All
              </Button>
            </Box>

            <TableContainer sx={{ maxHeight: '400px', overflow: 'auto' }}>
              <Table size="small">
                <TableHead sx={{ position: 'sticky', top: 0, bgcolor: '#f5f5f5' }}>
                  <TableRow>
                    <TableCell>
                      <input
                        type="checkbox"
                        checked={state.selectedEmployees.size === state.employees.length}
                        onChange={(e) => handleSelectAll(e.target.checked)}
                      />
                    </TableCell>
                    <TableCell>Employee</TableCell>
                    <TableCell align="right">Base Salary</TableCell>
                    <TableCell>Role</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {state.employees.map((emp) => (
                    <TableRow key={emp.uid}>
                      <TableCell>
                        <input
                          type="checkbox"
                          checked={state.selectedEmployees.has(emp.uid)}
                          onChange={(e) => handleSelectEmployee(emp.uid, e.target.checked)}
                        />
                      </TableCell>
                      <TableCell>{emp.fullName}</TableCell>
                      <TableCell align="right">{formatCurrency(emp.salary || 0)}</TableCell>
                      <TableCell>{emp.role}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>

          <Box sx={{ display: 'flex', gap: 2 }}>
            <Button
              variant="contained"
              color="primary"
              startIcon={<GenerateIcon />}
              onClick={handleGeneratePayroll}
              disabled={state.selectedEmployees.size === 0 || state.status === 'generating'}
            >
              {state.status === 'generating' ? 'Generating...' : 'Generate Payroll'}
            </Button>
          </Box>
        </Card>
      )}

      {/* Step 2: Preview */}
      {step === 1 && (
        <Card sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 3 }}>
            Review Payroll Calculations
          </Typography>

          <Box sx={{ mb: 3 }}>
            <Typography variant="subtitle2">
              Period: {formatPayrollPeriod(state.selectedYear, state.selectedMonth)}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Total Employees: {state.payrollData.size}
            </Typography>
          </Box>

          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: '#f5f5f5' }}>
                <TableRow>
                  <TableCell>Employee</TableCell>
                  <TableCell align="right">Gross Salary</TableCell>
                  <TableCell align="right">Deductions</TableCell>
                  <TableCell align="right">Net Salary</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {Array.from(state.payrollData.values()).map((payroll) => (
                  <TableRow key={payroll.uid}>
                    <TableCell>
                      {state.employees.find((e) => e.uid === payroll.uid)?.fullName}
                    </TableCell>
                    <TableCell align="right">
                      {formatCurrency(payroll.grossSalary)}
                    </TableCell>
                    <TableCell align="right">
                      {formatCurrency(payroll.totalDeductions)}
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      {formatCurrency(payroll.netSalary)}
                    </TableCell>
                    <TableCell>
                      <Chip label={payroll.status} size="small" variant="outlined" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <Box sx={{ display: 'flex', gap: 2, mt: 3 }}>
            <Button variant="outlined" onClick={() => setStep(0)}>
              Back
            </Button>
            <Button
              variant="contained"
              color="success"
              startIcon={<CheckIcon />}
              onClick={() => setStep(2)}
            >
              Approve & Proceed
            </Button>
          </Box>
        </Card>
      )}

      {/* Step 3: Generated */}
      {step === 2 && (
        <Card sx={{ p: 3 }}>
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <CheckIcon sx={{ fontSize: 60, color: '#4CAF50', mb: 2 }} />
            <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
              Payroll Generated Successfully
            </Typography>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 4 }}>
              {state.payrollData.size} employees processed for{' '}
              {formatPayrollPeriod(state.selectedYear, state.selectedMonth)}
            </Typography>

            <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
              <Button
                variant="contained"
                color="success"
                startIcon={<CheckIcon />}
                onClick={handleApprovePayroll}
                disabled={loading}
              >
                {loading ? 'Approving...' : 'Approve Payroll'}
              </Button>
              <Button variant="outlined" onClick={() => setStep(0)}>
                Start Over
              </Button>
            </Box>
          </Box>
        </Card>
      )}

      {/* Step 4: Approved */}
      {step === 3 && (
        <Card sx={{ p: 3 }}>
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <CheckIcon sx={{ fontSize: 60, color: '#2196F3', mb: 2 }} />
            <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
              Payroll Approved
            </Typography>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 4 }}>
              Ready to publish and process payments
            </Typography>

            <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
              <Button
                variant="contained"
                startIcon={<DownloadIcon />}
                onClick={handlePublishPayroll}
                disabled={loading}
              >
                {loading ? 'Publishing...' : 'Publish Payroll'}
              </Button>
            </Box>
          </Box>
        </Card>
      )}

      {/* Step 5: Published */}
      {step === 4 && (
        <Card sx={{ p: 3 }}>
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <CheckIcon sx={{ fontSize: 60, color: '#4CAF50', mb: 2 }} />
            <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
              Payroll Published
            </Typography>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 4 }}>
              Employees can now view and download their salary slips
            </Typography>

            <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
              <Button variant="contained" onClick={() => setStep(0)}>
                Generate Another Period
              </Button>
            </Box>
          </Box>
        </Card>
      )}
    </Box>
  );
};

export default PayrollGeneration;
