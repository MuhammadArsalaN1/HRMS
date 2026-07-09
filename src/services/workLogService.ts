import { db } from '@/firebase/config';
import { collection, doc, setDoc, getDocs, query, where, updateDoc } from 'firebase/firestore';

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

/** Full org-wide work log history (admin oversight view). */
export const getAllWorkLogs = async (): Promise<WorkLog[]> => {
  const snapshot = await getDocs(collection(db, 'workLogs'));
  return snapshot.docs
    .map((d) => d.data() as WorkLog)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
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
