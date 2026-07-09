import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Card,
  Typography,
  Grid,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Tabs,
  Tab,
  Avatar,
} from '@mui/material';
import {
  Description as InvoiceIcon,
  CheckCircle as PaidIcon,
  HourglassEmpty as PendingIcon,
  PauseCircle as HoldIcon,
  Cancel as CancelledIcon,
  TrendingDown as DeductionIcon,
  AccountBalanceWallet as PayableIcon,
  Insights as OverviewIcon,
} from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import { getAllSalarySlips } from '@/services/salarySlipService';
import type { SalarySlip, PaymentStatus } from '@/types';

const formatCurrency = (n: number) => `Rs. ${n.toLocaleString('en-US', { minimumFractionDigits: 0 })}`;

const paymentStatusColor: Record<PaymentStatus, string> = {
  Pending: '#D97706',
  Paid: '#16A34A',
  Hold: '#6B7280',
  Cancelled: '#DC2626',
};

interface GroupRow {
  key: string;
  label: string;
  sublabel?: string;
  count: number;
  paid: number;
  pending: number;
  hold: number;
  cancelled: number;
  net: number;
  deductions: number;
}

const emptyGroup = (key: string, label: string, sublabel?: string): GroupRow => ({
  key, label, sublabel, count: 0, paid: 0, pending: 0, hold: 0, cancelled: 0, net: 0, deductions: 0,
});

const bumpGroup = (row: GroupRow, slip: SalarySlip) => {
  row.count += 1;
  row.net += slip.netSalary;
  row.deductions += slip.totalDeductions;
  if (slip.paymentStatus === 'Paid') row.paid += 1;
  else if (slip.paymentStatus === 'Pending') row.pending += 1;
  else if (slip.paymentStatus === 'Hold') row.hold += 1;
  else if (slip.paymentStatus === 'Cancelled') row.cancelled += 1;
};

/**
 * Org-wide payroll snapshot shown the moment admin opens Payroll Management —
 * separate from (and above) the per-employee workflow below it, which is
 * untouched. Built purely from salarySlips documents already on hand, no
 * extra reads beyond the one getAllSalarySlips call.
 */
const PayrollOverview: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [slips, setSlips] = useState<SalarySlip[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'employee' | 'department'>('employee');

  useEffect(() => {
    if (!firebaseUser?.uid) return;
    getAllSalarySlips(firebaseUser.uid)
      .then(setSlips)
      .catch(() => setSlips([]))
      .finally(() => setLoading(false));
  }, [firebaseUser?.uid]);

  const stats = useMemo(() => {
    const count = (s: PaymentStatus) => slips.filter((x) => x.paymentStatus === s).length;
    const totalDeductions = slips.reduce((sum, s) => sum + s.totalDeductions, 0);
    const totalPayable = slips
      .filter((s) => s.paymentStatus === 'Pending' || s.paymentStatus === 'Hold')
      .reduce((sum, s) => sum + s.netSalary, 0);
    const totalPaidOut = slips.filter((s) => s.paymentStatus === 'Paid').reduce((sum, s) => sum + s.netSalary, 0);
    return {
      total: slips.length,
      paid: count('Paid'),
      pending: count('Pending'),
      hold: count('Hold'),
      cancelled: count('Cancelled'),
      totalDeductions,
      totalPayable,
      totalPaidOut,
    };
  }, [slips]);

  const byEmployee = useMemo(() => {
    const map = new Map<string, GroupRow>();
    slips.forEach((s) => {
      if (!map.has(s.uid)) map.set(s.uid, emptyGroup(s.uid, s.employeeName, `${s.employeeId} · ${s.department}`));
      bumpGroup(map.get(s.uid)!, s);
    });
    return Array.from(map.values()).sort((a, b) => b.net - a.net);
  }, [slips]);

  const byDepartment = useMemo(() => {
    const map = new Map<string, GroupRow>();
    slips.forEach((s) => {
      const key = s.department || 'Unassigned';
      if (!map.has(key)) map.set(key, emptyGroup(key, key));
      bumpGroup(map.get(key)!, s);
    });
    return Array.from(map.values()).sort((a, b) => b.net - a.net);
  }, [slips]);

  const rows = tab === 'employee' ? byEmployee : byDepartment;

  if (loading) {
    return (
      <Card sx={{ p: 3, mb: 3, display: 'flex', justifyContent: 'center', borderRadius: 3 }}>
        <CircularProgress size={28} />
      </Card>
    );
  }

  return (
    <Box sx={{ mb: 3 }}>
      {/* TOP-LINE STATS */}
      <Grid container spacing={2} sx={{ mb: 2 }}>
        {[
          { label: 'Total Invoices', value: stats.total, color: '#2563EB', icon: <InvoiceIcon fontSize="small" /> },
          { label: 'Paid', value: stats.paid, color: paymentStatusColor.Paid, icon: <PaidIcon fontSize="small" /> },
          { label: 'Pending', value: stats.pending, color: paymentStatusColor.Pending, icon: <PendingIcon fontSize="small" /> },
          { label: 'On Hold', value: stats.hold, color: paymentStatusColor.Hold, icon: <HoldIcon fontSize="small" /> },
          { label: 'Cancelled', value: stats.cancelled, color: paymentStatusColor.Cancelled, icon: <CancelledIcon fontSize="small" /> },
        ].map((s) => (
          <Grid item xs={6} sm={4} md key={s.label}>
            <Card
              sx={{
                p: 1.75,
                borderRadius: 3,
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
                background: `linear-gradient(135deg, ${s.color}18 0%, ${s.color}08 100%)`,
                border: `1px solid ${s.color}30`,
              }}
            >
              <Avatar sx={{ bgcolor: `${s.color}25`, color: s.color, width: 34, height: 34 }}>{s.icon}</Avatar>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 800, color: s.color, lineHeight: 1.1 }}>{s.value}</Typography>
                <Typography variant="caption" color="textSecondary">{s.label}</Typography>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* MONEY SUMMARY */}
      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={12} sm={4}>
          <Card sx={{ p: 2, borderRadius: 3, display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Avatar sx={{ bgcolor: '#DC262618', color: '#DC2626' }}><DeductionIcon fontSize="small" /></Avatar>
            <Box>
              <Typography variant="caption" color="textSecondary">Total Deductions (all slips)</Typography>
              <Typography variant="h6" sx={{ fontWeight: 800, color: '#DC2626' }}>{formatCurrency(stats.totalDeductions)}</Typography>
            </Box>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card sx={{ p: 2, borderRadius: 3, display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Avatar sx={{ bgcolor: '#D9770618', color: '#D97706' }}><PayableIcon fontSize="small" /></Avatar>
            <Box>
              <Typography variant="caption" color="textSecondary">Total Payable (Pending + Hold)</Typography>
              <Typography variant="h6" sx={{ fontWeight: 800, color: '#D97706' }}>{formatCurrency(stats.totalPayable)}</Typography>
            </Box>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card sx={{ p: 2, borderRadius: 3, display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Avatar sx={{ bgcolor: '#16A34A18', color: '#16A34A' }}><PaidIcon fontSize="small" /></Avatar>
            <Box>
              <Typography variant="caption" color="textSecondary">Total Paid Out</Typography>
              <Typography variant="h6" sx={{ fontWeight: 800, color: '#16A34A' }}>{formatCurrency(stats.totalPaidOut)}</Typography>
            </Box>
          </Card>
        </Grid>
      </Grid>

      {/* BREAKDOWN BY EMPLOYEE / DEPARTMENT */}
      <Card sx={{ borderRadius: 3, boxShadow: '0 1px 3px rgba(23,43,77,0.08)' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, pt: 2 }}>
          <Avatar sx={{ bgcolor: '#2563EB15', color: '#2563EB', width: 36, height: 36 }}>
            <OverviewIcon fontSize="small" />
          </Avatar>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Payroll Breakdown</Typography>
        </Box>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ px: 2 }}>
          <Tab value="employee" label="By Employee" />
          <Tab value="department" label="By Department" />
        </Tabs>
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ backgroundColor: '#F4F6FA' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>{tab === 'employee' ? 'Employee' : 'Department'}</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="center">Invoices</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="center">Paid</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="center">Pending</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="center">Hold</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="center">Cancelled</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">Deductions</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">Net Total</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                    No payroll data yet.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r) => (
                  <TableRow key={r.key} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.label}</Typography>
                      {r.sublabel && <Typography variant="caption" color="textSecondary">{r.sublabel}</Typography>}
                    </TableCell>
                    <TableCell align="center">{r.count}</TableCell>
                    <TableCell align="center">
                      {r.paid > 0 && <Chip label={r.paid} size="small" sx={{ bgcolor: `${paymentStatusColor.Paid}18`, color: paymentStatusColor.Paid, fontWeight: 700 }} />}
                    </TableCell>
                    <TableCell align="center">
                      {r.pending > 0 && <Chip label={r.pending} size="small" sx={{ bgcolor: `${paymentStatusColor.Pending}18`, color: paymentStatusColor.Pending, fontWeight: 700 }} />}
                    </TableCell>
                    <TableCell align="center">
                      {r.hold > 0 && <Chip label={r.hold} size="small" sx={{ bgcolor: `${paymentStatusColor.Hold}18`, color: paymentStatusColor.Hold, fontWeight: 700 }} />}
                    </TableCell>
                    <TableCell align="center">
                      {r.cancelled > 0 && <Chip label={r.cancelled} size="small" sx={{ bgcolor: `${paymentStatusColor.Cancelled}18`, color: paymentStatusColor.Cancelled, fontWeight: 700 }} />}
                    </TableCell>
                    <TableCell align="right" sx={{ color: '#DC2626' }}>{formatCurrency(r.deductions)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, color: '#2563EB' }}>{formatCurrency(r.net)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  );
};

export default PayrollOverview;
