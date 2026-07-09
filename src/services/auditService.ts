import { db } from '@/firebase/config';
import { collection, addDoc, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { AuditAction, AuditLog } from '@/types';

/**
 * Append an immutable audit-log entry. Best-effort: logging must never break
 * the primary action, so failures are swallowed with a console warning.
 */
export const logAction = async (
  uid: string,
  action: AuditAction,
  details?: string
): Promise<void> => {
  try {
    await addDoc(collection(db, 'auditLogs'), {
      uid,
      action,
      details: details || '',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Failed to write audit log:', err);
  }
};

/**
 * Read the most recent audit-log entries (admin only).
 */
export const getRecentAuditLogs = async (max: number = 50): Promise<AuditLog[]> => {
  const q = query(collection(db, 'auditLogs'), orderBy('timestamp', 'desc'), limit(max));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as AuditLog);
};
