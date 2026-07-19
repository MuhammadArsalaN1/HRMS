import React, { useMemo } from 'react';
import {
  Box,
  Card,
  Typography,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Checkbox,
} from '@mui/material';
import { formatCurrency } from '@/utils/payrollUtils';
import { User } from '@/types';

interface PayrollSummaryCardProps {
  employees: User[];
  selectedEmployees?: Set<string>;
  onSelectEmployee?: (uid: string, selected: boolean) => void;
}

const PayrollSummaryCard: React.FC<PayrollSummaryCardProps> = ({
  employees,
  selectedEmployees,
  onSelectEmployee,
}) => {
  // Calculate summary by role
  const roleBreakdown = useMemo(() => {
    const breakdown: Record<string, { count: number; totalSalary: number }> = {
      Employee: { count: 0, totalSalary: 0 },
      'Team Lead': { count: 0, totalSalary: 0 },
      Manager: { count: 0, totalSalary: 0 },
      Admin: { count: 0, totalSalary: 0 },
    };

    employees.forEach((emp) => {
      if (selectedEmployees && !selectedEmployees.has(emp.uid)) return;

      const role = emp.role || 'Employee';
      if (!breakdown[role]) {
        breakdown[role] = { count: 0, totalSalary: 0 };
      }
      breakdown[role].count += 1;
      breakdown[role].totalSalary += emp.salary || 0;
    });

    return breakdown;
  }, [employees, selectedEmployees]);

  const totalEmployees = useMemo(
    () =>
      selectedEmployees
        ? selectedEmployees.size
        : employees.filter((e) => e.status === 'active').length,
    [employees, selectedEmployees]
  );

  const totalSalary = useMemo(
    () =>
      employees
        .filter((e) => !selectedEmployees || selectedEmployees.has(e.uid))
        .reduce((sum, emp) => sum + (emp.salary || 0), 0),
    [employees, selectedEmployees]
  );

  const getRoleColor = (role: string): 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning' => {
    switch (role) {
      case 'Admin':
        return 'error';
      case 'Manager':
        return 'primary';
      case 'Team Lead':
        return 'info';
      default:
        return 'default';
    }
  };

  return (
    <Box>
      {/* Summary Cards by Role */}
      <Grid container spacing={2} sx={{ mb: 4 }}>
        {Object.entries(roleBreakdown).map(([role, data]) => (
          <Grid item xs={12} sm={6} md={3} key={role}>
            <Card
              sx={{
                p: 2.5,
                textAlign: 'center',
                bgcolor:
                  role === 'Admin'
                    ? '#FFEBEE'
                    : role === 'Manager'
                      ? '#E3F2FD'
                      : role === 'Team Lead'
                        ? '#E0F2F1'
                        : '#F5F5F5',
                border: '1px solid',
                borderColor:
                  role === 'Admin'
                    ? '#EF5350'
                    : role === 'Manager'
                      ? '#2196F3'
                      : role === 'Team Lead'
                        ? '#009688'
                        : '#BDBDBD',
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  fontWeight: 600,
                  color:
                    role === 'Admin'
                      ? '#C62828'
                      : role === 'Manager'
                        ? '#1565C0'
                        : role === 'Team Lead'
                          ? '#00695C'
                          : '#424242',
                  display: 'block',
                  mb: 1,
                }}
              >
                {role}
              </Typography>
              <Typography
                variant="h6"
                sx={{
                  fontWeight: 700,
                  mb: 0.5,
                  color:
                    role === 'Admin'
                      ? '#C62828'
                      : role === 'Manager'
                        ? '#1565C0'
                        : role === 'Team Lead'
                          ? '#00695C'
                          : '#424242',
                }}
              >
                {data.count}
              </Typography>
              <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mb: 1 }}>
                {data.count === 1 ? 'Person' : 'People'}
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  fontWeight: 700,
                  color:
                    role === 'Admin'
                      ? '#C62828'
                      : role === 'Manager'
                        ? '#1565C0'
                        : role === 'Team Lead'
                          ? '#00695C'
                          : '#424242',
                }}
              >
                {formatCurrency(data.totalSalary)}
              </Typography>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Total Summary */}
      <Card sx={{ p: 3, mb: 4, bgcolor: '#F0F7FF', border: '2px solid #2196F3' }}>
        <Grid container spacing={3}>
          <Grid item xs={12} sm={6} md={3}>
            <Box>
              <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mb: 1 }}>
                Total Employees
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: '#2196F3' }}>
                {totalEmployees}
              </Typography>
            </Box>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Box>
              <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mb: 1 }}>
                Total Monthly Salary
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: '#2196F3' }}>
                {formatCurrency(totalSalary)}
              </Typography>
            </Box>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Box>
              <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mb: 1 }}>
                Average Salary
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: '#2196F3' }}>
                {formatCurrency(totalEmployees > 0 ? totalSalary / totalEmployees : 0)}
              </Typography>
            </Box>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Box>
              <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mb: 1 }}>
                Status
              </Typography>
              <Chip label="Ready to Generate" color="success" size="small" />
            </Box>
          </Grid>
        </Grid>
      </Card>

      {/* Detailed Employee Roster */}
      <Card sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
          Employee Payroll Roster
        </Typography>
        <TableContainer sx={{ maxHeight: '600px', overflow: 'auto' }}>
          <Table stickyHeader>
            <TableHead sx={{ bgcolor: '#f5f5f5' }}>
              <TableRow>
                <TableCell sx={{ width: 50 }}>
                  <Checkbox
                    indeterminate={
                      selectedEmployees && selectedEmployees.size > 0 && selectedEmployees.size < employees.length
                    }
                    checked={selectedEmployees ? selectedEmployees.size === employees.length : false}
                    onChange={(e) => {
                      if (onSelectEmployee) {
                        employees.forEach((emp) => {
                          onSelectEmployee(emp.uid, e.target.checked);
                        });
                      }
                    }}
                  />
                </TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Employee Name</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Role</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Department</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>
                  Base Salary (PKR)
                </TableCell>
                <TableCell align="center" sx={{ fontWeight: 700 }}>
                  Status
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {employees
                .sort((a, b) => (a.role || 'Employee').localeCompare(b.role || 'Employee'))
                .map((emp) => (
                  <TableRow
                    key={emp.uid}
                    sx={{
                      '&:hover': { bgcolor: '#F5F5F5' },
                      bgcolor:
                        emp.role === 'Admin'
                          ? '#FFEBEE'
                          : emp.role === 'Manager'
                            ? '#E3F2FD'
                            : emp.role === 'Team Lead'
                              ? '#E0F2F1'
                              : 'transparent',
                    }}
                  >
                    <TableCell sx={{ width: 50 }}>
                      <Checkbox
                        checked={selectedEmployees ? selectedEmployees.has(emp.uid) : false}
                        onChange={(e) => {
                          if (onSelectEmployee) {
                            onSelectEmployee(emp.uid, e.target.checked);
                          }
                        }}
                      />
                    </TableCell>
                    <TableCell>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {emp.fullName}
                        </Typography>
                        <Typography variant="caption" color="textSecondary">
                          {emp.employeeId}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={emp.role || 'Employee'}
                        size="small"
                        color={getRoleColor(emp.role || 'Employee')}
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>{emp.department || '—'}</TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" sx={{ fontWeight: 700, color: '#2196F3' }}>
                        {formatCurrency(emp.salary || 0)}
                      </Typography>
                    </TableCell>
                    <TableCell align="center">
                      <Chip
                        label={emp.status || 'Active'}
                        size="small"
                        color={emp.status === 'Active' ? 'success' : 'default'}
                      />
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </TableContainer>
        <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 2 }}>
          Total: {employees.filter((e) => !selectedEmployees || selectedEmployees.has(e.uid)).length} employees
        </Typography>
      </Card>
    </Box>
  );
};

export default PayrollSummaryCard;
