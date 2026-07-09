import { db } from '@/firebase/config';
import { collection, doc, getDoc, setDoc, updateDoc, getDocs, query, where, runTransaction } from 'firebase/firestore';
import {
  SalarySlip,
  SalarySlipEarnings,
  SalarySlipDeductions,
  SalarySlipAttendanceSummary,
  PaymentStatus,
  User,
} from '@/types';
import { getUserLeaves } from '@/services/leaveService';
import { getEmployeeSalary, calculateMonthlySalaryCore } from '@/services/payrollService';

/**
 * Permission model matches payrollService's checkSalaryPermission: Admin has
 * full access; everyone else (Employee, Manager, Team Lead) can only ever
 * read their OWN slips. Managers do not get visibility into reports' pay —
 * that mirrors the existing salary security model in this codebase. If you
 * actually want managers to see their team's payslips, that needs a
 * deliberate rule change — flag it and I'll add it.
 */
const checkSlipPermission = async (callerUid: string, targetUid: string, accessType: 'read' | 'write'): Promise<boolean> => {
  const callerDoc = await getDoc(doc(db, 'users', callerUid));
  if (!callerDoc.exists()) return false;
  const callerRole = (callerDoc.data() as User).role;
  if (callerRole === 'Admin') return true;
  if (accessType === 'write') return false;
  return callerUid === targetUid;
};

// ═══════════════════════════════════════════════════════════════════════
// SEQUENTIAL NUMBERING (transaction-based — financial documents can't
// tolerate the read-then-write race the simpler project-number counter uses)
// ═══════════════════════════════════════════════════════════════════════

export const getNextPayrollSlipNumber = async (): Promise<string> => {
  const counterRef = doc(db, 'payrollCounters', 'payrollSlip');
  const next = await runTransaction(db, async (tx) => {
    const snap = await tx.get(counterRef);
    const current = snap.exists() ? (snap.data().currentNumber || 0) : 0;
    const updated = current + 1;
    tx.set(counterRef, { currentNumber: updated }, { merge: true });
    return updated;
  });
  return `PAY-${String(next).padStart(6, '0')}`;
};

export const getNextInvoiceNumber = async (year: number): Promise<string> => {
  const counterRef = doc(db, 'payrollCounters', `invoice_${year}`);
  const next = await runTransaction(db, async (tx) => {
    const snap = await tx.get(counterRef);
    const current = snap.exists() ? (snap.data().currentNumber || 0) : 0;
    const updated = current + 1;
    tx.set(counterRef, { currentNumber: updated }, { merge: true });
    return updated;
  });
  return `INV-${year}-${String(next).padStart(6, '0')}`;
};

const generateVerificationToken = (): string => {
  // crypto.randomUUID is available in all evergreen browsers this app targets
  return typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

const sumValues = (obj: Record<string, number>): number => Object.values(obj).reduce((a, b) => a + (b || 0), 0);

// ═══════════════════════════════════════════════════════════════════════
// ATTENDANCE SUMMARY (auto-fetched from the Attendance + Leave modules)
// ═══════════════════════════════════════════════════════════════════════

/**
 * "Paid leave" = days covered by an Approved leave request (every LeaveType
 * in this system — Casual/Annual/Medical/Emergency/Half Day — is a paid
 * entitlement; there's no explicit "unpaid leave" type). "Unpaid leave" here
 * means an absence with no approved leave covering it. Overtime hours aren't
 * tracked anywhere in attendance yet, so this always reports 0 — enter it
 * manually if needed.
 */
export const buildAttendanceSummary = async (uid: string, month: number, year: number): Promise<SalarySlipAttendanceSummary> => {
  const calc = await calculateMonthlySalaryCore(uid, month, year).catch(() => null);
  const leaves = await getUserLeaves(uid);
  const startDate = new Date(year, month - 1, 1).toISOString().split('T')[0];
  const endDate = new Date(year, month, 0).toISOString().split('T')[0];
  const paidLeaves = leaves
    .filter((l) => l.status === 'Approved' && l.startDate <= endDate && l.endDate >= startDate)
    .reduce((sum, l) => sum + l.dayCount, 0);

  if (!calc) {
    return { workingDays: 0, present: 0, absent: 0, paidLeaves, unpaidLeaves: 0, overtimeHours: 0 };
  }

  return {
    workingDays: calc.scheduledDays,
    present: calc.presentDays + calc.lateDays,
    absent: calc.absentDays,
    paidLeaves,
    unpaidLeaves: calc.absentDays,
    overtimeHours: 0,
  };
};

// ═══════════════════════════════════════════════════════════════════════
// GENERATE / DRAFT / FINALIZE / REGENERATE
// ═══════════════════════════════════════════════════════════════════════

export interface GenerateSlipInput {
  uid: string;
  employeeId: string;
  employeeName: string;
  department: string;
  designation: string;
  email: string;
  cellNumber: string;
  cnic: string;
  joiningDate: string;
  salaryMonth: number;
  salaryYear: number;
  earnings: SalarySlipEarnings;
  deductions: SalarySlipDeductions;
  attendanceSummary: SalarySlipAttendanceSummary;
  remarks?: string;
}

const computeTotals = (earnings: SalarySlipEarnings, deductions: SalarySlipDeductions) => {
  const grossSalary = sumValues(earnings as unknown as Record<string, number>);
  const totalDeductions = sumValues(deductions as unknown as Record<string, number>);
  return { grossSalary, totalDeductions, netSalary: Math.max(grossSalary - totalDeductions, 0) };
};

export const generateSalarySlip = async (adminId: string, input: GenerateSlipInput): Promise<SalarySlip> => {
  const hasPermission = await checkSlipPermission(adminId, input.uid, 'write');
  if (!hasPermission) throw new Error('Permission denied: Only admins can generate salary slips');

  const id = `slip_${input.uid}_${input.salaryYear}${String(input.salaryMonth).padStart(2, '0')}`;
  const now = new Date().toISOString();
  const { grossSalary, totalDeductions, netSalary } = computeTotals(input.earnings, input.deductions);

  const payrollSlipNumber = await getNextPayrollSlipNumber();
  const invoiceNumber = await getNextInvoiceNumber(input.salaryYear);

  const slip: SalarySlip = {
    id,
    invoiceNumber,
    payrollSlipNumber,
    version: 1,
    employeeId: input.employeeId,
    uid: input.uid,
    employeeName: input.employeeName,
    department: input.department,
    designation: input.designation,
    email: input.email,
    cellNumber: input.cellNumber,
    cnic: input.cnic,
    joiningDate: input.joiningDate,
    salaryMonth: input.salaryMonth,
    salaryYear: input.salaryYear,
    earnings: input.earnings,
    deductions: input.deductions,
    grossSalary,
    totalDeductions,
    netSalary,
    attendanceSummary: input.attendanceSummary,
    status: 'Draft',
    paymentStatus: 'Pending',
    generatedBy: adminId,
    generatedDate: now,
    remarks: input.remarks || '',
    verificationToken: generateVerificationToken(),
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(db, 'salarySlips', id), slip);
  await writeVerificationRecord(slip);
  return slip;
};

/**
 * Mirrors a deliberately minimal, non-sensitive subset of the slip into a
 * dedicated collection keyed by invoiceNumber, so the QR-code verification
 * flow never needs read access to the full slip (CNIC, email, phone,
 * detailed earnings/deductions breakdown). Net salary is included since
 * that's already printed openly on the physical slip anyway.
 */
const writeVerificationRecord = async (slip: SalarySlip): Promise<void> => {
  await setDoc(doc(db, 'payslipVerifications', slip.invoiceNumber), {
    invoiceNumber: slip.invoiceNumber,
    payrollSlipNumber: slip.payrollSlipNumber,
    employeeName: slip.employeeName,
    salaryMonth: slip.salaryMonth,
    salaryYear: slip.salaryYear,
    netSalary: slip.netSalary,
    status: slip.status,
    generatedDate: slip.generatedDate,
    verificationToken: slip.verificationToken,
  });
};

/** Only allowed while the slip is still a Draft. */
export const updateSalarySlipDraft = async (
  adminId: string,
  slipId: string,
  updates: Partial<Pick<SalarySlip, 'earnings' | 'deductions' | 'remarks' | 'paymentMethod' | 'paymentStatus' | 'paymentDate'>>
): Promise<SalarySlip> => {
  const slipDoc = await getDoc(doc(db, 'salarySlips', slipId));
  if (!slipDoc.exists()) throw new Error('Salary slip not found');
  const slip = slipDoc.data() as SalarySlip;

  const hasPermission = await checkSlipPermission(adminId, slip.uid, 'write');
  if (!hasPermission) throw new Error('Permission denied: Only admins can edit salary slips');
  if (slip.status === 'Finalized') throw new Error('This slip is finalized and locked — use Regenerate to correct it');

  const earnings = updates.earnings || slip.earnings;
  const deductions = updates.deductions || slip.deductions;
  const { grossSalary, totalDeductions, netSalary } = computeTotals(earnings, deductions);

  const updated: SalarySlip = {
    ...slip,
    ...updates,
    earnings,
    deductions,
    grossSalary,
    totalDeductions,
    netSalary,
    updatedAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'salarySlips', slipId), updated);
  return updated;
};

export const finalizeSalarySlip = async (adminId: string, slipId: string): Promise<SalarySlip> => {
  const slipDoc = await getDoc(doc(db, 'salarySlips', slipId));
  if (!slipDoc.exists()) throw new Error('Salary slip not found');
  const slip = slipDoc.data() as SalarySlip;

  const hasPermission = await checkSlipPermission(adminId, slip.uid, 'write');
  if (!hasPermission) throw new Error('Permission denied: Only admins can finalize salary slips');

  const now = new Date().toISOString();
  await updateDoc(doc(db, 'salarySlips', slipId), {
    status: 'Finalized',
    approvedBy: adminId,
    approvedAt: now,
    updatedAt: now,
  });
  await updateDoc(doc(db, 'payslipVerifications', slip.invoiceNumber), { status: 'Finalized' });
  return { ...slip, status: 'Finalized', approvedBy: adminId, approvedAt: now, updatedAt: now };
};

/**
 * Corrects a slip after the fact. Archives the current state into
 * `salarySlipVersions` first, then applies the fix and bumps `version`.
 * Keeps the same invoice/payroll numbers — this is a correction, not a new
 * transaction. Resets status to Draft so the correction can be reviewed
 * before re-finalizing.
 */
export const regenerateSalarySlip = async (
  adminId: string,
  slipId: string,
  updates: Partial<Pick<SalarySlip, 'earnings' | 'deductions' | 'attendanceSummary' | 'remarks'>>
): Promise<SalarySlip> => {
  const slipDoc = await getDoc(doc(db, 'salarySlips', slipId));
  if (!slipDoc.exists()) throw new Error('Salary slip not found');
  const slip = slipDoc.data() as SalarySlip;

  const hasPermission = await checkSlipPermission(adminId, slip.uid, 'write');
  if (!hasPermission) throw new Error('Permission denied: Only admins can regenerate salary slips');

  const versionId = `${slipId}_v${slip.version}`;
  await setDoc(doc(db, 'salarySlipVersions', versionId), { ...slip, id: versionId, slipId, archivedAt: new Date().toISOString() });

  const earnings = updates.earnings || slip.earnings;
  const deductions = updates.deductions || slip.deductions;
  const { grossSalary, totalDeductions, netSalary } = computeTotals(earnings, deductions);
  const now = new Date().toISOString();

  const updated: SalarySlip = {
    ...slip,
    ...updates,
    earnings,
    deductions,
    grossSalary,
    totalDeductions,
    netSalary,
    version: slip.version + 1,
    status: 'Draft',
    approvedBy: null,
    approvedAt: null,
    verificationToken: generateVerificationToken(),
    updatedAt: now,
  };
  await setDoc(doc(db, 'salarySlips', slipId), updated);
  await writeVerificationRecord(updated);
  return updated;
};

/**
 * Payment status is tracked independently of Draft/Finalized — an admin can
 * mark a slip Paid, Pending, Hold, or Cancelled regardless of whether it's
 * still a draft, so a hold placed before finalizing isn't lost.
 */
export const updatePaymentStatus = async (
  adminId: string,
  slipId: string,
  paymentStatus: PaymentStatus,
  paymentMethod?: string
): Promise<SalarySlip> => {
  const slipDoc = await getDoc(doc(db, 'salarySlips', slipId));
  if (!slipDoc.exists()) throw new Error('Salary slip not found');
  const slip = slipDoc.data() as SalarySlip;

  const hasPermission = await checkSlipPermission(adminId, slip.uid, 'write');
  if (!hasPermission) throw new Error('Permission denied: Only admins can update payment status');

  const now = new Date().toISOString();
  const updates: Partial<SalarySlip> = {
    paymentStatus,
    paymentDate: paymentStatus === 'Paid' ? now : slip.paymentDate,
    updatedAt: now,
  };
  if (paymentMethod !== undefined) updates.paymentMethod = paymentMethod;

  await updateDoc(doc(db, 'salarySlips', slipId), updates);
  return { ...slip, ...updates };
};

export const getSlipVersionHistory = async (adminId: string, slipId: string, uid: string): Promise<SalarySlip[]> => {
  const hasPermission = await checkSlipPermission(adminId, uid, 'read');
  if (!hasPermission) throw new Error('Permission denied: Cannot access this slip history');
  const snapshot = await getDocs(query(collection(db, 'salarySlipVersions'), where('slipId', '==', slipId)));
  return snapshot.docs.map((d) => d.data() as SalarySlip).sort((a, b) => a.version - b.version);
};

// ═══════════════════════════════════════════════════════════════════════
// READ
// ═══════════════════════════════════════════════════════════════════════

export const getEmployeeSalarySlips = async (callerUid: string, uid: string): Promise<SalarySlip[]> => {
  const hasPermission = await checkSlipPermission(callerUid, uid, 'read');
  if (!hasPermission) throw new Error('Permission denied: Cannot access this employee salary slips');
  const snapshot = await getDocs(query(collection(db, 'salarySlips'), where('uid', '==', uid)));
  return snapshot.docs
    .map((d) => d.data() as SalarySlip)
    .sort((a, b) => (a.salaryYear !== b.salaryYear ? b.salaryYear - a.salaryYear : b.salaryMonth - a.salaryMonth));
};

/** Admin-only: full payroll history for search/reporting. */
export const getAllSalarySlips = async (callerUid: string): Promise<SalarySlip[]> => {
  const callerDoc = await getDoc(doc(db, 'users', callerUid));
  if (!callerDoc.exists() || (callerDoc.data() as User).role !== 'Admin') {
    throw new Error('Permission denied: Only admins can view all salary slips');
  }
  const snapshot = await getDocs(collection(db, 'salarySlips'));
  return snapshot.docs
    .map((d) => d.data() as SalarySlip)
    .sort((a, b) => (a.salaryYear !== b.salaryYear ? b.salaryYear - a.salaryYear : b.salaryMonth - a.salaryMonth));
};

/**
 * PUBLIC-ISH VERIFICATION: any authenticated user in the system can scan the
 * QR/barcode on a slip and confirm it's genuine. Deliberately minimal
 * disclosure — no CNIC, no full breakdown. This is NOT reachable by someone
 * outside the organization with no account; a truly anonymous public
 * verification page would need a separate unauthenticated Firestore rule,
 * which is a real security tradeoff — ask if you actually need that.
 */
export interface VerificationResult {
  authentic: boolean;
  employeeName?: string;
  invoiceNumber?: string;
  payrollSlipNumber?: string;
  salaryMonth?: number;
  salaryYear?: number;
  netSalary?: number;
  status?: string;
  generatedDate?: string;
}

export const verifySalarySlip = async (invoiceNumber: string, token: string): Promise<VerificationResult> => {
  const snap = await getDoc(doc(db, 'payslipVerifications', invoiceNumber));
  if (!snap.exists()) return { authentic: false };
  const record = snap.data();
  if (record.verificationToken !== token) return { authentic: false };
  return {
    authentic: true,
    employeeName: record.employeeName,
    invoiceNumber: record.invoiceNumber,
    payrollSlipNumber: record.payrollSlipNumber,
    salaryMonth: record.salaryMonth,
    salaryYear: record.salaryYear,
    netSalary: record.netSalary,
    status: record.status,
    generatedDate: record.generatedDate,
  };
};

// ═══════════════════════════════════════════════════════════════════════
// BULK GENERATION ("Generate All Payroll")
// ═══════════════════════════════════════════════════════════════════════

export interface BulkGenerateResult {
  succeeded: string[]; // employee names
  failed: { employeeName: string; error: string }[];
}

/**
 * Generates a Draft slip for every given employee for the month, seeding
 * earnings/deductions from their existing Salary record (baseSalary →
 * basicSalary; any configured ad-hoc additions/deductions are summed into
 * otherAllowances/otherDeductions since they aren't in the structured
 * categories) and attendance summary from the attendance+leave modules.
 * Admin reviews/edits each draft before finalizing — this is a starting
 * point, not a finished payslip.
 */
export const generateAllPayroll = async (adminId: string, employees: User[], month: number, year: number): Promise<BulkGenerateResult> => {
  const result: BulkGenerateResult = { succeeded: [], failed: [] };

  for (const emp of employees) {
    try {
      const salary = await getEmployeeSalary(adminId, emp.uid);
      if (!salary || !salary.baseSalary) {
        result.failed.push({ employeeName: emp.fullName, error: 'No base salary configured' });
        continue;
      }
      const attendanceSummary = await buildAttendanceSummary(emp.uid, month, year);

      const earnings: SalarySlipEarnings = {
        basicSalary: salary.baseSalary,
        houseRentAllowance: 0,
        medicalAllowance: 0,
        transportAllowance: 0,
        bonus: 0,
        overtime: 0,
        otherAllowances: sumValues(salary.additions || {}),
      };
      const deductions: SalarySlipDeductions = {
        tax: 0,
        lateDeductions: 0,
        leaveDeductions: 0,
        advanceSalary: 0,
        loan: 0,
        providentFund: 0,
        otherDeductions: sumValues(salary.deductions || {}),
      };

      await generateSalarySlip(adminId, {
        uid: emp.uid,
        employeeId: emp.employeeId,
        employeeName: emp.fullName,
        department: emp.department,
        designation: emp.designation || '',
        email: emp.email,
        cellNumber: emp.phone,
        cnic: emp.cnic,
        joiningDate: emp.joiningDate,
        salaryMonth: month,
        salaryYear: year,
        earnings,
        deductions,
        attendanceSummary,
      });
      result.succeeded.push(emp.fullName);
    } catch (err: any) {
      result.failed.push({ employeeName: emp.fullName, error: err.message });
    }
  }

  return result;
};
