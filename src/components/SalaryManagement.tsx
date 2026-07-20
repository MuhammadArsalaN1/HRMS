import React, { useEffect, useState } from 'react';
import {
  Box,
  Card,
  Typography,
  TextField,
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
  Autocomplete,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import {
  Save as SaveIcon,
  History as HistoryIcon,
  Edit as EditIcon,
} from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import {
  setEmployeeBaseSalary,
  getEmployeeSalaryHistory,
  getCurrentEmployeeBaseSalary,
} from '@/services/enterprisePayrollService';
import { isPrimaryAdmin, formatCurrency, formatDate } from '@/utils/payrollUtils';
import { getAllEmployees } from '@/services/employeeService';
import { User, SalaryRecord } from '@/types';

const SalaryManagement: React.FC = () => {
  const { currentUser, firebaseUser } = useAuth();
  const [employees, setEmployees] = useState<User[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<User | null>(null);
  const [currentSalary, setCurrentSalary] = useState<number | null>(null);
  const [newSalary, setNewSalary] = useState<string>('');
  const [effectiveDate, setEffectiveDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [reason, setReason] = useState<string>('Annual Increment');
  const [salaryHistory, setSalaryHistory] = useState<SalaryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isPrimary = isPrimaryAdmin(currentUser);

  // Load all employees on mount
  useEffect(() => {
    const loadEmployees = async () => {
      try {
        setLoading(true);
        const users = await getAllEmployees(firebaseUser?.uid); // SECURITY: Pass callerUid for permission filtering
        const activeEmployees = users.filter(
          (u) => u.status === 'active'
        );
        setEmployees(activeEmployees);
      } catch (err: any) {
        setError('Failed to load employees');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadEmployees();
  }, []);

  // Load salary data when employee is selected
  useEffect(() => {
    if (!selectedEmployee?.uid || !firebaseUser?.uid) return;

    const loadSalaryData = async () => {
      try {
        setLoading(true);
        setError(null);

        const [current, history] = await Promise.all([
          getCurrentEmployeeBaseSalary(firebaseUser.uid, selectedEmployee.uid),
          getEmployeeSalaryHistory(firebaseUser.uid, selectedEmployee.uid),
        ]);

        setCurrentSalary(current);
        setSalaryHistory(history);
        setNewSalary('');
      } catch (err: any) {
        setError(err.message || 'Failed to load salary data');
      } finally {
        setLoading(false);
      }
    };

    loadSalaryData();
  }, [selectedEmployee, firebaseUser?.uid]);

  const handleSetSalary = async () => {
    if (!firebaseUser?.uid || !selectedEmployee?.uid || !newSalary) {
      setError('Please fill all required fields');
      return;
    }

    const salary = parseFloat(newSalary);
    if (isNaN(salary) || salary <= 0) {
      setError('Salary must be a valid positive number');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      setSuccess(null);

      await setEmployeeBaseSalary(
        firebaseUser.uid,
        selectedEmployee.uid,
        salary,
        effectiveDate,
        reason
      );

      setSuccess(
        `Salary updated successfully for ${selectedEmployee.fullName}`
      );
      setNewSalary('');
      setReason('Annual Increment');

      // Reload salary data
      const [current, history] = await Promise.all([
        getCurrentEmployeeBaseSalary(firebaseUser.uid, selectedEmployee.uid),
        getEmployeeSalaryHistory(firebaseUser.uid, selectedEmployee.uid),
      ]);
      setCurrentSalary(current);
      setSalaryHistory(history);

      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to set salary');
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isPrimary) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">
          Access Denied: Only the Primary Administrator can manage salaries.
        </Alert>
      </Box>
    );
  }

  if (loading && employees.length === 0) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
          Salary Management
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Set and manage employee base salaries with effective dates
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 3 }}>
          {success}
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* Left Column: Employee Selection and Salary Entry */}
        <Grid item xs={12} md={6}>
          <Card sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              Set Employee Salary
            </Typography>

            <Box sx={{ mb: 3 }}>
              <Autocomplete
                options={employees}
                getOptionLabel={(option) =>
                  `${option.fullName} (${option.email})`
                }
                value={selectedEmployee}
                onChange={(_, value) => setSelectedEmployee(value)}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Select Employee"
                    variant="outlined"
                  />
                )}
                disabled={loading}
              />
            </Box>

            {selectedEmployee && (
              <>
                <Box sx={{ mb: 3, p: 2, bgcolor: '#f5f5f5', borderRadius: 1 }}>
                  <Typography variant="caption" color="textSecondary">
                    Current Base Salary
                  </Typography>
                  <Typography variant="h6" sx={{ fontWeight: 700, color: '#2196F3' }}>
                    {currentSalary !== null
                      ? formatCurrency(currentSalary)
                      : 'Not Set'}
                  </Typography>
                </Box>

                <Box sx={{ mb: 3 }}>
                  <TextField
                    fullWidth
                    label="New Base Salary (PKR)"
                    type="number"
                    value={newSalary}
                    onChange={(e) => setNewSalary(e.target.value)}
                    inputProps={{ step: 100 }}
                    sx={{ mb: 2 }}
                  />

                  <TextField
                    fullWidth
                    label="Effective Date"
                    type="date"
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                    InputLabelProps={{ shrink: true }}
                    sx={{ mb: 2 }}
                  />

                  <FormControl fullWidth sx={{ mb: 2 }}>
                    <InputLabel>Reason for Change</InputLabel>
                    <Select
                      value={reason}
                      label="Reason for Change"
                      onChange={(e) => setReason(e.target.value)}
                    >
                      <MenuItem value="Annual Increment">Annual Increment</MenuItem>
                      <MenuItem value="Promotion">Promotion</MenuItem>
                      <MenuItem value="Raise">Raise</MenuItem>
                      <MenuItem value="Adjustment">Adjustment</MenuItem>
                      <MenuItem value="Transfer">Transfer</MenuItem>
                      <MenuItem value="Other">Other</MenuItem>
                    </Select>
                  </FormControl>
                </Box>

                <Button
                  fullWidth
                  variant="contained"
                  color="primary"
                  startIcon={<SaveIcon />}
                  onClick={handleSetSalary}
                  disabled={submitting || !newSalary}
                  sx={{ mb: 2 }}
                >
                  {submitting ? 'Saving...' : 'Save Salary'}
                </Button>

                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<HistoryIcon />}
                  onClick={() => setHistoryOpen(true)}
                >
                  View History
                </Button>
              </>
            )}
          </Card>
        </Grid>

        {/* Right Column: Recent Changes */}
        <Grid item xs={12} md={6}>
          <Card sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              Recent Salary Changes
            </Typography>

            {salaryHistory.length > 0 ? (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: '#f5f5f5' }}>
                      <TableCell>Date</TableCell>
                      <TableCell align="right">Amount (PKR)</TableCell>
                      <TableCell>Reason</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {salaryHistory.slice(0, 5).map((record) => (
                      <TableRow key={record.id}>
                        <TableCell>
                          {formatDate(record.effectiveDate)}
                        </TableCell>
                        <TableCell align="right">
                          {formatCurrency(record.baseSalary)}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={record.reason}
                            size="small"
                            variant="outlined"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Box sx={{ p: 2, textAlign: 'center' }}>
                <Typography variant="body2" color="textSecondary">
                  {selectedEmployee
                    ? 'No salary history available'
                    : 'Select an employee to view history'}
                </Typography>
              </Box>
            )}
          </Card>
        </Grid>
      </Grid>

      {/* Full History Dialog */}
      <Dialog
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          Salary History - {selectedEmployee?.fullName}
        </DialogTitle>
        <DialogContent>
          {salaryHistory.length > 0 ? (
            <TableContainer sx={{ mt: 2 }}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: '#f5f5f5' }}>
                    <TableCell>Effective Date</TableCell>
                    <TableCell align="right">Salary (PKR)</TableCell>
                    <TableCell>Reason</TableCell>
                    <TableCell>By</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {salaryHistory.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell>
                        {formatDate(record.effectiveDate)}
                      </TableCell>
                      <TableCell align="right">
                        {formatCurrency(record.baseSalary)}
                      </TableCell>
                      <TableCell>{record.reason}</TableCell>
                      <TableCell>
                        {record.changedBy?.substring(0, 8)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <Box sx={{ p: 2, textAlign: 'center' }}>
              <Typography variant="body2" color="textSecondary">
                No salary history available
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHistoryOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default SalaryManagement;
