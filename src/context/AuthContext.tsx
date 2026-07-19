import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { auth, db } from '@/firebase/config';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { User } from '@/types';

interface AuthContextType {
  currentUser: User | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, userData: Partial<User>) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    console.log('[AuthContext] Setting up auth state listener');

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      console.log('[AuthContext] Auth state changed:', user ? `User: ${user.email}` : 'No user');

      if (user) {
        try {
          // Fetch user data from Firestore
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists()) {
            console.log('[AuthContext] User data loaded from Firestore');
            setCurrentUser(userDoc.data() as User);
          } else {
            console.log('[AuthContext] User data not found in Firestore');
          }
          setFirebaseUser(user);
        } catch (err) {
          console.error('[AuthContext] Error fetching user data:', err);
          setError('Failed to load user data');
        }
      } else {
        console.log('[AuthContext] No authenticated user');
        setCurrentUser(null);
        setFirebaseUser(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const login = async (email: string, password: string) => {
    try {
      setError(null);
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      setError(err.message || 'Failed to login');
      throw err;
    }
  };

  const signup = async (email: string, password: string, _userData: Partial<User>) => {
    try {
      setError(null);
      await createUserWithEmailAndPassword(auth, email, password);
      // Note: Full employee data (CNIC, department, etc.) is set up during
      // registration/signup components which write the Firestore profile.
    } catch (err: any) {
      setError(err.message || 'Failed to signup');
      throw err;
    }
  };

  const logout = async () => {
    try {
      setError(null);
      await signOut(auth);
    } catch (err: any) {
      setError(err.message || 'Failed to logout');
      throw err;
    }
  };

  // Re-fetch the current user's Firestore profile. Needed right after signup,
  // where the profile document is written AFTER the auth listener first runs.
  const refreshUser = async () => {
    if (!auth.currentUser) return;
    try {
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (userDoc.exists()) {
        setCurrentUser(userDoc.data() as User);
        setFirebaseUser(auth.currentUser);
      }
    } catch (err) {
      console.error('Error refreshing user data:', err);
    }
  };

  const value: AuthContextType = {
    currentUser,
    firebaseUser,
    loading,
    error,
    login,
    signup,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
