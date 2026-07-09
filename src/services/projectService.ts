import { db } from '@/firebase/config';
import { doc, getDoc, setDoc, runTransaction } from 'firebase/firestore';

/**
 * Get preview of next project number WITHOUT reserving it.
 * Used when opening task/project creation form to show user what the ID will be.
 * Does NOT increment the counter.
 */
export const getPreviewProjectNumber = async (): Promise<string> => {
  const counterRef = doc(db, 'projectCounter', 'counter');

  try {
    const snapshot = await getDoc(counterRef);
    const currentNumber = snapshot.exists() ? (snapshot.data().currentNumber || 0) : 0;
    const nextNumber = currentNumber + 1;

    return `PRJ-${String(nextNumber).padStart(4, '0')}`;
  } catch (error) {
    console.error('Failed to get preview project number:', error);
    throw new Error(`Failed to get preview project number: ${error}`);
  }
};

/**
 * Get next project number in sequence and PERMANENTLY ASSIGN it.
 * ONLY call this at submission/save time, not when opening the form.
 *
 * CONCURRENCY-SAFE: Uses Firestore transactions to ensure atomic read-increment-write.
 * This prevents race conditions where multiple concurrent users could get the same ID.
 *
 * How it works:
 * - User A opens form at 10:00 → sees PRJ-00125 (preview, not reserved)
 * - User B opens form at 10:01 → sees PRJ-00125 (preview, not reserved)
 * - User B submits at 10:02 → transaction gets counter (124) → increments to 125 → returns PRJ-00125
 * - User A submits at 10:03 → transaction gets counter (125) → increments to 126 → returns PRJ-00126
 *
 * Numbers are never reused - once assigned, they're retired.
 */
export const getNextProjectNumber = async (): Promise<string> => {
  const counterRef = doc(db, 'projectCounter', 'counter');

  try {
    // Use transaction to make read-increment-write atomic
    const nextNumber = await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(counterRef);

      let currentNumber: number;

      if (!snapshot.exists()) {
        // Initialize counter at 1 (first project number will be PRJ-0001)
        currentNumber = 1;
      } else {
        currentNumber = (snapshot.data().currentNumber || 0) + 1;
      }

      // Atomically write the new counter value
      transaction.set(counterRef, { currentNumber }, { merge: true });

      // Return the assigned number (not the new counter value)
      return currentNumber;
    });

    // Format as PRJ-0001, PRJ-0002, etc.
    return `PRJ-${String(nextNumber).padStart(4, '0')}`;
  } catch (error) {
    console.error('Failed to generate project number:', error);
    throw new Error(`Failed to generate project number: ${error}`);
  }
};

/**
 * Get current project counter (for display/info purposes only)
 */
export const getCurrentProjectCounter = async (): Promise<number> => {
  const counterRef = doc(db, 'projectCounter', 'counter');
  const snapshot = await getDoc(counterRef);
  return snapshot.exists() ? (snapshot.data().currentNumber || 0) : 0;
};
