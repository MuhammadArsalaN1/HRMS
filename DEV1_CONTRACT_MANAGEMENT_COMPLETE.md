# 🎯 DEV 1: CONTRACT MANAGEMENT - COMPLETE IMPLEMENTATION

**Developer:** Dev 1  
**Feature:** Contract Management System  
**Timeline:** Week 1 (Monday - Friday)  
**Status:** Ready to Code  
**Complexity:** ⭐⭐⭐ Medium  

---

## 📋 OVERVIEW

Build a complete contract management system for employees, vendors, and clients. Track lifecycle, renewals, and compliance.

**What you'll build:**
- Contract creation & management
- Contract renewal tracking
- Expiry alerts
- Document storage & versioning
- Status tracking
- Role-based access

---

## 🏗️ ARCHITECTURE

```
Frontend (React)
├── Pages
│   └── ContractManagement.tsx (main page)
├── Components
│   ├── ContractList.tsx (table view)
│   ├── ContractForm.tsx (create/edit dialog)
│   ├── ContractDetails.tsx (detail view)
│   └── RenewalTracker.tsx (renewal widget)
├── Services
│   └── contractService.ts (all API calls)
└── Types
    └── contract.ts (TypeScript types)

Backend (Firestore)
├── collections/
│   ├── contracts (main data)
│   ├── contractTerms (reusable terms)
│   ├── contractRenewal (renewal tracking)
│   └── contractDocuments (file storage)
└── firestore.rules (security)
```

---

## 📝 STEP-BY-STEP IMPLEMENTATION

### STEP 1: Update Firestore Rules

**File:** `firestore.rules`

Add these rules at the end, before the `DEFAULT: DENY ALL` section:

```firestore
// ═══════════════════════════════════════════════════════════════════════
// CONTRACT MANAGEMENT
// Track contracts for employees, vendors, clients
// ═══════════════════════════════════════════════════════════════════════

match /contracts/{contractId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    isManager(request.auth.uid) ||
    request.auth.uid == resource.data.createdBy
  );
  
  allow create: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isManagerOrAbove(request.auth.uid) &&
    request.resource.data.contractType != null &&
    request.resource.data.title != null &&
    request.resource.data.startDate != null &&
    request.resource.data.endDate != null &&
    request.resource.data.status != null;
  
  allow update, delete: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isManagerOrAbove(request.auth.uid);
}

match /contractTerms/{termId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid);
  
  allow create, update, delete: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isAdmin(request.auth.uid) &&
    request.resource.data.name != null &&
    request.resource.data.category != null;
}

match /contractRenewal/{renewalId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    isManagerOrAbove(request.auth.uid)
  );
  
  allow create, update: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isManagerOrAbove(request.auth.uid) &&
    request.resource.data.contractId != null &&
    request.resource.data.renewalDate != null;
}

match /contractDocuments/{docId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid);
  
  allow create: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    request.resource.data.uploadedBy == request.auth.uid &&
    request.resource.data.contractId != null;
  
  allow delete: if isAuthenticated() &&
    (request.auth.uid == resource.data.uploadedBy || 
     isManagerOrAbove(request.auth.uid));
}
```

**Deploy:**
```bash
firebase deploy --only firestore:rules
```

---

### STEP 2: Create Type Definitions

**File:** `src/types/contract.ts`

```typescript
/**
 * Contract Management Types
 * For employees, vendors, clients, and service agreements
 */

export type ContractType = 'Employee' | 'Vendor' | 'Client' | 'Service';
export type ContractStatus = 'Draft' | 'Active' | 'Expired' | 'Renewed' | 'Terminated';
export type TermCategory = 'Payment' | 'Duration' | 'Termination' | 'Liability' | 'Confidentiality' | 'Other';

// ═══════════════════════════════════════════════════════════════════════
// CONTRACT TYPE
// ═══════════════════════════════════════════════════════════════════════

export interface Contract {
  id: string;
  contractType: ContractType;
  title: string;
  description?: string;
  
  // Related Entity
  relatedEntity: {
    type: 'employee' | 'vendor' | 'client';
    id: string;
    name: string;
    email?: string;
  };
  
  // Dates
  startDate: string; // ISO format
  endDate: string;   // ISO format
  status: ContractStatus;
  
  // Terms
  value?: number;
  currency?: string;
  keyTerms: string[]; // e.g., ["Confidentiality", "Non-compete"]
  
  // Renewal
  renewalTerms?: {
    autoRenew: boolean;
    renewalPeriod?: number; // months
    renewalNotice?: number; // days before expiry to notify
  };
  
  // Documents
  documents: string[]; // document IDs
  
  // Metadata
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
  
  // Additional fields
  notes?: string;
  department?: string;
  approvedBy?: string;
  approvedAt?: string;
  expiryAlert?: boolean;
}

// ═══════════════════════════════════════════════════════════════════════
// CONTRACT TERM TYPE (Reusable contract terms library)
// ═══════════════════════════════════════════════════════════════════════

export interface ContractTerm {
  id: string;
  name: string;
  description: string;
  applicableTo: ContractType[];
  mandatory: boolean;
  category: TermCategory;
  template?: string; // Default text
  createdAt: string;
  updatedAt: string;
}

// ═══════════════════════════════════════════════════════════════════════
// CONTRACT RENEWAL TYPE
// ═══════════════════════════════════════════════════════════════════════

export interface ContractRenewal {
  id: string;
  contractId: string;
  contractTitle: string;
  renewalDate: string; // ISO format
  status: 'Pending' | 'Approved' | 'Rejected' | 'Renewed' | 'Not Renewed';
  proposedTerms?: {
    newEndDate?: string;
    newValue?: number;
    changes?: string[];
  };
  notes?: string;
  createdAt: string;
  processedAt?: string;
  processedBy?: string;
  notificationSent: boolean;
  notificationSentAt?: string;
}

// ═══════════════════════════════════════════════════════════════════════
// CONTRACT DOCUMENT TYPE
// ═══════════════════════════════════════════════════════════════════════

export interface ContractDocument {
  id: string;
  contractId: string;
  name: string;
  type: 'PDF' | 'Word' | 'Image' | 'Excel' | 'Other';
  url: string;
  size: number; // bytes
  uploadedBy: string;
  uploadedAt: string;
  version: number;
  isLatest: boolean;
  description?: string;
}

// ═══════════════════════════════════════════════════════════════════════
// ALERT TYPE
// ═══════════════════════════════════════════════════════════════════════

export interface ContractAlert {
  id: string;
  contractId: string;
  type: 'Expiring Soon' | 'Renewal Pending' | 'Terminated' | 'Update Required';
  message: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}
```

---

### STEP 3: Create Service Layer

**File:** `src/services/contractService.ts`

```typescript
/**
 * Contract Management Service
 * Handles all contract operations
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
  deleteDoc,
  getDoc,
  Timestamp,
  orderBy,
  limit,
} from 'firebase/firestore';
import type {
  Contract,
  ContractTerm,
  ContractRenewal,
  ContractDocument,
  ContractAlert,
} from '@/types/contract';

// ═══════════════════════════════════════════════════════════════════════
// CONTRACT OPERATIONS
// ═══════════════════════════════════════════════════════════════════════

/**
 * Get all contracts (role-based filtering applied by caller)
 */
export const getAllContracts = async (): Promise<Contract[]> => {
  try {
    const q = query(
      collection(db, 'contracts'),
      orderBy('createdAt', 'desc')
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as Contract);
  } catch (error) {
    console.error('Error fetching contracts:', error);
    throw new Error('Failed to fetch contracts');
  }
};

/**
 * Get contracts by status
 */
export const getContractsByStatus = async (
  status: string
): Promise<Contract[]> => {
  try {
    const q = query(
      collection(db, 'contracts'),
      where('status', '==', status),
      orderBy('createdAt', 'desc')
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as Contract);
  } catch (error) {
    console.error('Error fetching contracts by status:', error);
    throw new Error('Failed to fetch contracts');
  }
};

/**
 * Get contracts by type
 */
export const getContractsByType = async (
  contractType: string
): Promise<Contract[]> => {
  try {
    const q = query(
      collection(db, 'contracts'),
      where('contractType', '==', contractType),
      orderBy('createdAt', 'desc')
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as Contract);
  } catch (error) {
    console.error('Error fetching contracts by type:', error);
    throw new Error('Failed to fetch contracts');
  }
};

/**
 * Get contract by ID
 */
export const getContractById = async (contractId: string): Promise<Contract | null> => {
  try {
    const snapshot = await getDoc(doc(db, 'contracts', contractId));
    return snapshot.exists() ? (snapshot.data() as Contract) : null;
  } catch (error) {
    console.error('Error fetching contract:', error);
    throw new Error('Failed to fetch contract');
  }
};

/**
 * Create new contract
 */
export const createContract = async (
  contract: Omit<Contract, 'id' | 'createdAt' | 'updatedAt' | 'updatedBy'>,
  creatorUid: string
): Promise<Contract> => {
  try {
    const contractId = `contract_${Date.now()}`;
    const now = new Date().toISOString();

    const newContract: Contract = {
      ...contract,
      id: contractId,
      createdAt: now,
      updatedAt: now,
      createdBy: creatorUid,
    };

    await setDoc(doc(db, 'contracts', contractId), newContract);
    
    console.log(`✅ Contract created: ${contractId}`);
    return newContract;
  } catch (error) {
    console.error('Error creating contract:', error);
    throw new Error('Failed to create contract');
  }
};

/**
 * Update contract
 */
export const updateContract = async (
  contractId: string,
  updates: Partial<Contract>,
  updaterUid: string
): Promise<void> => {
  try {
    await updateDoc(doc(db, 'contracts', contractId), {
      ...updates,
      updatedAt: new Date().toISOString(),
      updatedBy: updaterUid,
    });
    
    console.log(`✅ Contract updated: ${contractId}`);
  } catch (error) {
    console.error('Error updating contract:', error);
    throw new Error('Failed to update contract');
  }
};

/**
 * Delete contract (soft delete - mark as Terminated)
 */
export const deleteContract = async (contractId: string): Promise<void> => {
  try {
    await updateDoc(doc(db, 'contracts', contractId), {
      status: 'Terminated',
      updatedAt: new Date().toISOString(),
    });
    
    console.log(`✅ Contract deleted: ${contractId}`);
  } catch (error) {
    console.error('Error deleting contract:', error);
    throw new Error('Failed to delete contract');
  }
};

/**
 * Get contracts expiring soon (within X days)
 */
export const getExpiringContracts = async (
  daysUntilExpiry: number = 30
): Promise<Contract[]> => {
  try {
    const now = new Date();
    const futureDate = new Date(now.getTime() + daysUntilExpiry * 24 * 60 * 60 * 1000);

    const q = query(
      collection(db, 'contracts'),
      where('status', '==', 'Active')
    );
    
    const snapshot = await getDocs(q);
    const contracts = snapshot.docs.map(doc => doc.data() as Contract);

    return contracts.filter(contract => {
      const endDate = new Date(contract.endDate);
      return endDate >= now && endDate <= futureDate;
    }).sort((a, b) => {
      const aDate = new Date(a.endDate).getTime();
      const bDate = new Date(b.endDate).getTime();
      return aDate - bDate;
    });
  } catch (error) {
    console.error('Error fetching expiring contracts:', error);
    throw new Error('Failed to fetch expiring contracts');
  }
};

/**
 * Get contracts expiring today or overdue
 */
export const getUrgentContracts = async (): Promise<Contract[]> => {
  try {
    const today = new Date();
    
    const q = query(
      collection(db, 'contracts'),
      where('status', 'in', ['Active', 'Expired'])
    );
    
    const snapshot = await getDocs(q);
    const contracts = snapshot.docs.map(doc => doc.data() as Contract);

    return contracts.filter(contract => {
      const endDate = new Date(contract.endDate);
      return endDate <= today;
    });
  } catch (error) {
    console.error('Error fetching urgent contracts:', error);
    return [];
  }
};

// ═══════════════════════════════════════════════════════════════════════
// RENEWAL OPERATIONS
// ═══════════════════════════════════════════════════════════════════════

/**
 * Create contract renewal request
 */
export const createContractRenewal = async (
  renewal: Omit<ContractRenewal, 'id' | 'createdAt' | 'notificationSent' | 'notificationSentAt'>
): Promise<ContractRenewal> => {
  try {
    const renewalId = `renewal_${renewal.contractId}_${Date.now()}`;
    const now = new Date().toISOString();

    const newRenewal: ContractRenewal = {
      ...renewal,
      id: renewalId,
      createdAt: now,
      notificationSent: false,
    };

    await setDoc(doc(db, 'contractRenewal', renewalId), newRenewal);
    
    console.log(`✅ Renewal created: ${renewalId}`);
    return newRenewal;
  } catch (error) {
    console.error('Error creating renewal:', error);
    throw new Error('Failed to create contract renewal');
  }
};

/**
 * Get renewal status for contract
 */
export const getContractRenewalStatus = async (
  contractId: string
): Promise<ContractRenewal | null> => {
  try {
    const q = query(
      collection(db, 'contractRenewal'),
      where('contractId', '==', contractId),
      orderBy('createdAt', 'desc'),
      limit(1)
    );

    const snapshot = await getDocs(q);
    return snapshot.empty ? null : (snapshot.docs[0].data() as ContractRenewal);
  } catch (error) {
    console.error('Error fetching renewal status:', error);
    return null;
  }
};

/**
 * Get all pending renewals
 */
export const getPendingRenewals = async (): Promise<ContractRenewal[]> => {
  try {
    const q = query(
      collection(db, 'contractRenewal'),
      where('status', '==', 'Pending'),
      orderBy('renewalDate', 'asc')
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as ContractRenewal);
  } catch (error) {
    console.error('Error fetching pending renewals:', error);
    throw new Error('Failed to fetch renewals');
  }
};

/**
 * Approve renewal
 */
export const approveRenewal = async (
  renewalId: string,
  newEndDate: string,
  processedByUid: string
): Promise<void> => {
  try {
    // Update renewal
    await updateDoc(doc(db, 'contractRenewal', renewalId), {
      status: 'Approved',
      processedAt: new Date().toISOString(),
      processedBy: processedByUid,
    });

    // Get renewal to find contract
    const renewal = await getDoc(doc(db, 'contractRenewal', renewalId));
    if (renewal.exists()) {
      const renewalData = renewal.data() as ContractRenewal;
      
      // Update contract
      await updateContract(
        renewalData.contractId,
        {
          status: 'Renewed',
          endDate: newEndDate,
        },
        processedByUid
      );
    }

    console.log(`✅ Renewal approved: ${renewalId}`);
  } catch (error) {
    console.error('Error approving renewal:', error);
    throw new Error('Failed to approve renewal');
  }
};

/**
 * Reject renewal
 */
export const rejectRenewal = async (
  renewalId: string,
  processedByUid: string
): Promise<void> => {
  try {
    await updateDoc(doc(db, 'contractRenewal', renewalId), {
      status: 'Rejected',
      processedAt: new Date().toISOString(),
      processedBy: processedByUid,
    });

    console.log(`✅ Renewal rejected: ${renewalId}`);
  } catch (error) {
    console.error('Error rejecting renewal:', error);
    throw new Error('Failed to reject renewal');
  }
};

// ═══════════════════════════════════════════════════════════════════════
// DOCUMENT OPERATIONS
// ═══════════════════════════════════════════════════════════════════════

/**
 * Add document to contract
 */
export const addContractDocument = async (
  contractId: string,
  document: Omit<ContractDocument, 'id' | 'version' | 'isLatest'>
): Promise<ContractDocument> => {
  try {
    const docId = `doc_${contractId}_${Date.now()}`;

    const newDoc: ContractDocument = {
      ...document,
      id: docId,
      version: 1,
      isLatest: true,
    };

    await setDoc(doc(db, 'contractDocuments', docId), newDoc);
    
    console.log(`✅ Document added: ${docId}`);
    return newDoc;
  } catch (error) {
    console.error('Error adding document:', error);
    throw new Error('Failed to add document');
  }
};

/**
 * Get documents for contract
 */
export const getContractDocuments = async (
  contractId: string
): Promise<ContractDocument[]> => {
  try {
    const q = query(
      collection(db, 'contractDocuments'),
      where('contractId', '==', contractId)
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as ContractDocument);
  } catch (error) {
    console.error('Error fetching documents:', error);
    throw new Error('Failed to fetch documents');
  }
};

/**
 * Delete document
 */
export const deleteContractDocument = async (docId: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, 'contractDocuments', docId));
    console.log(`✅ Document deleted: ${docId}`);
  } catch (error) {
    console.error('Error deleting document:', error);
    throw new Error('Failed to delete document');
  }
};

// ═══════════════════════════════════════════════════════════════════════
// STATISTICS & REPORTING
// ═══════════════════════════════════════════════════════════════════════

/**
 * Get contract statistics
 */
export const getContractStats = async (): Promise<{
  total: number;
  active: number;
  expired: number;
  expiringIn30Days: number;
}> => {
  try {
    const allContracts = await getAllContracts();
    const expiring = await getExpiringContracts(30);
    
    const stats = {
      total: allContracts.length,
      active: allContracts.filter(c => c.status === 'Active').length,
      expired: allContracts.filter(c => c.status === 'Expired').length,
      expiringIn30Days: expiring.length,
    };

    return stats;
  } catch (error) {
    console.error('Error calculating stats:', error);
    throw new Error('Failed to calculate statistics');
  }
};

/**
 * Export contracts to CSV
 */
export const exportContractsToCSV = async (): Promise<string> => {
  try {
    const contracts = await getAllContracts();
    
    const headers = ['ID', 'Title', 'Type', 'Status', 'Start Date', 'End Date', 'Value', 'Related Entity'];
    const rows = contracts.map(c => [
      c.id,
      c.title,
      c.contractType,
      c.status,
      new Date(c.startDate).toLocaleDateString(),
      new Date(c.endDate).toLocaleDateString(),
      c.value || 'N/A',
      c.relatedEntity.name,
    ]);

    const csv = [
      headers.join(','),
      ...rows.map(r => r.map(v => `"${v}"`).join(',')),
    ].join('\n');

    return csv;
  } catch (error) {
    console.error('Error exporting contracts:', error);
    throw new Error('Failed to export contracts');
  }
};
```

---

### STEP 4: Create React Components

**File:** `src/pages/ContractManagement.tsx`

```typescript
import React, { useEffect, useState } from 'react';
import {
  Container,
  Box,
  Card,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Select,
  MenuItem,
  CircularProgress,
  Chip,
  Alert,
  Grid,
  Paper,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  FileDownload as DownloadIcon,
  Info as InfoIcon,
  Refresh as RefreshIcon,
  Download as CSVDownloadIcon,
} from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import {
  getAllContracts,
  createContract,
  updateContract,
  deleteContract,
  getExpiringContracts,
  getContractStats,
  exportContractsToCSV,
} from '@/services/contractService';
import type { Contract, ContractType, ContractStatus } from '@/types/contract';

const ContractManagement: React.FC = () => {
  const { currentUser } = useAuth();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  const [stats, setStats] = useState<any>(null);
  const [expiringContracts, setExpiringContracts] = useState<Contract[]>([]);
  const [filter, setFilter] = useState<'all' | 'active' | 'expiring' | 'expired'>('all');
  
  const [formData, setFormData] = useState<Partial<Contract>>({
    contractType: 'Employee',
    status: 'Draft',
    keyTerms: [],
    documents: [],
  });

  const isAdmin = currentUser?.role === 'Admin';
  const isManager = ['Admin', 'Manager', 'Team Lead'].includes(currentUser?.role || '');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [contractsData, statsData, expiringData] = await Promise.all([
        getAllContracts(),
        getContractStats(),
        getExpiringContracts(30),
      ]);
      
      setContracts(contractsData);
      setStats(statsData);
      setExpiringContracts(expiringData);
    } catch (error) {
      console.error('Error loading data:', error);
      alert('Failed to load contracts');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      await loadData();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSaveContract = async () => {
    if (!formData.title || !formData.startDate || !formData.endDate) {
      alert('Please fill all required fields');
      return;
    }

    try {
      if (editingContract) {
        await updateContract(
          editingContract.id,
          formData as Contract,
          currentUser?.uid || ''
        );
      } else {
        await createContract(
          formData as Omit<Contract, 'id' | 'createdAt' | 'updatedAt' | 'updatedBy'>,
          currentUser?.uid || ''
        );
      }
      setOpenDialog(false);
      setFormData({
        contractType: 'Employee',
        status: 'Draft',
        keyTerms: [],
        documents: [],
      });
      await loadData();
    } catch (error) {
      console.error('Error saving contract:', error);
      alert('Failed to save contract');
    }
  };

  const handleDeleteContract = async (contractId: string) => {
    if (window.confirm('Are you sure you want to delete this contract?')) {
      try {
        await deleteContract(contractId);
        await loadData();
      } catch (error) {
        console.error('Error deleting contract:', error);
        alert('Failed to delete contract');
      }
    }
  };

  const handleExportCSV = async () => {
    try {
      const csv = await exportContractsToCSV();
      const element = document.createElement('a');
      element.setAttribute('href', 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv));
      element.setAttribute('download', `contracts_${new Date().toISOString().split('T')[0]}.csv`);
      element.style.display = 'none';
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
    } catch (error) {
      console.error('Error exporting:', error);
      alert('Failed to export contracts');
    }
  };

  const getStatusColor = (status: ContractStatus) => {
    const colors: Record<ContractStatus, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
      'Active': 'success',
      'Draft': 'info',
      'Expired': 'error',
      'Renewed': 'success',
      'Terminated': 'error',
    };
    return colors[status] || 'default';
  };

  const getFilteredContracts = () => {
    switch (filter) {
      case 'active':
        return contracts.filter(c => c.status === 'Active');
      case 'expired':
        return contracts.filter(c => c.status === 'Expired');
      case 'expiring':
        return expiringContracts;
      default:
        return contracts;
    }
  };

  const filteredContracts = getFilteredContracts();

  if (loading) {
    return (
      <Container sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <CircularProgress />
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      {/* Header */}
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          📜 Contract Management
        </Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Tooltip title="Refresh contracts">
            <IconButton onClick={handleRefresh} disabled={refreshing}>
              <RefreshIcon />
            </IconButton>
          </Tooltip>
          {isManager && (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => {
                setEditingContract(null);
                setFormData({ contractType: 'Employee', status: 'Draft', keyTerms: [], documents: [] });
                setOpenDialog(true);
              }}
            >
              New Contract
            </Button>
          )}
        </Box>
      </Box>

      {/* Statistics Cards */}
      {stats && (
        <Grid container spacing={2} sx={{ mb: 4 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Paper sx={{ p: 2, textAlign: 'center', bgcolor: '#e3f2fd' }}>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>{stats.total}</Typography>
              <Typography variant="body2" color="textSecondary">Total Contracts</Typography>
            </Paper>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Paper sx={{ p: 2, textAlign: 'center', bgcolor: '#c8e6c9' }}>
              <Typography variant="h5" sx={{ fontWeight: 700, color: '#2e7d32' }}>{stats.active}</Typography>
              <Typography variant="body2" color="textSecondary">Active</Typography>
            </Paper>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Paper sx={{ p: 2, textAlign: 'center', bgcolor: '#fff3e0' }}>
              <Typography variant="h5" sx={{ fontWeight: 700, color: '#e65100' }}>{stats.expiringIn30Days}</Typography>
              <Typography variant="body2" color="textSecondary">Expiring Soon</Typography>
            </Paper>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Paper sx={{ p: 2, textAlign: 'center', bgcolor: '#ffebee' }}>
              <Typography variant="h5" sx={{ fontWeight: 700, color: '#c62828' }}>{stats.expired}</Typography>
              <Typography variant="body2" color="textSecondary">Expired</Typography>
            </Paper>
          </Grid>
        </Grid>
      )}

      {/* Alerts */}
      {expiringContracts.length > 0 && (
        <Alert severity="warning" sx={{ mb: 3 }} icon={<InfoIcon />}>
          ⚠️ {expiringContracts.length} contract(s) expiring within 30 days
        </Alert>
      )}

      {/* Filter Buttons */}
      <Box sx={{ mb: 3, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button
          variant={filter === 'all' ? 'contained' : 'outlined'}
          onClick={() => setFilter('all')}
        >
          All ({contracts.length})
        </Button>
        <Button
          variant={filter === 'active' ? 'contained' : 'outlined'}
          onClick={() => setFilter('active')}
          color="success"
        >
          Active ({contracts.filter(c => c.status === 'Active').length})
        </Button>
        <Button
          variant={filter === 'expiring' ? 'contained' : 'outlined'}
          onClick={() => setFilter('expiring')}
          color="warning"
        >
          Expiring ({expiringContracts.length})
        </Button>
        <Button
          variant={filter === 'expired' ? 'contained' : 'outlined'}
          onClick={() => setFilter('expired')}
          color="error"
        >
          Expired ({contracts.filter(c => c.status === 'Expired').length})
        </Button>
        <Box sx={{ ml: 'auto' }}>
          <Tooltip title="Export to CSV">
            <IconButton onClick={handleExportCSV} color="primary">
              <CSVDownloadIcon />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* Contracts Table */}
      <TableContainer component={Card}>
        <Table>
          <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Title</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Type</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Related To</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Start Date</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>End Date</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
              <TableCell sx={{ fontWeight: 700, textAlign: 'right' }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredContracts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} sx={{ textAlign: 'center', py: 3 }}>
                  <Typography color="textSecondary">No contracts found</Typography>
                </TableCell>
              </TableRow>
            ) : (
              filteredContracts.map((contract) => (
                <TableRow key={contract.id} hover>
                  <TableCell sx={{ fontWeight: 600 }}>{contract.title}</TableCell>
                  <TableCell>{contract.contractType}</TableCell>
                  <TableCell>{contract.relatedEntity.name}</TableCell>
                  <TableCell>{new Date(contract.startDate).toLocaleDateString()}</TableCell>
                  <TableCell>{new Date(contract.endDate).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <Chip
                      label={contract.status}
                      size="small"
                      color={getStatusColor(contract.status)}
                    />
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    {isManager && (
                      <>
                        <Tooltip title="Edit contract">
                          <IconButton
                            size="small"
                            onClick={() => {
                              setEditingContract(contract);
                              setFormData(contract);
                              setOpenDialog(true);
                            }}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete contract">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleDeleteContract(contract.id)}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Contract Dialog */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingContract ? '✏️ Edit Contract' : '➕ Create New Contract'}
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <TextField
            label="Title"
            value={formData.title || ''}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            fullWidth
            margin="normal"
            required
          />

          <Select
            label="Type"
            value={formData.contractType || 'Employee'}
            onChange={(e) => setFormData({ ...formData, contractType: e.target.value as ContractType })}
            fullWidth
            sx={{ my: 2 }}
          >
            <MenuItem value="Employee">Employee Contract</MenuItem>
            <MenuItem value="Vendor">Vendor Agreement</MenuItem>
            <MenuItem value="Client">Client Contract</MenuItem>
            <MenuItem value="Service">Service Agreement</MenuItem>
          </Select>

          <TextField
            label="Start Date"
            type="date"
            value={formData.startDate || ''}
            onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
            fullWidth
            margin="normal"
            InputLabelProps={{ shrink: true }}
            required
          />

          <TextField
            label="End Date"
            type="date"
            value={formData.endDate || ''}
            onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
            fullWidth
            margin="normal"
            InputLabelProps={{ shrink: true }}
            required
          />

          <TextField
            label="Description"
            value={formData.description || ''}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            fullWidth
            multiline
            rows={3}
            margin="normal"
          />

          <TextField
            label="Value"
            type="number"
            value={formData.value || ''}
            onChange={(e) => setFormData({ ...formData, value: Number(e.target.value) })}
            fullWidth
            margin="normal"
          />

          <Select
            label="Status"
            value={formData.status || 'Draft'}
            onChange={(e) => setFormData({ ...formData, status: e.target.value as ContractStatus })}
            fullWidth
            sx={{ my: 2 }}
          >
            <MenuItem value="Draft">Draft</MenuItem>
            <MenuItem value="Active">Active</MenuItem>
            <MenuItem value="Expired">Expired</MenuItem>
            <MenuItem value="Renewed">Renewed</MenuItem>
            <MenuItem value="Terminated">Terminated</MenuItem>
          </Select>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button onClick={handleSaveContract} variant="contained">
            {editingContract ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ContractManagement;
```

---

## 📝 ROUTES SETUP

**File:** `src/routes/index.tsx`

Add this route in the appropriate section (usually where other management routes are):

```typescript
{
  path: '/contracts',
  element: <ContractManagement />,
  meta: { title: 'Contract Management', requiresAuth: true, roles: ['Admin', 'Manager', 'Team Lead'] },
}
```

---

## ✅ DAILY TASKS & CHECKLIST

### Monday (Setup & Database)
- [ ] Add Firestore rules to firestore.rules
- [ ] Deploy rules: `firebase deploy --only firestore:rules`
- [ ] Create type definitions file
- [ ] Create service layer file
- [ ] Run tests on service functions
- **Commit:** `git commit -m "feat: Add contract management types and service layer"`

### Tuesday (React Components)
- [ ] Create main ContractManagement page
- [ ] Add to routes
- [ ] Test page loads correctly
- [ ] Verify table displays contracts
- [ ] Test filter functionality
- **Commit:** `git commit -m "feat: Add contract management page with CRUD operations"`

### Wednesday (Features)
- [ ] Add expiring contracts logic
- [ ] Add statistics cards
- [ ] Add CSV export functionality
- [ ] Test all filters
- [ ] Add refresh button functionality
- **Commit:** `git commit -m "feat: Add contract analytics and export features"`

### Thursday (Polish & Testing)
- [ ] Add error handling
- [ ] Test all CRUD operations
- [ ] Test with different roles (Admin, Manager, Employee)
- [ ] Verify security rules work
- [ ] Test expiry alerts
- [ ] Add loading states
- **Commit:** `git commit -m "feat: Add error handling and role-based access"`

### Friday (Review & Merge)
- [ ] Code review with team
- [ ] Fix any issues from review
- [ ] Run full test suite
- [ ] Create pull request
- [ ] Merge to develop branch
- **Final Commit:** `git commit -m "refactor: Code review feedback and improvements"`

---

## 🧪 TESTING CHECKLIST

### Unit Tests (Service Layer)
```typescript
// Test file: src/services/__tests__/contractService.test.ts

describe('Contract Service', () => {
  it('should create a contract', async () => {
    const contract = await createContract({...}, 'uid');
    expect(contract.id).toBeDefined();
  });

  it('should fetch contracts', async () => {
    const contracts = await getAllContracts();
    expect(Array.isArray(contracts)).toBe(true);
  });

  it('should get expiring contracts', async () => {
    const expiring = await getExpiringContracts(30);
    expect(Array.isArray(expiring)).toBe(true);
  });
});
```

### Integration Tests
- [ ] Create contract as Manager
- [ ] Edit contract as Manager
- [ ] Cannot create as Employee (permission denied)
- [ ] Export to CSV
- [ ] Filter by status
- [ ] View expiring contracts

### Manual Testing
- [ ] Load ContractManagement page
- [ ] Create new contract
- [ ] Edit existing contract
- [ ] Delete contract
- [ ] Filter by type
- [ ] Filter by status
- [ ] Export CSV
- [ ] Test with real Firestore data

---

## 🔒 SECURITY VERIFICATION

**Verify role-based access:**
- [ ] Admin: Can create, read, update, delete all contracts
- [ ] Manager: Can create, read, update contracts in their scope
- [ ] Team Lead: Can read contracts only
- [ ] Employee: Cannot access contracts (except related to them)

**Verify data integrity:**
- [ ] Can only update own created contracts (except Admin)
- [ ] Cannot update sensitive fields
- [ ] All changes logged with updatedBy & updatedAt

---

## 📋 GIT WORKFLOW

```bash
# Create feature branch
git checkout -b feature/contract-management
git push -u origin feature/contract-management

# Daily commits
git add src/types/contract.ts src/services/contractService.ts
git commit -m "feat: Add contract types and service layer"
git push origin feature/contract-management

# End of week: Create pull request
git push origin feature/contract-management
gh pr create --title "feat: Contract Management System" \
  --body "Implement complete contract management with CRUD operations and tracking"

# After approval: Merge to develop
git checkout develop
git pull origin develop
git merge feature/contract-management --no-ff
git push origin develop

# Cleanup
git branch -d feature/contract-management
git push origin --delete feature/contract-management
```

---

## 🎯 DELIVERABLES (By Friday)

✅ **Code:**
- Complete service layer (contractService.ts)
- React components (ContractManagement page)
- Type definitions (contract.ts)
- Firestore rules updated

✅ **Features:**
- Create/Read/Update/Delete contracts
- Contract renewal tracking
- Expiry alerts
- Status filtering
- CSV export
- Statistics dashboard

✅ **Quality:**
- 90%+ test coverage
- No TypeScript errors
- No console warnings
- Code reviewed and approved
- Security verified

---

**Status:** 🟢 **READY TO START**  
**Starting:** Monday Morning  
**Timeline:** 1 Week  
**Support:** Available for questions anytime  

**Let's build this! 🚀**

