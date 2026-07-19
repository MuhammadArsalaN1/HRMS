import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Box,
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  Avatar,
  Menu,
  MenuItem,
  Divider,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  useMediaQuery,
  useTheme,
  ListItemAvatar,
  Chip,
} from '@mui/material';
import {
  Menu as MenuIcon,
  Dashboard as DashboardIcon,
  Person as PersonIcon,
  Logout as LogoutIcon,
  PersonAdd as PersonAddIcon,
  Groups as GroupsIcon,
  Badge as BadgeIcon,
  HowToReg as HowToRegIcon,
  AccessTime as AccessTimeIcon,
  ManageAccounts as ManageAccountsIcon,
  EventNote as LeaveIcon,
  TaskAlt as TaskIcon,
  Notes as WorkLogIcon,
  AttachMoney as SalaryIcon,
  AssignmentInd as ProductivityIcon,
  Visibility as OversightIcon,
  TrendingUp as LeadIcon,
  AccountBalance as PayrollIcon,
  Receipt as ReceiptIcon,
} from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import GlobalTaskDetailsModal from '@/components/GlobalTaskDetailsModal';
import { MAIN_ADMIN_EMAIL } from '@/constants/config';

const DRAWER_WIDTH = 260;

const getInitials = (name?: string): string => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return (parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '');
};

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  roles?: string[]; // if omitted, visible to everyone
  mainAdminOnly?: boolean; // only the main admin (by email) sees this
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: <DashboardIcon /> },
  { label: 'Attendance', path: '/attendance', icon: <AccessTimeIcon /> },
  { label: 'Leave', path: '/leave', icon: <LeaveIcon /> },
  { label: 'Task Management', path: '/task-management', icon: <TaskIcon /> },
  { label: 'Work Log', path: '/work-log', icon: <WorkLogIcon /> },
  { label: 'Salary', path: '/salary', icon: <SalaryIcon /> },
  { label: 'Salary Slips', path: '/salary-slips', icon: <ReceiptIcon /> },
  { label: 'My Profile', path: '/profile', icon: <PersonIcon /> },
  { label: 'Productivity', path: '/manager-productivity', icon: <ProductivityIcon />, roles: ['Manager', 'Admin'] },
  { label: 'Admin Oversight', path: '/admin-oversight', icon: <OversightIcon />, roles: ['Admin'] },
  { label: 'Leads', path: '/leads', icon: <LeadIcon />, roles: ['Admin'] },
  { label: 'Employees', path: '/employees', icon: <ManageAccountsIcon />, roles: ['Admin'] },
  { label: 'Payroll Management', path: '/payroll', icon: <PayrollIcon />, mainAdminOnly: true },
  { label: 'Approvals', path: '/approvals', icon: <HowToRegIcon />, roles: ['Admin'] },
  { label: 'Register Employee', path: '/register-employee', icon: <PersonAddIcon />, roles: ['Admin'] },
  { label: 'Demo Users', path: '/demo-users', icon: <GroupsIcon />, roles: ['Admin'] },
];

const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const { currentUser, firebaseUser, logout } = useAuth();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const displayName = currentUser?.fullName || firebaseUser?.email || 'User';
  const role = currentUser?.role || 'Employee';
  const isMainAdmin = (currentUser?.email || firebaseUser?.email)?.toLowerCase() === MAIN_ADMIN_EMAIL;

  const visibleNav = NAV_ITEMS.filter((item) => {
    if (item.mainAdminOnly && !isMainAdmin) return false;
    if (item.roles && !item.roles.includes(role)) return false;
    return true;
  });

  const handleLogout = async () => {
    setAnchorEl(null);
    await logout();
    navigate('/login');
  };

  const go = (path: string) => {
    navigate(path);
    if (isMobile) setMobileOpen(false);
  };

  const drawerContent = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#FFFFFF' }}>
      {/* Brand */}
      <Box
        sx={{
          p: 2.5,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          borderBottom: '1px solid #E4E9F2',
        }}
      >
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: '10px',
            background: 'linear-gradient(180deg, #60A5FA 0%, #2563EB 100%)',
            boxShadow: '0 1px 0 rgba(255,255,255,0.4) inset, 0 2px 4px rgba(37,99,235,0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            fontWeight: 800,
            fontSize: '1.1rem',
          }}
        >
          IT
        </Box>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: '-0.3px', color: '#172B4D', lineHeight: 1.2 }}>
            ITCORP
          </Typography>
          <Typography variant="caption" sx={{ color: '#5E6C84' }}>
            Enterprise HRMS
          </Typography>
        </Box>
      </Box>

      {/* User summary */}
      <Box sx={{ p: 2 }}>
        <List disablePadding>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 1, py: 1.5 }}>
            <Avatar sx={{ bgcolor: '#2563EB', width: 44, height: 44, fontWeight: 700 }}>
              {getInitials(displayName).toUpperCase()}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#172B4D' }} noWrap>
                {displayName}
              </Typography>
              <Chip
                label={role}
                size="small"
                sx={{ height: 20, fontSize: '0.7rem', bgcolor: '#EFF4FF', color: '#2563EB', fontWeight: 600 }}
              />
            </Box>
          </Box>
        </List>
      </Box>

      <Divider />

      {/* Navigation */}
      <List sx={{ px: 1.5, pt: 1, flexGrow: 1 }}>
        {visibleNav.map((item) => {
          const active = location.pathname === item.path;
          return (
            <ListItemButton
              key={item.path}
              onClick={() => go(item.path)}
              sx={{
                borderRadius: '10px',
                mb: 0.5,
                pl: active ? 1.75 : 2,
                borderLeft: active ? '3px solid #2563EB' : '3px solid transparent',
                color: active ? '#2563EB' : '#42526E',
                bgcolor: active ? '#EFF4FF' : 'transparent',
                '&:hover': { bgcolor: active ? '#EFF4FF' : '#F4F6FA' },
              }}
            >
              <ListItemIcon sx={{ color: active ? '#2563EB' : '#5E6C84', minWidth: 38 }}>
                {item.icon}
              </ListItemIcon>
              <ListItemText primary={item.label} primaryTypographyProps={{ fontWeight: active ? 700 : 500, fontSize: '0.9rem' }} />
            </ListItemButton>
          );
        })}
      </List>

      <Divider />

      {/* Employee ID footer */}
      {currentUser?.employeeId && (
        <Box sx={{ p: 2 }}>
          <List disablePadding>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 1 }}>
              <ListItemAvatar sx={{ minWidth: 0 }}>
                <BadgeIcon sx={{ color: '#2563EB' }} />
              </ListItemAvatar>
              <Box>
                <Typography variant="caption" color="textSecondary" sx={{ display: 'block' }}>
                  Employee ID
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700, color: '#2563EB' }}>
                  {currentUser.employeeId}
                </Typography>
              </Box>
            </Box>
          </List>
        </Box>
      )}
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: '#F4F6FA' }}>
      {/* Top App Bar */}
      <AppBar
        position="fixed"
        sx={{
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          ml: { md: `${DRAWER_WIDTH}px` },
        }}
      >
        <Toolbar>
          {isMobile && (
            <IconButton edge="start" onClick={() => setMobileOpen(!mobileOpen)} sx={{ mr: 1, color: '#172B4D' }}>
              <MenuIcon />
            </IconButton>
          )}

          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2, color: '#172B4D' }} noWrap>
              {currentUser?.department || 'Dashboard'}
            </Typography>
            {currentUser?.employeeId && (
              <Typography variant="caption" sx={{ color: '#5E6C84' }} noWrap>
                {currentUser.employeeId}
              </Typography>
            )}
          </Box>

          {/* User menu */}
          <IconButton onClick={(e) => setAnchorEl(e.currentTarget)} sx={{ p: 0.5 }}>
            <Avatar sx={{ bgcolor: '#2563EB', color: 'white', fontWeight: 700 }}>
              {getInitials(displayName).toUpperCase()}
            </Avatar>
          </IconButton>
          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={() => setAnchorEl(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            PaperProps={{ sx: { minWidth: 220, mt: 1 } }}
          >
            <Box sx={{ px: 2, py: 1.5 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }} noWrap>
                {displayName}
              </Typography>
              <Typography variant="caption" color="textSecondary" noWrap>
                {currentUser?.email || firebaseUser?.email}
              </Typography>
            </Box>
            <Divider />
            <MenuItem onClick={() => { setAnchorEl(null); navigate('/profile'); }}>
              <ListItemIcon>
                <PersonIcon fontSize="small" />
              </ListItemIcon>
              My Profile
            </MenuItem>
            <Divider />
            <MenuItem onClick={handleLogout} sx={{ color: '#F44336' }}>
              <ListItemIcon>
                <LogoutIcon fontSize="small" sx={{ color: '#F44336' }} />
              </ListItemIcon>
              Logout
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      {/* Sidebar - permanent on desktop, temporary on mobile */}
      <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        {isMobile ? (
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={() => setMobileOpen(false)}
            ModalProps={{ keepMounted: true }}
            sx={{ '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' } }}
          >
            {drawerContent}
          </Drawer>
        ) : (
          <Drawer
            variant="permanent"
            open
            sx={{ '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box', borderRight: '1px solid #eee' } }}
          >
            {drawerContent}
          </Drawer>
        )}
      </Box>

      {/* Main content */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          minHeight: '100vh',
        }}
      >
        <Toolbar /> {/* spacer for fixed AppBar */}
        {children}
      </Box>

      {/* Global Task Details Modal - accessible from anywhere */}
      <GlobalTaskDetailsModal />
    </Box>
  );
};

export default AppLayout;
