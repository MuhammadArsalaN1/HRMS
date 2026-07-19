import { db } from '@/firebase/config';
import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  query,
  where,
  updateDoc,
  addDoc,
  orderBy,
  limit,
} from 'firebase/firestore';
import {
  SalaryRecord,
  PayrollPeriod,
  EmployeePayroll,
  PayrollDashboardStats,
  PayrollAuditLog,
  User,
  UserRole,
} from '@/types';
import { logAction } from '@/services/auditService';
import { MAIN_ADMIN_EMAIL } from '@/constants/config';

const PRIMARY_ADMIN_EMAIL = MAIN_ADMIN_EMAIL;

// ═══════════════════════════════════════════════════════════════════════
// PRIMARY ADMIN VERIFICATION
// ═══════════════════════════════════════════════════════════════════════

/**
 * Verify that the calling user is the Primary Administrator.
 * Only arsalanch336@gmail.com has exclusive payroll management rights.
 */
const verifyPrimaryAdmin = async (callerUid: string): Promise<void> => {
  const userDoc = await getDoc(doc(db, 'users', callerUid));
  if (!userDoc.exists()) {
    throw new Error('User not found');
  }

  const user = userDoc.data() as User;
  if (user.email?.toLowerCase() !== PRIMARY_ADMIN_EMAIL.toLowerCase()) {
    throw new Error(
      `Access denied: Only the Primary Administrator (${PRIMARY_ADMIN_EMAIL}) can perform payroll operations`
    );
  }
};

// ═══════════════════════════════════════════════════════════════════════
// SALARY MANAGEMENT — Base Salary with History
// ═══════════════════════════════════════════════════════════════════════

/**
 * Set or update an employee's base salary with history tracking.
 * Primary Admin only. Creates audit log entry automatically.
 */
export const setEmployeeBaseSalary = async (
  callerUid: string,
  targetUid: string,
  baseSalary: number,
  effectiveDate: string,
  reason: string
): Promise<SalaryRecord> => {
  await verifyPrimaryAdmin(callerUid);

  if (baseSalary <= 0) {
    throw new Error('Base salary must be greater than zero');
  }

  const now = new Date().toISOString();
  const id = `salary_history_${targetUid}_${Date.now()}`;

  // Get previous salary for audit trail
  const previousRecords = await getDocs(
    query(
      collection(db, 'salaryHistory'),
      where('uid', '==', targetUid),
      orderBy('changedAt', 'desc'),
      limit(1)
    )
  );

  const previousBaseSalary = previousRecords.docs[0]?.data()?.baseSalary || null;

  const record: SalaryRecord = {
    id,
    uid: targetUid,
    baseSalary,
    effectiveDate,
    previousBaseSalary: previousBaseSalary || undefined,
    reason,
    changedBy: callerUid,
    changedAt: now,
  };

  // Write salary history
  await setDoc(doc(db, 'salaryHistory', id), record);

  // Create audit log
  await addDoc(collection(db, 'payrollAuditLogs'), {
    timestamp: now,
    action: 'SalarySet',
    actorUid: callerUid,
    affectedUid: targetUid,
    details: {
      baseSalary,
      effectiveDate,
      reason,
      previousBaseSalary,
    },
  });

  // Log to general audit service
  await logAction(callerUid, 'SalaryChanged', `Set ${targetUid} base salary to ${baseSalary}`);

  return record;
};

/**
 * Get employee's complete salary history, most recent first.
 */
export const getEmployeeSalaryHistory = async (
  callerUid: string,
  targetUid: string
): Promise<SalaryRecord[]> => {
  await verifyPrimaryAdmin(callerUid);

  const snapshot = await getDocs(
    query(
      collection(db, 'salaryHistory'),
      where('uid', '==', targetUid),
      orderBy('changedAt', 'desc')
    )
  );

  return snapshot.docs.map((d) => d.data() as SalaryRecord);
};

/**
 * Get current base salary for employee.
 * Returns the most recent effective salary record.
 */
export const getCurrentEmployeeBaseSalary = async (
  callerUid: string,
  targetUid: string
): Promise<number> => {
  await verifyPrimaryAdmin(callerUid);

  const snapshot = await getDocs(
    query(
      collection(db, 'salaryHistory'),
      where('uid', '==', targetUid),
      orderBy('changedAt', 'desc'),
      limit(1)
    )
  );

  if (snapshot.empty) {
    throw new Error(`No salary record found for employee ${targetUid}`);
  }

  return snapshot.docs[0].data().baseSalary;
};

// ═══════════════════════════════════════════════════════════════════════
// PAYROLL PERIOD MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════

/**
 * Create or get payroll period for given month/year.
 * Primary Admin only.
 */
export const createPayrollPeriod = async (
  callerUid: string,
  year: number,
  month: number
): Promise<PayrollPeriod> => {
  await verifyPrimaryAdmin(callerUid);

  const periodId = `payroll_${year}_${String(month).padStart(2, '0')}`;
  const existing = await getDoc(doc(db, 'payrollPeriods', periodId));

  if (existing.exists()) {
    return existing.data() as PayrollPeriod;
  }

  const startDate = new Date(year, month - 1, 1).toISOString().split('T')[0];
  const endDate = new Date(year, month, 0).toISOString().split('T')[0];
  const now = new Date().toISOString();

  const period: PayrollPeriod = {
    id: periodId,
    year,
    month,
    status: 'Draft',
    startDate,
    endDate,
    totalEmployees: 0,
    totalPayroll: 0,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(db, 'payrollPeriods', periodId), period);
  return period;
};

/**
 * Get payroll period by ID.
 */
export const getPayrollPeriod = async (
  callerUid: string,
  periodId: string
): Promise<PayrollPeriod | null> => {
  await verifyPrimaryAdmin(callerUid);

  const doc_ = await getDoc(doc(db, 'payrollPeriods', periodId));
  return doc_.exists() ? (doc_.data() as PayrollPeriod) : null;
};

/**
 * Update payroll period status.
 * Primary Admin only.
 */
export const updatePayrollPeriodStatus = async (
  callerUid: string,
  periodId: string,
  status: PayrollPeriod['status']
): Promise<void> => {
  await verifyPrimaryAdmin(callerUid);

  const now = new Date().toISOString();
  const updateData: Record<string, any> = {
    status,
    updatedAt: now,
  };

  if (status === 'Generated') {
    updateData.generatedAt = now;
    updateData.generatedBy = callerUid;
  } else if (status === 'Approved') {
    updateData.approvedAt = now;
    updateData.approvedBy = callerUid;
  } else if (status === 'Published') {
    updateData.publishedAt = now;
  } else if (status === 'Locked') {
    updateData.lockedAt = now;
  } else if (status === 'Paid') {
    updateData.paidAt = now;
  }

  await updateDoc(doc(db, 'payrollPeriods', periodId), updateData);

  // Audit log
  await addDoc(collection(db, 'payrollAuditLogs'), {
    timestamp: now,
    action: 'PayrollStatusChanged',
    actorUid: callerUid,
    payrollPeriod: periodId,
    details: { newStatus: status },
  });
};

// ═══════════════════════════════════════════════════════════════════════
// PAYROLL GENERATION
// ═══════════════════════════════════════════════════════════════════════

/**
 * Generate payroll record for an employee for given period.
 * Prevents duplicate generation unless explicitly regenerating.
 */
export const generateEmployeePayroll = async (
  callerUid: string,
  targetUid: string,
  year: number,
  month: number,
  payrollData: {
    baseSalary: number;
    allowances: Record<string, number>;
    bonuses: Record<string, number>;
    overtime: number;
    standardDeductions: Record<string, number>;
    lateDeduction: number;
    leaveDeduction: number;
    otherDeductions?: Record<string, number>;
    attendanceData?: Record<string, any>;
  }
): Promise<EmployeePayroll> => {
  await verifyPrimaryAdmin(callerUid);

  const periodId = `payroll_${year}_${String(month).padStart(2, '0')}`;
  const payrollId = `payroll_${targetUid}_${year}${String(month).padStart(2, '0')}`;

  // Check for existing payroll (prevent duplicate generation)
  const existing = await getDoc(doc(db, 'employeePayroll', payrollId));
  if (existing.exists()) {
    const existingData = existing.data() as EmployeePayroll;
    if (existingData.status !== 'Draft') {
      throw new Error(
        `Payroll for this employee and period already exists in ${existingData.status} status. Use regeneration workflow to update.`
      );
    }
  }

  const now = new Date().toISOString();
  const otherDeductions = payrollData.otherDeductions || {};

  // Calculate totals
  const allowancesTotal = Object.values(payrollData.allowances).reduce((a, b) => a + b, 0);
  const bonusesTotal = Object.values(payrollData.bonuses).reduce((a, b) => a + b, 0);
  const grossSalary =
    payrollData.baseSalary + allowancesTotal + bonusesTotal + payrollData.overtime;

  const deductionsTotal =
    Object.values(payrollData.standardDeductions).reduce((a, b) => a + b, 0) +
    payrollData.lateDeduction +
    payrollData.leaveDeduction +
    Object.values(otherDeductions).reduce((a, b) => a + b, 0);

  const netSalary = Math.max(grossSalary - deductionsTotal, 0);

  const payroll: EmployeePayroll = {
    id: payrollId,
    uid: targetUid,
    payrollPeriod: periodId,
    year,
    month,
    baseSalary: payrollData.baseSalary,
    allowances: payrollData.allowances,
    bonuses: payrollData.bonuses,
    overtime: payrollData.overtime,
    standardDeductions: payrollData.standardDeductions,
    lateDeduction: payrollData.lateDeduction,
    leaveDeduction: payrollData.leaveDeduction,
    otherDeductions,
    grossSalary,
    totalDeductions: deductionsTotal,
    netSalary,
    attendanceData: payrollData.attendanceData as any,
    status: 'Draft',
    generatedBy: callerUid,
    generatedAt: now,
    version: 1,
  };

  await setDoc(doc(db, 'employeePayroll', payrollId), payroll);

  // Audit log
  await addDoc(collection(db, 'payrollAuditLogs'), {
    timestamp: now,
    action: 'PayrollGenerated',
    actorUid: callerUid,
    affectedUid: targetUid,
    payrollPeriod: periodId,
    details: {
      baseSalary: payrollData.baseSalary,
      grossSalary,
      netSalary,
    },
  });

  return payroll;
};

/**
 * Get employee payroll for specific period.
 */
export const getEmployeePayroll = async (
  callerUid: string,
  targetUid: string,
  year: number,
  month: number
): Promise<EmployeePayroll | null> => {
  await verifyPrimaryAdmin(callerUid);

  const payrollId = `payroll_${targetUid}_${year}${String(month).padStart(2, '0')}`;
  const doc_ = await getDoc(doc(db, 'employeePayroll', payrollId));
  return doc_.exists() ? (doc_.data() as EmployeePayroll) : null;
};

/**
 * Get all payroll records for a period.
 */
export const getPayrollForPeriod = async (
  callerUid: string,
  year: number,
  month: number
): Promise<EmployeePayroll[]> => {
  await verifyPrimaryAdmin(callerUid);

  const periodId = `payroll_${year}_${String(month).padStart(2, '0')}`;
  const snapshot = await getDocs(
    query(collection(db, 'employeePayroll'), where('payrollPeriod', '==', periodId))
  );

  return snapshot.docs.map((d) => d.data() as EmployeePayroll);
};

// ═══════════════════════════════════════════════════════════════════════
// PAYROLL DASHBOARD STATISTICS
// ═══════════════════════════════════════════════════════════════════════

/**
 * Get comprehensive payroll dashboard statistics for Primary Admin.
 */
export const getPayrollDashboardStats = async (
  callerUid: string
): Promise<PayrollDashboardStats> => {
  await verifyPrimaryAdmin(callerUid);

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const currentPeriodId = `payroll_${currentYear}_${String(currentMonth).padStart(2, '0')}`;

  // Get all users
  const usersSnapshot = await getDocs(
    query(collection(db, 'users'), where('status', '==', 'Active'))
  );
  const totalEmployees = usersSnapshot.size;

  // Get salary records
  const salariesSnapshot = await getDocs(collection(db, 'salaryHistory'));
  const salaries = salariesSnapshot.docs.map((d) => d.data() as SalaryRecord);

  // Get total salary liability
  const uniqueEmployees = new Set(salaries.map((s) => s.uid));
  const latestSalaries = Array.from(uniqueEmployees).map((uid) => {
    const salaryRecords = salaries.filter((s) => s.uid === uid).sort((a, b) =>
      new Date(b.changedAt).getTime() - new Date(a.changedAt).getTime()
    );
    return salaryRecords[0]?.baseSalary || 0;
  });
  const totalMonthlySalaryLiability = latestSalaries.reduce((a, b) => a + b, 0);

  // Get payroll records for current period
  const payrollSnapshot = await getDocs(
    query(collection(db, 'employeePayroll'), where('payrollPeriod', '==', currentPeriodId))
  );
  const currentPayrolls = payrollSnapshot.docs.map((d) => d.data() as EmployeePayroll);

  const pendingPayroll = currentPayrolls.filter((p) => p.status === 'Draft').length;
  const generatedPayroll = currentPayrolls.filter(
    (p) => ['Generated', 'Approved', 'Published'].includes(p.status)
  ).length;
  const paidPayroll = currentPayrolls.filter((p) => p.status === 'Paid').length;
  const payrollThisMonth = currentPayrolls.reduce((sum, p) => sum + p.netSalary, 0);

  // Calculate by role
  const byRole: Record<UserRole, { count: number; totalSalary: number }> = {
    Employee: { count: 0, totalSalary: 0 },
    'Team Lead': { count: 0, totalSalary: 0 },
    Manager: { count: 0, totalSalary: 0 },
    Admin: { count: 0, totalSalary: 0 },
  };

  const users = usersSnapshot.docs.map((d) => d.data() as User);
  latestSalaries.forEach((salary, idx) => {
    const user = users[idx];
    if (user) {
      const role = user.role as UserRole;
      byRole[role].count++;
      byRole[role].totalSalary += salary;
    }
  });

  // Get recent payroll activity
  const auditSnapshot = await getDocs(
    query(
      collection(db, 'payrollAuditLogs'),
      where('action', '==', 'PayrollGenerated'),
      orderBy('timestamp', 'desc'),
      limit(1)
    )
  );

  const lastPayrollLog = auditSnapshot.docs[0]?.data() as PayrollAuditLog | undefined;

  return {
    totalEmployees,
    totalActivePayroll: Math.round(totalMonthlySalaryLiability),
    currentPayrollMonth: `${currentYear}-${String(currentMonth).padStart(2, '0')}`,
    pendingPayroll,
    generatedPayroll,
    paidPayroll,
    payrollThisMonth: Math.round(payrollThisMonth),
    totalMonthlySalaryLiability: Math.round(totalMonthlySalaryLiability),
    byRole,
    lastPayrollDate: lastPayrollLog?.timestamp,
    lastPayrollGeneratedBy: lastPayrollLog?.actorUid,
  };
};

// ═══════════════════════════════════════════════════════════════════════
// PAYROLL AUDIT LOGS
// ═══════════════════════════════════════════════════════════════════════

/**
 * Get payroll audit logs, most recent first.
 */
export const getPayrollAuditLogs = async (
  callerUid: string,
  limit_: number = 100
): Promise<PayrollAuditLog[]> => {
  await verifyPrimaryAdmin(callerUid);

  const snapshot = await getDocs(
    query(
      collection(db, 'payrollAuditLogs'),
      orderBy('timestamp', 'desc'),
      limit(limit_)
    )
  );

  return snapshot.docs.map((d) => d.data() as PayrollAuditLog);
};
