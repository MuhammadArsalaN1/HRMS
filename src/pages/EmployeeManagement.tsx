import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Container,
  Box,
  Card,
  Typography,
  TextField,
  InputAdornment,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  IconButton,
  Menu,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
} from '@mui/material';
import {
  Search as SearchIcon,
  MoreVert as MoreVertIcon,
  Block as SuspendIcon,
  CheckCircle as ActivateIcon,
  SwapHoriz as DeptIcon,
  MilitaryTech as PromoteIcon,
  DeleteOutline as DeleteIcon,
} from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import {
  getAllEmployees,
  suspendEmployee,
  activateEmployee,
  changeDepartment,
  changeRole,
  softDeleteEmployee,
} from '@/services/employeeService';
import { logAction } from '@/services/auditService';
import { DEPARTMENTS, USER_ROLES } from '@/constants/departments';
import { User } from '@/types';

const statusColor: Record<string, string> = {
  Active: '#4CAF50',
  Inactive: '#FFA726',
  'On Leave': '#2196F3',
  Deleted: '#9E9E9E',
};

const EmployeeManagement: React.FC = () => {
  const { currentUser, firebaseUser } = useAuth();
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [menuUser, setMenuUser] = useState<User | null>(null);

  const [dialog, setDialog] = useState<null | 'dept' | 'role' | 'delete'>(null);
  const [dialogValue, setDialogValue] = useState('');

  const isAdmin = currentUser?.role === 'Admin';

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setEmployees(await getAllEmployees(firebaseUser?.uid)); // SECURITY: Pass callerUid for permission filtering
    } catch (err: any) {
      setError(err.message || 'Failed to load employees');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser?.uid]);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (deptFilter !== 'All' && e.department !== deptFilter) return false;
      if (roleFilter !== 'All' && e.role !== roleFilter) return false;
      if (statusFilter !== 'All' && e.status !== statusFilter) return false;
      if (!q) return true;
      return (
        e.fullName?.toLowerCase().includes(q) ||
        e.employeeId?.toLowerCase().includes(q) ||
        e.email?.toLowerCase().includes(q)
      );
    });
  }, [employees, search, deptFilter, roleFilter, statusFilter]);

  if (currentUser && !isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  const openMenu = (e: React.MouseEvent<HTMLElement>, user: User) => {
    setAnchorEl(e.currentTarget);
    setMenuUser(user);
  };
  const closeMenu = () => {
    setAnchorEl(null);
  };

  const act = async (fn: () => Promise<void>, label: string) => {
    if (!menuUser) return;
    try {
      await fn();
      await logAction(firebaseUser?.uid || '', 'RoleChanged', `${label} — ${menuUser.employeeId} (${menuUser.fullName})`);
      await load();
    } catch (err: any) {
      setError(err.message || 'Action failed');
    } finally {
      setDialog(null);
      closeMenu();
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
          Employee Management
        </Typography>
        <Typography variant="body2" color="textSecondary">
          {employees.length} employee(s) • search, filter, and manage accounts
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Filters */}
      <Card sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField
            size="small"
            placeholder="Search name, ID, email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ flexGrow: 1, minWidth: 220 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Department</InputLabel>
            <Select value={deptFilter} label="Department" onChange={(e) => setDeptFilter(e.target.value)}>
              <MenuItem value="All">All Departments</MenuItem>
              {DEPARTMENTS.map((d) => (
                <MenuItem key={d} value={d}>{d}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 130 }}>
            <InputLabel>Role</InputLabel>
            <Select value={roleFilter} label="Role" onChange={(e) => setRoleFilter(e.target.value)}>
              <MenuItem value="All">All Roles</MenuItem>
              {USER_ROLES.map((r) => (
                <MenuItem key={r} value={r}>{r}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 130 }}>
            <InputLabel>Status</InputLabel>
            <Select value={statusFilter} label="Status" onChange={(e) => setStatusFilter(e.target.value)}>
              <MenuItem value="All">All Status</MenuItem>
              <MenuItem value="Active">Active</MenuItem>
              <MenuItem value="Inactive">Inactive</MenuItem>
              <MenuItem value="On Leave">On Leave</MenuItem>
            </Select>
          </FormControl>
        </Box>
      </Card>

      <Card>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
            <CircularProgress />
          </Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Employee ID</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Department</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Role</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 700, textAlign: 'right' }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      No employees match your filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((e) => (
                    <TableRow key={e.uid} hover>
                      <TableCell sx={{ fontWeight: 700, color: '#E91E63' }}>{e.employeeId}</TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{e.fullName}</Typography>
                        <Typography variant="caption" color="textSecondary">{e.email}</Typography>
                      </TableCell>
                      <TableCell>{e.department}</TableCell>
                      <TableCell>
                        <Chip label={e.role} size="small" sx={{ bgcolor: '#7C3AED20', color: '#7C3AED', fontWeight: 600 }} />
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={e.status}
                          size="small"
                          sx={{ bgcolor: `${statusColor[e.status]}20`, color: statusColor[e.status], fontWeight: 600 }}
                        />
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        <IconButton size="small" onClick={(ev) => openMenu(ev, e)}>
                          <MoreVertIcon />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>

      {/* Row action menu */}
      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={closeMenu}>
        {menuUser?.status === 'Active' ? (
          <MenuItem onClick={() => act(() => suspendEmployee(menuUser!.uid), 'Suspended')}>
            <SuspendIcon fontSize="small" sx={{ mr: 1 }} /> Suspend
          </MenuItem>
        ) : (
          <MenuItem onClick={() => act(() => activateEmployee(menuUser!.uid), 'Activated')}>
            <ActivateIcon fontSize="small" sx={{ mr: 1 }} /> Activate
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            setDialogValue(menuUser?.department || '');
            setDialog('dept');
          }}
        >
          <DeptIcon fontSize="small" sx={{ mr: 1 }} /> Change Department
        </MenuItem>
        <MenuItem
          onClick={() => {
            setDialogValue(menuUser?.role || '');
            setDialog('role');
          }}
        >
          <PromoteIcon fontSize="small" sx={{ mr: 1 }} /> Change Role
        </MenuItem>
        <MenuItem onClick={() => setDialog('delete')} sx={{ color: '#F44336' }}>
          <DeleteIcon fontSize="small" sx={{ mr: 1 }} /> Delete
        </MenuItem>
      </Menu>

      {/* Change Department dialog */}
      <Dialog open={dialog === 'dept'} onClose={() => setDialog(null)} fullWidth maxWidth="xs">
        <DialogTitle>Change Department</DialogTitle>
        <DialogContent>
          <FormControl fullWidth sx={{ mt: 1 }}>
            <InputLabel>Department</InputLabel>
            <Select value={dialogValue} label="Department" onChange={(e) => setDialogValue(e.target.value)}>
              {DEPARTMENTS.map((d) => (
                <MenuItem key={d} value={d}>{d}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => act(() => changeDepartment(menuUser!.uid, dialogValue), `Dept → ${dialogValue}`)}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Change Role dialog */}
      <Dialog open={dialog === 'role'} onClose={() => setDialog(null)} fullWidth maxWidth="xs">
        <DialogTitle>Change Role</DialogTitle>
        <DialogContent>
          <FormControl fullWidth sx={{ mt: 1 }}>
            <InputLabel>Role</InputLabel>
            <Select value={dialogValue} label="Role" onChange={(e) => setDialogValue(e.target.value)}>
              {USER_ROLES.map((r) => (
                <MenuItem key={r} value={r}>{r}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => act(() => changeRole(menuUser!.uid, dialogValue as User['role']), `Role → ${dialogValue}`)}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={dialog === 'delete'} onClose={() => setDialog(null)} fullWidth maxWidth="xs">
        <DialogTitle>Delete Employee</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Soft-delete <strong>{menuUser?.fullName}</strong> ({menuUser?.employeeId})? The record is retained
            for audit but hidden from lists and blocked from access.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={() => act(() => softDeleteEmployee(menuUser!.uid), 'Deleted')}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default EmployeeManagement;
