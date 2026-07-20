import { db } from '@/firebase/config';
import { collection, doc, setDoc, getDocs, query, where, updateDoc } from 'firebase/firestore';
import { getEmployee } from '@/services/employeeService';

export interface WorkLog {
  id: string;
  uid: string;
  date: string; // YYYY-MM-DD
  todaysWork: string;
  hoursWorked: number;
  blockers: string;
  tomorrowsPlan: string;
  status: 'Pending' | 'Approved' | 'Rejected'; // manager must approve
  approvedBy?: string;
  approvalFeedback?: string;
  createdAt: string;
  updatedAt: string;
}

const todayStr = () => new Date().toISOString().split('T')[0];

/**
 * SECURITY: Check if caller can view a work log
 * - Admin: can see all work logs
 * - Manager/Team Lead: can see own department work logs
 * - Employee: can see only own work logs
 */
const canViewWorkLog = async (callerUid: string, workLog: WorkLog): Promise<boolean> => {
  if (callerUid === workLog.uid) return true;

  try {
    const caller = await getEmployee(callerUid);
    if (!caller) return false;

    if (caller.role === 'Admin') return true;

    if (caller.role === 'Manager' || caller.role === 'Team Lead') {
      const owner = await getEmployee(workLog.uid);
      return owner ? caller.department === owner.department : false;
    }

    return false;
  } catch (error) {
    console.error('Error checking work log view permission:', error);
    return false;
  }
};

/**
 * Submit or update a daily work log.
 */
export const submitWorkLog = async (
  uid: string,
  todaysWork: string,
  hoursWorked: number,
  blockers: string,
  tomorrowsPlan: string,
  date: string = todayStr()
): Promise<WorkLog> => {
  const now = new Date().toISOString();
  const id = `worklog_${uid}_${date}`;

  const log: WorkLog = {
    id,
    uid,
    date,
    todaysWork,
    hoursWorked,
    blockers,
    tomorrowsPlan,
    status: 'Pending',
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(db, 'workLogs', id), log, { merge: true });
  return log;
};

/**
 * Get work logs for a user (last 30 days).
 */
export const getUserWorkLogs = async (uid: string): Promise<WorkLog[]> => {
  const snapshot = await getDocs(query(collection(db, 'workLogs'), where('uid', '==', uid)));
  return snapshot.docs
    .map((d) => d.data() as WorkLog)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 30);
};

/**
 * Get pending work logs for a manager to approve (their team members).
 */
export const getPendingWorkLogs = async (teamMemberUids: string[]): Promise<WorkLog[]> => {
  const snapshot = await getDocs(collection(db, 'workLogs'));
  return snapshot.docs
    .map((d) => d.data() as WorkLog)
    .filter((l) => l.status === 'Pending' && teamMemberUids.includes(l.uid))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
};

/**
 * Get all work logs with permission filtering
 * SECURITY: Applies role-based filtering
 * - Admin: sees all work logs
 * - Manager/Team Lead: sees department work logs
 * - Employee: sees only own work logs
 */
export const getAllWorkLogs = async (callerUid?: string): Promise<WorkLog[]> => {
  const snapshot = await getDocs(collection(db, 'workLogs'));
  const logs = snapshot.docs
    .map((d) => d.data() as WorkLog)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  if (!callerUid) return logs; // Fallback: return all (for backwards compatibility)

  try {
    const caller = await getEmployee(callerUid);
    if (!caller) throw new Error('Caller not found');

    // Admin sees all work logs
    if (caller.role === 'Admin') return logs;

    // Manager/Team Lead: filter to own department
    if (caller.role === 'Manager' || caller.role === 'Team Lead') {
      const filtered: WorkLog[] = [];
      for (const log of logs) {
        const canView = await canViewWorkLog(callerUid, log);
        if (canView) filtered.push(log);
      }
      return filtered;
    }

    // Employee: see only own work logs
    return logs.filter((l) => l.uid === callerUid);
  } catch (error) {
    console.error('Error fetching all work logs:', error);
    return [];
  }
};

/**
 * Manager approves a work log.
 */
export const approveWorkLog = async (logId: string, managerId: string, feedback?: string): Promise<void> => {
  await updateDoc(doc(db, 'workLogs', logId), {
    status: 'Approved',
    approvedBy: managerId,
    approvalFeedback: feedback || '',
    updatedAt: new Date().toISOString(),
  });
};

/**
 * Manager rejects a work log (employee must resubmit).
 */
export const rejectWorkLog = async (logId: string, managerId: string, feedback?: string): Promise<void> => {
  await updateDoc(doc(db, 'workLogs', logId), {
    status: 'Rejected',
    approvedBy: managerId,
    approvalFeedback: feedback || 'Please resubmit',
    updatedAt: new Date().toISOString(),
  });
};
