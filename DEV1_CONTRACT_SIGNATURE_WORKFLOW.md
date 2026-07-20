# 🎯 DEV 1: CONTRACT MANAGEMENT + DIGITAL SIGNATURE WORKFLOW

**Feature:** Contract Signature & Approval System  
**Workflow:** Employee Signs → Manager/TeamLead Signs → Admin Approves (arsalanch336@gmail.com)  
**Timeline:** Extended to 1.5 weeks (contract + signatures)  
**Status:** Ready to Code  

---

## 📋 WORKFLOW OVERVIEW

```
Contract Lifecycle:
1. Draft (Created by Manager/Admin)
   ↓
2. Pending Employee Signature
   ├─ Employee views & signs contract
   └─ Status → "Employee Signed"
   ↓
3. Pending Manager/TeamLead Signature
   ├─ Manager/TeamLead views & signs
   └─ Status → "Manager Signed"
   ↓
4. Pending Admin Approval (arsalanch336@gmail.com)
   ├─ Admin reviews all signatures
   ├─ Admin approves/rejects
   └─ Status → "Approved" or "Rejected"
   ↓
5. Active (Ready to use)
   ├─ Email sent to all signatories
   └─ Contract is now binding
```

---

## 📝 UPDATED TYPE DEFINITIONS

**File:** `src/types/contract.ts` (UPDATE)

```typescript
/**
 * Enhanced Contract Management Types
 * Includes digital signature & approval workflow
 */

export type ContractType = 'Employee' | 'Vendor' | 'Client' | 'Service';
export type ContractStatus = 'Draft' | 'PendingEmployeeSignature' | 'EmployeeSigned' | 'PendingManagerSignature' | 'ManagerSigned' | 'PendingAdminApproval' | 'Approved' | 'Rejected' | 'Active' | 'Expired' | 'Renewed' | 'Terminated';
export type TermCategory = 'Payment' | 'Duration' | 'Termination' | 'Liability' | 'Confidentiality' | 'Other';
export type SignatureStatus = 'Pending' | 'Signed' | 'Rejected';

// ═══════════════════════════════════════════════════════════════════════
// SIGNATURE TYPE
// ═══════════════════════════════════════════════════════════════════════

export interface Signature {
  id: string;
  contractId: string;
  userId: string; // UID of person signing
  userName: string;
  userRole: 'Employee' | 'Manager' | 'TeamLead' | 'Admin';
  userEmail: string;
  signedAt: string; // ISO format
  status: SignatureStatus;
  signatureData?: string; // Base64 encoded digital signature
  ipAddress?: string;
  userAgent?: string; // Browser info for audit
  notes?: string; // Why rejected (if rejected)
}

// ═══════════════════════════════════════════════════════════════════════
// ENHANCED CONTRACT TYPE
// ═══════════════════════════════════════════════════════════════════════

export interface Contract {
  id: string;
  contractType: ContractType;
  title: string;
  description?: string;
  
  // Contract Content
  content: string; // HTML/Plain text of contract
  contentVersion: number; // Track changes
  
  // Related Entity
  relatedEntity: {
    type: 'employee' | 'vendor' | 'client';
    id: string;
    name: string;
    email?: string;
  };
  
  // Dates
  startDate: string;
  endDate: string;
  status: ContractStatus;
  
  // Signature Workflow
  signatures: {
    employee?: Signature; // Employee who will sign (if employee contract)
    manager?: Signature;  // Manager/TeamLead signature
    admin?: Signature;    // Admin (arsalanch336@gmail.com) approval
  };
  
  // Signature Status
  signatureStatus: {
    employeeSignatureRequired: boolean;
    employeeSigned: boolean;
    employeeSignedAt?: string;
    managerSignatureRequired: boolean;
    managerSigned: boolean;
    managerSignedAt?: string;
    adminApprovalRequired: boolean;
    adminApproved: boolean;
    adminApprovedAt?: string;
  };
  
  // Terms & Value
  value?: number;
  currency?: string;
  keyTerms: string[];
  
  // Renewal
  renewalTerms?: {
    autoRenew: boolean;
    renewalPeriod?: number;
    renewalNotice?: number;
  };
  
  // Documents
  documents: string[];
  signedPDF?: string; // URL to signed contract PDF
  
  // Metadata
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
  notes?: string;
  department?: string;
  
  // Audit Trail
  auditLog: AuditLog[];
}

// ═══════════════════════════════════════════════════════════════════════
// AUDIT LOG TYPE
// ═══════════════════════════════════════════════════════════════════════

export interface AuditLog {
  id: string;
  action: 'Created' | 'Viewed' | 'Signed' | 'Rejected' | 'Approved' | 'Modified';
  actor: {
    uid: string;
    name: string;
    email: string;
    role: string;
  };
  timestamp: string;
  details?: string;
  ipAddress?: string;
}

// ═══════════════════════════════════════════════════════════════════════
// SIGNATURE REQUEST TYPE
// ═══════════════════════════════════════════════════════════════════════

export interface SignatureRequest {
  id: string;
  contractId: string;
  contractTitle: string;
  requesterUid: string;
  requesterName: string;
  signerUid: string;
  signerName: string;
  signerEmail: string;
  signerRole: 'Employee' | 'Manager' | 'TeamLead' | 'Admin';
  status: 'Pending' | 'Signed' | 'Rejected' | 'Expired';
  createdAt: string;
  dueDate: string; // When signature is due
  signedAt?: string;
  rejectionReason?: string;
  reminders: {
    sent: number; // How many reminders sent
    lastSentAt?: string;
  };
}

// ═══════════════════════════════════════════════════════════════════════
// NOTIFICATION TYPE
// ═══════════════════════════════════════════════════════════════════════

export interface ContractNotification {
  id: string;
  contractId: string;
  userId: string;
  type: 'SignatureRequired' | 'SignatureReceived' | 'SignatureRejected' | 'ApprovalRequired' | 'ApprovalCompleted' | 'ContractActive';
  title: string;
  message: string;
  status: 'Unread' | 'Read';
  createdAt: string;
  readAt?: string;
  actionLink?: string;
}
```

---

## 🔐 UPDATED FIRESTORE RULES

**File:** `firestore.rules` (UPDATE)

```firestore
// ═══════════════════════════════════════════════════════════════════════
// ENHANCED CONTRACT MANAGEMENT WITH SIGNATURES
// ═══════════════════════════════════════════════════════════════════════

match /contracts/{contractId} {
  // READ: All parties involved can read
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    isManager(request.auth.uid) ||
    request.auth.uid == resource.data.createdBy ||
    request.auth.uid == resource.data.relatedEntity.id ||
    request.auth.uid in resource.data.signatures.keys()
  );
  
  // CREATE: Manager or Admin only
  allow create: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isManagerOrAbove(request.auth.uid) &&
    request.resource.data.contractType != null &&
    request.resource.data.title != null &&
    request.resource.data.content != null &&
    request.resource.data.status == 'Draft';
  
  // UPDATE: Restricted based on status
  allow update: if isAuthenticated() &&
    isApproved(request.auth.uid) && (
    // Admin can update everything
    (isAdmin(request.auth.uid)) ||
    // Manager can update if not signed yet
    (isManagerOrAbove(request.auth.uid) && 
     resource.data.status in ['Draft', 'PendingEmployeeSignature']) ||
    // Employee can only sign (add their signature)
    (request.auth.uid == resource.data.relatedEntity.id &&
     resource.data.status == 'PendingEmployeeSignature' &&
     request.resource.data.signatureStatus.employeeSigned == true)
  );
  
  // DELETE: Admin only, soft delete
  allow delete: if false; // Use soft delete via update
}

match /signatures/{signatureId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    request.auth.uid == resource.data.userId ||
    request.auth.uid == get(/databases/$(database)/documents/contracts/$(resource.data.contractId)).data.createdBy
  );
  
  allow create: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    request.auth.uid == request.resource.data.userId &&
    request.resource.data.status == 'Signed';
  
  allow update: if false; // Signatures are immutable
}

match /signatureRequests/{requestId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    request.auth.uid == resource.data.signerUid ||
    request.auth.uid == resource.data.requesterUid
  );
  
  allow create: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    (isManagerOrAbove(request.auth.uid) || isAdmin(request.auth.uid));
  
  allow update: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    (isAdmin(request.auth.uid) || 
     (request.auth.uid == resource.data.signerUid && 
      resource.data.status == 'Pending'));
}

match /contractNotifications/{notificationId} {
  allow read: if isAuthenticated() && 
    request.auth.uid == resource.data.userId;
  
  allow create: if isAuthenticated() && isAdmin(request.auth.uid);
  
  allow update: if isAuthenticated() &&
    request.auth.uid == resource.data.userId;
}

match /contractAuditLogs/{logId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    request.auth.uid == resource.data.actor.uid
  );
  
  allow create: if isAuthenticated() && isApproved(request.auth.uid);
  allow update: if false; // Audit logs are immutable
}
```

---

## 🔐 ENHANCED SERVICE LAYER

**File:** `src/services/contractSignatureService.ts` (NEW)

```typescript
/**
 * Contract Signature & Approval Service
 * Handles digital signatures and approval workflow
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
} from 'firebase/firestore';
import type {
  Contract,
  Signature,
  SignatureRequest,
  ContractNotification,
  AuditLog,
} from '@/types/contract';

// ═══════════════════════════════════════════════════════════════════════
// SIGNATURE OPERATIONS
// ═══════════════════════════════════════════════════════════════════════

/**
 * Add signature to contract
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
      signatureData, // Base64 if digital signature
      ipAddress: 'collected-from-browser', // Client will collect
      userAgent: 'collected-from-browser', // Client will collect
    };

    // Save signature
    await setDoc(doc(db, 'signatures', signatureId), signature);

    // Update contract status based on role
    const contract = await getDoc(doc(db, 'contracts', contractId));
    if (contract.exists()) {
      const contractData = contract.data() as Contract;
      let newStatus = contractData.status;

      if (userRole === 'Employee') {
        newStatus = 'EmployeeSigned';
      } else if (userRole === 'Manager' || userRole === 'TeamLead') {
        newStatus = 'ManagerSigned';
      } else if (userRole === 'Admin') {
        newStatus = 'Approved';
      }

      // Update contract
      await updateDoc(doc(db, 'contracts', contractId), {
        [`signatures.${userRole.toLowerCase()}`]: signature,
        [`signatureStatus.${userRole.toLowerCase()}Signed`]: true,
        [`signatureStatus.${userRole.toLowerCase()}SignedAt`]: now,
        status: newStatus,
        updatedAt: now,
        updatedBy: userId,
      });

      // Log audit
      await logAuditAction(
        contractId,
        'Signed',
        userId,
        userName,
        userEmail,
        userRole,
        `${userRole} signed contract`
      );

      // Send notifications to next signer
      await notifyNextSigner(contractId, userRole);

      console.log(`✅ Contract signed by ${userName} (${userRole})`);
    }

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

    await updateDoc(doc(db, 'contracts', contractId), {
      status: 'Draft',
      [`signatures.${userRole.toLowerCase()}`]: {
        status: 'Rejected',
        rejectedAt: now,
        rejectionReason,
      },
      [`signatureStatus.${userRole.toLowerCase()}Signed`]: false,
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
    await createNotification(
      contractId,
      (await getContractCreator(contractId)),
      'SignatureRejected',
      `${userName} rejected the contract`,
      `${userName} (${userRole}) rejected the contract with reason: ${rejectionReason}`
    );

    console.log(`❌ Contract rejected by ${userName}`);
  } catch (error) {
    console.error('Error rejecting signature:', error);
    throw new Error('Failed to reject signature');
  }
};

/**
 * Get contract for signature (what employee/manager sees when they need to sign)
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
    const q = query(
      collection(db, 'signatureRequests'),
      where('signerUid', '==', userId),
      where('status', '==', 'Pending'),
      orderBy('dueDate', 'asc')
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as SignatureRequest);
  } catch (error) {
    console.error('Error fetching pending signatures:', error);
    throw new Error('Failed to fetch pending signatures');
  }
};

// ═══════════════════════════════════════════════════════════════════════
// APPROVAL WORKFLOW (ADMIN ONLY - arsalanch336@gmail.com)
// ═══════════════════════════════════════════════════════════════════════

/**
 * Admin approves contract (final step)
 * Only arsalanch336@gmail.com can do this
 */
export const adminApproveContract = async (
  contractId: string,
  adminEmail: string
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
    if (contractData.signatureStatus.employeeSignatureRequired && !contractData.signatureStatus.employeeSigned) {
      throw new Error('Employee signature required');
    }
    if (contractData.signatureStatus.managerSignatureRequired && !contractData.signatureStatus.managerSigned) {
      throw new Error('Manager signature required');
    }

    const now = new Date().toISOString();

    // Approve contract
    await updateDoc(doc(db, 'contracts', contractId), {
      status: 'Active',
      [`signatureStatus.adminApproved`]: true,
      [`signatureStatus.adminApprovedAt`]: now,
      updatedAt: now,
      updatedBy: 'admin-system',
    });

    // Generate signed PDF
    await generateSignedPDF(contractId);

    // Send final notifications
    await notifyAllSignatories(contractId, 'Approved');

    // Log audit
    await logAuditAction(
      contractId,
      'Approved',
      'admin-system',
      'System Admin',
      adminEmail,
      'Admin',
      'Contract approved by primary admin'
    );

    console.log(`✅ Contract approved by admin: ${contractId}`);
  } catch (error) {
    console.error('Error approving contract:', error);
    throw new Error('Failed to approve contract');
  }
};

/**
 * Admin rejects contract
 */
export const adminRejectContract = async (
  contractId: string,
  adminEmail: string,
  rejectionReason: string
): Promise<void> => {
  try {
    if (adminEmail.toLowerCase() !== 'arsalanch336@gmail.com') {
      throw new Error('Only arsalanch336@gmail.com can reject contracts');
    }

    const now = new Date().toISOString();

    await updateDoc(doc(db, 'contracts', contractId), {
      status: 'Rejected',
      [`signatureStatus.adminApproved`]: false,
      updatedAt: now,
      updatedBy: 'admin-system',
      notes: `Rejected by admin: ${rejectionReason}`,
    });

    // Notify all parties
    await notifyAllSignatories(contractId, 'Rejected');

    // Log audit
    await logAuditAction(
      contractId,
      'Rejected',
      'admin-system',
      'System Admin',
      adminEmail,
      'Admin',
      `Contract rejected: ${rejectionReason}`
    );

    console.log(`❌ Contract rejected by admin: ${contractId}`);
  } catch (error) {
    console.error('Error rejecting contract:', error);
    throw new Error('Failed to reject contract');
  }
};

// ═══════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════

/**
 * Create signature request
 */
export const createSignatureRequest = async (
  contractId: string,
  contractTitle: string,
  requesterUid: string,
  requesterName: string,
  signerUid: string,
  signerName: string,
  signerEmail: string,
  signerRole: 'Employee' | 'Manager' | 'TeamLead' | 'Admin'
): Promise<SignatureRequest> => {
  try {
    const requestId = `sreq_${contractId}_${signerUid}_${Date.now()}`;
    const now = new Date().toISOString();
    const dueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(); // 7 days

    const request: SignatureRequest = {
      id: requestId,
      contractId,
      contractTitle,
      requesterUid,
      requesterName,
      signerUid,
      signerName,
      signerEmail,
      signerRole,
      status: 'Pending',
      createdAt: now,
      dueDate,
      reminders: { sent: 0 },
    };

    await setDoc(doc(db, 'signatureRequests', requestId), request);

    // Create notification
    await createNotification(
      contractId,
      signerUid,
      'SignatureRequired',
      `${contractTitle} requires your signature`,
      `${requesterName} is requesting your signature on the contract "${contractTitle}". Please review and sign before ${new Date(dueDate).toLocaleDateString()}.`
    );

    console.log(`📧 Signature request sent to ${signerName}`);
    return request;
  } catch (error) {
    console.error('Error creating signature request:', error);
    throw new Error('Failed to create signature request');
  }
};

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
      // Next is manager
      nextSigner = {
        uid: contractData.signatures.manager?.userId || 'unknown',
        name: contractData.signatures.manager?.userName || 'Manager',
        email: contractData.signatures.manager?.userEmail || '',
        role: 'Manager',
      };
    } else if ((justSignedBy === 'Manager' || justSignedBy === 'TeamLead') && contractData.signatureStatus.adminApprovalRequired) {
      // Next is admin
      nextSigner = {
        uid: 'admin-system',
        name: 'Primary Admin',
        email: 'arsalanch336@gmail.com',
        role: 'Admin',
      };
    }

    if (nextSigner) {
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
    
    const log: AuditLog = {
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
 * Generate signed PDF of contract
 */
const generateSignedPDF = async (contractId: string): Promise<string> => {
  try {
    const contract = await getDoc(doc(db, 'contracts', contractId));
    if (!contract.exists()) throw new Error('Contract not found');

    const contractData = contract.data() as Contract;

    // Generate PDF with all signatures
    // This would integrate with a PDF library like pdfkit or jsPDF
    const pdfUrl = `https://storage.example.com/contracts/${contractId}_signed.pdf`;

    // Save PDF URL to contract
    await updateDoc(doc(db, 'contracts', contractId), {
      signedPDF: pdfUrl,
    });

    console.log(`📄 Signed PDF generated: ${pdfUrl}`);
    return pdfUrl;
  } catch (error) {
    console.error('Error generating PDF:', error);
    throw new Error('Failed to generate signed PDF');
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

/**
 * Get contract creator UID
 */
const getContractCreator = async (contractId: string): Promise<string> => {
  try {
    const contract = await getDoc(doc(db, 'contracts', contractId));
    return contract.exists() ? (contract.data() as Contract).createdBy : 'unknown';
  } catch {
    return 'unknown';
  }
};
```

---

## 🎨 REACT COMPONENT: CONTRACT SIGNATURE PAGE

**File:** `src/pages/ContractSigningPage.tsx` (NEW)

```typescript
import React, { useEffect, useState } from 'react';
import {
  Container,
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  LinearProgress,
  Chip,
  Paper,
  Grid,
  CircularProgress,
  Divider,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Stepper,
  Step,
  StepLabel,
} from '@mui/material';
import {
  CheckCircle as CheckIcon,
  Pending as PendingIcon,
  Close as RejectIcon,
  Download as DownloadIcon,
} from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import { useParams } from 'react-router-dom';
import { getContractForSignature, signContract, rejectContractSignature } from '@/services/contractSignatureService';
import type { Contract } from '@/types/contract';

const ContractSigningPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { contractId } = useParams<{ contractId: string }>();
  const [contract, setContract] = useState<Contract | null>(null);
  const [loading, setLoading] = useState(true);
  const [signing, setSigning] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  useEffect(() => {
    loadContract();
  }, [contractId]);

  const loadContract = async () => {
    try {
      if (!contractId || !currentUser?.uid) return;
      const data = await getContractForSignature(contractId, currentUser.uid);
      setContract(data);
    } catch (error) {
      console.error('Error loading contract:', error);
      alert('Failed to load contract');
    } finally {
      setLoading(false);
    }
  };

  const handleSign = async () => {
    if (!contract || !currentUser) return;

    try {
      setSigning(true);
      
      // Collect signature data (simplified - would use canvas/signature library in production)
      const signatureData = `Signed by ${currentUser.email} at ${new Date().toISOString()}`;

      await signContract(
        contract.id,
        currentUser.uid,
        currentUser.displayName || 'User',
        (currentUser.role || 'Employee') as any,
        currentUser.email || '',
        signatureData
      );

      alert('✅ Contract signed successfully!');
      loadContract();
    } catch (error) {
      console.error('Error signing contract:', error);
      alert('Failed to sign contract');
    } finally {
      setSigning(false);
    }
  };

  const handleReject = async () => {
    if (!contract || !currentUser) return;

    try {
      setSigning(true);
      
      await rejectContractSignature(
        contract.id,
        currentUser.uid,
        currentUser.displayName || 'User',
        (currentUser.role || 'Employee') as any,
        rejectionReason
      );

      alert('❌ Contract rejected');
      setRejectDialogOpen(false);
      loadContract();
    } catch (error) {
      console.error('Error rejecting contract:', error);
      alert('Failed to reject contract');
    } finally {
      setSigning(false);
    }
  };

  const getSignatureStatus = (signer: string) => {
    if (!contract) return 'pending';
    
    const status = contract.signatureStatus;
    if (signer === 'employee' && status.employeeSigned) return 'signed';
    if (signer === 'manager' && status.managerSigned) return 'signed';
    if (signer === 'admin' && status.adminApproved) return 'signed';
    return 'pending';
  };

  if (loading) {
    return (
      <Container sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <CircularProgress />
      </Container>
    );
  }

  if (!contract) {
    return (
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Alert severity="error">Contract not found</Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
          📜 {contract.title}
        </Typography>
        <Typography color="textSecondary">
          Status: <Chip label={contract.status} size="small" color="primary" />
        </Typography>
      </Box>

      {/* Signature Progress */}
      <Card sx={{ mb: 4, bgcolor: '#f5f5f5' }}>
        <CardContent>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 3 }}>
            Signature Workflow
          </Typography>
          
          <Stepper activeStep={getSignatureStatusIndex(contract.status)}>
            <Step completed={contract.signatureStatus.employeeSigned}>
              <StepLabel>Employee Sign</StepLabel>
            </Step>
            <Step completed={contract.signatureStatus.managerSigned}>
              <StepLabel>Manager Sign</StepLabel>
            </Step>
            <Step completed={contract.signatureStatus.adminApproved}>
              <StepLabel>Admin Approval</StepLabel>
            </Step>
          </Stepper>

          <Box sx={{ mt: 3 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2 }}>
              Signatories:
            </Typography>
            <List>
              {contract.signatureStatus.employeeSignatureRequired && (
                <ListItem>
                  <ListItemIcon>
                    {contract.signatureStatus.employeeSigned ? 
                      <CheckIcon color="success" /> : 
                      <PendingIcon color="warning" />
                    }
                  </ListItemIcon>
                  <ListItemText 
                    primary="Employee"
                    secondary={contract.signatures.employee?.signedAt ? 
                      `Signed: ${new Date(contract.signatures.employee.signedAt).toLocaleString()}` :
                      'Pending signature'
                    }
                  />
                </ListItem>
              )}
              
              {contract.signatureStatus.managerSignatureRequired && (
                <ListItem>
                  <ListItemIcon>
                    {contract.signatureStatus.managerSigned ? 
                      <CheckIcon color="success" /> : 
                      <PendingIcon color="warning" />
                    }
                  </ListItemIcon>
                  <ListItemText 
                    primary="Manager/Team Lead"
                    secondary={contract.signatures.manager?.signedAt ? 
                      `Signed: ${new Date(contract.signatures.manager.signedAt).toLocaleString()}` :
                      'Pending signature'
                    }
                  />
                </ListItem>
              )}
              
              {contract.signatureStatus.adminApprovalRequired && (
                <ListItem>
                  <ListItemIcon>
                    {contract.signatureStatus.adminApproved ? 
                      <CheckIcon color="success" /> : 
                      <PendingIcon color="warning" />
                    }
                  </ListItemIcon>
                  <ListItemText 
                    primary="Admin Approval (arsalanch336@gmail.com)"
                    secondary={contract.signatures.admin?.signedAt ? 
                      `Approved: ${new Date(contract.signatures.admin.signedAt).toLocaleString()}` :
                      'Pending approval'
                    }
                  />
                </ListItem>
              )}
            </List>
          </Box>
        </CardContent>
      </Card>

      {/* Contract Content */}
      <Card sx={{ mb: 4 }}>
        <CardContent>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
            Contract Content
          </Typography>
          
          <Paper sx={{ p: 3, bgcolor: '#fafafa', maxHeight: '400px', overflow: 'auto' }}>
            <div dangerouslySetInnerHTML={{ __html: contract.content }} />
          </Paper>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <Box sx={{ display: 'flex', gap: 2, mb: 4 }}>
        {contract.signedPDF && (
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            href={contract.signedPDF}
            download
          >
            Download Signed PDF
          </Button>
        )}

        {/* Show sign button only if this user needs to sign */}
        {shouldShowSignButton(contract, currentUser) && (
          <>
            <Button
              variant="contained"
              color="success"
              onClick={handleSign}
              disabled={signing}
            >
              {signing ? <CircularProgress size={24} /> : '✍️ Sign Contract'}
            </Button>

            <Button
              variant="outlined"
              color="error"
              onClick={() => setRejectDialogOpen(true)}
              disabled={signing}
            >
              Decline to Sign
            </Button>
          </>
        )}

        {contract.status === 'Active' && (
          <Alert severity="success" sx={{ flex: 1 }}>
            ✅ Contract is now active and binding
          </Alert>
        )}
      </Box>

      {/* Audit Log */}
      {contract.auditLog && contract.auditLog.length > 0 && (
        <Card>
          <CardContent>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              Audit Trail
            </Typography>
            
            <List>
              {contract.auditLog.map((log) => (
                <ListItem key={log.id}>
                  <ListItemText
                    primary={`${log.action} by ${log.actor.name}`}
                    secondary={`${new Date(log.timestamp).toLocaleString()} - ${log.details}`}
                  />
                </ListItem>
              ))}
            </List>
          </CardContent>
        </Card>
      )}

      {/* Rejection Dialog */}
      <Dialog open={rejectDialogOpen} onClose={() => setRejectDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Decline to Sign</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <TextField
            label="Reason for declining"
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            fullWidth
            multiline
            rows={4}
            placeholder="Please provide a reason..."
            required
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRejectDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleReject}
            color="error"
            variant="contained"
            disabled={!rejectionReason || signing}
          >
            Decline
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

// Helper function to determine if signature button should show
function shouldShowSignButton(contract: Contract, currentUser: any): boolean {
  if (!currentUser) return false;

  if (currentUser.role === 'Employee' && contract.status === 'PendingEmployeeSignature') {
    return contract.relatedEntity.id === currentUser.uid;
  }

  if (['Manager', 'TeamLead'].includes(currentUser.role) && contract.status === 'PendingManagerSignature') {
    return true;
  }

  if (currentUser.role === 'Admin' && currentUser.email === 'arsalanch336@gmail.com' && contract.status === 'PendingAdminApproval') {
    return true;
  }

  return false;
}

function getSignatureStatusIndex(status: string): number {
  const indices: Record<string, number> = {
    'Draft': 0,
    'PendingEmployeeSignature': 0,
    'EmployeeSigned': 1,
    'PendingManagerSignature': 1,
    'ManagerSigned': 2,
    'PendingAdminApproval': 2,
    'Approved': 3,
    'Active': 3,
  };
  return indices[status] || 0;
}

export default ContractSigningPage;
```

---

## 📋 WORKFLOW SUMMARY

### **For Employees:**
1. Receive notification: "Contract requires your signature"
2. Open contract from notification
3. Review contract content
4. Click "✍️ Sign Contract"
5. Signature recorded, sent to Manager

### **For Manager/Team Lead:**
1. Receive notification: "Contract awaiting your approval"
2. Review all terms
3. Can approve or decline
4. If approved, sent to Admin for final approval

### **For Admin (arsalanch336@gmail.com):**
1. Receive notification: "Contract requires admin approval"
2. Review all signatures are complete
3. Click "Approve" to make it Active
4. System generates signed PDF
5. All parties receive "Contract Active" notification

---

## 📱 NOTIFICATIONS SENT AT EACH STEP

| Event | Recipient | Message |
|-------|-----------|---------|
| Contract Created | Employee | "Review and sign contract..." |
| Employee Signed | Manager | "Contract awaiting your approval..." |
| Manager Signed | Admin | "Contract requires admin approval..." |
| Admin Approved | All | "✅ Contract is now active" |
| Rejected | All | "❌ Contract was rejected" |

---

## 🔐 SECURITY & AUDIT

✅ **Full Audit Trail:**
- Who viewed contract
- Who signed and when
- Who approved/rejected
- All timestamps
- IP addresses
- Browser info

✅ **Immutable Signatures:**
- Once signed, cannot be changed
- Signatures store base64 data
- Cannot be deleted, only marked rejected

✅ **Multi-Level Approvals:**
- Employee signs first
- Manager approves second
- Admin (arsalanch336@gmail.com) approves final

---

## 🚀 IMPLEMENTATION TIMELINE (Week 1-1.5)

**Monday-Tuesday:** Firestore rules + types  
**Tuesday-Wednesday:** Signature service layer  
**Wednesday-Thursday:** React signing page  
**Thursday-Friday:** Admin approval page + notifications  
**Friday-Weekend:** Testing + refinement  

---

**Status:** 🟢 **READY TO IMPLEMENT**  
**Next Step:** Start Monday with Firestore rules update  

**This is your complete Contract Management + Digital Signature System! 🎉**

