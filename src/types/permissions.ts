/**
 * RBAC permission schema. Each feature can be toggled per role or per user.
 * This is the source of truth for what each role can do.
 */

export type Permission =
  // Core
  | 'view_profile' | 'edit_profile'
  | 'view_attendance' | 'edit_attendance' | 'approve_attendance'

  // Team Lead perms
  | 'view_team_attendance' | 'review_work_logs' | 'approve_work_logs' | 'rate_employees'
  | 'assign_subtasks' | 'approve_task_completion'

  // Manager perms
  | 'view_department_attendance' | 'manage_shifts' | 'approve_leave'
  | 'view_department_employees' | 'transfer_employees' | 'assign_team_leads'
  | 'create_tasks' | 'assign_tasks' | 'bulk_assign_tasks'
  | 'schedule_meetings' | 'generate_reports'

  // Admin perms
  | 'manage_employees' | 'manage_departments' | 'manage_roles' | 'manage_permissions'
  | 'manage_payroll' | 'manage_recruitment' | 'manage_assets'
  | 'view_all_attendance' | 'view_all_leave' | 'view_all_tasks'
  | 'configure_jira' | 'view_audit_logs' | 'manage_company_settings'
  | 'generate_all_reports' | 'broadcast_announcements';

// Permission matrix: role → set of permissions
export const ROLE_PERMISSIONS: Record<string, Set<Permission>> = {
  Employee: new Set([
    'view_profile',
    'edit_profile',
    'view_attendance',
  ]),

  'Team Lead': new Set([
    'view_profile',
    'edit_profile',
    'view_attendance',
    'view_team_attendance',
    'review_work_logs',
    'approve_work_logs',
    'rate_employees',
    'assign_subtasks',
    'approve_task_completion',
  ]),

  Manager: new Set([
    'view_profile',
    'edit_profile',
    'view_attendance',
    'view_team_attendance',
    'review_work_logs',
    'approve_work_logs',
    'rate_employees',
    'view_department_attendance',
    'manage_shifts',
    'approve_leave',
    'view_department_employees',
    'transfer_employees',
    'assign_team_leads',
    'create_tasks',
    'assign_tasks',
    'bulk_assign_tasks',
    'approve_task_completion',
    'schedule_meetings',
    'generate_reports',
  ]),

  Admin: new Set([
    'view_profile',
    'edit_profile',
    'view_attendance',
    'view_team_attendance',
    'review_work_logs',
    'approve_work_logs',
    'rate_employees',
    'view_department_attendance',
    'manage_shifts',
    'approve_leave',
    'view_department_employees',
    'transfer_employees',
    'assign_team_leads',
    'create_tasks',
    'assign_tasks',
    'bulk_assign_tasks',
    'approve_task_completion',
    'schedule_meetings',
    'generate_reports',
    'manage_employees',
    'manage_departments',
    'manage_roles',
    'manage_permissions',
    'manage_payroll',
    'manage_recruitment',
    'manage_assets',
    'view_all_attendance',
    'view_all_leave',
    'view_all_tasks',
    'configure_jira',
    'view_audit_logs',
    'manage_company_settings',
    'generate_all_reports',
    'broadcast_announcements',
  ]),
};

/**
 * Check if a user (by role) has a given permission.
 * Admins always pass, Employees never have elevated perms.
 */
export const hasPermission = (role: string | undefined, permission: Permission): boolean => {
  if (!role) return false;
  const perms = ROLE_PERMISSIONS[role];
  return perms ? perms.has(permission) : false;
};

/**
 * Get all permissions for a role.
 */
export const getPermissions = (role: string | undefined): Permission[] => {
  if (!role) return [];
  const perms = ROLE_PERMISSIONS[role];
  return perms ? Array.from(perms) : [];
};
