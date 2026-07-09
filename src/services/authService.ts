import { db } from '@/firebase/config';
import { doc, setDoc, getDoc, query, collection, where, getDocs, limit } from 'firebase/firestore';
import { User } from '@/types';
import { stripCNICFormatting } from '@/utils/cnicFormatter';

// Note: Employee ID generation is now in employeeService.ts

// Get user by ID
export const getUserById = async (uid: string): Promise<User | null> => {
  try {
    const userDoc = await getDoc(doc(db, 'users', uid));
    return userDoc.exists() ? (userDoc.data() as User) : null;
  } catch (error) {
    console.error('Error fetching user:', error);
    return null;
  }
};

// Get user by email
export const getUserByEmail = async (email: string): Promise<User | null> => {
  try {
    const q = query(collection(db, 'users'), where('email', '==', email.toLowerCase()), limit(1));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      return null;
    }

    return snapshot.docs[0].data() as User;
  } catch (error) {
    console.error('Error fetching user by email:', error);
    return null;
  }
};

// Update user document
export const updateUser = async (uid: string, updates: Partial<User>) => {
  try {
    const updateData: Record<string, any> = {
      ...updates,
      cnic: updates.cnic ? stripCNICFormatting(updates.cnic) : undefined,
      updatedAt: new Date().toISOString(),
    };

    // Remove undefined fields
    Object.keys(updateData).forEach((key) => updateData[key] === undefined && delete updateData[key]);

    await setDoc(doc(db, 'users', uid), updateData, { merge: true });
  } catch (error) {
    console.error('Error updating user:', error);
    throw error;
  }
};
