import React from 'react';
import { Box, Typography, Table, TableBody, TableCell, TableRow, Divider, Chip, Grid } from '@mui/material';
import type { SalarySlip } from '@/types';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const formatCurrency = (n: number) => `Rs. ${n.toLocaleString('en-US', { minimumFractionDigits: 0 })}`;
const formatDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');

const EARNING_LABELS: Record<string, string> = {
  basicSalary: 'Basic Salary',
  houseRentAllowance: 'House Rent Allowance',
  medicalAllowance: 'Medical Allowance',
  transportAllowance: 'Transport Allowance',
  bonus: 'Bonus',
  overtime: 'Overtime',
  otherAllowances: 'Other Allowances',
};

const DEDUCTION_LABELS: Record<string, string> = {
  tax: 'Tax',
  lateDeductions: 'Late Deductions',
  leaveDeductions: 'Leave Deductions',
  advanceSalary: 'Advance Salary',
  loan: 'Loan',
  providentFund: 'Provident Fund',
  otherDeductions: 'Other Deductions',
};

/** On-screen mirror of the PDF layout — used for the "preview before generating" step and for viewing a saved slip. Never shows the authenticity signature (that's verify-page only). */
const SalarySlipPreview: React.FC<{ slip: SalarySlip }> = ({ slip }) => {
  return (
    <Box sx={{ p: { xs: 2, sm: 3 } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>IT CORP Inc</Typography>
          <Typography variant="body2" color="textSecondary">Nazimabad, Karachi</Typography>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mt: 0.5 }}>Payroll Salary Slip</Typography>
        </Box>
        <Box sx={{ textAlign: 'right' }}>
          <Typography variant="body2">{MONTHS[slip.salaryMonth - 1]} {slip.salaryYear}</Typography>
          <Chip label={slip.status} size="small" color={slip.status === 'Finalized' ? 'success' : 'warning'} sx={{ mt: 0.5 }} />
        </Box>
      </Box>
      <Divider sx={{ mb: 2, borderColor: '#2563EB', borderBottomWidth: 2 }} />

      <Grid container spacing={3} sx={{ mb: 2 }}>
        <Grid item xs={12} sm={6}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Employee Information</Typography>
          <InfoRow label="Name" value={slip.employeeName} />
          <InfoRow label="Employee ID" value={slip.employeeId} />
          <InfoRow label="Department" value={slip.department} />
          <InfoRow label="Designation" value={slip.designation} />
          <InfoRow label="Email" value={slip.email} />
          <InfoRow label="Cell Number" value={slip.cellNumber} />
          <InfoRow label="CNIC" value={slip.cnic} />
          <InfoRow label="Joining Date" value={formatDate(slip.joiningDate)} />
        </Grid>
        <Grid item xs={12} sm={6}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Payroll Information</Typography>
          <InfoRow label="Payroll Slip No." value={slip.payrollSlipNumber} />
          <InfoRow label="Invoice No." value={slip.invoiceNumber} />
          <InfoRow label="Generated Date" value={formatDate(slip.generatedDate)} />
          <InfoRow label="Payment Date" value={formatDate(slip.paymentDate)} />
          <InfoRow label="Payment Status" value={slip.paymentStatus} />
          {slip.version > 1 && <InfoRow label="Version" value={`v${slip.version} (corrected)`} />}
        </Grid>
      </Grid>

      <Grid container spacing={3} sx={{ mb: 2 }}>
        <Grid item xs={12} sm={6}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: '#16A34A' }}>Earnings</Typography>
          <Table size="small">
            <TableBody>
              {Object.entries(slip.earnings).filter(([, v]) => v).map(([k, v]) => (
                <TableRow key={k}>
                  <TableCell sx={{ border: 0, py: 0.5 }}>{EARNING_LABELS[k] || k}</TableCell>
                  <TableCell sx={{ border: 0, py: 0.5 }} align="right">{formatCurrency(v)}</TableCell>
                </TableRow>
              ))}
              <TableRow>
                <TableCell sx={{ borderTop: '1px solid #ddd', fontWeight: 700 }}>Total Earnings</TableCell>
                <TableCell sx={{ borderTop: '1px solid #ddd', fontWeight: 700 }} align="right">{formatCurrency(slip.grossSalary)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Grid>
        <Grid item xs={12} sm={6}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: '#DC2626' }}>Deductions</Typography>
          <Table size="small">
            <TableBody>
              {Object.entries(slip.deductions).filter(([, v]) => v).map(([k, v]) => (
                <TableRow key={k}>
                  <TableCell sx={{ border: 0, py: 0.5 }}>{DEDUCTION_LABELS[k] || k}</TableCell>
                  <TableCell sx={{ border: 0, py: 0.5 }} align="right">{formatCurrency(v)}</TableCell>
                </TableRow>
              ))}
              <TableRow>
                <TableCell sx={{ borderTop: '1px solid #ddd', fontWeight: 700 }}>Total Deductions</TableCell>
                <TableCell sx={{ borderTop: '1px solid #ddd', fontWeight: 700 }} align="right">{formatCurrency(slip.totalDeductions)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Grid>
      </Grid>

      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Attendance Summary</Typography>
      <Grid container spacing={1} sx={{ mb: 2 }}>
        {[
          ['Working Days', slip.attendanceSummary.workingDays],
          ['Present', slip.attendanceSummary.present],
          ['Absent', slip.attendanceSummary.absent],
          ['Paid Leaves', slip.attendanceSummary.paidLeaves],
          ['Unpaid Leaves', slip.attendanceSummary.unpaidLeaves],
          ['Overtime Hrs', slip.attendanceSummary.overtimeHours],
        ].map(([label, value]) => (
          <Grid item xs={4} sm={2} key={label as string}>
            <Box sx={{ textAlign: 'center', p: 1, bgcolor: '#F4F6FA', borderRadius: 1 }}>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>{value}</Typography>
              <Typography variant="caption" color="textSecondary">{label}</Typography>
            </Box>
          </Grid>
        ))}
      </Grid>

      <Box sx={{ bgcolor: '#2563EB', color: 'white', borderRadius: 2, p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Net Salary Payable</Typography>
        <Typography variant="h6" sx={{ fontWeight: 800 }}>{formatCurrency(slip.netSalary)}</Typography>
      </Box>

      {slip.remarks && (
        <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
          <strong>Remarks:</strong> {slip.remarks}
        </Typography>
      )}

      <Grid container spacing={2} sx={{ mt: 1 }}>
        {['HR Signature', 'Accounts Signature', 'CEO Signature', 'Company Stamp'].map((label) => (
          <Grid item xs={6} sm={3} key={label}>
            <Box sx={{ borderTop: '1px solid #ccc', pt: 0.5, textAlign: 'center' }}>
              <Typography variant="caption" color="textSecondary">{label}</Typography>
            </Box>
          </Grid>
        ))}
      </Grid>

      <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 3, textAlign: 'center' }}>
        Generated digitally by IT CORP Inc Employee Management System.
        <br />
        This document is electronically generated and does not require a handwritten signature.
      </Typography>
    </Box>
  );
};

const InfoRow: React.FC<{ label: string; value?: string }> = ({ label, value }) => (
  <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.3 }}>
    <Typography variant="caption" color="textSecondary">{label}</Typography>
    <Typography variant="caption" sx={{ fontWeight: 600 }}>{value || '-'}</Typography>
  </Box>
);

export default SalarySlipPreview;
