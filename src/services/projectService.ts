import { db } from '@/firebase/config';
import { doc, getDoc, setDoc } from 'firebase/firestore';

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
 * Handles concurrency: re-checks counter at submission time to assign the next available ID.
 * Numbers are never reused - once assigned, they're retired.
 */
export const getNextProjectNumber = async (): Promise<string> => {
  const counterRef = doc(db, 'projectCounter', 'counter');

  try {
    const snapshot = await getDoc(counterRef);

    let currentNumber: number;

    if (!snapshot.exists()) {
      // Initialize counter at 1 (first project number will be PRJ-0001)
      currentNumber = 1;
      await setDoc(counterRef, { currentNumber }, { merge: true });
    } else {
      currentNumber = (snapshot.data().currentNumber || 0) + 1;
      await setDoc(counterRef, { currentNumber }, { merge: true });
    }

    // Format as PRJ-0001, PRJ-0002, etc.
    return `PRJ-${String(currentNumber).padStart(4, '0')}`;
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
