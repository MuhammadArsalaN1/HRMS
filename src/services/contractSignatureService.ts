/**
 * Contract Signature & Approval Service
 * Handles digital signatures and approval workflow
 * Workflow: Employee Signs → Manager/TeamLead Signs → Admin (arsalanch336@gmail.com) Approves → Active
 */

import { db } from '@/firebase/config';
import {
  collection,
  doc,
  getDocs,
  query,
  where,
  setDoc,
  updateDoc,
  getDoc,
  orderBy,
  Timestamp,
  QueryConstraint,
} from 'firebase/firestore';
import type {
  Contract,
  Signature,
  SignatureRequest,
  ContractNotification,
  ContractAuditLog,
} from '@/types/index';

/**
 * Sign contract for employee/manager/team lead
 */
export const signContract = async (
  contractId: string,
  userId: string,
  userName: string,
  userRole: 'Employee' | 'Manager' | 'TeamLead' | 'Admin',
  userEmail: string,
  signatureData?: string
): Promise<Signature> => {
  try {
    const signatureId = `sig_${contractId}_${userId}_${Date.now()}`;
    const now = new Date().toISOString();

    const signature: Signature = {
      id: signatureId,
      contractId,
      userId,
      userName,
      userRole,
      userEmail,
      status: 'Signed',
      signedAt: now,
      signatureData,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
    };

    // Save signature document
    await setDoc(doc(db, 'signatures', signatureId), signature);

    // Fetch current contract
    const contractSnap = await getDoc(doc(db, 'contracts', contractId));
    if (!contractSnap.exists()) throw new Error('Contract not found');

    const contractData = contractSnap.data() as Contract;
    let newStatus = contractData.status;

    // Determine new status based on who signed
    if (userRole === 'Employee' && contractData.status === 'PendingEmployeeSignature') {
      newStatus = 'EmployeeSigned';
    } else if (
      (userRole === 'Manager' || userRole === 'TeamLead') &&
      contractData.status === 'PendingManagerSignature'
    ) {
      newStatus = 'ManagerSigned';
    }

    // Update contract with signature
    const signatureKey = userRole.toLowerCase();
    const signatureStatusKey = `signatureStatus.${signatureKey}Signed`;
    const signatureTimeKey = `signatureStatus.${signatureKey}SignedAt`;

    await updateDoc(doc(db, 'contracts', contractId), {
      [`signatures.${signatureKey}`]: signature,
      [signatureStatusKey]: true,
      [signatureTimeKey]: now,
      status: newStatus,
      updatedAt: now,
      updatedBy: userId,
    });

    // Log audit action
    await logAuditAction(
      contractId,
      'Signed',
      userId,
      userName,
      userEmail,
      userRole,
      `${userRole} signed contract`
    );

    // Notify next signer
    await notifyNextSigner(contractId, userRole);

    console.log(`✅ Contract signed by ${userName} (${userRole})`);
    return signature;
  } catch (error) {
    console.error('Error signing contract:', error);
    throw new Error('Failed to sign contract');
  }
};

/**
 * Reject contract signature
 */
export const rejectContractSignature = async (
  contractId: string,
  userId: string,
  userName: string,
  userRole: 'Employee' | 'Manager' | 'TeamLead',
  rejectionReason: string
): Promise<void> => {
  try {
    const now = new Date().toISOString();
    const signatureKey = userRole.toLowerCase();

    await updateDoc(doc(db, 'contracts', contractId), {
      status: 'Draft',
      [`signatures.${signatureKey}`]: {
        status: 'Rejected',
        rejectedAt: now,
        rejectionReason,
      },
      [`signatureStatus.${signatureKey}Signed`]: false,
      updatedAt: now,
      updatedBy: userId,
    });

    // Log audit
    await logAuditAction(
      contractId,
      'Rejected',
      userId,
      userName,
      '',
      userRole,
      `Contract rejected: ${rejectionReason}`
    );

    // Notify requester
    const contract = await getDoc(doc(db, 'contracts', contractId));
    if (contract.exists()) {
      const contractData = contract.data() as Contract;
      await createNotification(
        contractId,
        contractData.createdBy,
        'SignatureRejected',
        `Contract rejected by ${userName}`,
        `${userName} (${userRole}) rejected the contract with reason: ${rejectionReason}`
      );
    }

    console.log(`❌ Contract rejected by ${userName}`);
  } catch (error) {
    console.error('Error rejecting signature:', error);
    throw new Error('Failed to reject signature');
  }
};

/**
 * Get contract for signature viewing
 */
export const getContractForSignature = async (
  contractId: string,
  userId: string
): Promise<Contract | null> => {
  try {
    const contract = await getDoc(doc(db, 'contracts', contractId));

    if (!contract.exists()) return null;

    const contractData = contract.data() as Contract;

    // Verify user should see this
    const canView =
      contractData.createdBy === userId ||
      contractData.relatedEntity.id === userId ||
      contractData.signatures.manager?.userId === userId ||
      contractData.signatures.admin?.userId === userId;

    if (!canView) throw new Error('Permission denied');

    // Log view
    await logAuditAction(
      contractId,
      'Viewed',
      userId,
      'User',
      '',
      'Employee',
      'Viewed contract for signing'
    );

    return contractData;
  } catch (error) {
    console.error('Error fetching contract:', error);
    throw new Error('Failed to fetch contract');
  }
};

/**
 * Get pending signatures for user
 */
export const getPendingSignatures = async (userId: string): Promise<SignatureRequest[]> => {
  try {
    const constraints: QueryConstraint[] = [
      where('signerUid', '==', userId),
      where('status', '==', 'Pending'),
      orderBy('dueDate', 'asc'),
    ];

    const q = query(collection(db, 'signatureRequests'), ...constraints);
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => doc.data() as SignatureRequest);
  } catch (error) {
    console.error('Error fetching pending signatures:', error);
    throw new Error('Failed to fetch pending signatures');
  }
};

/**
 * Admin approves contract (final step)
 * Only arsalanch336@gmail.com can do this
 */
export const adminApproveContract = async (
  contractId: string,
  adminEmail: string,
  adminUid: string,
  adminName: string
): Promise<void> => {
  try {
    // Verify this is the primary admin
    if (adminEmail.toLowerCase() !== 'arsalanch336@gmail.com') {
      throw new Error('Only arsalanch336@gmail.com can approve contracts');
    }

    const contract = await getDoc(doc(db, 'contracts', contractId));
    if (!contract.exists()) throw new Error('Contract not found');

    const contractData = contract.data() as Contract;

    // Verify all required signatures are present
    if (
      contractData.signatureStatus.employeeSignatureRequired &&
      !contractData.signatureStatus.employeeSigned
    ) {
      throw new Error('Employee signature required');
    }
    if (
      contractData.signatureStatus.managerSignatureRequired &&
      !contractData.signatureStatus.managerSigned
    ) {
      throw new Error('Manager signature required');
    }

    const now = new Date().toISOString();
    const signatureId = `sig_${contractId}_admin_${Date.now()}`;

    // Create admin signature
    const adminSignature: Signature = {
      id: signatureId,
      contractId,
      userId: adminUid,
      userName: adminName,
      userRole: 'Admin',
      userEmail: adminEmail,
      status: 'Signed',
      signedAt: now,
    };

    // Approve contract
    await updateDoc(doc(db, 'contracts', contractId), {
      status: 'Active',
      ['signatures.admin']: adminSignature,
      ['signatureStatus.adminApproved']: true,
      ['signatureStatus.adminApprovedAt']: now,
      updatedAt: now,
      updatedBy: adminUid,
    });

    // Send final notifications
    await notifyAllSignatories(contractId, 'Approved');

    // Log audit
    await logAuditAction(
      contractId,
      'Approved',
      adminUid,
      adminName,
      adminEmail,
      'Admin',
      'Contract approved by primary admin'
    );

    console.log(`✅ Contract approved by admin: ${contractId}`);
  } catch (error) {
    console.error('Error approving contract:', error);
    throw error;
  }
};

/**
 * Admin rejects contract
 */
export const adminRejectContract = async (
  contractId: string,
  adminEmail: string,
  adminUid: string,
  adminName: string,
  rejectionReason: string
): Promise<void> => {
  try {
    if (adminEmail.toLowerCase() !== 'arsalanch336@gmail.com') {
      throw new Error('Only arsalanch336@gmail.com can reject contracts');
    }

    const now = new Date().toISOString();

    await updateDoc(doc(db, 'contracts', contractId), {
      status: 'Rejected',
      ['signatureStatus.adminApproved']: false,
      updatedAt: now,
      updatedBy: adminUid,
      notes: `Rejected by admin: ${rejectionReason}`,
    });

    // Notify all parties
    await notifyAllSignatories(contractId, 'Rejected');

    // Log audit
    await logAuditAction(
      contractId,
      'Rejected',
      adminUid,
      adminName,
      adminEmail,
      'Admin',
      `Contract rejected: ${rejectionReason}`
    );

    console.log(`❌ Contract rejected by admin: ${contractId}`);
  } catch (error) {
    console.error('Error rejecting contract:', error);
    throw error;
  }
};

/**
 * Get contracts requiring user action
 */
export const getContractsRequiringAction = async (userId: string, userRole: string): Promise<Contract[]> => {
  try {
    const constraints: QueryConstraint[] = [isAuthenticated()];

    if (userRole === 'Employee') {
      constraints.push(
        where('status', '==', 'PendingEmployeeSignature'),
        where('relatedEntity.id', '==', userId)
      );
    } else if (userRole === 'Manager' || userRole === 'TeamLead') {
      constraints.push(where('status', '==', 'PendingManagerSignature'));
    } else if (userRole === 'Admin') {
      constraints.push(where('status', '==', 'PendingAdminApproval'));
    }

    if (constraints.length === 1) return [];

    const q = query(collection(db, 'contracts'), ...constraints);
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => doc.data() as Contract);
  } catch (error) {
    console.error('Error fetching contracts:', error);
    return [];
  }
};

/**
 * Get all contracts for user (created or involved in signature)
 */
export const getUserContracts = async (userId: string): Promise<Contract[]> => {
  try {
    const q = query(
      collection(db, 'contracts'),
      where('createdBy', '==', userId),
      orderBy('createdAt', 'desc')
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => doc.data() as Contract);
  } catch (error) {
    console.error('Error fetching user contracts:', error);
    return [];
  }
};

// ═════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═════════════════════════════════════════════════════════════════════

/**
 * Notify next signer in workflow
 */
const notifyNextSigner = async (contractId: string, justSignedBy: string): Promise<void> => {
  try {
    const contract = await getDoc(doc(db, 'contracts', contractId));
    if (!contract.exists()) return;

    const contractData = contract.data() as Contract;
    let nextSigner: { uid: string; name: string; email: string; role: string } | null = null;

    if (justSignedBy === 'Employee' && contractData.signatureStatus.managerSignatureRequired) {
      nextSigner = {
        uid: contractData.signatures.manager?.userId || 'unknown',
        name: contractData.signatures.manager?.userName || 'Manager',
        email: contractData.signatures.manager?.userEmail || '',
        role: 'Manager',
      };
    } else if (
      (justSignedBy === 'Manager' || justSignedBy === 'TeamLead') &&
      contractData.signatureStatus.adminApprovalRequired
    ) {
      nextSigner = {
        uid: 'admin-system',
        name: 'Primary Admin',
        email: 'arsalanch336@gmail.com',
        role: 'Admin',
      };
    }

    if (nextSigner && nextSigner.uid !== 'unknown') {
      await createNotification(
        contractId,
        nextSigner.uid,
        'SignatureRequired',
        `${contractData.title} awaiting your approval`,
        `Contract "${contractData.title}" is ready for your signature/approval.`
      );
    }
  } catch (error) {
    console.error('Error notifying next signer:', error);
  }
};

/**
 * Create notification
 */
const createNotification = async (
  contractId: string,
  userId: string,
  type: string,
  title: string,
  message: string
): Promise<void> => {
  try {
    const notificationId = `notif_${contractId}_${userId}_${Date.now()}`;

    const notification: ContractNotification = {
      id: notificationId,
      contractId,
      userId,
      type: type as any,
      title,
      message,
      status: 'Unread',
      createdAt: new Date().toISOString(),
      actionLink: `/contracts/${contractId}`,
    };

    await setDoc(doc(db, 'contractNotifications', notificationId), notification);
  } catch (error) {
    console.error('Error creating notification:', error);
  }
};

/**
 * Log audit action
 */
const logAuditAction = async (
  contractId: string,
  action: string,
  actorUid: string,
  actorName: string,
  actorEmail: string,
  actorRole: string,
  details: string
): Promise<void> => {
  try {
    const logId = `audit_${contractId}_${Date.now()}`;

    const log: ContractAuditLog = {
      id: logId,
      action: action as any,
      actor: {
        uid: actorUid,
        name: actorName,
        email: actorEmail,
        role: actorRole,
      },
      timestamp: new Date().toISOString(),
      details,
    };

    await setDoc(doc(db, 'contractAuditLogs', logId), log);
  } catch (error) {
    console.error('Error logging audit action:', error);
  }
};

/**
 * Notify all signatories
 */
const notifyAllSignatories = async (contractId: string, status: string): Promise<void> => {
  try {
    const contract = await getDoc(doc(db, 'contracts', contractId));
    if (!contract.exists()) return;

    const contractData = contract.data() as Contract;

    if (contractData.signatures.employee) {
      await createNotification(
        contractId,
        contractData.signatures.employee.userId,
        status === 'Approved' ? 'ApprovalCompleted' : 'Rejected',
        `Contract ${status.toLowerCase()}`,
        `The contract "${contractData.title}" has been ${status.toLowerCase()} by the admin.`
      );
    }

    if (contractData.signatures.manager) {
      await createNotification(
        contractId,
        contractData.signatures.manager.userId,
        status === 'Approved' ? 'ApprovalCompleted' : 'Rejected',
        `Contract ${status.toLowerCase()}`,
        `The contract "${contractData.title}" has been ${status.toLowerCase()} by the admin.`
      );
    }
  } catch (error) {
    console.error('Error notifying signatories:', error);
  }
};

function isAuthenticated(): QueryConstraint {
  return where('id', '!=', '');
}
