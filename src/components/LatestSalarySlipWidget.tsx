import React, { useEffect, useState } from 'react';
import { Card, Box, Typography, Button, Chip, CircularProgress } from '@mui/material';
import { ReceiptLong as ReceiptIcon } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { getEmployeeSalarySlips } from '@/services/salarySlipService';
import type { SalarySlip } from '@/types';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const formatCurrency = (n: number) => `Rs. ${n.toLocaleString('en-US', { minimumFractionDigits: 0 })}`;

/** Shown on Employee/Manager/Team-Lead/Admin dashboards — everyone sees their own latest slip, if any. */
const LatestSalarySlipWidget: React.FC = () => {
  const { firebaseUser } = useAuth();
  const navigate = useNavigate();
  const [slip, setSlip] = useState<SalarySlip | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser?.uid) return;
    getEmployeeSalarySlips(firebaseUser.uid, firebaseUser.uid)
      .then((slips) => setSlip(slips[0] || null))
      .catch(() => setSlip(null))
      .finally(() => setLoading(false));
  }, [firebaseUser?.uid]);

  if (loading) {
    return (
      <Card sx={{ p: 3, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress size={24} />
      </Card>
    );
  }

  return (
    <Card sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
        <ReceiptIcon sx={{ mr: 1.5, color: '#2563EB' }} />
        <Typography variant="h6" sx={{ fontWeight: 700 }}>Latest Salary Slip</Typography>
      </Box>
      {slip ? (
        <>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
            <Typography variant="body2" color="textSecondary">
              {MONTHS[slip.salaryMonth - 1]} {slip.salaryYear}
            </Typography>
            <Chip label={slip.status} size="small" color={slip.status === 'Finalized' ? 'success' : 'warning'} />
          </Box>
          <Typography variant="h5" sx={{ fontWeight: 800, color: '#2563EB', mb: 2 }}>
            {formatCurrency(slip.netSalary)}
          </Typography>
        </>
      ) : (
        <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
          No salary slip generated yet.
        </Typography>
      )}
      <Button variant="outlined" fullWidth onClick={() => navigate('/salary')}>
        View Salary & Payslips
      </Button>
    </Card>
  );
};

export default LatestSalarySlipWidget;
