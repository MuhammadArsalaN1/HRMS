import { initializeApp, deleteApp, getApps } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { firebaseConfig } from '@/firebase/config';
import { createEmployee, isCNICUnique } from '@/services/employeeService';
import { User } from '@/types';

/**
 * Admin-side employee account creation.
 *
 * Problem: calling createUserWithEmailAndPassword on the primary Firebase app
 * signs the CURRENT user (the admin) out and in as the new account. To avoid
 * that, we create the new auth user on a SECONDARY Firebase app instance, then
 * write the employee document using the primary session (still the admin).
 *
 * Works on the Firebase Spark (free) plan — no Cloud Functions / Admin SDK.
 */

const SECONDARY_APP_NAME = 'Secondary';

function getSecondaryApp() {
  const existing = getApps().find((a) => a.name === SECONDARY_APP_NAME);
  return existing ?? initializeApp(firebaseConfig, SECONDARY_APP_NAME);
}

export interface CreateEmployeeInput extends Partial<User> {
  email: string;
  password: string;
}

/**
 * Create a new employee auth account + Firestore profile without disturbing
 * the currently signed-in admin session.
 *
 * @returns the created employee document (with generated employeeId)
 */
export const createEmployeeAccount = async (data: CreateEmployeeInput): Promise<User> => {
  const secondaryApp = getSecondaryApp();
  const secondaryAuth = getAuth(secondaryApp);

  let createdUid: string | null = null;

  try {
    // 1. Uniqueness check runs on the primary session (admin is authenticated)
    const cnicUnique = await isCNICUnique(data.cnic || '');
    if (!cnicUnique) {
      throw new Error('This CNIC is already registered in the system');
    }

    // 2. Create the auth account on the secondary app (admin session untouched)
    const cred = await createUserWithEmailAndPassword(secondaryAuth, data.email, data.password);
    createdUid = cred.user.uid;

    // 3. Write the employee document with the NEW user's uid, using primary db
    const { password, ...employeeData } = data;
    const employee = await createEmployee(cred.user.uid, employeeData);

    // 4. Sign the secondary app out so it holds no lingering session
    await signOut(secondaryAuth);

    return employee;
  } catch (err: any) {
    // Roll back the orphaned auth account if the Firestore write failed
    if (createdUid && secondaryAuth.currentUser?.uid === createdUid) {
      try {
        await secondaryAuth.currentUser.delete();
      } catch {
        /* best effort */
      }
    }
    throw err;
  } finally {
    // Clean up the secondary app instance
    const existing = getApps().find((a) => a.name === SECONDARY_APP_NAME);
    if (existing) {
      await deleteApp(existing).catch(() => {
        /* ignore */
      });
    }
  }
};
