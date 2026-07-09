import React, { useEffect, useState } from 'react';
import {
  Container,
  Box,
  Card,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Slider,
  CircularProgress,
  Alert,
} from '@mui/material';
import { Edit as EditIcon } from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import { getDocs, query, collection, where } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { setEmployeeProductivity, getEmployeeProductivity } from '@/services/performanceService';
import type { User, Salary } from '@/types';

const ManagerProductivity: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [employees, setEmployees] = useState<User[]>([]);
  const [salaries, setSalaries] = useState<Map<string, Salary>>(new Map());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dialog, setDialog] = useState(false);
  const [selected, setSelected] = useState<User | null>(null);
  const [productivity, setProductivity] = useState(10);

  const load = async () => {
    if (!firebaseUser?.uid) return;
    try {
      setLoading(true);
      setError(null);

      // Fetch employees in manager's department
      const userDoc = await getDocs(
        query(collection(db, 'users'), where('role', '==', 'Employee'))
      );
      const emps = userDoc.docs.map((d) => d.data() as User);
      setEmployees(emps);

      // Fetch their salaries
      const salSnapshot = await getDocs(collection(db, 'salaries'));
      const salaryMap = new Map<string, Salary>();
      salSnapshot.docs.forEach((d) => {
        const sal = d.data() as Salary;
        salaryMap.set(sal.uid, sal);
      });
      setSalaries(salaryMap);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [firebaseUser?.uid]);

  const handleOpenDialog = async (emp: User) => {
    setSelected(emp);
    const currentProd = await getEmployeeProductivity(emp.uid);
    setProductivity(currentProd || 10);
    setDialog(true);
  };

  const handleSave = async () => {
    if (!selected || !firebaseUser?.uid) return;
    try {
      setSaving(true);
      setError(null);
      await setEmployeeProductivity(selected.uid, productivity, firebaseUser.uid);
      await load();
      setDialog(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 3 }}>
        Employee Productivity Management
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
          <CircularProgress />
        </Box>
      ) : (
        <Card>
          <TableContainer>
            <Table>
              <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Employee Name</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Employee ID</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Department</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Base Salary</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Productivity %</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Bonus</TableCell>
                  <TableCell sx={{ fontWeight: 700, textAlign: 'right' }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {employees.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      No employees found.
                    </TableCell>
                  </TableRow>
                ) : (
                  employees.map((emp) => {
                    const salary = salaries.get(emp.uid);
                    const prodPercent = salary?.productivityPercentage || 0;
                    const bonus = salary ? (salary.baseSalary * prodPercent) / 100 : 0;

                    return (
                      <TableRow key={emp.uid} hover>
                        <TableCell sx={{ fontWeight: 600 }}>{emp.fullName}</TableCell>
                        <TableCell>{emp.employeeId}</TableCell>
                        <TableCell>{emp.department}</TableCell>
                        <TableCell>${(salary?.baseSalary || 0).toLocaleString()}</TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box
                              sx={{
                                width: 60,
                                height: 8,
                                bgcolor: '#e0e0e0',
                                borderRadius: 1,
                                overflow: 'hidden',
                              }}
                            >
                              <Box
                                sx={{
                                  width: `${prodPercent}%`,
                                  height: '100%',
                                  bgcolor: '#4CAF50',
                                  transition: 'width 0.3s',
                                }}
                              />
                            </Box>
                            <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 40 }}>
                              {prodPercent}%
                            </Typography>
                          </Box>
                        </TableCell>
                        <TableCell sx={{ fontWeight: 600, color: '#4CAF50' }}>
                          ${bonus.toLocaleString()}
                        </TableCell>
                        <TableCell sx={{ textAlign: 'right' }}>
                          <Button
                            size="small"
                            startIcon={<EditIcon />}
                            onClick={() => handleOpenDialog(emp)}
                          >
                            Set %
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}

      {/* Dialog to set productivity */}
      <Dialog open={dialog} onClose={() => setDialog(false)} fullWidth maxWidth="sm">
        <DialogTitle>Set Employee Productivity Percentage</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 3 }}>
            <Typography variant="body2" sx={{ mb: 2 }}>
              Employee: <strong>{selected?.fullName}</strong>
            </Typography>

            <Typography variant="body2" sx={{ mb: 1 }}>
              Productivity Percentage: {productivity}%
            </Typography>

            <Slider
              value={productivity}
              onChange={(_, val) => setProductivity(val as number)}
              min={5}
              max={100}
              step={5}
              marks={[
                { value: 5, label: '5%' },
                { value: 25, label: '25%' },
                { value: 50, label: '50%' },
                { value: 75, label: '75%' },
                { value: 100, label: '100%' },
              ]}
              sx={{ mt: 2 }}
            />

            {selected && (
              <Alert severity="info" sx={{ mt: 3 }}>
                Bonus: ${((selected.uid ? (salaries.get(selected.uid)?.baseSalary || 0) : 0) * productivity) / 100}
              </Alert>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ManagerProductivity;
