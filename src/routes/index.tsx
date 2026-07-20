import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { CircularProgress, Box } from '@mui/material';

// Layout
import AppLayout from '@/layouts/AppLayout';
import PermissionGuard from '@/components/PermissionGuard';

// Auth pages stay eager — they're the first paint for signed-out users.
import Login from '@/pages/Login';
import Signup from '@/pages/Signup';
import PendingApproval from '@/pages/PendingApproval';

// Everything behind auth is lazy-loaded so each page lands in its own chunk.
const EmployeeRegistration = lazy(() => import('@/pages/EmployeeRegistration'));
const AdminDashboard = lazy(() => import('@/pages/AdminDashboard'));
const ManagerDashboard = lazy(() => import('@/pages/ManagerDashboard'));
const EmployeeDashboard = lazy(() => import('@/pages/EmployeeDashboard'));
const Profile = lazy(() => import('@/pages/Profile'));
const Attendance = lazy(() => import('@/pages/Attendance'));
const Leave = lazy(() => import('@/pages/Leave'));
const WorkLog = lazy(() => import('@/pages/WorkLog'));
const Salary = lazy(() => import('@/pages/Salary'));
const SalarySlips = lazy(() => import('@/pages/SalarySlips'));
const EmployeeManagement = lazy(() => import('@/pages/EmployeeManagement'));
const Approvals = lazy(() => import('@/pages/Approvals'));
const ManagerProductivity = lazy(() => import('@/pages/ManagerProductivity'));
const TaskManagementHub = lazy(() => import('@/pages/TaskManagementHub'));
const VerifyPayslip = lazy(() => import('@/pages/VerifyPayslip'));
const AdminOversight = lazy(() => import('@/pages/AdminOversight'));
const LeadManagement = lazy(() => import('@/pages/LeadManagement'));
const PayrollManagement = lazy(() => import('@/pages/PayrollManagement'));
const ContractSigningPage = lazy(() => import('@/pages/ContractSigningPage'));
const ContractManagement = lazy(() => import('@/pages/ContractManagement'));

const PageLoader: React.FC = () => (
  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
    <CircularProgress />
  </Box>
);

interface ProtectedRouteProps {
  children: React.ReactNode;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { firebaseUser, currentUser, loading } = useAuth();

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" replace />;
  }

  // Elevated-role accounts awaiting (or denied) approval get a full-screen
  // notice instead of the app — no sidebar, no elevated access.
  if (currentUser && currentUser.approvalStatus !== 'approved') {
    return <PendingApproval />;
  }

  return <AppLayout>{children}</AppLayout>;
};

const RoleDashboard: React.FC = () => {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  // Route based on user role
  switch (currentUser?.role) {
    case 'Admin':
      return <AdminDashboard />;
    case 'Manager':
      return <ManagerDashboard />;
    case 'Team Lead':
      return <ManagerDashboard />;
    case 'Employee':
    default:
      return <EmployeeDashboard />;
  }
};

const AppRoutes: React.FC = () => {
  const { firebaseUser, loading } = useAuth();

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Suspense fallback={<PageLoader />}>
    <Routes>
      {/* Public Routes */}
      <Route path="/login" element={firebaseUser ? <Navigate to="/dashboard" /> : <Login />} />
      <Route path="/signup" element={firebaseUser ? <Navigate to="/dashboard" /> : <Signup />} />

      {/* Protected Routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <RoleDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        }
      />

      <Route
        path="/attendance"
        element={
          <ProtectedRoute>
            <Attendance />
          </ProtectedRoute>
        }
      />

      <Route
        path="/leave"
        element={
          <ProtectedRoute>
            <Leave />
          </ProtectedRoute>
        }
      />

      {/* Redirect old /tasks to new /task-management */}
      <Route
        path="/tasks"
        element={<Navigate to="/task-management" replace />}
      />

      <Route
        path="/work-log"
        element={
          <ProtectedRoute>
            <WorkLog />
          </ProtectedRoute>
        }
      />

      <Route
        path="/salary"
        element={
          <ProtectedRoute>
            <Salary />
          </ProtectedRoute>
        }
      />

      <Route
        path="/salary-slips"
        element={
          <ProtectedRoute>
            <SalarySlips />
          </ProtectedRoute>
        }
      />

      {/* Admin-only routes */}
      <Route
        path="/employees"
        element={
          <ProtectedRoute>
            <PermissionGuard requireAdmin>
              <EmployeeManagement />
            </PermissionGuard>
          </ProtectedRoute>
        }
      />

      <Route
        path="/register-employee"
        element={
          <ProtectedRoute>
            <PermissionGuard requireAdmin>
              <EmployeeRegistration />
            </PermissionGuard>
          </ProtectedRoute>
        }
      />

      {/* Admin-only: role approval workflow (page itself also enforces Admin) */}
      <Route
        path="/approvals"
        element={
          <ProtectedRoute>
            <PermissionGuard requireAdmin>
              <Approvals />
            </PermissionGuard>
          </ProtectedRoute>
        }
      />

      <Route
        path="/manager-productivity"
        element={
          <ProtectedRoute>
            <PermissionGuard requireManager>
              <ManagerProductivity />
            </PermissionGuard>
          </ProtectedRoute>
        }
      />

      {/* Unified Task Management Hub */}
      <Route
        path="/task-management"
        element={
          <ProtectedRoute>
            <TaskManagementHub />
          </ProtectedRoute>
        }
      />

      {/* Keep old routes for backward compatibility */}
      <Route
        path="/task-approvals"
        element={
          <ProtectedRoute>
            <TaskManagementHub />
          </ProtectedRoute>
        }
      />

      {/* Salary slip QR verification — requires login (any approved user),
          but not tied to the normal AppLayout sidebar/dashboard flow */}
      <Route
        path="/verify-payslip/:invoiceNumber/:token"
        element={
          <ProtectedRoute>
            <VerifyPayslip />
          </ProtectedRoute>
        }
      />

      {/* Admin-only routes */}
      <Route
        path="/admin-oversight"
        element={
          <ProtectedRoute>
            <PermissionGuard requireAdmin>
              <AdminOversight />
            </PermissionGuard>
          </ProtectedRoute>
        }
      />

      <Route
        path="/leads"
        element={
          <ProtectedRoute>
            <PermissionGuard requireAdmin>
              <LeadManagement />
            </PermissionGuard>
          </ProtectedRoute>
        }
      />

      {/* Primary Admin only: Payroll Management */}
      <Route
        path="/payroll"
        element={
          <ProtectedRoute>
            <PermissionGuard requireAdmin>
              <PayrollManagement />
            </PermissionGuard>
          </ProtectedRoute>
        }
      />

      {/* Contract Management — List & Create */}
      <Route
        path="/contracts"
        element={
          <ProtectedRoute>
            <ContractManagement />
          </ProtectedRoute>
        }
      />

      {/* Contract Signing & Approval Workflow */}
      <Route
        path="/contracts/:contractId"
        element={
          <ProtectedRoute>
            <ContractSigningPage />
          </ProtectedRoute>
        }
      />

      {/* Default Route */}
      <Route path="/" element={<Navigate to={firebaseUser ? '/dashboard' : '/login'} replace />} />

      {/* Catch all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
};

export default AppRoutes;
