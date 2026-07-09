import React, { useEffect, useState } from 'react';
import {
  Container,
  Box,
  Card,
  Typography,
  Button,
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
  CircularProgress,
  Alert,
  TextField,
  MenuItem,
  Snackbar,
  Rating,
  Grid,
  TablePagination,
  Divider,
  Checkbox,
  Tooltip,
  Badge,
  IconButton,
  Menu,
  ListItemIcon,
  ListItemText,
  useMediaQuery,
  useTheme,
  Stack,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  CheckCircle as ApproveIcon,
  PlayArrow as StartIcon,
  Send as SubmitIcon,
  TrendingUp as ProgressIcon,
  ChatBubbleOutline as CommentIcon,
  Timer as TimerIcon,
  Stop as StopIcon,
  History as HistoryIcon,
  Notifications as NotificationsIcon,
  Link as LinkIcon,
  Download as DownloadIcon,
  MoreVert as MoreVertIcon,
  Replay as ReopenIcon,
} from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import TaskDetailsModal from '@/components/TaskDetailsModal';
import {
  createTask,
  deleteTask,
  requestTaskRevision,
  approveTaskSubmission,
  reopenCompletedTask,
  submitTaskForCompletion,
  startTaskWork,
  updateTaskProgress,
  addTaskComment,
  getTaskComments,
  startTimeLog,
  stopTimeLog,
  getUserTimeLogs,
  getTaskTimeLogs,
  bulkCancelTasks,
  bulkReassignTasks,
  getUserTaskNotifications,
  markNotificationRead,
  addTaskDependency,
  removeTaskDependency,
  getAllTaskDependencies,
  logReportGenerated,
  getUserPoints,
  getAllPoints,
} from '@/services/taskService';
import { getPreviewProjectNumber, getNextProjectNumber } from '@/services/projectService';
import { onSnapshot, getDocs, collection, query, where } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { User, Task, SubmissionDetails, TaskComment, TaskTimeLog, Notification, TaskDependency, UserPoints } from '@/types';

// ═══════════════════════════════════════════════════════════════════════
// MAIN COMPONENT - MODAL-BASED TASK MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════

const TaskManagementHub: React.FC = () => {
  const { firebaseUser, currentUser } = useAuth();

  // Responsive breakpoints — below 'sm' a data table becomes unreadable, so
  // task lists switch to a stacked card layout instead of horizontal scroll.
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const isTablet = useMediaQuery(theme.breakpoints.down('md'));

  // ═══════════════════════════════════════════════════════════════════════
  // STATE MANAGEMENT
  // ═══════════════════════════════════════════════════════════════════════

  // Loading & errors
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    type: 'success' as 'success' | 'error' | 'info',
  });

  // Role-based access
  const isManager = currentUser?.role === 'Manager' || currentUser?.role === 'Team Lead' || currentUser?.role === 'Admin';

  // Task data
  const [employees, setEmployees] = useState<User[]>([]);
  const [myAssignedTasks, setMyAssignedTasks] = useState<Task[]>([]);
  const [myCreatedTasks, setMyCreatedTasks] = useState<Task[]>([]);
  const [submittedTasks, setSubmittedTasks] = useState<Task[]>([]);

  // Modal states
  const [openCreateModal, setOpenCreateModal] = useState(false);
  const [openSubmitModal, setOpenSubmitModal] = useState(false);
  const [openApproveModal, setOpenApproveModal] = useState(false);
  const [openProgressModal, setOpenProgressModal] = useState(false);
  const [progressValue, setProgressValue] = useState(0);
  const [openCommentsModal, setOpenCommentsModal] = useState(false);
  const [taskComments, setTaskComments] = useState<TaskComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [newCommentText, setNewCommentText] = useState('');
  const [openTaskDetailsModal, setOpenTaskDetailsModal] = useState(false);
  const [taskDetailsSelected, setTaskDetailsSelected] = useState<Task | null>(null);

  // PHASE 6: Time Tracking — a user can have at most one running timer at a time
  const [activeTimeLog, setActiveTimeLog] = useState<TaskTimeLog | null>(null);
  const [openTimeLogModal, setOpenTimeLogModal] = useState(false);
  const [taskTimeLogs, setTaskTimeLogs] = useState<TaskTimeLog[]>([]);
  const [loadingTimeLogs, setLoadingTimeLogs] = useState(false);

  // PHASE 3: Bulk Actions (manager's "Tasks I Created" table only)
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [openBulkReassignModal, setOpenBulkReassignModal] = useState(false);
  const [openBulkCancelModal, setOpenBulkCancelModal] = useState(false);
  const [bulkReassignTarget, setBulkReassignTarget] = useState('');
  const [bulkCancelReason, setBulkCancelReason] = useState('');
  const BULK_SELECTABLE_STATUSES: Task['status'][] = ['Todo', 'InProgress', 'Returned'];

  // PHASE 12: Compliance — per-task activity/audit trail (already recorded on
  // every transition via addActivityLog(); this just surfaces it)
  const [openActivityModal, setOpenActivityModal] = useState(false);

  // PHASE 5: Notifications
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [openNotificationsModal, setOpenNotificationsModal] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;

  // PHASE 7: Task Dependencies
  const [taskDependencies, setTaskDependencies] = useState<TaskDependency[]>([]);
  const [openDependencyModal, setOpenDependencyModal] = useState(false);
  const [newDependencyTarget, setNewDependencyTarget] = useState('');

  // PHASE 14: Gamification
  const [myPoints, setMyPoints] = useState<UserPoints | null>(null);
  const [leaderboard, setLeaderboard] = useState<UserPoints[]>([]);

  // Per-row overflow "more actions" menu (declutters the Actions column)
  const [actionMenuAnchor, setActionMenuAnchor] = useState<HTMLElement | null>(null);
  const [actionMenuTask, setActionMenuTask] = useState<Task | null>(null);
  const openActionMenu = (e: React.MouseEvent<HTMLElement>, task: Task) => {
    setActionMenuAnchor(e.currentTarget);
    setActionMenuTask(task);
  };
  const closeActionMenu = () => {
    setActionMenuAnchor(null);
    setActionMenuTask(null);
  };
  const [submitting, setSubmitting] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  // All users (any role) — used to resolve comment author names, since
  // `employees` below is intentionally scoped to role === 'Employee' only.
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const getUserName = (uid: string): string => {
    if (uid === firebaseUser?.uid) return 'You';
    return allUsers.find((u) => u.uid === uid)?.fullName || 'Unknown User';
  };

  // Status filter
  const [statusFilter, setStatusFilter] = useState<'All' | 'Todo' | 'InProgress' | 'Submitted' | 'Returned' | 'Completed' | 'Cancelled'>('All');

  // Pagination states
  const [myTasksPage, setMyTasksPage] = useState(0);
  const [createdTasksPage, setCreatedTasksPage] = useState(0);
  const [submittedTasksPage, setSubmittedTasksPage] = useState(0);
  const itemsPerPage = 5;

  // PHASE 1: FILTERING & SEARCH
  const [searchTerm, setSearchTerm] = useState('');
  const [filterEmployee, setFilterEmployee] = useState<string>('');
  const [filterPriority, setFilterPriority] = useState<string>('');
  const [dateRangeStart, setDateRangeStart] = useState<string>('');
  const [dateRangeEnd, setDateRangeEnd] = useState<string>('');

  // Form states - Create Task
  const [createForm, setCreateForm] = useState({
    title: '',
    description: '',
    assignTo: '',
    priority: 'Medium' as 'Low' | 'Medium' | 'High' | 'Urgent',
    dueDate: '',
    project: '',
    googleDriveLink: '',
    projectId: '',
  });

  // Handle opening Create Task modal - fetch preview project number (non-reserving)
  const handleOpenCreateModal = async () => {
    try {
      const previewProjectNumber = await getPreviewProjectNumber();
      setCreateForm((prev) => ({
        ...prev,
        projectId: previewProjectNumber,
      }));
      setOpenCreateModal(true);
    } catch (err: any) {
      showSnackbar(`Error generating Project ID: ${err.message}`, 'error');
    }
  };

  // Form states - Submit Task
  const [submitForm, setSubmitForm] = useState({
    completionSummary: '',
    workDescription: '',
    githubLink: '',
    figmaLink: '',
    timeSpent: '' as string | number,
    completionPercentage: 100,
  });

  // Form states - Approve Task
  const [approveForm, setApproveForm] = useState({
    rating: 5,
    feedback: '',
    isApproving: true,
  });
  // True when the Approve/Revision modal was opened via "Reopen for Revision"
  // on an already-Completed task, rather than the normal Submitted-task flow.
  const [isReopenMode, setIsReopenMode] = useState(false);

  // ═══════════════════════════════════════════════════════════════════════
  // HELPERS
  // ═══════════════════════════════════════════════════════════════════════

  const showSnackbar = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setSnackbar({ open: true, message, type });
  };

  const resetCreateForm = () => {
    setCreateForm({
      title: '',
      description: '',
      assignTo: '',
      priority: 'Medium',
      dueDate: '',
      project: '',
      googleDriveLink: '',
      projectId: '',
    });
  };

  const resetSubmitForm = () => {
    setSubmitForm({
      completionSummary: '',
      workDescription: '',
      githubLink: '',
      figmaLink: '',
      timeSpent: '',
      completionPercentage: 100,
    });
  };

  // Color helpers
  const statusColor: Record<string, string> = {
    Todo: '#FF9800',
    InProgress: '#2196F3',
    Submitted: '#1976D2',
    Returned: '#FF6F00',
    Completed: '#4CAF50',
    Cancelled: '#757575',
  };

  // Sort tasks by creation date (descending - latest first)
  const sortTasksByDate = (tasks: Task[]): Task[] => {
    return [...tasks].sort((a, b) => {
      const dateA = new Date(a.createdAt || 0).getTime();
      const dateB = new Date(b.createdAt || 0).getTime();
      return dateB - dateA; // Descending order
    });
  };

  // PHASE 1: Apply all filters and search
  const applyAllFilters = (tasks: Task[]): Task[] => {
    let filtered = tasks;

    // Filter by status
    if (statusFilter !== 'All') {
      filtered = filtered.filter((t) => t.status === statusFilter);
    }

    // Filter by search term (title + description)
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (t) =>
          t.title.toLowerCase().includes(term) ||
          t.description?.toLowerCase().includes(term) ||
          t.projectNumber?.toLowerCase().includes(term)
      );
    }

    // Filter by employee/assignee
    if (filterEmployee) {
      filtered = filtered.filter((t) => t.assignedTo === filterEmployee);
    }

    // Filter by priority
    if (filterPriority) {
      filtered = filtered.filter((t) => t.priority === filterPriority);
    }

    // Filter by date range
    if (dateRangeStart) {
      const startDate = new Date(dateRangeStart);
      filtered = filtered.filter((t) => new Date(t.dueDate) >= startDate);
    }
    if (dateRangeEnd) {
      const endDate = new Date(dateRangeEnd);
      filtered = filtered.filter((t) => new Date(t.dueDate) <= endDate);
    }

    return sortTasksByDate(filtered);
  };

  // Filter tasks by status
  const getFilteredTasks = (tasks: Task[]): Task[] => {
    return applyAllFilters(tasks);
  };

  // Paginate tasks
  const getPaginatedTasks = (tasks: Task[], page: number) => {
    const start = page * itemsPerPage;
    return tasks.slice(start, start + itemsPerPage);
  };

  const filteredMyTasks = getFilteredTasks(myAssignedTasks);
  const filteredCreatedTasks = getFilteredTasks(myCreatedTasks);
  const filteredSubmittedTasks = getFilteredTasks(submittedTasks);

  const paginatedMyTasks = getPaginatedTasks(filteredMyTasks, myTasksPage);
  const paginatedCreatedTasks = getPaginatedTasks(filteredCreatedTasks, createdTasksPage);
  const paginatedSubmittedTasks = getPaginatedTasks(filteredSubmittedTasks, submittedTasksPage);

  // Get counts for all statuses
  const getStatusCount = (status: string, tasks: Task[]) => {
    if (status === 'All') return tasks.length;
    return tasks.filter((t) => t.status === status).length;
  };

  // Format date helper
  const formatDate = (dateString: string) => {
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return '-';
    }
  };

  // PHASE 2: ANALYTICS & DASHBOARDS
  // Computed from already-loaded myCreatedTasks — no extra Firestore reads.
  const isOverdue = (task: Task) =>
    new Date(task.dueDate) < new Date() && task.status !== 'Completed' && task.status !== 'Cancelled';

  const avgRating = (tasks: Task[]) => {
    const rated = tasks.filter((t) => t.rating);
    if (rated.length === 0) return 0;
    return rated.reduce((sum, t) => sum + (t.rating || 0), 0) / rated.length;
  };

  const analytics = {
    total: myCreatedTasks.length,
    todo: myCreatedTasks.filter((t) => t.status === 'Todo').length,
    inProgress: myCreatedTasks.filter((t) => t.status === 'InProgress').length,
    completed: myCreatedTasks.filter((t) => t.status === 'Completed').length,
    overdue: myCreatedTasks.filter(isOverdue).length,
    avgRating: avgRating(myCreatedTasks),
  };

  const analyticsByEmployee = employees
    .map((emp) => {
      const empTasks = myCreatedTasks.filter((t) => t.assignedTo === emp.uid);
      return {
        uid: emp.uid,
        name: emp.fullName,
        total: empTasks.length,
        completed: empTasks.filter((t) => t.status === 'Completed').length,
        inProgress: empTasks.filter((t) => t.status === 'InProgress').length,
        overdue: empTasks.filter(isOverdue).length,
        avgRating: avgRating(empTasks),
      };
    })
    .filter((e) => e.total > 0)
    .sort((a, b) => b.total - a.total);

  // PHASE 7: Task Dependencies
  // Only resolvable against tasks this user can already see — a dependency
  // referencing a task outside that set can't be identified (no extra reads,
  // no leaking data the tasks rule wouldn't otherwise allow).
  const allVisibleTasks = [...myAssignedTasks, ...myCreatedTasks, ...submittedTasks];

  const getBlockingTask = (task: Task): Task | null => {
    const deps = taskDependencies.filter((d) => d.taskId === task.id);
    for (const dep of deps) {
      const blocker = allVisibleTasks.find((t) => t.id === dep.dependsOnTaskId);
      if (blocker && blocker.status !== 'Completed') return blocker;
    }
    return null;
  };

  const getTaskDependenciesFor = (taskId: string) => taskDependencies.filter((d) => d.taskId === taskId);

  // Shared primary-action control for a task the current user is assigned to —
  // used by both the desktop table row and the mobile card layout.
  const renderMyTaskActions = (task: Task) => (
    <>
      {task.status === 'Todo' &&
        (getBlockingTask(task) ? (
          <Tooltip title={`Blocked until "${getBlockingTask(task)?.title}" is completed`}>
            <Chip label="Blocked" size="small" color="warning" />
          </Tooltip>
        ) : (
          <Tooltip title="Start Task">
            <IconButton size="small" color="primary" onClick={() => handleStartTask(task)}>
              <StartIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        ))}
      {(task.status === 'InProgress' || task.status === 'Returned') && (
        <Tooltip title={task.status === 'Returned' ? 'Resubmit' : 'Submit for Review'}>
          <IconButton
            size="small"
            color="primary"
            onClick={() => {
              setSelectedTask(task);
              resetSubmitForm();
              setOpenSubmitModal(true);
            }}
          >
            <SubmitIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
      <Tooltip title="More actions">
        <IconButton size="small" onClick={(e) => openActionMenu(e, task)}>
          <MoreVertIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </>
  );

  const priorityColor: Record<string, string> = {
    Low: '#4CAF50',
    Medium: '#FF9800',
    High: '#F44336',
    Urgent: '#9C27B0',
  };

  // ═══════════════════════════════════════════════════════════════════════
  // HANDLERS - CREATE TASK
  // ═══════════════════════════════════════════════════════════════════════

  const handleCreateTask = async () => {
    if (!firebaseUser?.uid || !createForm.title || !createForm.assignTo || !createForm.dueDate) {
      setError('Please fill in all required fields: Title, Assign To, Due Date');
      return;
    }

    try {
      setSubmitting(true);
      await createTask(
        createForm.title,
        createForm.description,
        createForm.assignTo,
        firebaseUser.uid,
        createForm.dueDate,
        createForm.priority,
        createForm.project,
        createForm.googleDriveLink
      );

      showSnackbar('Task created successfully!', 'success');
      resetCreateForm();
      setOpenCreateModal(false);
    } catch (err: any) {
      setError(err.message);
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartTask = async (task: Task) => {
    if (!firebaseUser?.uid) return;
    try {
      setSubmitting(true);
      await startTaskWork(task.id, firebaseUser.uid);
      showSnackbar('Task started!', 'success');
    } catch (err: any) {
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenProgressModal = (task: Task) => {
    setSelectedTask(task);
    setProgressValue(task.progress || 0);
    setOpenProgressModal(true);
  };

  const handleUpdateProgress = async () => {
    if (!selectedTask || !firebaseUser?.uid) return;
    try {
      setSubmitting(true);
      await updateTaskProgress(selectedTask.id, firebaseUser.uid, progressValue);
      showSnackbar('Progress updated!', 'success');
      setOpenProgressModal(false);
    } catch (err: any) {
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenComments = async (task: Task) => {
    setSelectedTask(task);
    setNewCommentText('');
    setOpenCommentsModal(true);
    setLoadingComments(true);
    try {
      const comments = await getTaskComments(task.id);
      setTaskComments(comments);
    } catch (err: any) {
      showSnackbar(`Error loading comments: ${err.message}`, 'error');
    } finally {
      setLoadingComments(false);
    }
  };

  const handleOpenTaskDetails = (task: Task) => {
    setTaskDetailsSelected(task);
    setOpenTaskDetailsModal(true);
  };

  const handlePostComment = async () => {
    if (!selectedTask || !firebaseUser?.uid || !newCommentText.trim()) return;
    try {
      setSubmitting(true);
      await addTaskComment(selectedTask.id, firebaseUser.uid, newCommentText.trim());
      setNewCommentText('');
      const comments = await getTaskComments(selectedTask.id);
      setTaskComments(comments);
    } catch (err: any) {
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartTimer = async (task: Task) => {
    if (!firebaseUser?.uid) return;
    if (activeTimeLog) {
      showSnackbar('Stop your current timer before starting a new one.', 'error');
      return;
    }
    try {
      const log = await startTimeLog(task.id, firebaseUser.uid);
      setActiveTimeLog(log);
      showSnackbar('Timer started', 'success');
    } catch (err: any) {
      showSnackbar(`Error: ${err.message}`, 'error');
    }
  };

  const handleStopTimer = async () => {
    if (!activeTimeLog) return;
    try {
      const minutes = await stopTimeLog(activeTimeLog);
      setActiveTimeLog(null);
      showSnackbar(`Timer stopped — logged ${minutes} min`, 'success');
    } catch (err: any) {
      showSnackbar(`Error: ${err.message}`, 'error');
    }
  };

  const handleOpenTimeLogs = async (task: Task) => {
    setSelectedTask(task);
    setOpenTimeLogModal(true);
    setLoadingTimeLogs(true);
    try {
      const logs = await getTaskTimeLogs(task.id);
      setTaskTimeLogs(logs);
    } catch (err: any) {
      showSnackbar(`Error loading time logs: ${err.message}`, 'error');
    } finally {
      setLoadingTimeLogs(false);
    }
  };

  const handleOpenActivity = (task: Task) => {
    setSelectedTask(task);
    setOpenActivityModal(true);
  };

  const handleMarkNotificationRead = async (notifId: string) => {
    try {
      await markNotificationRead(notifId);
      setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, read: true } : n)));
    } catch (err) {
      console.error('Error marking notification read:', err);
    }
  };

  const handleOpenDependencies = (task: Task) => {
    setSelectedTask(task);
    setNewDependencyTarget('');
    setOpenDependencyModal(true);
  };

  const handleAddDependency = async () => {
    if (!selectedTask || !firebaseUser?.uid || !newDependencyTarget) return;
    try {
      setSubmitting(true);
      await addTaskDependency(selectedTask.id, newDependencyTarget, firebaseUser.uid);
      const deps = await getAllTaskDependencies();
      setTaskDependencies(deps);
      setNewDependencyTarget('');
      showSnackbar('Dependency added', 'success');
    } catch (err: any) {
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveDependency = async (depId: string) => {
    try {
      await removeTaskDependency(depId);
      setTaskDependencies((prev) => prev.filter((d) => d.id !== depId));
    } catch (err: any) {
      showSnackbar(`Error: ${err.message}`, 'error');
    }
  };

  // PHASE 8: REPORTING — CSV export of the currently filtered "Tasks I Created" list
  const handleExportCSV = async () => {
    if (!firebaseUser?.uid) return;
    const rows = filteredCreatedTasks.map((t) => ({
      ProjectID: t.projectNumber || '',
      Title: t.title,
      AssignedTo: employees.find((e) => e.uid === t.assignedTo)?.fullName || 'Unknown',
      Status: t.status,
      Priority: t.priority,
      AssignedDate: formatDate(t.createdAt || ''),
      DueDate: formatDate(t.dueDate),
      Progress: `${t.progress || 0}%`,
      Rating: t.rating || '',
    }));

    if (rows.length === 0) {
      showSnackbar('No tasks to export for the current filters', 'info');
      return;
    }

    const headers = Object.keys(rows[0]);
    const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const csv = [
      headers.join(','),
      ...rows.map((row) => headers.map((h) => escapeCsv((row as any)[h])).join(',')),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tasks_export_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    try {
      await logReportGenerated(firebaseUser.uid, rows.length);
    } catch (err) {
      console.error('Error logging report generation:', err);
    }
  };

  // PHASE 3: BULK ACTIONS
  const toggleTaskSelection = (taskId: string) => {
    setSelectedTaskIds((prev) => (prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]));
  };

  const selectableCreatedTasks = filteredCreatedTasks.filter((t) => BULK_SELECTABLE_STATUSES.includes(t.status));

  const toggleSelectAllCreated = () => {
    if (selectedTaskIds.length === selectableCreatedTasks.length) {
      setSelectedTaskIds([]);
    } else {
      setSelectedTaskIds(selectableCreatedTasks.map((t) => t.id));
    }
  };

  const handleBulkReassign = async () => {
    if (!firebaseUser?.uid || !bulkReassignTarget || selectedTaskIds.length === 0) return;
    try {
      setSubmitting(true);
      await bulkReassignTasks(selectedTaskIds, bulkReassignTarget, firebaseUser.uid);
      showSnackbar(`Reassigned ${selectedTaskIds.length} task(s)`, 'success');
      setSelectedTaskIds([]);
      setBulkReassignTarget('');
      setOpenBulkReassignModal(false);
    } catch (err: any) {
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkCancel = async () => {
    if (!firebaseUser?.uid || !bulkCancelReason.trim() || selectedTaskIds.length === 0) return;
    try {
      setSubmitting(true);
      await bulkCancelTasks(selectedTaskIds, firebaseUser.uid, bulkCancelReason.trim());
      showSnackbar(`Cancelled ${selectedTaskIds.length} task(s)`, 'success');
      setSelectedTaskIds([]);
      setBulkCancelReason('');
      setOpenBulkCancelModal(false);
    } catch (err: any) {
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // ═══════════════════════════════════════════════════════════════════════
  // HANDLERS - SUBMIT TASK
  // ═══════════════════════════════════════════════════════════════════════

  const handleSubmitTask = async () => {
    if (!selectedTask || !firebaseUser?.uid || !submitForm.completionSummary.trim() || !submitForm.workDescription.trim()) {
      setError('Completion Summary and Work Description are required');
      return;
    }

    try {
      setSubmitting(true);
      const submissionLinks: any = {};
      if (submitForm.githubLink) submissionLinks.github = submitForm.githubLink;
      if (submitForm.figmaLink) submissionLinks.figma = submitForm.figmaLink;

      const submissionDetails: SubmissionDetails = {
        completionSummary: submitForm.completionSummary,
        workDescription: submitForm.workDescription,
        completionPercentage: submitForm.completionPercentage,
      };
      if (Object.keys(submissionLinks).length > 0) submissionDetails.submissionLinks = submissionLinks;
      if (submitForm.timeSpent) submissionDetails.timeSpent = Number(submitForm.timeSpent);

      await submitTaskForCompletion(selectedTask.id, firebaseUser.uid, submissionDetails);

      showSnackbar('Task submitted for review!', 'success');
      resetSubmitForm();
      setOpenSubmitModal(false);
      setSelectedTask(null);
    } catch (err: any) {
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // ═══════════════════════════════════════════════════════════════════════
  // HANDLERS - APPROVE/REJECT TASK
  // ═══════════════════════════════════════════════════════════════════════

  const handleApproveTask = async () => {
    if (!selectedTask || !firebaseUser?.uid) return;

    try {
      setSubmitting(true);
      await approveTaskSubmission(selectedTask.id, firebaseUser.uid, approveForm.rating, approveForm.feedback);
      showSnackbar('Task approved successfully!', 'success');
      setOpenApproveModal(false);
      setSelectedTask(null);
      setApproveForm({ rating: 5, feedback: '', isApproving: true });
    } catch (err: any) {
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestRevision = async () => {
    if (!selectedTask || !firebaseUser?.uid || !approveForm.feedback.trim()) {
      setError('Please provide feedback for revision');
      return;
    }

    try {
      setSubmitting(true);
      if (isReopenMode) {
        await reopenCompletedTask(selectedTask.id, firebaseUser.uid, approveForm.feedback);
        showSnackbar('Task reopened and sent back for revision!', 'success');
      } else {
        await requestTaskRevision(selectedTask.id, firebaseUser.uid, approveForm.feedback);
        showSnackbar('Revision request sent to employee!', 'success');
      }
      setOpenApproveModal(false);
      setSelectedTask(null);
      setApproveForm({ rating: 5, feedback: '', isApproving: true });
      setIsReopenMode(false);
    } catch (err: any) {
      showSnackbar(`Error: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenReopen = (task: Task) => {
    setSelectedTask(task);
    setApproveForm({ rating: 5, feedback: '', isApproving: false });
    setIsReopenMode(true);
    setOpenApproveModal(true);
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!confirm('Are you sure you want to delete this task?')) return;

    try {
      await deleteTask(taskId, firebaseUser?.uid || '');
      showSnackbar('Task deleted successfully!', 'success');
    } catch (err: any) {
      showSnackbar(`Error: ${err.message}`, 'error');
    }
  };

  // ═══════════════════════════════════════════════════════════════════════
  // REALTIME DATA LOADING
  // ═══════════════════════════════════════════════════════════════════════

  useEffect(() => {
    if (!firebaseUser?.uid) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Fetch employees
      const fetchEmployees = async () => {
        try {
          const empSnapshot = await getDocs(query(collection(db, 'users'), where('role', '==', 'Employee')));
          const emps = empSnapshot.docs.map((d) => d.data() as User);
          setEmployees(emps);
        } catch (err) {
          console.error('Error fetching employees:', err);
        }
      };

      // Fetch all users (any role) — for resolving comment author names
      const fetchAllUsers = async () => {
        try {
          const snapshot = await getDocs(collection(db, 'users'));
          setAllUsers(snapshot.docs.map((d) => d.data() as User));
        } catch (err) {
          console.error('Error fetching users:', err);
        }
      };

      // Restore any timer left running from a previous session
      const fetchActiveTimeLog = async () => {
        try {
          const logs = await getUserTimeLogs(firebaseUser.uid);
          const open = logs.find((l) => l.endedAt === null) || null;
          setActiveTimeLog(open);
        } catch (err) {
          console.error('Error fetching active time log:', err);
        }
      };

      // PHASE 5: Notifications
      const fetchNotifications = async () => {
        try {
          const notifs = await getUserTaskNotifications(firebaseUser.uid);
          setNotifications(notifs);
        } catch (err) {
          console.error('Error fetching notifications:', err);
        }
      };

      // PHASE 7: Task Dependencies — no per-doc restriction on the read rule,
      // so an unfiltered fetch is safe for any role (same as `comments`/`users`).
      const fetchDependencies = async () => {
        try {
          const deps = await getAllTaskDependencies();
          setTaskDependencies(deps);
        } catch (err) {
          console.error('Error fetching task dependencies:', err);
        }
      };

      // PHASE 14: Gamification
      const fetchPoints = async () => {
        try {
          const points = await getUserPoints(firebaseUser.uid);
          setMyPoints(points);
          const all = await getAllPoints();
          setLeaderboard(all);
        } catch (err) {
          console.error('Error fetching points:', err);
        }
      };

      fetchEmployees();
      fetchAllUsers();
      fetchActiveTimeLog();
      fetchNotifications();
      fetchDependencies();
      fetchPoints();

      // Realtime: My Assigned Tasks
      const unsubAssigned = onSnapshot(
        query(collection(db, 'tasks'), where('assignedTo', '==', firebaseUser.uid)),
        (snapshot) => {
          const tasks = snapshot.docs.map((d) => d.data() as Task);
          setMyAssignedTasks(tasks);
        },
        (err) => {
          console.error('Error listening to assigned tasks:', err);
          setError(err.message);
        }
      );

      // Realtime: My Created Tasks
      const unsubCreated = onSnapshot(
        query(collection(db, 'tasks'), where('assignedBy', '==', firebaseUser.uid)),
        (snapshot) => {
          const tasks = snapshot.docs.map((d) => d.data() as Task);
          setMyCreatedTasks(tasks);
        },
        (err) => {
          console.error('Error listening to created tasks:', err);
          setError(err.message);
        }
      );

      // Realtime: Submitted Tasks (manager/team-lead/admin only — this query has
      // no assignedTo/assignedBy filter, so Firestore can't prove a plain employee's
      // rule holds for every possible match and rejects the whole query for them)
      let unsubSubmitted = () => {};
      if (isManager) {
        unsubSubmitted = onSnapshot(
          query(collection(db, 'tasks'), where('status', '==', 'Submitted')),
          (snapshot) => {
            const tasks = snapshot.docs.map((d) => d.data() as Task);
            setSubmittedTasks(tasks);
          },
          (err) => {
            console.error('Error listening to submitted tasks:', err);
            setError(err.message);
          }
        );
      } else {
        setSubmittedTasks([]);
      }

      setLoading(false);
      return () => {
        unsubAssigned();
        unsubCreated();
        unsubSubmitted();
      };
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  }, [firebaseUser?.uid]);

  // ═══════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ py: 4, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Container>
    );
  }

  if (!firebaseUser) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Alert severity="error">Please log in to access task management.</Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth={isTablet ? 'lg' : 'xl'} sx={{ py: { xs: 2, sm: 4 }, px: { xs: 1.5, sm: 3 } }}>
      {/* HEADER */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 1.5, mb: { xs: 2, sm: 4 } }}>
        <Typography variant={isMobile ? 'h5' : 'h4'} sx={{ fontWeight: 700 }}>
          Task Management
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2 }, flexWrap: 'wrap' }}>
          {myPoints && myPoints.totalPoints > 0 && (
            <Tooltip title={myPoints.badges.length > 0 ? `Badges: ${myPoints.badges.join(', ')}` : 'Complete tasks to earn badges'}>
              <Chip label={`⭐ ${myPoints.totalPoints} pts`} sx={{ bgcolor: '#FFC10720', color: '#F57C00', fontWeight: 700 }} />
            </Tooltip>
          )}
          <IconButton onClick={() => setOpenNotificationsModal(true)}>
            <Badge badgeContent={unreadCount} color="error">
              <NotificationsIcon />
            </Badge>
          </IconButton>
          {isManager && (
            <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenCreateModal} size={isMobile ? 'medium' : 'large'} fullWidth={isMobile}>
              Create Task
            </Button>
          )}
        </Box>
      </Box>

      {/* ERRORS */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* PHASE 2: ANALYTICS & DASHBOARDS (MANAGERS ONLY) */}
      {isManager && (
        <Card sx={{ mb: 3, p: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
            Analytics
          </Typography>
          <Grid container spacing={2} sx={{ mb: analyticsByEmployee.length > 0 ? 3 : 0 }}>
            {[
              { label: 'Total Assigned', value: analytics.total, color: '#2563EB' },
              { label: 'To Do', value: analytics.todo, color: statusColor.Todo },
              { label: 'In Progress', value: analytics.inProgress, color: statusColor.InProgress },
              { label: 'Completed', value: analytics.completed, color: statusColor.Completed },
              { label: 'Overdue', value: analytics.overdue, color: '#F44336' },
              { label: 'Avg Rating', value: analytics.avgRating ? analytics.avgRating.toFixed(1) : '-', color: '#FFC107' },
            ].map((stat) => (
              <Grid item xs={6} sm={4} md={2} key={stat.label}>
                <Box sx={{ textAlign: 'center', p: 1.5, borderRadius: 2, bgcolor: `${stat.color}12` }}>
                  <Typography variant="h4" sx={{ fontWeight: 700, color: stat.color }}>
                    {stat.value}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {stat.label}
                  </Typography>
                </Box>
              </Grid>
            ))}
          </Grid>

          {analyticsByEmployee.length > 0 && (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: '#fafafa' }}>
                    <TableCell><strong>Employee</strong></TableCell>
                    <TableCell align="center"><strong>Total</strong></TableCell>
                    <TableCell align="center"><strong>In Progress</strong></TableCell>
                    <TableCell align="center"><strong>Completed</strong></TableCell>
                    <TableCell align="center"><strong>Overdue</strong></TableCell>
                    <TableCell align="center"><strong>Avg Rating</strong></TableCell>
                    <TableCell align="center"><strong>Points</strong></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {analyticsByEmployee.map((row) => {
                    const pts = leaderboard.find((p) => p.userId === row.uid);
                    return (
                      <TableRow key={row.uid}>
                        <TableCell>{row.name}</TableCell>
                        <TableCell align="center">{row.total}</TableCell>
                        <TableCell align="center">{row.inProgress}</TableCell>
                        <TableCell align="center">{row.completed}</TableCell>
                        <TableCell align="center" sx={{ color: row.overdue > 0 ? '#F44336' : 'inherit', fontWeight: row.overdue > 0 ? 700 : 400 }}>
                          {row.overdue}
                        </TableCell>
                        <TableCell align="center">{row.avgRating ? row.avgRating.toFixed(1) : '-'}</TableCell>
                        <TableCell align="center">
                          {pts ? (
                            <Tooltip title={pts.badges.length > 0 ? `Badges: ${pts.badges.join(', ')}` : 'No badges yet'}>
                              <span>⭐ {pts.totalPoints}</span>
                            </Tooltip>
                          ) : (
                            '-'
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Card>
      )}

      {/* STATUS FILTER TABS */}
      <Card sx={{ mb: 3, overflowX: 'auto' }}>
        <Box sx={{ display: 'flex', gap: 0, borderBottom: '2px solid #eee' }}>
          {(['All', 'Todo', 'InProgress', 'Submitted', 'Returned', 'Completed', 'Cancelled'] as const).map((status) => {
            const allTasks = [...myAssignedTasks, ...myCreatedTasks, ...submittedTasks];
            const count = getStatusCount(status === 'All' ? 'All' : status, allTasks);
            const isActive = statusFilter === status;
            return (
              <Button
                key={status}
                onClick={() => setStatusFilter(status)}
                sx={{
                  py: 2,
                  px: 2.5,
                  borderRadius: 0,
                  borderBottom: isActive ? '3px solid #2563EB' : 'none',
                  color: isActive ? '#2563EB' : '#999',
                  fontWeight: isActive ? 700 : 500,
                  fontSize: '0.95rem',
                  whiteSpace: 'nowrap',
                  '&:hover': { bgcolor: '#f5f5f5' },
                }}
              >
                {status === 'All' ? 'All' : status === 'Todo' ? 'To Do' : status === 'InProgress' ? 'In Progress' : status === 'Submitted' ? 'Submitted' : status === 'Returned' ? 'Needs Review' : status} ({count})
              </Button>
            );
          })}
        </Box>
      </Card>

      {/* PHASE 1: SEARCH & FILTERS */}
      <Card sx={{ mb: 3, p: 2.5 }}>
        <Grid container spacing={2}>
          {/* Search Box */}
          <Grid item xs={12} sm={6} md={3}>
            <TextField
              label="Search Tasks"
              placeholder="Title, description, project ID..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setMyTasksPage(0); // Reset pagination
              }}
              fullWidth
              size="small"
              variant="outlined"
            />
          </Grid>

          {/* Filter by Employee */}
          {isManager && (
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                label="Filter by Employee"
                select
                value={filterEmployee}
                onChange={(e) => {
                  setFilterEmployee(e.target.value);
                  setMyTasksPage(0);
                }}
                fullWidth
                size="small"
              >
                <MenuItem value="">All Employees</MenuItem>
                {employees.map((emp) => (
                  <MenuItem key={emp.uid} value={emp.uid}>
                    {emp.fullName}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
          )}

          {/* Filter by Priority */}
          <Grid item xs={12} sm={6} md={3}>
            <TextField
              label="Filter by Priority"
              select
              value={filterPriority}
              onChange={(e) => {
                setFilterPriority(e.target.value);
                setMyTasksPage(0);
              }}
              fullWidth
              size="small"
            >
              <MenuItem value="">All Priorities</MenuItem>
              <MenuItem value="Low">Low</MenuItem>
              <MenuItem value="Medium">Medium</MenuItem>
              <MenuItem value="High">High</MenuItem>
              <MenuItem value="Urgent">Urgent</MenuItem>
            </TextField>
          </Grid>

          {/* Date Range Start */}
          <Grid item xs={12} sm={6} md={3}>
            <TextField
              label="Due Date From"
              type="date"
              value={dateRangeStart}
              onChange={(e) => {
                setDateRangeStart(e.target.value);
                setMyTasksPage(0);
              }}
              fullWidth
              size="small"
              InputLabelProps={{ shrink: true }}
            />
          </Grid>

          {/* Date Range End */}
          <Grid item xs={12} sm={6} md={3}>
            <TextField
              label="Due Date To"
              type="date"
              value={dateRangeEnd}
              onChange={(e) => {
                setDateRangeEnd(e.target.value);
                setMyTasksPage(0);
              }}
              fullWidth
              size="small"
              InputLabelProps={{ shrink: true }}
            />
          </Grid>

          {/* Clear Filters Button */}
          <Grid item xs={12} sm={6} md={3}>
            <Button
              variant="outlined"
              onClick={() => {
                setSearchTerm('');
                setFilterEmployee('');
                setFilterPriority('');
                setDateRangeStart('');
                setDateRangeEnd('');
                setMyTasksPage(0);
              }}
              fullWidth
              sx={{ height: '40px' }}
            >
              Clear Filters
            </Button>
          </Grid>
        </Grid>
      </Card>

      {/* SECTION 1: MY ASSIGNED TASKS */}
      <Card sx={{ mb: 4 }}>
        <Box sx={{ p: { xs: 2, sm: 3 }, bgcolor: '#f5f5f5', borderBottom: '1px solid #eee' }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            My Assigned Tasks ({filteredMyTasks.length})
          </Typography>
        </Box>
        {isMobile ? (
          // MOBILE: stacked cards instead of a horizontally-scrolling table
          <Box sx={{ p: 2 }}>
            {filteredMyTasks.length === 0 ? (
              <Typography color="textSecondary" align="center" sx={{ py: 3 }}>
                No tasks in this status.
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                {paginatedMyTasks.map((task) => (
                  <Card key={task.id} variant="outlined" sx={{ p: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="caption" sx={{ color: '#2563EB', fontWeight: 700 }}>
                          {task.projectNumber || '-'}
                        </Typography>
                        <Typography
                          variant="subtitle1"
                          sx={{
                            fontWeight: 700,
                            lineHeight: 1.3,
                            cursor: 'pointer',
                            '&:hover': { color: '#2563EB', textDecoration: 'underline' }
                          }}
                          onClick={() => handleOpenTaskDetails(task)}
                        >
                          {task.title}
                        </Typography>
                      </Box>
                    </Box>
                    <Stack direction="row" spacing={1} sx={{ mb: 1, flexWrap: 'wrap', gap: 0.5 }}>
                      <Chip label={task.status} size="small" sx={{ bgcolor: statusColor[task.status] || '#999', color: 'white' }} />
                      <Chip label={task.priority} size="small" sx={{ bgcolor: priorityColor[task.priority] || '#999', color: 'white' }} />
                    </Stack>
                    <Typography variant="body2" color="textSecondary">
                      Due {formatDate(task.dueDate)} · Progress {task.progress || 0}%
                    </Typography>
                    {task.rating ? (
                      <Tooltip title={task.managerComments || 'No feedback comments'}>
                        <Box sx={{ display: 'inline-block', mt: 0.5 }}>
                          <Rating value={task.rating} readOnly size="small" />
                        </Box>
                      </Tooltip>
                    ) : null}
                    <Box sx={{ display: 'flex', gap: 0.5, mt: 1.5, pt: 1.5, borderTop: '1px solid #eee' }}>
                      {renderMyTaskActions(task)}
                    </Box>
                  </Card>
                ))}
              </Stack>
            )}
          </Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: '#fafafa' }}>
                  <TableCell><strong>Project ID</strong></TableCell>
                  <TableCell><strong>Title</strong></TableCell>
                  <TableCell><strong>Status</strong></TableCell>
                  <TableCell><strong>Priority</strong></TableCell>
                  {!isTablet && <TableCell><strong>Assigned Date</strong></TableCell>}
                  <TableCell><strong>Due Date</strong></TableCell>
                  <TableCell><strong>Progress</strong></TableCell>
                  {!isTablet && <TableCell><strong>Rating</strong></TableCell>}
                  <TableCell align="center"><strong>Actions</strong></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredMyTasks.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={isTablet ? 7 : 9} align="center" sx={{ py: 3 }}>
                      <Typography color="textSecondary">No tasks in this status.</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedMyTasks.map((task) => (
                    <TableRow key={task.id} sx={{ '&:hover': { bgcolor: '#fafafa' } }}>
                      <TableCell sx={{ fontWeight: 600, color: '#2563EB' }}>{task.projectNumber || '-'}</TableCell>
                      <TableCell>
                        <Typography
                          variant="body2"
                          sx={{
                            cursor: 'pointer',
                            '&:hover': { color: '#2563EB', textDecoration: 'underline' }
                          }}
                          onClick={() => handleOpenTaskDetails(task)}
                        >
                          {task.title}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip label={task.status} sx={{ bgcolor: statusColor[task.status] || '#999', color: 'white' }} size="small" />
                      </TableCell>
                      <TableCell>
                        <Chip label={task.priority} sx={{ bgcolor: priorityColor[task.priority] || '#999', color: 'white' }} size="small" />
                      </TableCell>
                      {!isTablet && <TableCell>{formatDate(task.createdAt || '')}</TableCell>}
                      <TableCell>{formatDate(task.dueDate)}</TableCell>
                      <TableCell>{task.progress || 0}%</TableCell>
                      {!isTablet && (
                        <TableCell>
                          {task.rating ? (
                            <Tooltip title={task.managerComments || 'No feedback comments'}>
                              <Box sx={{ display: 'inline-block' }}>
                                <Rating value={task.rating} readOnly size="small" />
                              </Box>
                            </Tooltip>
                          ) : (
                            '-'
                          )}
                        </TableCell>
                      )}
                      <TableCell align="center">
                        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center', alignItems: 'center' }}>
                          {renderMyTaskActions(task)}
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        {filteredMyTasks.length > 0 && (
          <TablePagination
            rowsPerPageOptions={[5]}
            component="div"
            count={filteredMyTasks.length}
            rowsPerPage={itemsPerPage}
            page={myTasksPage}
            onPageChange={(_, newPage) => setMyTasksPage(newPage)}
            sx={{ borderTop: '1px solid #eee', bgcolor: '#fafafa' }}
          />
        )}
      </Card>

      {/* SECTION 2: MY CREATED TASKS (MANAGERS ONLY) */}
      {isManager && (
        <Card sx={{ mb: 4 }}>
          <Box sx={{ p: { xs: 2, sm: 3 }, bgcolor: '#f5f5f5', borderBottom: '1px solid #eee', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Tasks I Created ({filteredCreatedTasks.length})
            </Typography>
            <Button size="small" variant="outlined" startIcon={<DownloadIcon />} onClick={handleExportCSV}>
              Export CSV
            </Button>
          </Box>

          {/* PHASE 3: BULK ACTIONS TOOLBAR */}
          {selectedTaskIds.length > 0 && (
            <Box sx={{ p: 2, bgcolor: '#fff3e0', borderBottom: '1px solid #eee', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {selectedTaskIds.length} selected
              </Typography>
              <Button size="small" variant="outlined" onClick={() => setOpenBulkReassignModal(true)}>
                Bulk Reassign
              </Button>
              <Button size="small" variant="outlined" color="error" onClick={() => setOpenBulkCancelModal(true)}>
                Bulk Cancel
              </Button>
              <Button size="small" onClick={() => setSelectedTaskIds([])}>
                Clear Selection
              </Button>
            </Box>
          )}

          {isMobile ? (
            // MOBILE: stacked cards instead of a horizontally-scrolling table
            <Box sx={{ p: 2 }}>
              {filteredCreatedTasks.length === 0 ? (
                <Typography color="textSecondary" align="center" sx={{ py: 3 }}>
                  No tasks in this status.
                </Typography>
              ) : (
                <Stack spacing={1.5}>
                  {paginatedCreatedTasks.map((task) => (
                    <Card key={task.id} variant="outlined" sx={{ p: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', minWidth: 0 }}>
                          <Checkbox
                            checked={selectedTaskIds.includes(task.id)}
                            onChange={() => toggleTaskSelection(task.id)}
                            disabled={!BULK_SELECTABLE_STATUSES.includes(task.status)}
                            size="small"
                            sx={{ mt: -0.5 }}
                          />
                          <Box>
                            <Typography variant="caption" sx={{ color: '#2563EB', fontWeight: 700 }}>
                              {task.projectNumber || '-'}
                            </Typography>
                            <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
                              {task.title}
                            </Typography>
                            <Typography variant="caption" color="textSecondary">
                              {employees.find((e) => e.uid === task.assignedTo)?.fullName || 'Unknown'}
                            </Typography>
                          </Box>
                        </Box>
                        <Tooltip title="More actions">
                          <IconButton size="small" onClick={(e) => openActionMenu(e, task)}>
                            <MoreVertIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                      <Stack direction="row" spacing={1} sx={{ mb: 1, flexWrap: 'wrap', gap: 0.5 }}>
                        <Chip label={task.status} size="small" sx={{ bgcolor: statusColor[task.status] || '#999', color: 'white' }} />
                        <Chip label={task.priority} size="small" sx={{ bgcolor: priorityColor[task.priority] || '#999', color: 'white' }} />
                      </Stack>
                      <Typography variant="body2" color="textSecondary">
                        Due {formatDate(task.dueDate)} · Progress {task.progress || 0}%
                      </Typography>
                      {task.rating ? (
                        <Tooltip title={task.managerComments || 'No feedback comments'}>
                          <Box sx={{ display: 'inline-block', mt: 0.5 }}>
                            <Rating value={task.rating} readOnly size="small" />
                          </Box>
                        </Tooltip>
                      ) : null}
                    </Card>
                  ))}
                </Stack>
              )}
            </Box>
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow sx={{ bgcolor: '#fafafa' }}>
                    <TableCell padding="checkbox">
                      <Checkbox
                        checked={selectableCreatedTasks.length > 0 && selectedTaskIds.length === selectableCreatedTasks.length}
                        indeterminate={selectedTaskIds.length > 0 && selectedTaskIds.length < selectableCreatedTasks.length}
                        onChange={toggleSelectAllCreated}
                        disabled={selectableCreatedTasks.length === 0}
                      />
                    </TableCell>
                    <TableCell><strong>Project ID</strong></TableCell>
                    <TableCell><strong>Assigned To</strong></TableCell>
                    <TableCell><strong>Title</strong></TableCell>
                    <TableCell><strong>Status</strong></TableCell>
                    <TableCell><strong>Priority</strong></TableCell>
                    {!isTablet && <TableCell><strong>Assigned Date</strong></TableCell>}
                    <TableCell><strong>Due Date</strong></TableCell>
                    <TableCell><strong>Progress</strong></TableCell>
                    {!isTablet && <TableCell><strong>Rating</strong></TableCell>}
                    <TableCell align="center"><strong>Actions</strong></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredCreatedTasks.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={isTablet ? 9 : 11} align="center" sx={{ py: 3 }}>
                        <Typography color="textSecondary">No tasks in this status.</Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedCreatedTasks.map((task) => (
                      <TableRow key={task.id} sx={{ '&:hover': { bgcolor: '#fafafa' } }}>
                        <TableCell padding="checkbox">
                          <Checkbox
                            checked={selectedTaskIds.includes(task.id)}
                            onChange={() => toggleTaskSelection(task.id)}
                            disabled={!BULK_SELECTABLE_STATUSES.includes(task.status)}
                          />
                        </TableCell>
                        <TableCell sx={{ fontWeight: 600, color: '#2563EB' }}>{task.projectNumber || '-'}</TableCell>
                        <TableCell>{employees.find((e) => e.uid === task.assignedTo)?.fullName || 'Unknown'}</TableCell>
                        <TableCell>{task.title}</TableCell>
                        <TableCell>
                          <Chip label={task.status} sx={{ bgcolor: statusColor[task.status] || '#999', color: 'white' }} size="small" />
                        </TableCell>
                        <TableCell>
                          <Chip label={task.priority} sx={{ bgcolor: priorityColor[task.priority] || '#999', color: 'white' }} size="small" />
                        </TableCell>
                        {!isTablet && <TableCell>{formatDate(task.createdAt || '')}</TableCell>}
                        <TableCell>{formatDate(task.dueDate)}</TableCell>
                        <TableCell>{task.progress || 0}%</TableCell>
                        {!isTablet && (
                          <TableCell>
                            {task.rating ? (
                              <Tooltip title={task.managerComments || 'No feedback comments'}>
                                <Box sx={{ display: 'inline-block' }}>
                                  <Rating value={task.rating} readOnly size="small" />
                                </Box>
                              </Tooltip>
                            ) : (
                              '-'
                            )}
                          </TableCell>
                        )}
                        <TableCell align="center">
                          <Tooltip title="More actions">
                            <IconButton size="small" onClick={(e) => openActionMenu(e, task)}>
                              <MoreVertIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}
          {filteredCreatedTasks.length > 0 && (
            <TablePagination
              rowsPerPageOptions={[5]}
              component="div"
              count={filteredCreatedTasks.length}
              rowsPerPage={itemsPerPage}
              page={createdTasksPage}
              onPageChange={(_, newPage) => setCreatedTasksPage(newPage)}
              sx={{ borderTop: '1px solid #eee', bgcolor: '#fafafa' }}
            />
          )}
        </Card>
      )}

      {/* SECTION 3: PENDING APPROVALS (MANAGERS ONLY) */}
      {isManager && (
        <Card>
          <Box sx={{ p: 3, bgcolor: '#f5f5f5', borderBottom: '1px solid #eee' }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Pending Approvals ({filteredSubmittedTasks.length})
            </Typography>
          </Box>
          <Box sx={{ p: 3 }}>
            {filteredSubmittedTasks.length === 0 ? (
              <Typography color="textSecondary" align="center" sx={{ py: 3 }}>
                No tasks in this status.
              </Typography>
            ) : (
              <>
                <Grid container spacing={2} sx={{ mb: 3 }}>
                  {paginatedSubmittedTasks.map((task) => (
                    <Grid item xs={12} key={task.id}>
                      <Card sx={{ p: 2, border: '1px solid #eee', '&:hover': { boxShadow: 2 } }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', mb: 2 }}>
                          <Box sx={{ flex: 1 }}>
                            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', mb: 1 }}>
                              <Typography variant="body2" sx={{ fontWeight: 600, color: '#2563EB' }}>
                                Project ID: {task.projectNumber || '-'}
                              </Typography>
                              <Typography variant="body2" color="textSecondary">
                                Created: {formatDate(task.createdAt || '')}
                              </Typography>
                            </Box>
                            <Typography variant="h6" sx={{ fontWeight: 700 }}>
                              {task.title}
                            </Typography>
                            <Typography variant="body2" color="textSecondary">
                              From: {employees.find((e) => e.uid === task.assignedTo)?.fullName || 'Unknown'}
                            </Typography>
                          </Box>
                          <Chip label={task.status} sx={{ bgcolor: statusColor[task.status] || '#999', color: 'white' }} />
                        </Box>

                        {task.submissionDetails && (
                          <Box sx={{ bgcolor: '#f9f9f9', p: 2, borderRadius: 1, mb: 2 }}>
                            <Typography variant="body2" sx={{ mb: 1 }}>
                              <strong>Completion Summary:</strong> {task.submissionDetails.completionSummary}
                            </Typography>
                            <Typography variant="body2">
                              <strong>Work Description:</strong> {task.submissionDetails.workDescription}
                            </Typography>
                          </Box>
                        )}

                        <Box sx={{ display: 'flex', gap: 1 }}>
                          <Button
                            variant="contained"
                            color="success"
                            size="small"
                            startIcon={<ApproveIcon />}
                            onClick={() => {
                              setSelectedTask(task);
                              setApproveForm({ rating: 5, feedback: '', isApproving: true });
                              setIsReopenMode(false);
                              setOpenApproveModal(true);
                            }}
                          >
                            Approve
                          </Button>
                          <Button
                            variant="contained"
                            color="warning"
                            size="small"
                            onClick={() => {
                              setSelectedTask(task);
                              setApproveForm({ rating: 5, feedback: '', isApproving: false });
                              setIsReopenMode(false);
                              setOpenApproveModal(true);
                            }}
                          >
                            Request Revision
                          </Button>
                        </Box>
                      </Card>
                    </Grid>
                  ))}
                </Grid>

                {filteredSubmittedTasks.length > 0 && (
                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 2, borderTop: '1px solid #eee' }}>
                    <Button
                      size="small"
                      disabled={submittedTasksPage === 0}
                      onClick={() => setSubmittedTasksPage(submittedTasksPage - 1)}
                    >
                      Previous
                    </Button>
                    <Typography variant="body2" sx={{ py: 1, px: 2 }}>
                      Page {submittedTasksPage + 1} of {Math.ceil(filteredSubmittedTasks.length / itemsPerPage)}
                    </Typography>
                    <Button
                      size="small"
                      disabled={submittedTasksPage >= Math.ceil(filteredSubmittedTasks.length / itemsPerPage) - 1}
                      onClick={() => setSubmittedTasksPage(submittedTasksPage + 1)}
                    >
                      Next
                    </Button>
                  </Box>
                )}
              </>
            )}
          </Box>
        </Card>
      )}

      {/* SHARED "MORE ACTIONS" OVERFLOW MENU — declutters the Actions column */}
      <Menu anchorEl={actionMenuAnchor} open={Boolean(actionMenuAnchor)} onClose={closeActionMenu}>
        {actionMenuTask && actionMenuTask.assignedTo === firebaseUser?.uid && actionMenuTask.status === 'InProgress' && (
          <MenuItem
            onClick={() => {
              handleOpenProgressModal(actionMenuTask);
              closeActionMenu();
            }}
          >
            <ListItemIcon>
              <ProgressIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Update Progress</ListItemText>
          </MenuItem>
        )}
        {actionMenuTask &&
          actionMenuTask.assignedTo === firebaseUser?.uid &&
          actionMenuTask.status === 'InProgress' &&
          (activeTimeLog?.taskId === actionMenuTask.id ? (
            <MenuItem
              onClick={() => {
                handleStopTimer();
                closeActionMenu();
              }}
            >
              <ListItemIcon>
                <StopIcon fontSize="small" color="error" />
              </ListItemIcon>
              <ListItemText>Stop Timer</ListItemText>
            </MenuItem>
          ) : (
            <MenuItem
              disabled={!!activeTimeLog}
              onClick={() => {
                handleStartTimer(actionMenuTask);
                closeActionMenu();
              }}
            >
              <ListItemIcon>
                <TimerIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText>Start Timer</ListItemText>
            </MenuItem>
          ))}
        {actionMenuTask && actionMenuTask.assignedTo === firebaseUser?.uid && actionMenuTask.status === 'InProgress' && <Divider />}
        {actionMenuTask && (
          <MenuItem
            onClick={() => {
              handleOpenComments(actionMenuTask);
              closeActionMenu();
            }}
          >
            <ListItemIcon>
              <CommentIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Comments</ListItemText>
          </MenuItem>
        )}
        {actionMenuTask && (
          <MenuItem
            onClick={() => {
              handleOpenTimeLogs(actionMenuTask);
              closeActionMenu();
            }}
          >
            <ListItemIcon>
              <TimerIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Time Log</ListItemText>
          </MenuItem>
        )}
        {actionMenuTask && (
          <MenuItem
            onClick={() => {
              handleOpenActivity(actionMenuTask);
              closeActionMenu();
            }}
          >
            <ListItemIcon>
              <HistoryIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>History</ListItemText>
          </MenuItem>
        )}
        {actionMenuTask && (
          <MenuItem
            onClick={() => {
              handleOpenDependencies(actionMenuTask);
              closeActionMenu();
            }}
          >
            <ListItemIcon>
              <LinkIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Dependencies</ListItemText>
          </MenuItem>
        )}
        {actionMenuTask && isManager && actionMenuTask.status === 'Completed' && (
          <MenuItem
            onClick={() => {
              handleOpenReopen(actionMenuTask);
              closeActionMenu();
            }}
          >
            <ListItemIcon>
              <ReopenIcon fontSize="small" color="warning" />
            </ListItemIcon>
            <ListItemText>Reopen for Revision</ListItemText>
          </MenuItem>
        )}
        {actionMenuTask && isManager && <Divider />}
        {actionMenuTask && isManager && (
          <MenuItem
            onClick={() => {
              handleDeleteTask(actionMenuTask.id);
              closeActionMenu();
            }}
            sx={{ color: 'error.main' }}
          >
            <ListItemIcon>
              <DeleteIcon fontSize="small" color="error" />
            </ListItemIcon>
            <ListItemText>Delete</ListItemText>
          </MenuItem>
        )}
      </Menu>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* MODALS */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}

      {/* CREATE TASK MODAL */}
      <Dialog open={openCreateModal} onClose={() => setOpenCreateModal(false)} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1.2rem' }}>Create New Task</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
            {/* Project ID - Auto-generated, Read-only */}
            <TextField
              label="Project ID"
              value={createForm.projectId}
              fullWidth
              disabled
              sx={{ bgcolor: '#f5f5f5' }}
              helperText="Auto-generated unique identifier"
            />

            <TextField label="Task Title*" value={createForm.title} onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })} fullWidth required />

            <TextField
              label="Assign To*"
              select
              value={createForm.assignTo}
              onChange={(e) => setCreateForm({ ...createForm, assignTo: e.target.value })}
              fullWidth
              required
            >
              {employees.map((emp) => (
                <MenuItem key={emp.uid} value={emp.uid}>
                  {emp.fullName}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              label="Due Date*"
              type="date"
              value={createForm.dueDate}
              onChange={(e) => setCreateForm({ ...createForm, dueDate: e.target.value })}
              fullWidth
              required
              InputLabelProps={{ shrink: true }}
            />

            <TextField
              label="Priority"
              select
              value={createForm.priority}
              onChange={(e) => setCreateForm({ ...createForm, priority: e.target.value as any })}
              fullWidth
            >
              <MenuItem value="Low">Low</MenuItem>
              <MenuItem value="Medium">Medium</MenuItem>
              <MenuItem value="High">High</MenuItem>
              <MenuItem value="Urgent">Urgent</MenuItem>
            </TextField>

            <TextField
              label="Description"
              value={createForm.description}
              onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
              fullWidth
              multiline
              rows={3}
            />

            <TextField label="Project Name" value={createForm.project} onChange={(e) => setCreateForm({ ...createForm, project: e.target.value })} fullWidth />

            <TextField
              label="Google Drive Link"
              value={createForm.googleDriveLink}
              onChange={(e) => setCreateForm({ ...createForm, googleDriveLink: e.target.value })}
              fullWidth
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenCreateModal(false)}>Cancel</Button>
          <Button onClick={handleCreateTask} variant="contained" disabled={submitting}>
            {submitting ? <CircularProgress size={24} /> : 'Create Task'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* UPDATE PROGRESS MODAL */}
      <Dialog open={openProgressModal} onClose={() => setOpenProgressModal(false)} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1.2rem' }}>Update Progress</DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 1 }}>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
              {[0, 25, 50, 75, 100].map((preset) => (
                <Button
                  key={preset}
                  size="small"
                  variant={progressValue === preset ? 'contained' : 'outlined'}
                  onClick={() => setProgressValue(preset)}
                >
                  {preset}%
                </Button>
              ))}
            </Box>
            <TextField
              label="Exact Progress %"
              type="number"
              value={progressValue}
              onChange={(e) => setProgressValue(Math.min(100, Math.max(0, Number(e.target.value))))}
              fullWidth
              size="small"
              inputProps={{ min: 0, max: 100 }}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenProgressModal(false)}>Cancel</Button>
          <Button onClick={handleUpdateProgress} variant="contained" disabled={submitting}>
            {submitting ? <CircularProgress size={24} /> : 'Save Progress'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* COMMENTS & COLLABORATION MODAL (PHASE 4) */}
      <Dialog open={openCommentsModal} onClose={() => setOpenCommentsModal(false)} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1.2rem' }}>
          Comments {selectedTask ? `— ${selectedTask.title}` : ''}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 1, maxHeight: 350, overflowY: 'auto' }}>
            {loadingComments ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
                <CircularProgress size={28} />
              </Box>
            ) : taskComments.length === 0 ? (
              <Typography color="textSecondary" align="center" sx={{ py: 3 }}>
                No comments yet. Start the discussion below.
              </Typography>
            ) : (
              taskComments.map((comment, idx) => (
                <Box key={comment.id}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      {getUserName(comment.authorId)}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      {formatDate(comment.timestamp)}
                    </Typography>
                  </Box>
                  <Typography variant="body2">{comment.text}</Typography>
                  {idx < taskComments.length - 1 && <Divider sx={{ mt: 1.5 }} />}
                </Box>
              ))
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, flexDirection: 'column', alignItems: 'stretch', gap: 1 }}>
          <TextField
            placeholder="Write a comment..."
            value={newCommentText}
            onChange={(e) => setNewCommentText(e.target.value)}
            fullWidth
            multiline
            rows={2}
            size="small"
          />
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
            <Button onClick={() => setOpenCommentsModal(false)}>Close</Button>
            <Button
              onClick={handlePostComment}
              variant="contained"
              disabled={submitting || !newCommentText.trim()}
            >
              {submitting ? <CircularProgress size={20} /> : 'Post Comment'}
            </Button>
          </Box>
        </DialogActions>
      </Dialog>

      {/* TASK DETAILS MODAL */}
      <TaskDetailsModal
        open={openTaskDetailsModal}
        task={taskDetailsSelected}
        onClose={() => setOpenTaskDetailsModal(false)}
        allUsers={allUsers}
        currentUser={currentUser}
        onTaskUpdated={() => {
          // Reload tasks after update
          setOpenTaskDetailsModal(false);
          showSnackbar('Task updated successfully!', 'success');
        }}
      />

      {/* TIME LOG MODAL (PHASE 6) */}
      <Dialog open={openTimeLogModal} onClose={() => setOpenTimeLogModal(false)} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1.2rem' }}>
          Time Log {selectedTask ? `— ${selectedTask.title}` : ''}
        </DialogTitle>
        <DialogContent>
          {loadingTimeLogs ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
              <CircularProgress size={28} />
            </Box>
          ) : taskTimeLogs.length === 0 ? (
            <Typography color="textSecondary" align="center" sx={{ py: 3 }}>
              No time logged on this task yet.
            </Typography>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                Total: {taskTimeLogs.reduce((sum, l) => sum + (l.durationMinutes || 0), 0)} min
              </Typography>
              {taskTimeLogs.map((log, idx) => (
                <Box key={log.id}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {getUserName(log.userId)}
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      {log.endedAt ? `${log.durationMinutes ?? 0} min` : 'Running…'}
                    </Typography>
                  </Box>
                  <Typography variant="caption" color="textSecondary">
                    Started {formatDate(log.startedAt)}
                  </Typography>
                  {idx < taskTimeLogs.length - 1 && <Divider sx={{ mt: 1 }} />}
                </Box>
              ))}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenTimeLogModal(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* BULK REASSIGN MODAL (PHASE 3) */}
      <Dialog open={openBulkReassignModal} onClose={() => setOpenBulkReassignModal(false)} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1.2rem' }}>
          Reassign {selectedTaskIds.length} Task(s)
        </DialogTitle>
        <DialogContent>
          <TextField
            label="New Assignee*"
            select
            value={bulkReassignTarget}
            onChange={(e) => setBulkReassignTarget(e.target.value)}
            fullWidth
            required
            sx={{ mt: 2 }}
          >
            {employees.map((emp) => (
              <MenuItem key={emp.uid} value={emp.uid}>
                {emp.fullName}
              </MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenBulkReassignModal(false)}>Cancel</Button>
          <Button onClick={handleBulkReassign} variant="contained" disabled={submitting || !bulkReassignTarget}>
            {submitting ? <CircularProgress size={24} /> : 'Reassign'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* BULK CANCEL MODAL (PHASE 3) */}
      <Dialog open={openBulkCancelModal} onClose={() => setOpenBulkCancelModal(false)} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1.2rem' }}>
          Cancel {selectedTaskIds.length} Task(s)
        </DialogTitle>
        <DialogContent>
          <TextField
            label="Cancellation Reason*"
            value={bulkCancelReason}
            onChange={(e) => setBulkCancelReason(e.target.value)}
            fullWidth
            required
            multiline
            rows={2}
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenBulkCancelModal(false)}>Cancel</Button>
          <Button onClick={handleBulkCancel} variant="contained" color="error" disabled={submitting || !bulkCancelReason.trim()}>
            {submitting ? <CircularProgress size={24} /> : 'Confirm Cancel'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ACTIVITY HISTORY MODAL (PHASE 12: COMPLIANCE) */}
      <Dialog open={openActivityModal} onClose={() => setOpenActivityModal(false)} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1.2rem' }}>
          Activity History {selectedTask ? `— ${selectedTask.title}` : ''}
        </DialogTitle>
        <DialogContent>
          {!selectedTask?.activityHistory || selectedTask.activityHistory.length === 0 ? (
            <Typography color="textSecondary" align="center" sx={{ py: 3 }}>
              No activity recorded yet.
            </Typography>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 1, maxHeight: 400, overflowY: 'auto' }}>
              {[...selectedTask.activityHistory]
                .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                .map((entry, idx, arr) => (
                  <Box key={entry.id}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                      <Chip label={entry.action} size="small" sx={{ bgcolor: '#2563EB20', color: '#2563EB', fontWeight: 600 }} />
                      <Typography variant="caption" color="textSecondary">
                        {formatDate(entry.timestamp)}
                      </Typography>
                    </Box>
                    <Typography variant="body2">
                      <strong>{getUserName(entry.performedBy)}</strong> — {entry.details}
                    </Typography>
                    {idx < arr.length - 1 && <Divider sx={{ mt: 1.5 }} />}
                  </Box>
                ))}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenActivityModal(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* NOTIFICATIONS MODAL (PHASE 5) */}
      <Dialog open={openNotificationsModal} onClose={() => setOpenNotificationsModal(false)} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1.2rem' }}>Notifications</DialogTitle>
        <DialogContent>
          {notifications.length === 0 ? (
            <Typography color="textSecondary" align="center" sx={{ py: 3 }}>
              No notifications yet.
            </Typography>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1, maxHeight: 400, overflowY: 'auto' }}>
              {notifications.map((n, idx) => (
                <Box
                  key={n.id}
                  onClick={() => !n.read && handleMarkNotificationRead(n.id)}
                  sx={{
                    p: 1.5,
                    borderRadius: 1,
                    bgcolor: n.read ? 'transparent' : '#2563EB10',
                    cursor: n.read ? 'default' : 'pointer',
                  }}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: n.read ? 500 : 700 }}>
                      {n.title}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      {formatDate(n.createdAt)}
                    </Typography>
                  </Box>
                  <Typography variant="body2" color="textSecondary">
                    {n.body}
                  </Typography>
                  {idx < notifications.length - 1 && <Divider sx={{ mt: 1.5 }} />}
                </Box>
              ))}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenNotificationsModal(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* TASK DEPENDENCIES MODAL (PHASE 7) */}
      <Dialog open={openDependencyModal} onClose={() => setOpenDependencyModal(false)} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1.2rem' }}>
          Dependencies {selectedTask ? `— ${selectedTask.title}` : ''}
        </DialogTitle>
        <DialogContent>
          {selectedTask && getTaskDependenciesFor(selectedTask.id).length === 0 ? (
            <Typography color="textSecondary" sx={{ py: 2 }}>
              This task has no dependencies — it can be started any time.
            </Typography>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 2 }}>
              {selectedTask &&
                getTaskDependenciesFor(selectedTask.id).map((dep) => {
                  const blocker = allVisibleTasks.find((t) => t.id === dep.dependsOnTaskId);
                  return (
                    <Box key={dep.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1, bgcolor: '#fafafa', borderRadius: 1 }}>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {blocker?.title || 'Unknown task'}
                        </Typography>
                        {blocker && (
                          <Chip label={blocker.status} size="small" sx={{ bgcolor: statusColor[blocker.status] || '#999', color: 'white', mt: 0.5 }} />
                        )}
                      </Box>
                      {isManager && (
                        <Button size="small" color="error" onClick={() => handleRemoveDependency(dep.id)}>
                          <DeleteIcon sx={{ fontSize: 18 }} />
                        </Button>
                      )}
                    </Box>
                  );
                })}
            </Box>
          )}

          {isManager && selectedTask && (
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', mt: 2, pt: 2, borderTop: '1px solid #eee' }}>
              <TextField
                select
                label="Depends on"
                value={newDependencyTarget}
                onChange={(e) => setNewDependencyTarget(e.target.value)}
                fullWidth
                size="small"
              >
                {myCreatedTasks
                  .filter(
                    (t) =>
                      t.id !== selectedTask.id &&
                      !getTaskDependenciesFor(selectedTask.id).some((d) => d.dependsOnTaskId === t.id)
                  )
                  .map((t) => (
                    <MenuItem key={t.id} value={t.id}>
                      {t.title} ({t.status})
                    </MenuItem>
                  ))}
              </TextField>
              <Button variant="contained" onClick={handleAddDependency} disabled={submitting || !newDependencyTarget}>
                Add
              </Button>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDependencyModal(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* SUBMIT TASK MODAL */}
      <Dialog open={openSubmitModal} onClose={() => setOpenSubmitModal(false)} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1.2rem' }}>Submit Task for Review</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
            <TextField
              label="Completion Summary*"
              value={submitForm.completionSummary}
              onChange={(e) => setSubmitForm({ ...submitForm, completionSummary: e.target.value })}
              fullWidth
              multiline
              rows={2}
              required
            />

            <TextField
              label="Work Description*"
              value={submitForm.workDescription}
              onChange={(e) => setSubmitForm({ ...submitForm, workDescription: e.target.value })}
              fullWidth
              multiline
              rows={3}
              required
            />

            <TextField label="GitHub Link" value={submitForm.githubLink} onChange={(e) => setSubmitForm({ ...submitForm, githubLink: e.target.value })} fullWidth />

            <TextField label="Figma Link" value={submitForm.figmaLink} onChange={(e) => setSubmitForm({ ...submitForm, figmaLink: e.target.value })} fullWidth />

            <TextField
              label="Time Spent (hours)"
              type="number"
              value={submitForm.timeSpent}
              onChange={(e) => setSubmitForm({ ...submitForm, timeSpent: e.target.value === '' ? '' : Number(e.target.value) })}
              fullWidth
            />

            <Box>
              <Typography variant="body2" sx={{ mb: 1 }}>
                Completion Percentage
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
                {[25, 50, 75, 100].map((preset) => (
                  <Button
                    key={preset}
                    size="small"
                    variant={submitForm.completionPercentage === preset ? 'contained' : 'outlined'}
                    onClick={() => setSubmitForm({ ...submitForm, completionPercentage: preset })}
                  >
                    {preset}%
                  </Button>
                ))}
              </Box>
              <TextField
                label="Exact Completion %"
                type="number"
                value={submitForm.completionPercentage}
                onChange={(e) => setSubmitForm({ ...submitForm, completionPercentage: Math.min(100, Math.max(0, Number(e.target.value))) })}
                fullWidth
                size="small"
                inputProps={{ min: 0, max: 100 }}
              />
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenSubmitModal(false)}>Cancel</Button>
          <Button onClick={handleSubmitTask} variant="contained" disabled={submitting}>
            {submitting ? <CircularProgress size={24} /> : 'Submit'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* APPROVE/REJECT MODAL */}
      <Dialog open={openApproveModal} onClose={() => { setOpenApproveModal(false); setIsReopenMode(false); }} maxWidth="md" fullWidth fullScreen={isMobile}>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1.2rem' }}>
          {isReopenMode ? 'Reopen Task for Revision' : approveForm.isApproving ? 'Approve Task' : 'Request Revision'}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
            {selectedTask && (
              <Card variant="outlined" sx={{ p: 2, bgcolor: '#FAFBFC' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1, flexWrap: 'wrap', gap: 1 }}>
                  <Box>
                    <Typography variant="caption" sx={{ color: '#2563EB', fontWeight: 700 }}>
                      {selectedTask.projectNumber || '-'}
                    </Typography>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
                      {selectedTask.title}
                    </Typography>
                  </Box>
                  <Chip label={selectedTask.status} size="small" sx={{ bgcolor: statusColor[selectedTask.status] || '#999', color: 'white' }} />
                </Box>

                {/* WHAT WAS ASKED FOR — entered by the manager at creation time */}
                <Typography variant="caption" sx={{ fontWeight: 700, color: '#5E6C84', textTransform: 'uppercase', letterSpacing: 0.4 }}>
                  Original Task Details (at creation)
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5, mb: 1.5, whiteSpace: 'pre-wrap' }}>
                  {selectedTask.description || 'No description was provided.'}
                </Typography>

                {/* WHAT THE EMPLOYEE DELIVERED — entered by the employee at submission time */}
                {selectedTask.submissionDetails && (
                  <>
                    <Divider sx={{ mb: 1.5 }} />
                    <Typography variant="caption" sx={{ fontWeight: 700, color: '#5E6C84', textTransform: 'uppercase', letterSpacing: 0.4 }}>
                      Employee Submission
                    </Typography>
                    <Box sx={{ mt: 0.5, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                      <Typography variant="body2">
                        <strong>Completion Summary:</strong> {selectedTask.submissionDetails.completionSummary}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Work Description:</strong> {selectedTask.submissionDetails.workDescription}
                      </Typography>
                      {selectedTask.submissionDetails.timeSpent ? (
                        <Typography variant="body2">
                          <strong>Time Spent:</strong> {selectedTask.submissionDetails.timeSpent} hrs
                        </Typography>
                      ) : null}
                      {selectedTask.submissionDetails.submissionLinks && (
                        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                          {selectedTask.submissionDetails.submissionLinks.github && (
                            <Chip size="small" label="GitHub Link" component="a" href={selectedTask.submissionDetails.submissionLinks.github} target="_blank" clickable />
                          )}
                          {selectedTask.submissionDetails.submissionLinks.figma && (
                            <Chip size="small" label="Figma Link" component="a" href={selectedTask.submissionDetails.submissionLinks.figma} target="_blank" clickable />
                          )}
                        </Box>
                      )}
                    </Box>
                  </>
                )}

                {/* PRIOR MANAGER FEEDBACK — relevant when reopening something already approved */}
                {selectedTask.managerComments && (
                  <>
                    <Divider sx={{ my: 1.5 }} />
                    <Typography variant="caption" sx={{ fontWeight: 700, color: '#5E6C84', textTransform: 'uppercase', letterSpacing: 0.4 }}>
                      Previous Manager Comments
                    </Typography>
                    <Typography variant="body2" sx={{ mt: 0.5 }}>
                      {selectedTask.managerComments}
                      {selectedTask.rating ? (
                        <Box sx={{ display: 'inline-block', verticalAlign: 'middle', ml: 1 }}>
                          <Rating value={selectedTask.rating} readOnly size="small" />
                        </Box>
                      ) : null}
                    </Typography>
                  </>
                )}
              </Card>
            )}

            {isReopenMode && (
              <Alert severity="warning">
                This task was already marked Completed. Reopening it sends it back to the employee as a revision request — its status will change to Returned.
              </Alert>
            )}

            {approveForm.isApproving && !isReopenMode && (
              <Box>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  Rating (Optional):
                </Typography>
                <Rating value={approveForm.rating} onChange={(_, value) => setApproveForm({ ...approveForm, rating: value || 5 })} />
              </Box>
            )}

            <TextField
              label={isReopenMode ? 'Revision Notes (Required)*' : approveForm.isApproving ? 'Comments (Optional)' : 'Revision Feedback (Required)*'}
              value={approveForm.feedback}
              onChange={(e) => setApproveForm({ ...approveForm, feedback: e.target.value })}
              fullWidth
              multiline
              rows={4}
              required={!approveForm.isApproving}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setOpenApproveModal(false); setIsReopenMode(false); }}>Cancel</Button>
          <Button
            onClick={approveForm.isApproving && !isReopenMode ? handleApproveTask : handleRequestRevision}
            variant="contained"
            color={approveForm.isApproving && !isReopenMode ? 'success' : 'warning'}
            disabled={submitting}
          >
            {submitting ? <CircularProgress size={24} /> : isReopenMode ? 'Reopen & Send for Revision' : approveForm.isApproving ? 'Approve' : 'Send Revision Request'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* SNACKBAR */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        message={snackbar.message}
      />
    </Container>
  );
};

export default TaskManagementHub;
