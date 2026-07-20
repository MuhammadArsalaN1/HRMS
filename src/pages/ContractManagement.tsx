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
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  CircularProgress,
  Alert,
  Grid,
  IconButton,
} from '@mui/material';
import {
  Add as AddIcon,
  Visibility as ViewIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
} from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { db } from '@/firebase/config';
import { collection, getDocs, query, where, addDoc, getDoc, doc } from 'firebase/firestore';
import type { Contract, User } from '@/types/index';

const ContractManagement: React.FC = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [employees, setEmployees] = useState<User[]>([]);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    contractType: 'Employee' as const,
    content: '',
    relatedEntityId: '',
    relatedEntityName: '',
    relatedEntityEmail: '',
    startDate: '',
    endDate: '',
    keyTerms: '',
    value: '',
  });

  useEffect(() => {
    loadContracts();
    loadEmployees();
  }, []);

  const loadContracts = async () => {
    try {
      setLoading(true);
      if (!currentUser?.uid) return;

      const constraints = [];
      if (!['Admin'].includes(currentUser.role || '')) {
        constraints.push(where('createdBy', '==', currentUser.uid));
      }

      const q = query(collection(db, 'contracts'), ...constraints);
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map((doc) => doc.data() as Contract);
      setContracts(data);
    } catch (error) {
      console.error('Error loading contracts:', error);
      alert('Failed to load contracts');
    } finally {
      setLoading(false);
    }
  };

  const loadEmployees = async () => {
    try {
      const q = query(collection(db, 'users'), where('status', '==', 'Active'));
      const snapshot = await getDocs(q);
      setEmployees(snapshot.docs.map((doc) => doc.data() as User));
    } catch (error) {
      console.error('Error loading employees:', error);
    }
  };

  const handleCreateContract = async () => {
    try {
      if (
        !formData.title.trim() ||
        !formData.content.trim() ||
        !formData.relatedEntityId.trim() ||
        !formData.startDate ||
        !formData.endDate
      ) {
        alert('Please fill in all required fields');
        return;
      }

      if (!currentUser?.uid) return;

      const now = new Date().toISOString();
      const contractData: Contract = {
        id: `contract_${Date.now()}`,
        contractType: formData.contractType,
        title: formData.title,
        description: formData.description,
        content: formData.content,
        contentVersion: 1,
        relatedEntity: {
          type: 'employee',
          id: formData.relatedEntityId,
          name: formData.relatedEntityName,
          email: formData.relatedEntityEmail,
        },
        startDate: formData.startDate,
        endDate: formData.endDate,
        status: 'Draft',
        signatures: {},
        signatureStatus: {
          employeeSignatureRequired: true,
          employeeSigned: false,
          managerSignatureRequired: true,
          managerSigned: false,
          adminApprovalRequired: true,
          adminApproved: false,
        },
        keyTerms: formData.keyTerms
          .split(',')
          .map((t) => t.trim())
          .filter((t) => t),
        documents: [],
        createdBy: currentUser.uid,
        createdAt: now,
        updatedAt: now,
        auditLog: [
          {
            id: `audit_${Date.now()}`,
            action: 'Created',
            actor: {
              uid: currentUser.uid,
              name: currentUser.displayName || 'User',
              email: currentUser.email || '',
              role: currentUser.role || 'Employee',
            },
            timestamp: now,
            details: 'Contract created',
          },
        ],
      };

      if (formData.value) {
        contractData.value = parseFloat(formData.value);
        contractData.currency = 'PKR';
      }

      const docRef = await addDoc(collection(db, 'contracts'), contractData);
      contractData.id = docRef.id;

      alert('✅ Contract created successfully!');
      setCreateDialogOpen(false);
      setFormData({
        title: '',
        description: '',
        contractType: 'Employee',
        content: '',
        relatedEntityId: '',
        relatedEntityName: '',
        relatedEntityEmail: '',
        startDate: '',
        endDate: '',
        keyTerms: '',
        value: '',
      });
      loadContracts();
    } catch (error) {
      console.error('Error creating contract:', error);
      alert('Failed to create contract');
    }
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
      Active: 'success',
      Draft: 'warning',
      PendingEmployeeSignature: 'info',
      EmployeeSigned: 'info',
      PendingManagerSignature: 'info',
      ManagerSigned: 'info',
      PendingAdminApproval: 'warning',
      Approved: 'success',
      Rejected: 'error',
    };
    return colors[status] || 'default';
  };

  const filteredContracts = contracts.filter((contract) => {
    const matchesSearch =
      contract.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      contract.relatedEntity.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = !filterStatus || contract.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      {/* Header */}
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          📜 Contract Management
        </Typography>
        {['Admin', 'Manager'].includes(currentUser?.role || '') && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setCreateDialogOpen(true)}
          >
            New Contract
          </Button>
        )}
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={2} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Total Contracts
              </Typography>
              <Typography variant="h5">{contracts.length}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Active
              </Typography>
              <Typography variant="h5">
                {contracts.filter((c) => c.status === 'Active').length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Pending Approval
              </Typography>
              <Typography variant="h5">
                {contracts.filter((c) => c.status.includes('Pending')).length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Rejected
              </Typography>
              <Typography variant="h5">
                {contracts.filter((c) => c.status === 'Rejected').length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Search & Filter */}
      <Card sx={{ mb: 4 }}>
        <CardContent>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <TextField
              placeholder="Search contracts..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              InputProps={{
                startAdornment: <SearchIcon sx={{ mr: 1 }} />,
              }}
              sx={{ flex: 1, minWidth: '200px' }}
            />
            <FormControl sx={{ minWidth: '200px' }}>
              <InputLabel>Status</InputLabel>
              <Select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                label="Status"
              >
                <MenuItem value="">All Status</MenuItem>
                <MenuItem value="Draft">Draft</MenuItem>
                <MenuItem value="PendingEmployeeSignature">Pending Employee Signature</MenuItem>
                <MenuItem value="EmployeeSigned">Employee Signed</MenuItem>
                <MenuItem value="PendingManagerSignature">Pending Manager Signature</MenuItem>
                <MenuItem value="ManagerSigned">Manager Signed</MenuItem>
                <MenuItem value="PendingAdminApproval">Pending Admin Approval</MenuItem>
                <MenuItem value="Approved">Approved</MenuItem>
                <MenuItem value="Active">Active</MenuItem>
                <MenuItem value="Rejected">Rejected</MenuItem>
              </Select>
            </FormControl>
          </Box>
        </CardContent>
      </Card>

      {/* Contracts Table */}
      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress />
        </Box>
      ) : (
        <TableContainer component={Paper}>
          <Table>
            <TableHead sx={{ bgcolor: '#f5f5f5' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Contract</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Employee</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Created</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Period</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredContracts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 3 }}>
                    <Typography color="textSecondary">No contracts found</Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filteredContracts.map((contract) => (
                  <TableRow key={contract.id}>
                    <TableCell>
                      <Box>
                        <Typography sx={{ fontWeight: 600 }}>{contract.title}</Typography>
                        <Typography variant="caption" color="textSecondary">
                          {contract.contractType}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>{contract.relatedEntity.name}</TableCell>
                    <TableCell>
                      <Chip label={contract.status} color={getStatusColor(contract.status)} />
                    </TableCell>
                    <TableCell>
                      {new Date(contract.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption">
                        {new Date(contract.startDate).toLocaleDateString()} to{' '}
                        {new Date(contract.endDate).toLocaleDateString()}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <IconButton
                        size="small"
                        onClick={() => navigate(`/contracts/${contract.id}`)}
                        title="View"
                      >
                        <ViewIcon />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Create Contract Dialog */}
      <Dialog open={createDialogOpen} onClose={() => setCreateDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create New Contract</DialogTitle>
        <DialogContent sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField
            label="Contract Title"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            fullWidth
            placeholder="e.g., Employment Agreement for John Doe"
            required
          />

          <FormControl fullWidth>
            <InputLabel>Contract Type</InputLabel>
            <Select
              value={formData.contractType}
              onChange={(e) => setFormData({ ...formData, contractType: e.target.value as any })}
              label="Contract Type"
            >
              <MenuItem value="Employee">Employee</MenuItem>
              <MenuItem value="Vendor">Vendor</MenuItem>
              <MenuItem value="Client">Client</MenuItem>
              <MenuItem value="Service">Service</MenuItem>
            </Select>
          </FormControl>

          <FormControl fullWidth>
            <InputLabel>Employee/Related Entity</InputLabel>
            <Select
              value={formData.relatedEntityId}
              onChange={(e) => {
                const emp = employees.find((e) => e.uid === e.target.value);
                if (emp) {
                  setFormData({
                    ...formData,
                    relatedEntityId: emp.uid,
                    relatedEntityName: emp.fullName,
                    relatedEntityEmail: emp.email,
                  });
                }
              }}
              label="Employee/Related Entity"
            >
              {employees.map((emp) => (
                <MenuItem key={emp.uid} value={emp.uid}>
                  {emp.fullName} ({emp.email})
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <TextField
            label="Description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            fullWidth
            multiline
            rows={3}
            placeholder="Contract description and background..."
          />

          <TextField
            label="Contract Content"
            value={formData.content}
            onChange={(e) => setFormData({ ...formData, content: e.target.value })}
            fullWidth
            multiline
            rows={4}
            placeholder="Full contract text (supports HTML)..."
            required
          />

          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              label="Start Date"
              type="date"
              value={formData.startDate}
              onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
              InputLabelProps={{ shrink: true }}
              required
            />
            <TextField
              label="End Date"
              type="date"
              value={formData.endDate}
              onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
              InputLabelProps={{ shrink: true }}
              required
            />
          </Box>

          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              label="Value"
              type="number"
              value={formData.value}
              onChange={(e) => setFormData({ ...formData, value: e.target.value })}
              placeholder="0"
            />
          </Box>

          <TextField
            label="Key Terms (comma-separated)"
            value={formData.keyTerms}
            onChange={(e) => setFormData({ ...formData, keyTerms: e.target.value })}
            fullWidth
            placeholder="e.g., Confidentiality, Non-compete, Payment Terms"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleCreateContract} variant="contained" color="primary">
            Create Contract
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ContractManagement;
