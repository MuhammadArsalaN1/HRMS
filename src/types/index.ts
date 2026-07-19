// User & Auth Types
export type UserRole = 'Admin' | 'Manager' | 'Team Lead' | 'Employee';
export type LeaveType = 'Casual' | 'Annual' | 'Medical' | 'Emergency' | 'Half Day';
export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled' | 'AlternateSuggested';

export interface User {
  uid: string;
  email: string;
  fullName: string;
  fatherName: string;
  cnic: string; // Format: 12345-1234567-1
  employeeId: string;
  phone: string;
  role: UserRole;
  department: string;
  designation?: string;
  avatar?: string | null; // SVG data or URL (null when unset — Firestore rejects undefined)
  gender: 'Male' | 'Female' | 'Other';
  dateOfBirth: string;
  joiningDate: string;
  emergencyContact: string;
  emergencyPhone: string;
  employmentType: 'Permanent' | 'Contract' | 'Intern';
  status: 'Active' | 'Inactive' | 'On Leave' | 'Deleted';
  // Elevated roles (Admin/Manager/Team Lead) start as 'pending' until the main
  // admin approves. Employees are 'approved' immediately.
  approvalStatus: 'approved' | 'pending' | 'rejected';
  permissions: Permission[];
  shiftAssignment?: EmployeeShiftAssignment; // set by Admin; drives salary calculation
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeShiftAssignment {
  shiftType: ShiftType;
  startTime: string; // "09:00"
  endTime: string; // "17:00"
  workingDays: number[]; // 0=Sun .. 6=Sat, e.g. [1,2,3,4,5] for Mon-Fri
  assignedBy: string; // admin uid
  assignedAt: string;
}

export interface Permission {
  id: string;
  name: string;
  modules: string[];
  enabled: boolean;
}

// Department & Role Types
export interface Department {
  id: string;
  name: string;
  manager: string; // uid
  parentDept?: string; // for nested structure
  employees?: string[]; // uids
  createdAt: string;
}

export interface Role {
  id: string;
  name: UserRole;
  permissions: string[]; // permission ids
  description: string;
}

// Attendance Types
export interface AttendanceRecord {
  id: string;
  uid: string;
  date: string;
  clockIn: string; // timestamp
  clockOut?: string;
  breakStart?: string;
  breakEnd?: string;
  shift: ShiftType;
  status: 'Present' | 'Absent' | 'Late' | 'Half Day';
  workingHours?: number;
  createdAt: string;
  // Admin can excuse a Late/Absent mark so it's not counted against salary
  // for the month (e.g. approved leave taken as unmarked, valid excuse, etc.)
  excused?: boolean;
  excusedBy?: string | null;
  excusedReason?: string | null;
}

export type ShiftType = 'Morning' | 'Evening' | 'Night' | 'Flexible';

// Task Status Types - Professional Workflow
// Enterprise HRMS task lifecycle:
// Todo → InProgress → Submitted → [ReadyForReview] → Approved → Completed
// Any → Blocked (dependency wait) | OnHold (business decision) | Cancelled (termination)
// Archived (closed without completion)
export type TaskStatus =
  | 'Todo'              // Not started
  | 'InProgress'        // Being worked on
  | 'Blocked'           // Waiting for dependency or blocker resolution
  | 'OnHold'            // Business decision to pause (manager decision)
  | 'ReadyForReview'    // Employee ready for manager review (pre-approval handoff)
  | 'Submitted'         // Employee submitted for approval (legacy workflow state)
  | 'Returned'          // Rejected by manager, needs revision
  | 'Approved'          // Manager approved, ready for completion
  | 'Completed'         // Finished and paid out
  | 'Cancelled'         // Terminated (bad hire, contract end, etc.)
  | 'Reassigned'        // In transition to new owner
  | 'Archived'          // Closed without completion (project end, deprioritized);

export interface SubmissionDetails {
  completionSummary: string; // What was accomplished
  workDescription: string; // Detailed work done
  submissionLinks?: {
    github?: string;
    figma?: string;
    googleDrive?: string;
    other?: string[];
  };
  attachments?: Array<{
    name: string;
    url: string;
    uploadedAt: string;
  }>;
  timeSpent?: number; // in hours
  completionPercentage?: number; // 0-100
  notes?: string;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  action: 'Assigned' | 'Started' | 'Submitted' | 'Approved' | 'Rejected' | 'Returned' | 'Reassigned' | 'Cancelled' | 'Updated';
  performedBy: string; // uid
  details: string;
  metadata?: Record<string, any>;
}

/**
 * Complete assignment history tracking
 * Maintains permanent record of all reassignments
 */
export interface AssignmentHistory {
  id: string;
  assigneeUid: string; // Who was assigned
  assigneeEmail?: string; // For easier display
  assigneeName?: string; // For easier display
  assignedAt: string; // When assigned
  assignedBy: string; // Who did the assigning (manager/admin uid)
  assignedByEmail?: string;
  assignedByName?: string;
  reason?: string; // Why they were assigned
  isInitialAssignment: boolean; // True if this was the first assignment
  endedAt?: string; // When reassigned to someone else
  duration?: number; // How long they had it (in ms)
}

export interface Task {
  id: string;
  projectNumber: string; // PRJ-0001, PRJ-0002, etc. - ALWAYS VISIBLE
  projectId: string; // Reference to project
  taskId?: string; // Additional task ID if needed

  // Basic Info
  title: string;
  description?: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: TaskStatus; // Auto-transitioned by workflow
  dueDate: string;

  // Current Assignment (who it's assigned to NOW)
  assignedTo: string; // uid of current employee
  assignedBy: string; // uid of manager/admin who did initial assignment
  department?: string;
  team?: string;

  // Complete Assignment History (never modify after creation)
  assignmentHistory?: AssignmentHistory[];

  // Project Info
  project?: string; // Project name
  projectName?: string;
  estimatedHours?: number;

  // Timing
  createdAt: string;
  updatedAt: string;
  startedAt?: string; // When employee clicked Start Work
  submittedAt?: string; // When employee submitted
  approvedAt?: string; // When manager approved
  completedAt?: string; // Final completion
  cancelledAt?: string;
  reassignedAt?: string;
  returnedAt?: string;

  // Progress & Tracking
  progress?: number; // 0-100
  googleDriveLink?: string;

  // Employee Submission Details (only when submitted)
  submissionDetails?: SubmissionDetails;
  submittedBy?: string; // uid of employee who submitted

  // Manager Review
  managerComments?: string; // Manager feedback for revision/approval
  managerCommentsAt?: string;
  managerCommentsBy?: string; // uid
  rating?: number; // 1-5 stars after approval

  // Cancellation
  cancelledBy?: string;
  cancelReason?: string;

  // Activity History (comprehensive action log)
  activityHistory?: ActivityLog[];

  // Legacy fields (keep for compatibility)
  reviewStatus?: string;
  revisionNotes?: string;
  jiraKey?: string;
  jiraUrl?: string;
}

export interface TaskComment {
  id: string;
  taskId: string;
  authorId: string; // uid
  text: string;
  attachments?: string[]; // URLs or file paths
  timestamp: string;
}

export interface TaskTimeLog {
  id: string;
  taskId: string;
  userId: string;
  startedAt: string;
  endedAt: string | null;
  durationMinutes?: number; // set when the log is stopped
  createdAt: string;
  updatedAt?: string;
}

export interface TaskDependency {
  id: string;
  taskId: string; // the task that is blocked
  dependsOnTaskId: string; // must reach 'Completed' before taskId can proceed
  createdBy: string;
  createdAt: string;
}

export interface UserPoints {
  userId: string;
  totalPoints: number;
  badges: string[];
  updatedAt: string;
}

// Chat Types
export interface ChatRoom {
  id: string;
  name: string;
  participants: string[]; // uids
  lastMessage?: string;
  lastMessageTime?: string;
  createdBy: string;
  createdAt: string;
}

export interface Message {
  id: string;
  roomId: string;
  senderId: string;
  text: string;
  reactions?: { emoji: string; count: number }[];
  timestamp: string;
}

// Leave Types — every role (Employee/Manager/Team Lead) requests leave
// directly from the single Admin, who approves, rejects, or suggests
// alternate dates.
export interface LeaveRequest {
  id: string;
  uid: string;
  startDate: string;
  endDate: string;
  type: LeaveType;
  reason: string;
  status: LeaveStatus;
  dayCount: number; // number of days (0.5 for half-day)
  // Legacy manager fields — kept for back-compat with old records, no longer
  // written by the current admin-direct approval flow.
  managerApprovedBy?: string;
  managerApprovedAt?: string;
  managerFeedback?: string;
  adminApprovedBy?: string; // uid of the admin who approved/rejected
  adminApprovedAt?: string;
  adminFeedback?: string;
  // Alternate-date counter-proposal from admin
  alternateStartDate?: string;
  alternateEndDate?: string;
  alternateNote?: string;
  alternateSuggestedBy?: string;
  alternateSuggestedAt?: string;
  alternateResponse?: 'Accepted' | 'Declined';
  alternateRespondedAt?: string;
  // Metadata
  createdAt: string;
  updatedAt: string;
}

/**
 * Per-employee leave quota, set by admin. Not everyone gets the same
 * allowance — depends on role/experience/etc. Falls back to org-default
 * quotas (see leaveService.ts DEFAULT_LEAVE_QUOTAS) when none is set.
 */
export interface LeaveQuota {
  uid: string;
  quotas: Record<LeaveType, number>;
  setBy: string;
  updatedAt: string;
}

// Salary Types
export interface Salary {
  id: string;
  uid: string;
  baseSalary: number;
  productivityPercentage?: number; // 5-100% for performance bonus (set by Manager)
  deductions?: { [key: string]: number };
  additions?: { [key: string]: number };
  netSalary?: number;
  month: number;
  year: number;
  productivityBonus?: number; // calculated: baseSalary * (productivityPercentage / 100)
  updatedAt: string;
  productivityUpdatedBy?: string; // uid of manager who set it
  productivityUpdatedAt?: string;
}

export interface Payslip {
  id: string;
  uid: string;
  month: number;
  year: number;
  baseSalary: number;
  deductions: { [key: string]: number };
  additions: { [key: string]: number };
  netSalary: number;
  pdfUrl?: string;
  generatedAt: string;
  generatedBy?: string;
  // Attendance-based breakdown, for transparency on how netSalary was derived
  attendanceBreakdown?: {
    scheduledDays: number;
    presentDays: number;
    lateDays: number; // excused ones already excluded
    absentDays: number; // excused ones already excluded
    halfDays: number;
    deductedDays: number; // absentDays + floor(lateDays/3) + halfDays*0.5
    dailyRate: number;
    attendanceDeduction: number;
  };
}

export interface SalaryIncrement {
  id: string;
  uid: string;
  percentage: number;
  previousBase: number;
  newBase: number;
  reason?: string;
  appliedBy: string; // admin uid
  appliedAt: string;
}

// ═══════════════════════════════════════════════════════════════════════
// PROFESSIONAL SALARY SLIP (Admin → Payroll → Generate Salary Slip)
// ═══════════════════════════════════════════════════════════════════════

export interface SalarySlipEarnings {
  basicSalary: number;
  houseRentAllowance: number;
  medicalAllowance: number;
  transportAllowance: number;
  bonus: number;
  overtime: number;
  otherAllowances: number;
}

export interface SalarySlipDeductions {
  tax: number;
  lateDeductions: number;
  leaveDeductions: number;
  advanceSalary: number;
  loan: number;
  providentFund: number;
  otherDeductions: number;
}

export interface SalarySlipAttendanceSummary {
  workingDays: number;
  present: number;
  absent: number;
  paidLeaves: number;
  unpaidLeaves: number;
  overtimeHours: number;
}

export type SalarySlipStatus = 'Draft' | 'Finalized';
export type PaymentStatus = 'Pending' | 'Paid' | 'Hold' | 'Cancelled';

export interface SalarySlip {
  id: string;
  invoiceNumber: string; // INV-2026-000001
  payrollSlipNumber: string; // PAY-000001
  version: number; // increments on regenerate; previous versions kept in salarySlipVersions

  employeeId: string; // human-readable Employee ID (e.g. ITC-000001)
  uid: string; // Firebase uid — used for all permission checks
  employeeName: string;
  department: string;
  designation: string;
  email: string;
  cellNumber: string;
  cnic: string;
  joiningDate: string;

  salaryMonth: number; // 1-12
  salaryYear: number;

  earnings: SalarySlipEarnings;
  deductions: SalarySlipDeductions;
  grossSalary: number; // sum of earnings
  totalDeductions: number; // sum of deductions
  netSalary: number; // grossSalary - totalDeductions

  attendanceSummary: SalarySlipAttendanceSummary;

  status: SalarySlipStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: string;
  paymentDate?: string;

  generatedBy: string; // admin uid
  generatedDate: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
  remarks?: string;

  // Verification — QR on the PDF links to a page that checks this token.
  // The signature image is only ever shown on that verification page, never
  // rendered into the distributable PDF/print itself.
  verificationToken: string;

  createdAt: string;
  updatedAt: string;
}

// Notification Types
export interface Notification {
  id: string;
  uid: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export type NotificationType =
  | 'LeaveApproved'
  | 'LeaveRejected'
  | 'TaskAssigned'
  | 'ChatMessage'
  | 'Announcement'
  | 'PayslipReady'
  | 'AttendanceAlert'
  | 'Other';

// Audit Log Types
export interface AuditLog {
  id: string;
  uid: string;
  action: AuditAction;
  details?: string;
  timestamp: string;
  ipAddress?: string;
}

export type AuditAction =
  | 'Login'
  | 'Logout'
  | 'RoleChanged'
  | 'SalaryChanged'
  | 'AttendanceEdited'
  | 'TaskAssigned'
  | 'TaskDeleted'
  | 'LeaveApplied'
  | 'LeaveApproved'
  | 'LeaveRejected'
  | 'LeaveCancelled'
  | 'LeaveAlternateProposed'
  | 'LeaveAlternateAccepted'
  | 'LeaveAlternateDeclined'
  | 'PermissionChanged';

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// Form Types
export interface LoginFormData {
  email: string;
  password: string;
}

export interface SignupFormData {
  email: string;
  password: string;
  confirmPassword: string;
  fullName: string;
  phone?: string;
}

// Dashboard Types
export interface DashboardStats {
  totalEmployees: number;
  presentToday: number;
  absentToday: number;
  activeProjects: number;
  pendingLeaves: number;
}

// ═══════════════════════════════════════════════════════════════════════
// LEAD MANAGEMENT — Admin tracks inbound leads across freelance platform
// accounts (Fiverr, Upwork, Guru) and marketing campaigns (SMM).
// ═══════════════════════════════════════════════════════════════════════

export type LeadSource = 'Fiverr' | 'Upwork' | 'Guru' | 'SMM' | 'Other';
export type LeadStatus = 'New' | 'Contacted' | 'FollowUp' | 'UnableToContact' | 'OrderPlaced' | 'Cancelled';

export interface Lead {
  id: string;
  leadNumber: string; // auto-generated, e.g. LEAD-0001
  source: LeadSource;
  accountName: string; // which specific platform account (admin runs multiple per platform)
  clientName: string;
  contactEmail?: string;
  contactPhone?: string;
  projectTitle: string;
  description?: string;
  estimatedValue?: number;
  currency: string; // e.g. 'USD'
  status: LeadStatus;
  followUpDate?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeadActivity {
  id: string;
  leadId: string;
  note: string;
  addedBy: string;
  addedAt: string;
}
