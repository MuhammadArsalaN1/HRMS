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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import {
  Download as DownloadIcon,
  Visibility as ViewIcon,
  Print as PrintIcon,
} from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import { getEmployeePayroll } from '@/services/enterprisePayrollService';
import { formatCurrency, formatDate } from '@/utils/payrollUtils';
import { EmployeePayroll } from '@/types';

interface SalarySlipFilter {
  year: number;
  month: number;
}

const EmployeeSalarySlipViewer: React.FC = () => {
  const { currentUser, firebaseUser } = useAuth();
  const [salarySlips, setSalarySlips] = useState<EmployeePayroll[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSlip, setSelectedSlip] = useState<EmployeePayroll | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [filter, setFilter] = useState<SalarySlipFilter>({
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1,
  });

  // Load salary slips when filter changes
  useEffect(() => {
    if (!firebaseUser?.uid) return;

    const loadSalarySlips = async () => {
      try {
        setLoading(true);
        setError(null);

        const payroll = await getEmployeePayroll(
          firebaseUser.uid,
          firebaseUser.uid,
          filter.year,
          filter.month
        );

        if (payroll) {
          setSalarySlips([payroll]);
        } else {
          setSalarySlips([]);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load salary slips');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadSalarySlips();
  }, [firebaseUser?.uid, filter]);

  const handleDownloadPDF = (slip: EmployeePayroll) => {
    // Generate PDF content (simplified version)
    const pdfContent = generatePDFContent(slip);
    const element = document.createElement('a');
    element.setAttribute(
      'href',
      'data:text/plain;charset=utf-8,' + encodeURIComponent(pdfContent)
    );
    element.setAttribute(
      'download',
      `Salary_Slip_${currentUser?.fullName}_${filter.year}_${String(filter.month).padStart(2, '0')}.txt`
    );
    element.style.display = 'none';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handlePrint = (slip: EmployeePayroll) => {
    const printWindow = window.open('', '', 'height=600,width=800');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Salary Slip</title>
            <style>
              body { font-family: Arial, sans-serif; margin: 20px; }
              .header { text-align: center; margin-bottom: 30px; }
              .company-name { font-size: 24px; font-weight: bold; }
              .slip-title { font-size: 18px; font-weight: bold; margin-top: 20px; }
              table { width: 100%; border-collapse: collapse; margin: 10px 0; }
              th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
              th { background-color: #f5f5f5; }
              .total-row { font-weight: bold; background-color: #f9f9f9; }
              .footer { margin-top: 30px; font-size: 12px; text-align: center; }
            </style>
          </head>
          <body>
            ${generateHTMLContent(slip, currentUser?.fullName || 'Employee')}
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  if (loading && salarySlips.length === 0) {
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
          My Salary Slips
        </Typography>
        <Typography variant="body2" color="textSecondary">
          View and download your monthly salary slips
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Filters */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6}>
          <FormControl fullWidth size="small">
            <InputLabel>Year</InputLabel>
            <Select
              value={filter.year}
              label="Year"
              onChange={(e) => setFilter({ ...filter, year: e.target.value as number })}
            >
              {[2024, 2025, 2026].map((year) => (
                <MenuItem key={year} value={year}>
                  {year}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} sm={6}>
          <FormControl fullWidth size="small">
            <InputLabel>Month</InputLabel>
            <Select
              value={filter.month}
              label="Month"
              onChange={(e) => setFilter({ ...filter, month: e.target.value as number })}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((month) => (
                <MenuItem key={month} value={month}>
                  {new Date(2025, month - 1).toLocaleString('en-US', { month: 'long' })}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
      </Grid>

      {/* Salary Slips Table */}
      {salarySlips.length > 0 ? (
        <Card>
          <TableContainer>
            <Table>
              <TableHead sx={{ bgcolor: '#f5f5f5' }}>
                <TableRow>
                  <TableCell>Period</TableCell>
                  <TableCell align="right">Gross Salary</TableCell>
                  <TableCell align="right">Deductions</TableCell>
                  <TableCell align="right">Net Salary</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="center">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {salarySlips.map((slip) => (
                  <TableRow key={slip.id}>
                    <TableCell>
                      {slip.payrollPeriod
                        ? new Date(2025, parseInt(slip.payrollPeriod.split('_')[2]) - 1).toLocaleString('en-US', {
                            month: 'long',
                            year: 'numeric',
                          })
                        : 'N/A'}
                    </TableCell>
                    <TableCell align="right">{formatCurrency(slip.grossSalary)}</TableCell>
                    <TableCell align="right">{formatCurrency(slip.totalDeductions)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      {formatCurrency(slip.netSalary)}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={slip.status}
                        size="small"
                        color={slip.status === 'Published' ? 'success' : 'default'}
                      />
                    </TableCell>
                    <TableCell align="center">
                      <Button
                        size="small"
                        startIcon={<ViewIcon />}
                        onClick={() => {
                          setSelectedSlip(slip);
                          setViewDialogOpen(true);
                        }}
                      >
                        View
                      </Button>
                      {slip.status === 'Published' && (
                        <>
                          <Button
                            size="small"
                            startIcon={<DownloadIcon />}
                            onClick={() => handleDownloadPDF(slip)}
                            sx={{ ml: 1 }}
                          >
                            Download
                          </Button>
                          <Button
                            size="small"
                            startIcon={<PrintIcon />}
                            onClick={() => handlePrint(slip)}
                            sx={{ ml: 1 }}
                          >
                            Print
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      ) : (
        <Card sx={{ p: 3, textAlign: 'center' }}>
          <Typography variant="body2" color="textSecondary">
            No salary slips available for the selected period
          </Typography>
        </Card>
      )}

      {/* View Dialog */}
      <Dialog open={viewDialogOpen} onClose={() => setViewDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Salary Slip Details</DialogTitle>
        <DialogContent>
          {selectedSlip && (
            <Box sx={{ mt: 2 }}>
              <Box sx={{ mb: 3, p: 2, bgcolor: '#f5f5f5', borderRadius: 1 }}>
                <Typography variant="body2" color="textSecondary">
                  Employee: {currentUser?.fullName}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  Period:{' '}
                  {selectedSlip.payrollPeriod
                    ? new Date(2025, parseInt(selectedSlip.payrollPeriod.split('_')[2]) - 1).toLocaleString('en-US', {
                        month: 'long',
                        year: 'numeric',
                      })
                    : 'N/A'}
                </Typography>
              </Box>

              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2 }}>
                Earnings
              </Typography>
              <TableContainer sx={{ mb: 3 }}>
                <Table size="small">
                  <TableBody>
                    <TableRow>
                      <TableCell>Base Salary</TableCell>
                      <TableCell align="right">{formatCurrency(selectedSlip.baseSalary)}</TableCell>
                    </TableRow>
                    {selectedSlip.allowances > 0 && (
                      <TableRow>
                        <TableCell>Allowances</TableCell>
                        <TableCell align="right">{formatCurrency(selectedSlip.allowances)}</TableCell>
                      </TableRow>
                    )}
                    {selectedSlip.bonuses > 0 && (
                      <TableRow>
                        <TableCell>Bonuses</TableCell>
                        <TableCell align="right">{formatCurrency(selectedSlip.bonuses)}</TableCell>
                      </TableRow>
                    )}
                    {selectedSlip.overtime > 0 && (
                      <TableRow>
                        <TableCell>Overtime</TableCell>
                        <TableCell align="right">{formatCurrency(selectedSlip.overtime)}</TableCell>
                      </TableRow>
                    )}
                    <TableRow sx={{ fontWeight: 700, bgcolor: '#f5f5f5' }}>
                      <TableCell sx={{ fontWeight: 700 }}>Gross Salary</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        {formatCurrency(selectedSlip.grossSalary)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </TableContainer>

              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2 }}>
                Deductions
              </Typography>
              <TableContainer sx={{ mb: 3 }}>
                <Table size="small">
                  <TableBody>
                    {selectedSlip.standardDeductions > 0 && (
                      <TableRow>
                        <TableCell>Standard Deductions</TableCell>
                        <TableCell align="right">{formatCurrency(selectedSlip.standardDeductions)}</TableCell>
                      </TableRow>
                    )}
                    {selectedSlip.lateDeduction > 0 && (
                      <TableRow>
                        <TableCell>Late Deduction</TableCell>
                        <TableCell align="right">{formatCurrency(selectedSlip.lateDeduction)}</TableCell>
                      </TableRow>
                    )}
                    {selectedSlip.leaveDeduction > 0 && (
                      <TableRow>
                        <TableCell>Leave Deduction</TableCell>
                        <TableCell align="right">{formatCurrency(selectedSlip.leaveDeduction)}</TableCell>
                      </TableRow>
                    )}
                    {selectedSlip.otherDeductions > 0 && (
                      <TableRow>
                        <TableCell>Other Deductions</TableCell>
                        <TableCell align="right">{formatCurrency(selectedSlip.otherDeductions)}</TableCell>
                      </TableRow>
                    )}
                    <TableRow sx={{ fontWeight: 700, bgcolor: '#f5f5f5' }}>
                      <TableCell sx={{ fontWeight: 700 }}>Total Deductions</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        {formatCurrency(selectedSlip.totalDeductions)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </TableContainer>

              <Box sx={{ p: 2, bgcolor: '#E8F5E9', borderRadius: 1 }}>
                <Typography variant="h6" sx={{ fontWeight: 700, color: '#2E7D32' }}>
                  Net Salary: {formatCurrency(selectedSlip.netSalary)}
                </Typography>
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          {selectedSlip?.status === 'Published' && (
            <>
              <Button
                startIcon={<DownloadIcon />}
                onClick={() => {
                  handleDownloadPDF(selectedSlip);
                  setViewDialogOpen(false);
                }}
              >
                Download
              </Button>
              <Button
                startIcon={<PrintIcon />}
                onClick={() => {
                  handlePrint(selectedSlip);
                  setViewDialogOpen(false);
                }}
              >
                Print
              </Button>
            </>
          )}
          <Button onClick={() => setViewDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

// Helper function to generate PDF content
const generatePDFContent = (slip: EmployeePayroll): string => {
  return `
SALARY SLIP
================================

Period: ${slip.payrollPeriod}

EARNINGS
--------
Base Salary: PKR ${slip.baseSalary}
Allowances: PKR ${slip.allowances}
Bonuses: PKR ${slip.bonuses}
Overtime: PKR ${slip.overtime}
Gross Salary: PKR ${slip.grossSalary}

DEDUCTIONS
-----------
Standard Deductions: PKR ${slip.standardDeductions}
Late Deduction: PKR ${slip.lateDeduction}
Leave Deduction: PKR ${slip.leaveDeduction}
Other Deductions: PKR ${slip.otherDeductions}
Total Deductions: PKR ${slip.totalDeductions}

NET SALARY: PKR ${slip.netSalary}

Generated: ${new Date().toISOString()}
  `;
};

// Helper function to generate HTML content for printing
const generateHTMLContent = (slip: EmployeePayroll, employeeName: string): string => {
  return `
    <div class="header">
      <div class="company-name">ITCORP Enterprise HRMS</div>
      <div style="font-size: 14px; color: #666; margin-top: 5px;">Payroll Management System</div>
    </div>

    <div class="slip-title">SALARY SLIP</div>

    <table>
      <tr>
        <td><strong>Employee:</strong></td>
        <td>${employeeName}</td>
      </tr>
      <tr>
        <td><strong>Period:</strong></td>
        <td>${slip.payrollPeriod}</td>
      </tr>
      <tr>
        <td><strong>Status:</strong></td>
        <td>${slip.status}</td>
      </tr>
    </table>

    <div class="slip-title">EARNINGS</div>
    <table>
      <tr>
        <th>Description</th>
        <th align="right">Amount (PKR)</th>
      </tr>
      <tr>
        <td>Base Salary</td>
        <td align="right">${slip.baseSalary.toLocaleString()}</td>
      </tr>
      ${slip.allowances > 0 ? `<tr><td>Allowances</td><td align="right">${slip.allowances.toLocaleString()}</td></tr>` : ''}
      ${slip.bonuses > 0 ? `<tr><td>Bonuses</td><td align="right">${slip.bonuses.toLocaleString()}</td></tr>` : ''}
      ${slip.overtime > 0 ? `<tr><td>Overtime</td><td align="right">${slip.overtime.toLocaleString()}</td></tr>` : ''}
      <tr class="total-row">
        <td>Gross Salary</td>
        <td align="right">${slip.grossSalary.toLocaleString()}</td>
      </tr>
    </table>

    <div class="slip-title">DEDUCTIONS</div>
    <table>
      <tr>
        <th>Description</th>
        <th align="right">Amount (PKR)</th>
      </tr>
      ${slip.standardDeductions > 0 ? `<tr><td>Standard Deductions</td><td align="right">${slip.standardDeductions.toLocaleString()}</td></tr>` : ''}
      ${slip.lateDeduction > 0 ? `<tr><td>Late Deduction</td><td align="right">${slip.lateDeduction.toLocaleString()}</td></tr>` : ''}
      ${slip.leaveDeduction > 0 ? `<tr><td>Leave Deduction</td><td align="right">${slip.leaveDeduction.toLocaleString()}</td></tr>` : ''}
      ${slip.otherDeductions > 0 ? `<tr><td>Other Deductions</td><td align="right">${slip.otherDeductions.toLocaleString()}</td></tr>` : ''}
      <tr class="total-row">
        <td>Total Deductions</td>
        <td align="right">${slip.totalDeductions.toLocaleString()}</td>
      </tr>
    </table>

    <table style="margin-top: 20px;">
      <tr class="total-row" style="font-size: 16px;">
        <td><strong>NET SALARY</strong></td>
        <td align="right"><strong>PKR ${slip.netSalary.toLocaleString()}</strong></td>
      </tr>
    </table>

    <div class="footer">
      <p>This is a system-generated salary slip. No signature required.</p>
      <p>Generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}</p>
    </div>
  `;
};

export default EmployeeSalarySlipViewer;
