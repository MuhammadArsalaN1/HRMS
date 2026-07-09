import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Container, Card, Box, Typography, CircularProgress, Chip } from '@mui/material';
import { CheckCircle as CheckIcon, Cancel as CancelIcon } from '@mui/icons-material';
import { verifySalarySlip, VerificationResult } from '@/services/salarySlipService';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/**
 * Reached only by scanning the QR code on a printed/downloaded salary slip.
 * The signature image is shown ONLY on this page — never in the distributable
 * PDF — so a forged document can't carry a copied signature that would pass
 * this check (the forged invoice number/token simply won't be found).
 */
const VerifyPayslip: React.FC = () => {
  const { invoiceNumber, token } = useParams<{ invoiceNumber: string; token: string }>();
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const check = async () => {
      if (!invoiceNumber || !token) {
        setResult({ authentic: false });
        setLoading(false);
        return;
      }
      try {
        const r = await verifySalarySlip(invoiceNumber, token);
        setResult(r);
      } catch {
        setResult({ authentic: false });
      } finally {
        setLoading(false);
      }
    };
    check();
  }, [invoiceNumber, token]);

  if (loading) {
    return (
      <Container maxWidth="sm" sx={{ py: 8, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Container>
    );
  }

  return (
    <Container maxWidth="sm" sx={{ py: 8 }}>
      <Card sx={{ p: 4, textAlign: 'center' }}>
        {result?.authentic ? (
          <>
            <CheckIcon sx={{ fontSize: 64, color: '#16A34A' }} />
            <Typography variant="h5" sx={{ fontWeight: 700, mt: 2, color: '#16A34A' }}>
              Verified Authentic
            </Typography>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 3 }}>
              This salary slip was issued by IT CORP Inc's Employee Management System.
            </Typography>

            <Box sx={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 1, mb: 3 }}>
              <Row label="Employee" value={result.employeeName} />
              <Row label="Invoice No." value={result.invoiceNumber} />
              <Row label="Payroll Slip No." value={result.payrollSlipNumber} />
              <Row label="Salary Period" value={result.salaryMonth && result.salaryYear ? `${MONTHS[result.salaryMonth - 1]} ${result.salaryYear}` : '-'} />
              <Row label="Net Salary" value={result.netSalary ? `Rs. ${result.netSalary.toLocaleString()}` : '-'} />
              <Row label="Generated" value={result.generatedDate ? new Date(result.generatedDate).toLocaleDateString() : '-'} />
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="textSecondary">Status</Typography>
                <Chip label={result.status} size="small" color={result.status === 'Finalized' ? 'success' : 'warning'} />
              </Box>
            </Box>

            {/* Signature — only ever rendered here, never in the PDF/print */}
            <Box sx={{ borderTop: '1px dashed #ccc', pt: 2, mt: 2 }}>
              <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mb: 1 }}>
                Authenticated by
              </Typography>
              <Box
                component="img"
                src="/assets/authorized-signature.png"
                alt="Authorized signature"
                sx={{ height: 60, mx: 'auto', display: 'block' }}
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            </Box>
          </>
        ) : (
          <>
            <CancelIcon sx={{ fontSize: 64, color: '#DC2626' }} />
            <Typography variant="h5" sx={{ fontWeight: 700, mt: 2, color: '#DC2626' }}>
              Not Authentic
            </Typography>
            <Typography variant="body2" color="textSecondary">
              This invoice number could not be verified. It may be forged, altered, or no longer valid.
            </Typography>
          </>
        )}
      </Card>
    </Container>
  );
};

const Row: React.FC<{ label: string; value?: string }> = ({ label, value }) => (
  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
    <Typography variant="body2" color="textSecondary">{label}</Typography>
    <Typography variant="body2" sx={{ fontWeight: 600 }}>{value || '-'}</Typography>
  </Box>
);

export default VerifyPayslip;
