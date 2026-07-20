import React, { useEffect, useState } from 'react';
import {
  Container,
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  Chip,
  Paper,
  CircularProgress,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Stepper,
  Step,
  StepLabel,
  Divider,
} from '@mui/material';
import {
  CheckCircle as CheckIcon,
  Schedule as PendingIcon,
  Close as RejectIcon,
  Download as DownloadIcon,
  ArrowBack as BackIcon,
} from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import { useNavigate, useParams } from 'react-router-dom';
import {
  getContractForSignature,
  signContract,
  rejectContractSignature,
  adminApproveContract,
  adminRejectContract,
} from '@/services/contractSignatureService';
import type { Contract } from '@/types/index';

const ContractSigningPage: React.FC = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const { contractId } = useParams<{ contractId: string }>();

  const [contract, setContract] = useState<Contract | null>(null);
  const [loading, setLoading] = useState(true);
  const [signing, setSigning] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [adminRejectDialogOpen, setAdminRejectDialogOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  useEffect(() => {
    loadContract();
  }, [contractId]);

  const loadContract = async () => {
    try {
      if (!contractId || !currentUser?.uid) return;
      const data = await getContractForSignature(contractId, currentUser.uid);
      setContract(data);
    } catch (error) {
      console.error('Error loading contract:', error);
      alert('Failed to load contract');
    } finally {
      setLoading(false);
    }
  };

  const handleSign = async () => {
    if (!contract || !currentUser) return;

    try {
      setSigning(true);
      const userRole = (currentUser.role || 'Employee') as 'Employee' | 'Manager' | 'TeamLead' | 'Admin';

      await signContract(
        contract.id,
        currentUser.uid,
        currentUser.displayName || currentUser.email || 'User',
        userRole,
        currentUser.email || '',
        `Signed by ${currentUser.email} at ${new Date().toISOString()}`
      );

      alert('✅ Contract signed successfully!');
      loadContract();
    } catch (error: any) {
      console.error('Error signing contract:', error);
      alert(error?.message || 'Failed to sign contract');
    } finally {
      setSigning(false);
    }
  };

  const handleReject = async () => {
    if (!contract || !currentUser || !rejectionReason.trim()) return;

    try {
      setSigning(true);
      const userRole = (currentUser.role || 'Employee') as 'Employee' | 'Manager' | 'TeamLead';

      await rejectContractSignature(
        contract.id,
        currentUser.uid,
        currentUser.displayName || currentUser.email || 'User',
        userRole,
        rejectionReason
      );

      alert('❌ Contract rejected');
      setRejectDialogOpen(false);
      setRejectionReason('');
      loadContract();
    } catch (error: any) {
      console.error('Error rejecting contract:', error);
      alert(error?.message || 'Failed to reject contract');
    } finally {
      setSigning(false);
    }
  };

  const handleAdminApprove = async () => {
    if (!contract || !currentUser) return;

    try {
      setSigning(true);

      await adminApproveContract(
        contract.id,
        currentUser.email || '',
        currentUser.uid,
        currentUser.displayName || 'Admin'
      );

      alert('✅ Contract approved and is now active!');
      loadContract();
    } catch (error: any) {
      console.error('Error approving contract:', error);
      alert(error?.message || 'Failed to approve contract');
    } finally {
      setSigning(false);
    }
  };

  const handleAdminReject = async () => {
    if (!contract || !currentUser || !rejectionReason.trim()) return;

    try {
      setSigning(true);

      await adminRejectContract(
        contract.id,
        currentUser.email || '',
        currentUser.uid,
        currentUser.displayName || 'Admin',
        rejectionReason
      );

      alert('❌ Contract rejected');
      setAdminRejectDialogOpen(false);
      setRejectionReason('');
      loadContract();
    } catch (error: any) {
      console.error('Error rejecting contract:', error);
      alert(error?.message || 'Failed to reject contract');
    } finally {
      setSigning(false);
    }
  };

  const getSignatureStatusIndex = (status: string) => {
    const indices: Record<string, number> = {
      Draft: 0,
      PendingEmployeeSignature: 0,
      EmployeeSigned: 1,
      PendingManagerSignature: 1,
      ManagerSigned: 2,
      PendingAdminApproval: 2,
      Approved: 3,
      Active: 3,
      Rejected: -1,
    };
    return indices[status] || 0;
  };

  const shouldShowSignButton = (): boolean => {
    if (!contract || !currentUser) return false;

    if (
      currentUser.role === 'Employee' &&
      contract.status === 'PendingEmployeeSignature'
    ) {
      return contract.relatedEntity.id === currentUser.uid;
    }

    if (
      ['Manager', 'Team Lead'].includes(currentUser.role || '') &&
      contract.status === 'PendingManagerSignature'
    ) {
      return true;
    }

    if (
      currentUser.role === 'Admin' &&
      currentUser.email === 'arsalanch336@gmail.com' &&
      contract.status === 'PendingAdminApproval'
    ) {
      return true;
    }

    return false;
  };

  const shouldShowAdminApproval = (): boolean => {
    if (!contract || !currentUser) return false;
    return (
      currentUser.role === 'Admin' &&
      currentUser.email === 'arsalanch336@gmail.com' &&
      contract.status === 'PendingAdminApproval'
    );
  };

  if (loading) {
    return (
      <Container sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <CircularProgress />
      </Container>
    );
  }

  if (!contract) {
    return (
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Alert severity="error">Contract not found</Alert>
        <Button startIcon={<BackIcon />} onClick={() => navigate(-1)} sx={{ mt: 2 }}>
          Go Back
        </Button>
      </Container>
    );
  }

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      {/* Header */}
      <Box sx={{ mb: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
            📜 {contract.title}
          </Typography>
          <Typography color="textSecondary">
            Status:{' '}
            <Chip
              label={contract.status}
              size="small"
              color={
                contract.status === 'Active' || contract.status === 'Approved'
                  ? 'success'
                  : contract.status === 'Rejected'
                  ? 'error'
                  : 'warning'
              }
            />
          </Typography>
        </Box>
        <Button startIcon={<BackIcon />} onClick={() => navigate(-1)}>
          Back
        </Button>
      </Box>

      {/* Signature Progress */}
      {contract.status !== 'Rejected' && (
        <Card sx={{ mb: 4, bgcolor: '#f5f5f5' }}>
          <CardContent>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 3 }}>
              ✍️ Signature Workflow
            </Typography>

            <Stepper
              activeStep={getSignatureStatusIndex(contract.status)}
              sx={{ mb: 3 }}
            >
              <Step completed={contract.signatureStatus.employeeSigned}>
                <StepLabel>Employee Sign</StepLabel>
              </Step>
              <Step completed={contract.signatureStatus.managerSigned}>
                <StepLabel>Manager/Team Lead Sign</StepLabel>
              </Step>
              <Step completed={contract.signatureStatus.adminApproved}>
                <StepLabel>Admin Approval</StepLabel>
              </Step>
            </Stepper>

            <Divider sx={{ my: 2 }} />

            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2 }}>
              Signatories:
            </Typography>

            <List>
              {contract.signatureStatus.employeeSignatureRequired && (
                <ListItem>
                  <ListItemIcon>
                    {contract.signatureStatus.employeeSigned ? (
                      <CheckIcon sx={{ color: 'green' }} />
                    ) : (
                      <PendingIcon sx={{ color: 'orange' }} />
                    )}
                  </ListItemIcon>
                  <ListItemText
                    primary="Employee"
                    secondary={
                      contract.signatures.employee?.signedAt
                        ? `Signed: ${new Date(
                            contract.signatures.employee.signedAt
                          ).toLocaleString()}`
                        : 'Pending signature'
                    }
                  />
                </ListItem>
              )}

              {contract.signatureStatus.managerSignatureRequired && (
                <ListItem>
                  <ListItemIcon>
                    {contract.signatureStatus.managerSigned ? (
                      <CheckIcon sx={{ color: 'green' }} />
                    ) : (
                      <PendingIcon sx={{ color: 'orange' }} />
                    )}
                  </ListItemIcon>
                  <ListItemText
                    primary="Manager/Team Lead"
                    secondary={
                      contract.signatures.manager?.signedAt
                        ? `Signed: ${new Date(
                            contract.signatures.manager.signedAt
                          ).toLocaleString()}`
                        : 'Pending signature'
                    }
                  />
                </ListItem>
              )}

              {contract.signatureStatus.adminApprovalRequired && (
                <ListItem>
                  <ListItemIcon>
                    {contract.signatureStatus.adminApproved ? (
                      <CheckIcon sx={{ color: 'green' }} />
                    ) : (
                      <PendingIcon sx={{ color: 'orange' }} />
                    )}
                  </ListItemIcon>
                  <ListItemText
                    primary="Admin Approval (arsalanch336@gmail.com)"
                    secondary={
                      contract.signatures.admin?.signedAt
                        ? `Approved: ${new Date(
                            contract.signatures.admin.signedAt
                          ).toLocaleString()}`
                        : 'Pending approval'
                    }
                  />
                </ListItem>
              )}
            </List>
          </CardContent>
        </Card>
      )}

      {/* Contract Content */}
      <Card sx={{ mb: 4 }}>
        <CardContent>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
            📄 Contract Content
          </Typography>

          <Paper sx={{ p: 3, bgcolor: '#fafafa', maxHeight: '500px', overflow: 'auto' }}>
            <div dangerouslySetInnerHTML={{ __html: contract.content }} />
          </Paper>
        </CardContent>
      </Card>

      {/* Contract Details */}
      {contract.description && (
        <Card sx={{ mb: 4 }}>
          <CardContent>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              ℹ️ Details
            </Typography>
            <Typography>{contract.description}</Typography>

            {contract.keyTerms && contract.keyTerms.length > 0 && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                  Key Terms:
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  {contract.keyTerms.map((term, idx) => (
                    <Chip key={idx} label={term} variant="outlined" />
                  ))}
                </Box>
              </Box>
            )}
          </CardContent>
        </Card>
      )}

      {/* Action Buttons */}
      <Box sx={{ display: 'flex', gap: 2, mb: 4, flexWrap: 'wrap' }}>
        {contract.signedPDF && (
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            href={contract.signedPDF}
            download
          >
            Download Signed PDF
          </Button>
        )}

        {/* Employee/Manager Sign Button */}
        {shouldShowSignButton() && (
          <>
            <Button
              variant="contained"
              color="success"
              onClick={handleSign}
              disabled={signing}
              sx={{
                fontWeight: 700,
              }}
            >
              {signing ? <CircularProgress size={24} /> : '✍️ Sign Contract'}
            </Button>

            <Button
              variant="outlined"
              color="error"
              onClick={() => setRejectDialogOpen(true)}
              disabled={signing}
            >
              Decline to Sign
            </Button>
          </>
        )}

        {/* Admin Approval Buttons */}
        {shouldShowAdminApproval() && (
          <>
            <Button
              variant="contained"
              color="success"
              onClick={handleAdminApprove}
              disabled={signing}
              sx={{ fontWeight: 700 }}
            >
              {signing ? <CircularProgress size={24} /> : '✅ Approve & Activate'}
            </Button>

            <Button
              variant="outlined"
              color="error"
              onClick={() => setAdminRejectDialogOpen(true)}
              disabled={signing}
            >
              Reject Contract
            </Button>
          </>
        )}

        {contract.status === 'Active' && (
          <Alert severity="success" sx={{ flex: 1 }}>
            ✅ Contract is now active and binding
          </Alert>
        )}

        {contract.status === 'Rejected' && (
          <Alert severity="error" sx={{ flex: 1 }}>
            ❌ Contract has been rejected
          </Alert>
        )}
      </Box>

      {/* Audit Log */}
      {contract.auditLog && contract.auditLog.length > 0 && (
        <Card>
          <CardContent>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              📋 Audit Trail
            </Typography>

            <List>
              {contract.auditLog.map((log) => (
                <ListItem key={log.id}>
                  <ListItemText
                    primary={`${log.action} by ${log.actor.name}`}
                    secondary={`${new Date(log.timestamp).toLocaleString()} - ${log.details}`}
                  />
                </ListItem>
              ))}
            </List>
          </CardContent>
        </Card>
      )}

      {/* Rejection Dialog */}
      <Dialog
        open={rejectDialogOpen}
        onClose={() => {
          setRejectDialogOpen(false);
          setRejectionReason('');
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Decline to Sign</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <TextField
            label="Reason for declining"
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            fullWidth
            multiline
            rows={4}
            placeholder="Please provide a reason..."
            required
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setRejectDialogOpen(false);
              setRejectionReason('');
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleReject}
            color="error"
            variant="contained"
            disabled={!rejectionReason.trim() || signing}
          >
            Decline
          </Button>
        </DialogActions>
      </Dialog>

      {/* Admin Rejection Dialog */}
      <Dialog
        open={adminRejectDialogOpen}
        onClose={() => {
          setAdminRejectDialogOpen(false);
          setRejectionReason('');
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Reject Contract</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <TextField
            label="Reason for rejection"
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            fullWidth
            multiline
            rows={4}
            placeholder="Please provide a reason..."
            required
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setAdminRejectDialogOpen(false);
              setRejectionReason('');
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleAdminReject}
            color="error"
            variant="contained"
            disabled={!rejectionReason.trim() || signing}
          >
            Reject
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ContractSigningPage;
