import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Box, Typography } from '@mui/material';
import { UserRole } from '@/types';

interface PermissionGuardProps {
  children: React.ReactNode;
  requiredRoles?: UserRole[];
  requireAdmin?: boolean;
  requireManager?: boolean;
  requireLeadOrManager?: boolean;
}

/**
 * PermissionGuard enforces role-based access at the route level.
 * Prevents non-authorized users from accessing protected pages.
 */
const PermissionGuard: React.FC<PermissionGuardProps> = ({
  children,
  requiredRoles,
  requireAdmin,
  requireManager,
  requireLeadOrManager,
}) => {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <Typography>Loading...</Typography>
      </Box>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  // Check specific role requirements
  if (requireAdmin && currentUser.role !== 'Admin') {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <Typography color="error" variant="h6">
          Access Denied: Admin privileges required
        </Typography>
      </Box>
    );
  }

  if (requireManager && !['Admin', 'Manager'].includes(currentUser.role)) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <Typography color="error" variant="h6">
          Access Denied: Manager privileges required
        </Typography>
      </Box>
    );
  }

  if (requireLeadOrManager && !['Admin', 'Manager', 'Team Lead'].includes(currentUser.role)) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <Typography color="error" variant="h6">
          Access Denied: Lead or Manager privileges required
        </Typography>
      </Box>
    );
  }

  // Check required roles array
  if (requiredRoles && !requiredRoles.includes(currentUser.role)) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <Typography color="error" variant="h6">
          Access Denied: Insufficient privileges
        </Typography>
      </Box>
    );
  }

  return <>{children}</>;
};

export default PermissionGuard;
