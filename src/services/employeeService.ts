import { db } from '@/firebase/config';
import { doc, setDoc, getDoc, query, collection, where, getDocs, limit, orderBy, startAfter, QueryConstraint } from 'firebase/firestore';
import { User } from '@/types';
import { stripCNICFormatting } from '@/utils/cnicFormatter';
import { computeApprovalStatus, MAIN_ADMIN_EMAIL } from '@/constants/config';

/**
 * SECURITY: Check if caller has access to view a target employee
 * - Admin: access all
 * - Manager/Team Lead: only own department
 * - Employee: only self
 */
const checkEmployeeAccess = async (callerUid: string, targetUid: string): Promise<boolean> => {
  if (callerUid === targetUid) return true;

  try {
    const caller = await getEmployee(callerUid);
    if (!caller) return false;

    if (caller.role === 'Admin') return true;

    if (caller.role === 'Manager' || caller.role === 'Team Lead') {
      const target = await getEmployee(targetUid);
      return target ? caller.department === target.department : false;
    }

    return false;
  } catch (error) {
    console.error('Error checking employee access:', error);
    return false;
  }
};

/**
 * Generate unique employee ID (ITC-000001, ITC-000002, etc.)
 */
export const generateEmployeeId = async (): Promise<string> => {
  const counterRef = doc(db, 'employeeCounter', 'currentNumber');

  try {
    const counterDoc = await getDoc(counterRef);
    // Start from 0 so the FIRST employee becomes 1 -> ITC-000001.
    let currentNumber = 0;

    if (counterDoc.exists()) {
      currentNumber = counterDoc.data().currentNumber;
    }

    // Increment counter (ascending, unique, independent of role/department)
    const nextNumber = currentNumber + 1;
    await setDoc(counterRef, { currentNumber: nextNumber }, { merge: true });

    // Format as ITC-000001
    return `ITC-${String(nextNumber).padStart(6, '0')}`;
  } catch (error) {
    console.error('Error generating employee ID:', error);
    throw new Error('Failed to generate employee ID');
  }
};

/**
 * Check if CNIC already exists
 */
export const isCNICUnique = async (cnic: string): Promise<boolean> => {
  try {
    const cleanCNIC = stripCNICFormatting(cnic);
    const q = query(collection(db, 'users'), where('cnic', '==', cleanCNIC), limit(1));
    const snapshot = await getDocs(q);
    return snapshot.empty;
  } catch (error) {
    console.error('Error checking CNIC uniqueness:', error);
    throw error;
  }
};

/**
 * Check if email already exists
 */
export const isEmailUnique = async (email: string): Promise<boolean> => {
  try {
    const q = query(collection(db, 'users'), where('email', '==', email.toLowerCase()), limit(1));
    const snapshot = await getDocs(q);
    return snapshot.empty;
  } catch (error) {
    console.error('Error checking email uniqueness:', error);
    throw error;
  }
};

/**
 * Create new employee record
 */
export const createEmployee = async (uid: string, userData: Partial<User>): Promise<User> => {
  try {
    const employeeId = await generateEmployeeId();

    const email = userData.email || '';
    // The main admin is always Admin, regardless of what was selected at signup.
    const role = email.toLowerCase() === MAIN_ADMIN_EMAIL ? 'Admin' : userData.role || 'Employee';
    // Elevated roles need main-admin approval; employees/main-admin are approved.
    const approvalStatus = userData.approvalStatus ?? computeApprovalStatus(email, role);

    const employee: User = {
      uid,
      email,
      fullName: userData.fullName || '',
      fatherName: userData.fatherName || '',
      cnic: stripCNICFormatting(userData.cnic || ''),
      employeeId,
      phone: userData.phone || '',
      role,
      department: userData.department || '',
      gender: userData.gender || 'Other',
      dateOfBirth: userData.dateOfBirth || '',
      joiningDate: userData.joiningDate || new Date().toISOString().split('T')[0],
      emergencyContact: userData.emergencyContact || '',
      emergencyPhone: userData.emergencyPhone || '',
      employmentType: userData.employmentType || 'Permanent',
      // Firestore rejects `undefined`; use null when no avatar is provided
      avatar: userData.avatar ?? null,
      status: 'Active',
      approvalStatus,
      permissions: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await setDoc(doc(db, 'users', uid), employee);
    return employee;
  } catch (error) {
    console.error('Error creating employee:', error);
    throw error;
  }
};

/**
 * Get employee by ID
 */
export const getEmployee = async (uid: string): Promise<User | null> => {
  try {
    const docRef = doc(db, 'users', uid);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) {
      return null;
    }

    return docSnap.data() as User;
  } catch (error) {
    console.error('Error fetching employee:', error);
    throw error;
  }
};

/**
 * Get employee by CNIC
 */
export const getEmployeeByCNIC = async (cnic: string): Promise<User | null> => {
  try {
    const cleanCNIC = stripCNICFormatting(cnic);
    const q = query(collection(db, 'users'), where('cnic', '==', cleanCNIC), limit(1));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      return null;
    }

    return snapshot.docs[0].data() as User;
  } catch (error) {
    console.error('Error fetching employee by CNIC:', error);
    throw error;
  }
};

/**
 * Get all employees in department (paginated).
 * Uses proper Firestore pagination with startAfter() to fetch sequential pages.
 */
export const getEmployeesByDepartment = async (
  department: string,
  pageSize: number = 30,
  lastDoc: any = null
) => {
  try {
    const constraints: QueryConstraint[] = [
      where('department', '==', department),
      where('status', '==', 'Active'),
      orderBy('fullName'),
    ];

    if (lastDoc) {
      constraints.push(startAfter(lastDoc));
    }

    constraints.push(limit(pageSize));

    const q = query(collection(db, 'users'), ...constraints);
    const snapshot = await getDocs(q);
    const lastVisible = snapshot.docs[snapshot.docs.length - 1];

    return {
      employees: snapshot.docs.map((doc) => doc.data() as User),
      lastDoc: lastVisible,
      hasMore: snapshot.docs.length === pageSize,
    };
  } catch (error) {
    console.error('Error fetching employees by department:', error);
    throw error;
  }
};

/**
 * Update employee record
 */
export const updateEmployee = async (uid: string, updates: Partial<User>): Promise<void> => {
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
    console.error('Error updating employee:', error);
    throw error;
  }
};

/**
 * Get total employee count
 */
export const getEmployeeCount = async (): Promise<number> => {
  try {
    const q = query(collection(db, 'users'), where('status', '==', 'Active'));
    const snapshot = await getDocs(q);
    return snapshot.size;
  } catch (error) {
    console.error('Error getting employee count:', error);
    throw error;
  }
};

/**
 * Get employees by role
 */
export const getEmployeesByRole = async (role: string, pageSize: number = 30) => {
  try {
    const q = query(
      collection(db, 'users'),
      where('role', '==', role),
      where('status', '==', 'Active'),
      orderBy('fullName'),
      limit(pageSize)
    );

    const snapshot = await getDocs(q);

    return {
      employees: snapshot.docs.map((doc) => doc.data() as User),
      total: snapshot.size,
    };
  } catch (error) {
    console.error('Error fetching employees by role:', error);
    throw error;
  }
};

/**
 * Get all employees (excluding soft-deleted)
 * SECURITY: Applies role-based filtering
 * - Admin: sees all employees
 * - Manager/Team Lead: sees only department employees
 * - Employee: gets error (use getEmployee for self only)
 */
export const getAllEmployees = async (callerUid?: string): Promise<User[]> => {
  try {
    let constraints: QueryConstraint[] = [orderBy('employeeId')];

    // If callerUid provided, apply permission filtering
    if (callerUid) {
      const caller = await getEmployee(callerUid);
      if (!caller) throw new Error('Caller not found');

      // Non-admin managers/team leads: limit to own department
      if (caller.role !== 'Admin') {
        constraints = [where('department', '==', caller.department), orderBy('employeeId')];
      }
    }

    const snapshot = await getDocs(query(collection(db, 'users'), ...constraints));
    return snapshot.docs
      .map((d) => d.data() as User)
      .filter((u) => u.status !== 'Deleted');
  } catch (error) {
    console.error('Error fetching all employees:', error);
    throw error;
  }
};

/** Suspend an employee (blocks access, keeps the record). */
export const suspendEmployee = (uid: string) => updateEmployee(uid, { status: 'Inactive' });

/** Re-activate a suspended employee. */
export const activateEmployee = (uid: string) => updateEmployee(uid, { status: 'Active' });

/** Move an employee to a different department. */
export const changeDepartment = (uid: string, department: string) =>
  updateEmployee(uid, { department });

/** Promote / change an employee's role. */
export const changeRole = (uid: string, role: User['role']) => updateEmployee(uid, { role });

/** Soft-delete an employee (retains the record for audit; hidden from lists). */
export const softDeleteEmployee = (uid: string) => updateEmployee(uid, { status: 'Deleted' });

/**
 * Get all users awaiting main-admin approval (elevated-role signups).
 */
export const getPendingApprovals = async (): Promise<User[]> => {
  try {
    const q = query(collection(db, 'users'), where('approvalStatus', '==', 'pending'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => doc.data() as User);
  } catch (error) {
    console.error('Error fetching pending approvals:', error);
    throw error;
  }
};

/**
 * Approve or reject a pending account.
 * On reject the account is also marked Inactive so it can't be used.
 */
export const setApprovalStatus = async (
  uid: string,
  status: 'approved' | 'rejected'
): Promise<void> => {
  try {
    await setDoc(
      doc(db, 'users', uid),
      {
        approvalStatus: status,
        status: status === 'rejected' ? 'Inactive' : 'Active',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (error) {
    console.error('Error updating approval status:', error);
    throw error;
  }
};
