import React, { useEffect, useState } from 'react';
import {
  Box,
  Card,
  Typography,
  Grid,
  CircularProgress,
  Button,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  LinearProgress,
} from '@mui/material';
import {
  TrendingUp as TrendingUpIcon,
  AttachMoney as MoneyIcon,
  DateRange as DateIcon,
  CheckCircle as CheckCircleIcon,
  Schedule,
  Lock as LockIcon,
  Payment as PaymentIcon,
} from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import { getPayrollDashboardStats, getPayrollAuditLogs } from '@/services/enterprisePayrollService';
import { PayrollDashboardStats, PayrollAuditLog } from '@/types';
import { isPrimaryAdmin, formatCurrency, formatPayrollPeriod, formatDate } from '@/utils/payrollUtils';

const StatCard: React.FC<{
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  color: string;
  subtext?: string;
}> = ({ label, value, icon, color, subtext }) => (
  <Card
    sx={{
      p: 3,
      textAlign: 'center',
      background: `linear-gradient(135deg, ${color}20 0%, ${color}10 100%)`,
      border: `2px solid ${color}30`,
    }}
  >
    <Box sx={{ mb: 2, fontSize: 40, color }}>{icon}</Box>
    <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mb: 1 }}>
      {label}
    </Typography>
    <Typography variant="h5" sx={{ fontWeight: 700, color }}>
      {value}
    </Typography>
    {subtext && (
      <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 1 }}>
        {subtext}
      </Typography>
    )}
  </Card>
);

const ExecutivePayrollDashboard: React.FC = () => {
  const { currentUser, firebaseUser } = useAuth();
  const [stats, setStats] = useState<PayrollDashboardStats | null>(null);
  const [auditLogs, setAuditLogs] = useState<PayrollAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isPrimary = isPrimaryAdmin(currentUser);

  useEffect(() => {
    if (!firebaseUser?.uid || !isPrimary) {
      setLoading(false);
      return;
    }

    const loadData = async () => {
      try {
        setError(null);
        const [statsData, logs] = await Promise.all([
          getPayrollDashboardStats(firebaseUser.uid),
          getPayrollAuditLogs(firebaseUser.uid, 5),
        ]);
        setStats(statsData);
        setAuditLogs(logs);
      } catch (err: any) {
        console.error('Error loading payroll dashboard:', err);
        setError(err.message || 'Failed to load payroll data');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [firebaseUser?.uid, isPrimary]);

  if (!isPrimary) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">
          Access Denied: Only the Primary Administrator can access the Payroll Management system.
        </Alert>
      </Box>
    );
  }

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !stats) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">{error || 'Failed to load payroll data'}</Alert>
      </Box>
    );
  }

  const totalProcessed = stats.generatedPayroll + stats.paidPayroll;
  const completionRate = stats.totalEmployees > 0 ? (totalProcessed / stats.totalEmployees) * 100 : 0;

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
          Payroll Management
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Executive payroll dashboard and operations center
        </Typography>
      </Box>

      {/* Key Metrics */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Total Employees"
            value={stats.totalEmployees}
            icon={<TrendingUpIcon />}
            color="#E91E63"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Monthly Salary Liability"
            value={formatCurrency(stats.totalMonthlySalaryLiability)}
            icon={<MoneyIcon />}
            color="#2196F3"
            subtext="Total base salaries"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Current Payroll Period"
            value={formatPayrollPeriod(
              parseInt(stats.currentPayrollMonth.split('-')[0]),
              parseInt(stats.currentPayrollMonth.split('-')[1])
            )}
            icon={<DateIcon />}
            color="#FF9800"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Payroll This Month"
            value={formatCurrency(stats.payrollThisMonth)}
            icon={<PaymentIcon />}
            color="#4CAF50"
            subtext="Net salary (processed)"
          />
        </Grid>
      </Grid>

      {/* Period Status */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} md={6}>
          <Card sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 3 }}>
              Period Status
            </Typography>

            <Box sx={{ mb: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="body2">Overall Completion</Typography>
                <Typography variant="body2" sx={{ fontWeight: 700, color: '#2563EB' }}>
                  {Math.round(completionRate)}%
                </Typography>
              </Box>
              <LinearProgress variant="determinate" value={completionRate} sx={{ height: 8, borderRadius: 1 }} />
            </Box>

            <Grid container spacing={2}>
              <Grid item xs={6}>
                <Card sx={{ p: 2, bgcolor: '#FFC10720' }}>
                  <Typography variant="caption" color="textSecondary">
                    Pending (Draft)
                  </Typography>
                  <Typography variant="h6" sx={{ fontWeight: 700, color: '#FFC107' }}>
                    {stats.pendingPayroll}
                  </Typography>
                </Card>
              </Grid>
              <Grid item xs={6}>
                <Card sx={{ p: 2, bgcolor: '#2196F320' }}>
                  <Typography variant="caption" color="textSecondary">
                    Generated
                  </Typography>
                  <Typography variant="h6" sx={{ fontWeight: 700, color: '#2196F3' }}>
                    {stats.generatedPayroll}
                  </Typography>
                </Card>
              </Grid>
              <Grid item xs={6}>
                <Card sx={{ p: 2, bgcolor: '#FF980020' }}>
                  <Typography variant="caption" color="textSecondary">
                    Paid
                  </Typography>
                  <Typography variant="h6" sx={{ fontWeight: 700, color: '#FF9800' }}>
                    {stats.paidPayroll}
                  </Typography>
                </Card>
              </Grid>
              <Grid item xs={6}>
                <Card sx={{ p: 2, bgcolor: '#4CAF5020' }}>
                  <Typography variant="caption" color="textSecondary">
                    Complete
                  </Typography>
                  <Typography variant="h6" sx={{ fontWeight: 700, color: '#4CAF50' }}>
                    {Math.round(completionRate)}%
                  </Typography>
                </Card>
              </Grid>
            </Grid>
          </Card>
        </Grid>

        {/* By Role Breakdown */}
        <Grid item xs={12} md={6}>
          <Card sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 3 }}>
              Payroll by Role
            </Typography>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: '#f5f5f5' }}>
                    <TableCell>Role</TableCell>
                    <TableCell align="right">Count</TableCell>
                    <TableCell align="right">Total</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {Object.entries(stats.byRole).map(([role, data]) => (
                    <TableRow key={role}>
                      <TableCell>{role}</TableCell>
                      <TableCell align="right">{data.count}</TableCell>
                      <TableCell align="right">{formatCurrency(data.totalSalary)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Grid>
      </Grid>

      {/* Quick Actions */}
      <Card sx={{ p: 3, mb: 4 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
          Quick Actions
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <Button variant="contained" color="primary" startIcon={<TrendingUpIcon />}>
            Generate Payroll
          </Button>
          <Button variant="contained" color="success" startIcon={<CheckCircleIcon />}>
            Approve Period
          </Button>
          <Button variant="outlined" startIcon={<Schedule />}>
            View Schedule
          </Button>
          <Button variant="outlined" startIcon={<LockIcon />}>
            Lock Period
          </Button>
          <Button variant="outlined" color="secondary">
            Salary Management
          </Button>
        </Box>
      </Card>

      {/* Recent Activity */}
      {auditLogs.length > 0 && (
        <Card sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
            Recent Activity
          </Typography>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: '#f5f5f5' }}>
                  <TableCell>Action</TableCell>
                  <TableCell>Employee</TableCell>
                  <TableCell>Date & Time</TableCell>
                  <TableCell align="right">Amount</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {auditLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell>
                      <Chip label={log.action} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell>{log.affectedUid ? log.affectedUid.substring(0, 8) : '—'}</TableCell>
                    <TableCell>{formatDate(log.timestamp)}</TableCell>
                    <TableCell align="right">
                      {log.details?.baseSalary ? formatCurrency(log.details.baseSalary) : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}
    </Box>
  );
};

export default ExecutivePayrollDashboard;
