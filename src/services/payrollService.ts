import { db } from '@/firebase/config';
import { collection, doc, setDoc, getDocs, query, where, getDoc } from 'firebase/firestore';
import { Salary, Payslip, User, SalaryIncrement } from '@/types';
import { getMonthlyAttendance } from '@/services/attendanceService';

/**
 * Check if caller has permission to access salary data
 * Admin: full access
 * Employee: can only view own salary
 * Manager/Team Lead: no access to salary amounts (unless explicitly permitted)
 */
const checkSalaryPermission = async (
  callerUid: string,
  targetUid: string,
  accessType: 'read' | 'write'
): Promise<boolean> => {
  // Fetch caller's user data to check role
  const callerDoc = await getDoc(doc(db, 'users', callerUid));
  if (!callerDoc.exists()) return false;

  const callerData = callerDoc.data() as User;
  const callerRole = callerData.role;

  // Admin has full access
  if (callerRole === 'Admin') return true;

  // Employee can only access their own salary
  if (callerRole === 'Employee') {
    if (accessType === 'read') {
      return callerUid === targetUid;
    }
    if (accessType === 'write') {
      return false; // Employees cannot modify salary
    }
  }

  // Manager/Team Lead: no direct access to salary amounts
  // (would need explicit permissions in user.permissions)
  if (callerRole === 'Manager' || callerRole === 'Team Lead') {
    return false; // Blocked by default
  }

  return false;
};

/**
 * Set or update an employee's salary. Admin only.
 * @param callerUid - The UID of the user making this request (must be Admin)
 * @param uid - The UID of the employee to set salary for
 */
export const setSalary = async (
  callerUid: string,
  uid: string,
  baseSalary: number,
  deductions?: Record<string, number>,
  additions?: Record<string, number>
): Promise<Salary> => {
  // Permission check - only admin can set salaries
  const hasPermission = await checkSalaryPermission(callerUid, uid, 'write');
  if (!hasPermission) {
    throw new Error('Permission denied: Only admins can set salary');
  }
  const now = new Date().toISOString();
  const id = `salary_${uid}`;

  const netSalary = baseSalary + Object.values(additions || {}).reduce((a, b) => a + b, 0) - Object.values(deductions || {}).reduce((a, b) => a + b, 0);

  const salary: Salary = {
    id,
    uid,
    baseSalary,
    deductions: deductions || {},
    additions: additions || {},
    netSalary: Math.max(netSalary, 0),
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    updatedAt: now,
  };

  await setDoc(doc(db, 'salaries', id), salary);
  return salary;
};

/**
 * Apply a percentage increment to an employee's current base salary.
 * Admin only. Records the change in `salaryIncrements` for history.
 */
export const applyIncrement = async (
  callerUid: string,
  uid: string,
  percentage: number,
  reason?: string
): Promise<{ salary: Salary; increment: SalaryIncrement }> => {
  const hasPermission = await checkSalaryPermission(callerUid, uid, 'write');
  if (!hasPermission) {
    throw new Error('Permission denied: Only admins can apply increments');
  }
  if (percentage <= 0) {
    throw new Error('Increment percentage must be positive');
  }

  const existingSnap = await getDocs(query(collection(db, 'salaries'), where('uid', '==', uid)));
  const existing = existingSnap.docs.length > 0 ? (existingSnap.docs[0].data() as Salary) : null;
  const previousBase = existing?.baseSalary ?? 0;
  if (previousBase <= 0) {
    throw new Error('Set a base salary before applying an increment');
  }

  const newBase = Math.round(previousBase * (1 + percentage / 100));
  const now = new Date().toISOString();
  const additions = existing?.additions || {};
  const deductions = existing?.deductions || {};
  const netSalary = Math.max(
    newBase + Object.values(additions).reduce((a, b) => a + b, 0) - Object.values(deductions).reduce((a, b) => a + b, 0),
    0
  );

  const salary: Salary = {
    ...(existing as Salary),
    id: `salary_${uid}`,
    uid,
    baseSalary: newBase,
    netSalary,
    updatedAt: now,
  };
  await setDoc(doc(db, 'salaries', `salary_${uid}`), salary);

  const incrementId = `increment_${uid}_${Date.now()}`;
  const increment: SalaryIncrement = {
    id: incrementId,
    uid,
    percentage,
    previousBase,
    newBase,
    reason: reason || '',
    appliedBy: callerUid,
    appliedAt: now,
  };
  await setDoc(doc(db, 'salaryIncrements', incrementId), increment);

  return { salary, increment };
};

/** Increment history for an employee, most recent first. */
export const getSalaryIncrements = async (callerUid: string, uid: string): Promise<SalaryIncrement[]> => {
  const hasPermission = await checkSalaryPermission(callerUid, uid, 'read');
  if (!hasPermission) {
    throw new Error('Permission denied: Cannot access this employee salary history');
  }
  const snapshot = await getDocs(query(collection(db, 'salaryIncrements'), where('uid', '==', uid)));
  return snapshot.docs
    .map((d) => d.data() as SalaryIncrement)
    .sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime());
};

/**
 * Get employee's current salary structure.
 * Enforces permission checks: only owner or admin can view
 * @param callerUid - The UID of the user making this request
 * @param uid - The UID of the employee to fetch salary for
 */
export const getEmployeeSalary = async (callerUid: string, uid: string): Promise<Salary | null> => {
  // Permission check
  const hasPermission = await checkSalaryPermission(callerUid, uid, 'read');
  if (!hasPermission) {
    throw new Error('Permission denied: Cannot access this employee salary');
  }

  const snapshot = await getDocs(query(collection(db, 'salaries'), where('uid', '==', uid)));
  const docs = snapshot.docs.map((d) => d.data() as Salary);
  return docs.length > 0 ? docs[0] : null;
};

const LATE_MARKS_PER_DEDUCTED_DAY = 3;

export interface MonthlySalaryCalculation {
  baseSalary: number;
  additions: Record<string, number>;
  deductions: Record<string, number>;
  scheduledDays: number;
  presentDays: number;
  lateDays: number;
  absentDays: number;
  halfDays: number;
  deductedDays: number;
  dailyRate: number;
  attendanceDeduction: number;
  netSalary: number;
}

/**
 * Preview (read-only, no writes) the salary calculation for an employee for
 * a given month, based on their assigned shift's working days and actual
 * attendance. Excused Late/Absent records don't count against them.
 *
 * Late-mark policy: every 3 non-excused Late marks deduct one day's pay.
 * Daily rate = base salary / employee's scheduled working days that month.
 *
 * Permission: Employees can view their own salary calculation; Admins can view any.
 */
export const calculateMonthlySalary = async (
  callerUid: string,
  uid: string,
  month: number,
  year: number
): Promise<MonthlySalaryCalculation> => {
  const hasPermission = await checkSalaryPermission(callerUid, uid, 'read');
  if (!hasPermission) {
    throw new Error('Permission denied: Cannot access this employee salary calculation');
  }
  return calculateMonthlySalaryCore(uid, month, year);
};

/**
 * Same calculation, no permission check — for internal use by other admin
 * flows (e.g. salarySlipService's bulk generation) that have already gated
 * access at their own entry point. Do not export this to UI code directly.
 */
export const calculateMonthlySalaryCore = async (
  uid: string,
  month: number,
  year: number
): Promise<MonthlySalaryCalculation> => {
  const userDoc = await getDoc(doc(db, 'users', uid));
  if (!userDoc.exists()) {
    throw new Error('Employee not found');
  }
  const shift = (userDoc.data() as User).shiftAssignment;
  if (!shift || !shift.workingDays || shift.workingDays.length === 0) {
    throw new Error('Assign a shift schedule for this employee before generating payroll');
  }

  const salarySnap = await getDocs(query(collection(db, 'salaries'), where('uid', '==', uid)));
  const salary = salarySnap.docs.length > 0 ? (salarySnap.docs[0].data() as Salary) : null;
  const baseSalary = salary?.baseSalary || 0;
  if (baseSalary <= 0) {
    throw new Error('Set a base salary for this employee before generating payroll');
  }
  const additions = salary?.additions || {};
  const deductions = salary?.deductions || {};

  // Cap at "today" if this is the current month — future days aren't absences yet.
  const daysInMonth = new Date(year, month, 0).getDate();
  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() + 1 === month;
  const lastDayToCount = isCurrentMonth ? today.getDate() : daysInMonth;

  const scheduledDates: string[] = [];
  for (let d = 1; d <= lastDayToCount; d++) {
    const dateObj = new Date(year, month - 1, d);
    if (shift.workingDays.includes(dateObj.getDay())) {
      scheduledDates.push(dateObj.toISOString().split('T')[0]);
    }
  }
  const scheduledDays = scheduledDates.length;

  const records = await getMonthlyAttendance(uid, year, month);
  const recordsByDate = new Map(records.map((r) => [r.date, r]));

  let presentDays = 0;
  let lateDays = 0;
  let absentDays = 0;
  let halfDays = 0;

  for (const date of scheduledDates) {
    const record = recordsByDate.get(date);
    if (!record) {
      absentDays++;
    } else if (record.excused) {
      presentDays++;
    } else if (record.status === 'Present') {
      presentDays++;
    } else if (record.status === 'Late') {
      lateDays++;
    } else if (record.status === 'Half Day') {
      halfDays++;
    } else if (record.status === 'Absent') {
      absentDays++;
    }
  }

  const lateDeductedDays = Math.floor(lateDays / LATE_MARKS_PER_DEDUCTED_DAY);
  const deductedDays = absentDays + halfDays * 0.5 + lateDeductedDays;
  const dailyRate = scheduledDays > 0 ? baseSalary / scheduledDays : 0;
  const attendanceDeduction = Math.round(deductedDays * dailyRate);

  const additionsTotal = Object.values(additions).reduce((a, b) => a + b, 0);
  const deductionsTotal = Object.values(deductions).reduce((a, b) => a + b, 0);
  const netSalary = Math.max(baseSalary + additionsTotal - deductionsTotal - attendanceDeduction, 0);

  return {
    baseSalary,
    additions,
    deductions,
    scheduledDays,
    presentDays,
    lateDays,
    absentDays,
    halfDays,
    deductedDays,
    dailyRate: Math.round(dailyRate),
    attendanceDeduction,
    netSalary,
  };
};

/**
 * Generate a payslip for an employee (for a given month/year).
 * Admin only - called monthly by admin or automated system
 * @param callerUid - The UID of the user making this request (must be Admin)
 */
export const generatePayslip = async (
  callerUid: string,
  uid: string,
  month: number,
  year: number,
  baseSalary: number,
  deductions: Record<string, number>,
  additions: Record<string, number>,
  attendanceBreakdown?: MonthlySalaryCalculation
): Promise<Payslip> => {
  // Permission check - only admin can generate payslips
  const hasPermission = await checkSalaryPermission(callerUid, uid, 'write');
  if (!hasPermission) {
    throw new Error('Permission denied: Only admins can generate payslips');
  }
  const now = new Date().toISOString();
  const id = `payslip_${uid}_${year}${String(month).padStart(2, '0')}`;

  const netSalary = attendanceBreakdown
    ? attendanceBreakdown.netSalary
    : baseSalary + Object.values(additions).reduce((a, b) => a + b, 0) - Object.values(deductions).reduce((a, b) => a + b, 0);

  const payslip: Payslip = {
    id,
    uid,
    month,
    year,
    baseSalary,
    deductions,
    additions,
    netSalary: Math.max(netSalary, 0),
    generatedAt: now,
    generatedBy: callerUid,
    ...(attendanceBreakdown && {
      attendanceBreakdown: {
        scheduledDays: attendanceBreakdown.scheduledDays,
        presentDays: attendanceBreakdown.presentDays,
        lateDays: attendanceBreakdown.lateDays,
        absentDays: attendanceBreakdown.absentDays,
        halfDays: attendanceBreakdown.halfDays,
        deductedDays: attendanceBreakdown.deductedDays,
        dailyRate: attendanceBreakdown.dailyRate,
        attendanceDeduction: attendanceBreakdown.attendanceDeduction,
      },
    }),
  };

  await setDoc(doc(db, 'payslips', id), payslip);
  return payslip;
};

/**
 * Get payslips for an employee.
 * Enforces permission checks: only owner or admin can view
 * @param callerUid - The UID of the user making this request
 * @param uid - The UID of the employee to fetch payslips for
 */
export const getEmployeePayslips = async (callerUid: string, uid: string): Promise<Payslip[]> => {
  // Permission check
  const hasPermission = await checkSalaryPermission(callerUid, uid, 'read');
  if (!hasPermission) {
    throw new Error('Permission denied: Cannot access this employee payslips');
  }

  const snapshot = await getDocs(query(collection(db, 'payslips'), where('uid', '==', uid)));
  return snapshot.docs
    .map((d) => d.data() as Payslip)
    .sort((a, b) => {
      if (a.year !== b.year) return b.year - a.year;
      return b.month - a.month;
    });
};

/**
 * Get summary of employee salaries (admin view only).
 * @param callerUid - The UID of the user making this request (must be Admin)
 */
export const getAllEmployeeSalaries = async (callerUid: string): Promise<Salary[]> => {
  // Fetch caller's user data to check role
  const callerDoc = await getDoc(doc(db, 'users', callerUid));
  if (!callerDoc.exists()) {
    throw new Error('User not found');
  }

  const callerData = callerDoc.data() as User;

  // Only admin can view all salaries
  if (callerData.role !== 'Admin') {
    throw new Error('Permission denied: Only admins can view all salaries');
  }

  const snapshot = await getDocs(collection(db, 'salaries'));
  return snapshot.docs.map((d) => d.data() as Salary);
};
