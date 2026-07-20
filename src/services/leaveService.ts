import { db } from '@/firebase/config';
import { collection, doc, setDoc, getDoc, getDocs, query, where, updateDoc } from 'firebase/firestore';
import { LeaveRequest, LeaveType, LeaveStatus, User } from '@/types';
import { logAction } from '@/services/auditService';
import { getEmployee } from '@/services/employeeService';

/**
 * SECURITY: Check if caller can view a leave request
 * - Admin: can see all leaves
 * - Manager/Team Lead: can see own department leaves
 * - Employee: can see only own leaves
 */
const canViewLeaveRequest = async (callerUid: string, leaveRequest: LeaveRequest): Promise<boolean> => {
  if (callerUid === leaveRequest.uid) return true;

  try {
    const caller = await getEmployee(callerUid);
    if (!caller) return false;

    if (caller.role === 'Admin') return true;

    if (caller.role === 'Manager' || caller.role === 'Team Lead') {
      const requester = await getEmployee(leaveRequest.uid);
      return requester ? caller.department === requester.department : false;
    }

    return false;
  } catch (error) {
    console.error('Error checking leave view permission:', error);
    return false;
  }
};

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
 * Get pending leave requests with permission filtering
 * SECURITY: Applies role-based filtering
 * - Admin: sees all pending leaves
 * - Manager/Team Lead: sees department pending leaves
 * - Employee: gets error (no permission)
 */
export const getAllPendingLeaves = async (callerUid?: string): Promise<LeaveRequest[]> => {
  const snapshot = await getDocs(query(collection(db, 'leaveRequests'), where('status', '==', 'Pending')));
  const leaves = snapshot.docs.map((d) => d.data() as LeaveRequest);

  if (!callerUid) return leaves; // Fallback: return all (for backwards compatibility)

  try {
    const caller = await getEmployee(callerUid);
    if (!caller) throw new Error('Caller not found');

    // Admin sees all pending leaves
    if (caller.role === 'Admin') return leaves;

    // Manager/Team Lead: filter to own department
    if (caller.role === 'Manager' || caller.role === 'Team Lead') {
      const filtered: LeaveRequest[] = [];
      for (const leave of leaves) {
        const canView = await canViewLeaveRequest(callerUid, leave);
        if (canView) filtered.push(leave);
      }
      return filtered;
    }

    // Employee: no access
    return [];
  } catch (error) {
    console.error('Error fetching pending leaves:', error);
    return [];
  }
};

/**
 * Get all leave requests with permission filtering
 * SECURITY: Applies role-based filtering
 * - Admin: sees all leaves
 * - Manager/Team Lead: sees department leaves
 * - Employee: sees only own leaves
 */
export const getAllLeaves = async (callerUid?: string): Promise<LeaveRequest[]> => {
  const snapshot = await getDocs(collection(db, 'leaveRequests'));
  const leaves = snapshot.docs
    .map((d) => d.data() as LeaveRequest)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  if (!callerUid) return leaves; // Fallback: return all (for backwards compatibility)

  try {
    const caller = await getEmployee(callerUid);
    if (!caller) throw new Error('Caller not found');

    // Admin sees all leaves
    if (caller.role === 'Admin') return leaves;

    // Manager/Team Lead: filter to own department
    if (caller.role === 'Manager' || caller.role === 'Team Lead') {
      const filtered: LeaveRequest[] = [];
      for (const leave of leaves) {
        const canView = await canViewLeaveRequest(callerUid, leave);
        if (canView) filtered.push(leave);
      }
      return filtered;
    }

    // Employee: see only own leaves
    return leaves.filter((l) => l.uid === callerUid);
  } catch (error) {
    console.error('Error fetching all leaves:', error);
    return [];
  }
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

/**
 * Category-wise usage for every employee at once (admin overview)
 * SECURITY: Applies role-based filtering
 * - Admin: sees all employee summaries
 * - Manager/Team Lead: sees department employee summaries
 * - Employee: sees only own summary
 */
export const getAllLeaveUsageSummaries = async (callerUid?: string): Promise<Record<string, LeaveUsageSummary>> => {
  const [allLeaves, quotaSnap] = await Promise.all([getAllLeaves(callerUid), getDocs(collection(db, 'leaveQuotas'))]);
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
