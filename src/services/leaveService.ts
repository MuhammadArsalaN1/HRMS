import { db } from '@/firebase/config';
import { collection, doc, setDoc, getDoc, getDocs, query, where, updateDoc } from 'firebase/firestore';
import { LeaveRequest, LeaveType, LeaveStatus } from '@/types';
import { logAction } from '@/services/auditService';

/**
 * Calculate number of days between two dates (inclusive), accounting for half-days.
 */
const calculateDays = (start: string, end: string, isHalfDay: boolean): number => {
  const s = new Date(start);
  const e = new Date(end);
  const days = Math.ceil((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return isHalfDay ? 0.5 : days;
};

/**
 * Create a new leave request. Status starts as 'Pending', waiting for manager approval.
 */
export const applyLeave = async (
  uid: string,
  startDate: string,
  endDate: string,
  type: LeaveType,
  reason: string
): Promise<LeaveRequest> => {
  const now = new Date().toISOString();
  const dayCount = calculateDays(startDate, endDate, type === 'Half Day');

  const id = `leave_${uid}_${Date.now()}`;
  const request: LeaveRequest = {
    id,
    uid,
    startDate,
    endDate,
    type,
    reason,
    status: 'Pending',
    dayCount,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(db, 'leaveRequests', id), request);
  await logAction(uid, 'LeaveApplied', `${type} leave (${dayCount} days) from ${startDate} to ${endDate}`);

  return request;
};

/**
 * ADMIN-DIRECT APPROVAL FLOW (Single-tier approval)
 * Every role (Employee/Manager/Team Lead) requests leave straight from the Admin.
 * No manager-approval step — Admin reviews all leave requests directly.
 */

export const approveLeave = async (leaveId: string, adminId: string, feedback?: string): Promise<void> => {
  const now = new Date().toISOString();
  await updateDoc(doc(db, 'leaveRequests', leaveId), {
    status: 'Approved' as LeaveStatus,
    adminApprovedBy: adminId,
    adminApprovedAt: now,
    adminFeedback: feedback || '',
    updatedAt: now,
  });
  await logAction(adminId, 'LeaveApproved', `Admin approved leave request ${leaveId}`);
};

export const rejectLeave = async (leaveId: string, adminId: string, feedback?: string): Promise<void> => {
  const now = new Date().toISOString();
  await updateDoc(doc(db, 'leaveRequests', leaveId), {
    status: 'Rejected' as LeaveStatus,
    adminApprovedBy: adminId,
    adminApprovedAt: now,
    adminFeedback: feedback || '',
    updatedAt: now,
  });
  await logAction(adminId, 'LeaveRejected', `Admin rejected leave request ${leaveId}`);
};

/**
 * Admin proposes different dates instead of approving/rejecting outright.
 * The requester then accepts (converts to Approved with the new dates) or
 * declines (request goes back to Pending for further discussion) via
 * respondToAlternateLeave.
 */
export const suggestAlternateLeave = async (
  leaveId: string,
  adminId: string,
  alternateStartDate: string,
  alternateEndDate: string,
  note?: string
): Promise<void> => {
  const now = new Date().toISOString();
  await updateDoc(doc(db, 'leaveRequests', leaveId), {
    status: 'AlternateSuggested' as LeaveStatus,
    alternateStartDate,
    alternateEndDate,
    alternateNote: note || '',
    alternateSuggestedBy: adminId,
    alternateSuggestedAt: now,
    updatedAt: now,
  });
  await logAction(adminId, 'LeaveAlternateProposed', `Admin suggested alternate dates for leave request ${leaveId}`);
};

export const respondToAlternateLeave = async (leaveId: string, uid: string, accept: boolean): Promise<void> => {
  const now = new Date().toISOString();
  if (accept) {
    const snap = await getDoc(doc(db, 'leaveRequests', leaveId));
    if (!snap.exists()) throw new Error('Leave request not found');
    const request = snap.data() as LeaveRequest;
    const newStart = request.alternateStartDate || request.startDate;
    const newEnd = request.alternateEndDate || request.endDate;
    await updateDoc(doc(db, 'leaveRequests', leaveId), {
      status: 'Approved' as LeaveStatus,
      startDate: newStart,
      endDate: newEnd,
      dayCount: calculateDays(newStart, newEnd, request.type === 'Half Day'),
      alternateResponse: 'Accepted',
      alternateRespondedAt: now,
      updatedAt: now,
    });
  } else {
    await updateDoc(doc(db, 'leaveRequests', leaveId), {
      status: 'Pending' as LeaveStatus,
      alternateResponse: 'Declined',
      alternateRespondedAt: now,
      updatedAt: now,
    });
  }
  await logAction(uid, accept ? 'LeaveAlternateAccepted' : 'LeaveAlternateDeclined', `Employee ${accept ? 'accepted' : 'declined'} alternate dates for leave request ${leaveId}`);
};

/**
 * Cancel a leave request (employee can cancel pending/approved requests).
 */
export const cancelLeave = async (leaveId: string, uid: string): Promise<void> => {
  const now = new Date().toISOString();
  await updateDoc(doc(db, 'leaveRequests', leaveId), {
    status: 'Cancelled' as LeaveStatus,
    updatedAt: now,
  });
  await logAction(uid, 'LeaveCancelled', `Employee cancelled leave request ${leaveId}`);
};

/**
 * Get all leave requests for a user.
 */
export const getUserLeaves = async (uid: string): Promise<LeaveRequest[]> => {
  const snapshot = await getDocs(query(collection(db, 'leaveRequests'), where('uid', '==', uid)));
  return snapshot.docs.map((d) => d.data() as LeaveRequest);
};

/**
 * Get pending leave requests for a manager's department (those waiting for manager approval).
 */
export const getPendingLeavesForManager = async (departmentEmployeeUids: string[]): Promise<LeaveRequest[]> => {
  const snapshot = await getDocs(collection(db, 'leaveRequests'));
  return snapshot.docs
    .map((d) => d.data() as LeaveRequest)
    .filter((r) => r.status === 'Pending' && departmentEmployeeUids.includes(r.uid));
};

/**
 * Get all pending leave requests (admin view).
 */
export const getAllPendingLeaves = async (): Promise<LeaveRequest[]> => {
  const snapshot = await getDocs(query(collection(db, 'leaveRequests'), where('status', '==', 'Pending')));
  return snapshot.docs.map((d) => d.data() as LeaveRequest);
};

/** Full org-wide leave history (admin view). */
export const getAllLeaves = async (): Promise<LeaveRequest[]> => {
  const snapshot = await getDocs(collection(db, 'leaveRequests'));
  return snapshot.docs
    .map((d) => d.data() as LeaveRequest)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

/**
 * PER-EMPLOYEE LEAVE QUOTAS
 * Org-wide default used when an employee has no custom quota set. Admin can
 * override per-employee (different role/experience/etc. warrant different
 * allowances) via setLeaveQuota.
 */
export const DEFAULT_LEAVE_QUOTAS: Record<LeaveType, number> = {
  Annual: 20,
  Casual: 10,
  Medical: 7,
  Emergency: 5,
  'Half Day': 10,
};

export const setLeaveQuota = async (adminId: string, uid: string, quotas: Record<LeaveType, number>): Promise<void> => {
  const now = new Date().toISOString();
  await setDoc(doc(db, 'leaveQuotas', uid), { uid, quotas, setBy: adminId, updatedAt: now });
  await logAction(adminId, 'RoleChanged', `Set leave quota for ${uid}`);
};

/** Returns the employee's custom quota, or null if none has been set (caller should fall back to DEFAULT_LEAVE_QUOTAS). */
export const getLeaveQuota = async (uid: string): Promise<Record<LeaveType, number> | null> => {
  const snap = await getDoc(doc(db, 'leaveQuotas', uid));
  return snap.exists() ? (snap.data().quotas as Record<LeaveType, number>) : null;
};

export interface LeaveUsageSummary {
  used: Record<LeaveType, number>;
  quota: Record<LeaveType, number>;
  remaining: Record<LeaveType, number>;
}

const computeUsageSummary = (leaves: LeaveRequest[], quotas: Record<LeaveType, number>): LeaveUsageSummary => {
  const used: Record<LeaveType, number> = { Annual: 0, Casual: 0, Medical: 0, Emergency: 0, 'Half Day': 0 };
  leaves
    .filter((l) => l.status === 'Approved')
    .forEach((l) => {
      used[l.type] = (used[l.type] || 0) + l.dayCount;
    });

  const remaining: Record<LeaveType, number> = {
    Annual: Math.max(quotas.Annual - used.Annual, 0),
    Casual: Math.max(quotas.Casual - used.Casual, 0),
    Medical: Math.max(quotas.Medical - used.Medical, 0),
    Emergency: Math.max(quotas.Emergency - used.Emergency, 0),
    'Half Day': Math.max(quotas['Half Day'] - used['Half Day'], 0),
  };

  return { used, quota: quotas, remaining };
};

/** Full used/quota/remaining breakdown per leave type — what the admin's category-wise view needs. */
export const getLeaveUsageSummary = async (uid: string): Promise<LeaveUsageSummary> => {
  const [leaves, customQuota] = await Promise.all([getUserLeaves(uid), getLeaveQuota(uid)]);
  return computeUsageSummary(leaves, customQuota || DEFAULT_LEAVE_QUOTAS);
};

/** Category-wise usage for every employee at once (admin overview) — one batch fetch, not N+1. */
export const getAllLeaveUsageSummaries = async (): Promise<Record<string, LeaveUsageSummary>> => {
  const [allLeaves, quotaSnap] = await Promise.all([getAllLeaves(), getDocs(collection(db, 'leaveQuotas'))]);
  const quotasByUid = new Map(quotaSnap.docs.map((d) => [d.id, d.data().quotas as Record<LeaveType, number>]));

  const leavesByUid = new Map<string, LeaveRequest[]>();
  allLeaves.forEach((l) => {
    if (!leavesByUid.has(l.uid)) leavesByUid.set(l.uid, []);
    leavesByUid.get(l.uid)!.push(l);
  });

  const result: Record<string, LeaveUsageSummary> = {};
  for (const [uid, leaves] of leavesByUid) {
    result[uid] = computeUsageSummary(leaves, quotasByUid.get(uid) || DEFAULT_LEAVE_QUOTAS);
  }
  return result;
};

/**
 * Calculate remaining leave balance for a user (back-compat shape — just the
 * `remaining` half of getLeaveUsageSummary, used by the employee-facing view).
 */
export const getLeaveBalance = async (uid: string): Promise<Record<LeaveType, number>> => {
  const summary = await getLeaveUsageSummary(uid);
  const balance = summary.remaining;

  return balance;
};
