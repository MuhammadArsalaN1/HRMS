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
  Chip,
  CircularProgress,
  TextField,
} from '@mui/material';
import { useAuth } from '@/context/AuthContext';
import { db } from '@/firebase/config';
import { collection, getDocs, query, where } from 'firebase/firestore';
import type { User, AttendanceRecord, Task } from '@/types';

const todayStr = () => new Date().toISOString().split('T')[0];
const fmtTime = (iso?: string) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—');

const attendanceStatusColor: Record<string, string> = {
  Present: '#16A34A',
  Late: '#D97706',
  Absent: '#DC2626',
  'Half Day': '#0284C7',
  'Not Marked': '#9E9E9E',
};

const taskStatusColor: Record<string, string> = {
  Todo: '#FF9800',
  InProgress: '#2563EB',
  Submitted: '#1976D2',
  Returned: '#FF6F00',
  Completed: '#16A34A',
  Cancelled: '#757575',
};

interface AttendanceRow {
  uid: string;
  name: string;
  department: string;
  role: string;
  clockIn?: string;
  clockOut?: string;
  status: string;
}

interface EmployeeTaskProgress {
  uid: string;
  name: string;
  total: number;
  completed: number;
  inProgress: number;
  todo: number;
  overdue: number;
}

interface ManagerGroup {
  managerUid: string;
  managerName: string;
  employees: EmployeeTaskProgress[];
}

/**
 * Admin's read-only "how's everything going" view — attendance completion
 * for today, and task progress broken down by manager → employee, org-wide.
 * The admin never marks their own attendance from here; this is purely
 * monitoring, not an action surface (approvals/leave/work-log live elsewhere).
 */
const AdminOversight: React.FC = () => {
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [attendanceRows, setAttendanceRows] = useState<AttendanceRow[]>([]);
  const [managerGroups, setManagerGroups] = useState<ManagerGroup[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [usersSnap, attendanceSnap, tasksSnap] = await Promise.all([
          getDocs(collection(db, 'users')),
          getDocs(query(collection(db, 'attendance'), where('date', '==', todayStr()))),
          getDocs(collection(db, 'tasks')),
        ]);

        const users = usersSnap.docs.map((d) => d.data() as User).filter((u) => u.status === 'Active' && u.role !== 'Admin');
        const attendanceByUid = new Map(attendanceSnap.docs.map((d) => [d.data().uid, d.data() as AttendanceRecord]));
        const tasks = tasksSnap.docs.map((d) => d.data() as Task);

        // Attendance completion for today
        const rows: AttendanceRow[] = users.map((u) => {
          const record = attendanceByUid.get(u.uid);
          return {
            uid: u.uid,
            name: u.fullName,
            department: u.department,
            role: u.role,
            clockIn: record?.clockIn,
            clockOut: record?.clockOut,
            status: record?.status || 'Not Marked',
          };
        });
        rows.sort((a, b) => (a.status === 'Not Marked' ? -1 : 1) - (b.status === 'Not Marked' ? -1 : 1));
        setAttendanceRows(rows);

        // Task progress grouped by manager (assignedBy) → employee (assignedTo)
        const isOverdue = (t: Task) => new Date(t.dueDate) < new Date() && t.status !== 'Completed' && t.status !== 'Cancelled';
        const userMap = new Map(usersSnap.docs.map((d) => [d.id, d.data() as User]));
        const groups = new Map<string, Map<string, EmployeeTaskProgress>>();

        tasks.forEach((t) => {
          if (!groups.has(t.assignedBy)) groups.set(t.assignedBy, new Map());
          const empMap = groups.get(t.assignedBy)!;
          if (!empMap.has(t.assignedTo)) {
            empMap.set(t.assignedTo, {
              uid: t.assignedTo,
              name: userMap.get(t.assignedTo)?.fullName || 'Unknown',
              total: 0,
              completed: 0,
              inProgress: 0,
              todo: 0,
              overdue: 0,
            });
          }
          const emp = empMap.get(t.assignedTo)!;
          emp.total++;
          if (t.status === 'Completed') emp.completed++;
          else if (t.status === 'InProgress') emp.inProgress++;
          else if (t.status === 'Todo') emp.todo++;
          if (isOverdue(t)) emp.overdue++;
        });

        const groupList: ManagerGroup[] = Array.from(groups.entries()).map(([managerUid, empMap]) => ({
          managerUid,
          managerName: userMap.get(managerUid)?.fullName || 'Unknown',
          employees: Array.from(empMap.values()).sort((a, b) => b.total - a.total),
        }));
        setManagerGroups(groupList);
      } catch (err) {
        console.error('Failed to load admin oversight data:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const filteredAttendance = attendanceRows.filter((r) => !search.trim() || r.name.toLowerCase().includes(search.toLowerCase()) || r.department.toLowerCase().includes(search.toLowerCase()));
  const markedCount = attendanceRows.filter((r) => r.status !== 'Not Marked').length;

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ py: 4, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
        Admin Oversight
      </Typography>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 3 }}>
        Read-only view of how the organization is doing today, {currentUser?.fullName ? `— ${currentUser.fullName}` : ''}
      </Typography>

      {/* ATTENDANCE COMPLETION */}
      <Card sx={{ mb: 4 }}>
        <Box sx={{ p: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>Today's Attendance</Typography>
            <Typography variant="body2" color="textSecondary">
              {markedCount} / {attendanceRows.length} marked
            </Typography>
          </Box>
          <TextField
            placeholder="Search by name or department"
            size="small"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Box>
        <TableContainer sx={{ maxHeight: 450 }}>
          <Table stickyHeader size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Employee</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Department</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Role</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Clock In</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Clock Out</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredAttendance.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 3 }}>No employees found.</TableCell>
                </TableRow>
              ) : (
                filteredAttendance.map((r) => (
                  <TableRow key={r.uid} hover>
                    <TableCell sx={{ fontWeight: 600 }}>{r.name}</TableCell>
                    <TableCell>{r.department}</TableCell>
                    <TableCell>{r.role}</TableCell>
                    <TableCell>{fmtTime(r.clockIn)}</TableCell>
                    <TableCell>{fmtTime(r.clockOut)}</TableCell>
                    <TableCell>
                      <Chip label={r.status} size="small" sx={{ bgcolor: `${attendanceStatusColor[r.status]}20`, color: attendanceStatusColor[r.status], fontWeight: 600 }} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* TASK PROGRESS BY MANAGER / EMPLOYEE */}
      <Card>
        <Box sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>Task Progress by Manager</Typography>
          <Typography variant="body2" color="textSecondary">Every manager's assigned tasks, broken down by employee</Typography>
        </Box>
        {managerGroups.length === 0 ? (
          <Typography color="textSecondary" align="center" sx={{ py: 4 }}>No tasks have been assigned yet.</Typography>
        ) : (
          managerGroups.map((group) => (
            <Box key={group.managerUid} sx={{ px: 3, pb: 3 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1, color: '#2563EB' }}>
                {group.managerName}
              </Typography>
              <TableContainer sx={{ mb: 2 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: '#F4F6FA' }}>
                      <TableCell>Employee</TableCell>
                      <TableCell align="center">Total</TableCell>
                      <TableCell align="center">To Do</TableCell>
                      <TableCell align="center">In Progress</TableCell>
                      <TableCell align="center">Completed</TableCell>
                      <TableCell align="center">Overdue</TableCell>
                      <TableCell>Progress</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {group.employees.map((emp) => (
                      <TableRow key={emp.uid} hover>
                        <TableCell sx={{ fontWeight: 600 }}>{emp.name}</TableCell>
                        <TableCell align="center">{emp.total}</TableCell>
                        <TableCell align="center">
                          <Chip label={emp.todo} size="small" sx={{ bgcolor: `${taskStatusColor.Todo}20`, color: taskStatusColor.Todo }} />
                        </TableCell>
                        <TableCell align="center">
                          <Chip label={emp.inProgress} size="small" sx={{ bgcolor: `${taskStatusColor.InProgress}20`, color: taskStatusColor.InProgress }} />
                        </TableCell>
                        <TableCell align="center">
                          <Chip label={emp.completed} size="small" sx={{ bgcolor: `${taskStatusColor.Completed}20`, color: taskStatusColor.Completed }} />
                        </TableCell>
                        <TableCell align="center" sx={{ color: emp.overdue > 0 ? '#DC2626' : 'inherit', fontWeight: emp.overdue > 0 ? 700 : 400 }}>
                          {emp.overdue}
                        </TableCell>
                        <TableCell sx={{ minWidth: 120 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box sx={{ flex: 1, height: 6, bgcolor: '#E4E9F2', borderRadius: 3, overflow: 'hidden' }}>
                              <Box
                                sx={{
                                  width: `${emp.total > 0 ? (emp.completed / emp.total) * 100 : 0}%`,
                                  height: '100%',
                                  bgcolor: '#16A34A',
                                }}
                              />
                            </Box>
                            <Typography variant="caption" color="textSecondary">
                              {emp.total > 0 ? Math.round((emp.completed / emp.total) * 100) : 0}%
                            </Typography>
                          </Box>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          ))
        )}
      </Card>
    </Container>
  );
};

export default AdminOversight;
