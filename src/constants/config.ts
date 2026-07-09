/**
 * Application-wide configuration constants.
 */

// The single "main admin" who approves every new signup.
// This account is always auto-approved as Admin — without this bootstrap
// exception, nobody could ever be around to approve the first account.
export const MAIN_ADMIN_EMAIL = 'arsalanch336@gmail.com';

// Kept for reference/back-compat, but no longer used to exempt Employees —
// every role now requires main-admin approval. See computeApprovalStatus.
export const ROLES_REQUIRING_APPROVAL = ['Admin', 'Manager', 'Team Lead'] as const;

export type ApprovalStatus = 'approved' | 'pending' | 'rejected';

/**
 * Decide the approval status for a new account based on its email + role.
 * - The main admin is always approved (bootstrap exception).
 * - Every other signup — Employee, Manager, Team Lead, Admin — starts
 *   'pending' and only reaches their role's dashboard once the main admin
 *   approves them.
 */
export const computeApprovalStatus = (email: string, _role: string): ApprovalStatus => {
  if (email?.toLowerCase() === MAIN_ADMIN_EMAIL) return 'approved';
  return 'pending';
};
