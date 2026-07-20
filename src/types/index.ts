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
  // Primary Administrator flag — only arsalanch336@gmail.com should have this
  isPrimaryAdmin?: boolean;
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

// ═══════════════════════════════════════════════════════════════════════
// ENHANCED ATTENDANCE SYSTEM — Enterprise HRMS Standards
// Supports: multiple sessions, flexible hours, shift-based, overnight shifts,
// configurable policies, audit logging, and advanced calculations
// ═══════════════════════════════════════════════════════════════════════

/** Attendance session within a single day — enables multiple check-in/out pairs */
export interface AttendanceSession {
  id: string; // e.g., "session-1", "session-2"
  checkInTime: string; // ISO timestamp
  checkOutTime?: string; // ISO timestamp
  durationMinutes?: number; // Calculated: checkout - checkin - breakDuration
  breaks: Break[];
}

export interface Break {
  id: string;
  startTime: string; // ISO timestamp
  endTime?: string; // ISO timestamp
  durationMinutes?: number; // Calculated: endTime - startTime
}

/**
 * Extended attendance record supporting:
 * - Multiple sessions per day
 * - Flexible working hours
 * - Shift-based calculations
 * - Overnight shifts
 * - Configurable policies
 */
export interface EnhancedAttendanceRecord {
  id: string; // uid_date
  uid: string;
  date: string; // YYYY-MM-DD

  // Sessions and breaks
  sessions: AttendanceSession[];

  // Calculated metrics
  totalWorkedMinutes: number; // Sum of all sessions minus breaks
  totalBreakMinutes: number; // Sum of all breaks

  // Status determination
  status: AttendanceStatus;
  statusReason?: string; // Why status was determined (e.g., "Late by 15 minutes", "Approved leave", "Overnight shift")

  // Shift information
  assignedShift?: EmployeeShiftAssignment;
  isOvernightShift: boolean; // shift crosses midnight
  shiftStartTime?: string; // HH:MM on this day
  shiftEndTime?: string; // HH:MM (could be next day if overnight)

  // Policy application
  appliedPolicy?: AttendancePolicy;
  gracePeriodApplied?: boolean;
  gracePeriodMinutes?: number;

  // Flexibility metrics
  requiredWorkingMinutes?: number; // From policy or shift
  isFlexibleHours?: boolean;

  // Overtime and early departure
  overtimeMinutes?: number; // Excess hours beyond required
  earlyDepartureMinutes?: number; // Left before end time

  // Holiday and leave handling
  isHoliday?: boolean;
  isWeekend?: boolean;
  appliedLeaveRecord?: {
    leaveId: string;
    leaveType: LeaveType;
    approvalStatus: LeaveStatus;
  };

  // Admin adjustments
  manualAdjustment?: {
    adjustedStatus: AttendanceStatus;
    adjustedReason: string;
    adjustedBy: string; // admin uid
    adjustedAt: string;
  };

  // Audit trail
  createdAt: string;
  updatedAt: string;
  editHistory?: AttendanceEditLog[];
}

/** Granular attendance status */
export type AttendanceStatus =
  | 'Present'           // Met all requirements
  | 'Late'              // Exceeded grace period
  | 'EarlyDeparture'    // Left before end time
  | 'HalfDay'           // Partial day attendance
  | 'Absent'            // No clock-in
  | 'Overtime'          // Worked beyond required hours
  | 'FlexibleMet'       // Flexible hours requirement met
  | 'FlexibleNotMet'    // Flexible hours requirement not met
  | 'Holiday'           // Assigned holiday
  | 'Weekend'           // Weekend (if worked, treat as overtime)
  | 'OnApprovedLeave'   // Covered by approved leave
  | 'MissingCheckIn'    // No check-in recorded
  | 'MissingCheckOut'   // No check-out recorded
  | 'MultipleSession';  // Multiple check-in/out sessions

/**
 * Configurable attendance policy
 * Allows different policies per employee or department
 */
export interface AttendancePolicy {
  id: string;
  name: string; // e.g., "Standard 9-5", "Flexible 8-hour", "Night Shift"
  policyType: 'Fixed' | 'Flexible' | 'Rotational' | 'Night';

  // Time requirements
  requiredWorkingHoursPerDay: number; // e.g., 8.0
  requiredWorkingHoursPerWeek: number; // e.g., 40.0
  maximumOvertimeHoursPerDay?: number; // e.g., 4.0
  maximumOvertimeHoursPerMonth?: number; // e.g., 40.0

  // Grace and flexibility
  gracePeriodMinutes: number; // e.g., 15 (not marked late within 15 mins)
  allowFlexibleStartTime: boolean;
  allowFlexibleEndTime: boolean;
  minimumSessionDuration: number; // e.g., 30 minutes per session

  // Breaks
  autoBreakDeduction: boolean; // Auto-deduct lunch break
  autoBreakDurationMinutes?: number; // e.g., 60
  allowMultipleBreaks: boolean;
  maxBreakDurationMinutes?: number; // e.g., 90

  // Sessions
  allowMultipleSessions: boolean;
  maxSessionsPerDay?: number; // e.g., 3
  minTimeBetweenSessions?: number; // in minutes, e.g., 15

  // Check-out handling
  autoCheckOutAfterMinutes?: number; // Auto check-out if not done (e.g., 12 hours)
  autoCheckOutNotification?: boolean;

  // Overtime
  overtimeThresholdMinutes: number; // e.g., 480 (8 hours * 60)
  overtimeCompensation: 'Pay' | 'COFF' | 'None'; // Compensatory Off or overtime pay

  // Weekend/Holiday handling
  weekendAsRegularDay: boolean; // Treat weekend work as regular
  holidayRequiresApproval: boolean;

  applicableRoles?: UserRole[];
  applicableDepartments?: string[];

  createdAt: string;
  updatedAt: string;
}

export interface AttendanceEditLog {
  editedAt: string;
  editedBy: string;
  previousStatus: AttendanceStatus;
  newStatus: AttendanceStatus;
  reason?: string;
}

/** Attendance summary for period (day, week, month) */
export interface AttendanceSummary {
  period: 'day' | 'week' | 'month';
  startDate: string;
  endDate: string;

  totalWorkingDays: number;
  totalWorkedMinutes: number;
  averageWorkingHoursPerDay: number;

  presentCount: number;
  lateCount: number;
  earlyDepartureCount: number;
  halfDayCount: number;
  absentCount: number;
  overtimeCount: number;

  totalOvertimeMinutes: number;
  totalEarlyDepartureMinutes: number;
  totalLeaveMinutes: number;

  attendancePercentage: number; // 0-100
  onTimePercentage: number; // 0-100

  holidays: number;
  weekends: number;
  approvedLeaves: number;
}

/** Employee time tracking view */
export interface EmployeeTimeTrackingView {
  date: string;
  status: AttendanceStatus;

  currentSessionActive: boolean;
  currentSessionStartTime?: string;
  currentSessionElapsedMinutes?: number;

  totalWorkedMinutes: number;
  remainingMinutes?: number; // Hours still needed for the day

  sessions: {
    index: number;
    startTime: string;
    endTime?: string;
    workedMinutes: number;
  }[];

  breaks: {
    startTime: string;
    endTime?: string;
    durationMinutes?: number;
  }[];

  shift: {
    type: ShiftType;
    startTime: string;
    endTime: string;
    requiredHours: number;
  };
}

// ═══════════════════════════════════════════════════════════════════════
// PAYROLL MANAGEMENT — Enterprise HRMS Payroll System
// Primary Administrator Exclusive: arsalanch336@gmail.com
// ═══════════════════════════════════════════════════════════════════════

/** Salary history record with effective dates and audit trail */
export interface SalaryRecord {
  id: string; // salary_history_uid_timestamp
  uid: string;
  baseSalary: number;
  effectiveDate: string; // Date this salary becomes effective
  previousBaseSalary?: number;
  reason?: string; // Why salary was changed
  changedBy: string; // UID of primary admin who made change
  changedAt: string; // ISO timestamp
}

/** Payroll period tracking */
export type PayrollPeriodStatus = 'Draft' | 'Generated' | 'Approved' | 'Published' | 'Locked' | 'Paid';

export interface PayrollPeriod {
  id: string; // payroll_YYYY_MM
  year: number;
  month: number;
  status: PayrollPeriodStatus;
  startDate: string;
  endDate: string;
  generatedAt?: string;
  generatedBy?: string; // Primary admin UID
  approvedAt?: string;
  approvedBy?: string;
  publishedAt?: string;
  lockedAt?: string;
  paidAt?: string;
  totalEmployees: number;
  totalPayroll: number;
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

/** Individual payroll record for employee in a period */
export interface EmployeePayroll {
  id: string; // payroll_uid_YYYY_MM
  uid: string;
  payrollPeriod: string; // Reference to PayrollPeriod.id
  year: number;
  month: number;

  // Salary components
  baseSalary: number;
  allowances: Record<string, number>; // e.g., { housing: 5000, transport: 2000 }
  bonuses: Record<string, number>; // e.g., { performance: 10000 }
  overtime: number; // Overtime pay

  // Deductions
  standardDeductions: Record<string, number>; // e.g., { tax: 3000, insurance: 500 }
  lateDeduction: number; // Based on late marks
  leaveDeduction: number; // Based on approved/unapproved leave
  otherDeductions: Record<string, number>;

  // Calculated fields
  grossSalary: number; // Base + allowances + bonuses + overtime
  totalDeductions: number;
  netSalary: number;

  // Attendance breakdown
  attendanceData?: {
    scheduledDays: number;
    presentDays: number;
    lateDays: number;
    absentDays: number;
    leaveApproved: number;
    leaveUnapproved: number;
    dailyRate: number;
  };

  // Status tracking
  status: 'Draft' | 'Finalized' | 'Locked' | 'Paid';
  finalizedAt?: string;
  lockedAt?: string;
  paidAt?: string;

  // Audit trail
  generatedBy: string; // Primary admin UID
  generatedAt: string;
  version: number; // For regeneration tracking
  previousVersion?: string; // Reference to previous version if regenerated
  regeneratedReason?: string;
}

/** Payroll dashboard statistics for primary admin */
export interface PayrollDashboardStats {
  totalEmployees: number;
  totalActivePayroll: number;
  currentPayrollMonth: string; // "2026-07"

  // Period statistics
  pendingPayroll: number; // Draft status count
  generatedPayroll: number; // Generated + Approved + Published
  paidPayroll: number; // Paid status count

  // Financial
  payrollThisMonth: number; // Net salary sum for current month
  totalMonthlySalaryLiability: number; // Base salary sum
  upcomingPayrollDate?: string;

  // Breakdown by role
  byRole: Record<UserRole, { count: number; totalSalary: number }>;

  // Recent activity
  lastPayrollDate?: string;
  lastPayrollGeneratedBy?: string;
  nextPayrollDate?: string;
}

/** Payroll audit log entry */
export interface PayrollAuditLog {
  id: string;
  timestamp: string;
  action: PayrollAuditAction;
  actorUid: string; // Primary admin UID
  affectedUid?: string; // Employee UID if employee-specific
  payrollPeriod?: string;
  details?: Record<string, any>;
  changesBefore?: Record<string, any>;
  changesAfter?: Record<string, any>;
}

export type PayrollAuditAction =
  | 'SalarySet'
  | 'SalaryUpdated'
  | 'SalaryHistory'
  | 'PayrollGenerated'
  | 'PayrollApproved'
  | 'PayrollPublished'
  | 'PayrollLocked'
  | 'PayrollUnlocked'
  | 'PayrollRegenerated'
  | 'PayrollCancelled'
  | 'SalarySlipGenerated'
  | 'SalarySlipDownloaded'
  | 'PayrollSettlement';

// ═══════════════════════════════════════════════════════════════════════
// CONTRACT MANAGEMENT — Digital Signature & Approval Workflow
// 3-Step Signing: Employee → Manager/TeamLead → Admin Approval
// ═══════════════════════════════════════════════════════════════════════

export type ContractType = 'Employee' | 'Vendor' | 'Client' | 'Service';
export type ContractStatus =
  | 'Draft'
  | 'PendingEmployeeSignature'
  | 'EmployeeSigned'
  | 'PendingManagerSignature'
  | 'ManagerSigned'
  | 'PendingAdminApproval'
  | 'Approved'
  | 'Rejected'
  | 'Active'
  | 'Expired'
  | 'Renewed'
  | 'Terminated';

export type TermCategory = 'Payment' | 'Duration' | 'Termination' | 'Liability' | 'Confidentiality' | 'Other';
export type SignatureStatus = 'Pending' | 'Signed' | 'Rejected';

export interface Signature {
  id: string;
  contractId: string;
  userId: string;
  userName: string;
  userRole: 'Employee' | 'Manager' | 'TeamLead' | 'Admin';
  userEmail: string;
  signedAt: string;
  status: SignatureStatus;
  signatureData?: string;
  ipAddress?: string;
  userAgent?: string;
  notes?: string;
}

export interface ContractSignatureStatus {
  employeeSignatureRequired: boolean;
  employeeSigned: boolean;
  employeeSignedAt?: string;
  managerSignatureRequired: boolean;
  managerSigned: boolean;
  managerSignedAt?: string;
  adminApprovalRequired: boolean;
  adminApproved: boolean;
  adminApprovedAt?: string;
}

export interface ContractAuditLog {
  id: string;
  action: 'Created' | 'Viewed' | 'Signed' | 'Rejected' | 'Approved' | 'Modified';
  actor: {
    uid: string;
    name: string;
    email: string;
    role: string;
  };
  timestamp: string;
  details?: string;
  ipAddress?: string;
}

export interface Contract {
  id: string;
  contractType: ContractType;
  title: string;
  description?: string;
  content: string;
  contentVersion: number;
  relatedEntity: {
    type: 'employee' | 'vendor' | 'client';
    id: string;
    name: string;
    email?: string;
  };
  startDate: string;
  endDate: string;
  status: ContractStatus;
  signatures: {
    employee?: Signature;
    manager?: Signature;
    admin?: Signature;
  };
  signatureStatus: ContractSignatureStatus;
  value?: number;
  currency?: string;
  keyTerms: string[];
  renewalTerms?: {
    autoRenew: boolean;
    renewalPeriod?: number;
    renewalNotice?: number;
  };
  documents: string[];
  signedPDF?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
  notes?: string;
  department?: string;
  auditLog: ContractAuditLog[];
}

export interface SignatureRequest {
  id: string;
  contractId: string;
  contractTitle: string;
  requesterUid: string;
  requesterName: string;
  signerUid: string;
  signerName: string;
  signerEmail: string;
  signerRole: 'Employee' | 'Manager' | 'TeamLead' | 'Admin';
  status: 'Pending' | 'Signed' | 'Rejected' | 'Expired';
  createdAt: string;
  dueDate: string;
  signedAt?: string;
  rejectionReason?: string;
  reminders: {
    sent: number;
    lastSentAt?: string;
  };
}

export interface ContractNotification {
  id: string;
  contractId: string;
  userId: string;
  type: 'SignatureRequired' | 'SignatureReceived' | 'SignatureRejected' | 'ApprovalRequired' | 'ApprovalCompleted' | 'ContractActive';
  title: string;
  message: string;
  status: 'Unread' | 'Read';
  createdAt: string;
  readAt?: string;
  actionLink?: string;
}
