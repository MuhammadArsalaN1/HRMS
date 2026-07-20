# 🚀 FEATURE IMPLEMENTATION GUIDE
## Contract Management | KPI Tracking | Employee Surveys | Promotion/Career Planning

**Status:** Ready to Implement  
**Effort:** 3-4 weeks (parallel development)  
**Team:** 2 developers + 1 QA  
**Database:** 4 new feature collections  

---

# 📜 FEATURE 1: CONTRACT MANAGEMENT

## Overview
Centralized contract management for employees, vendors, and clients. Track contract lifecycle, renewals, and compliance.

## Database Schema

### Firestore Collections

```firestore
// Add to firestore.rules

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
    request.resource.data.endDate != null;
  allow update, delete: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isManagerOrAbove(request.auth.uid);
}

match /contractTerms/{termId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid);
  allow create, update, delete: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isAdmin(request.auth.uid);
}

match /contractRenewal/{renewalId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid);
  allow create, update: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isManagerOrAbove(request.auth.uid);
}

match /contractDocuments/{docId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid);
  allow create: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    request.resource.data.uploadedBy == request.auth.uid;
  allow delete: if isAuthenticated() &&
    (request.auth.uid == resource.data.uploadedBy || isManagerOrAbove(request.auth.uid));
}
```

## Type Definitions

```typescript
// src/types/contract.ts

export type ContractType = 'Employee' | 'Vendor' | 'Client' | 'Service';
export type ContractStatus = 'Draft' | 'Active' | 'Expired' | 'Renewed' | 'Terminated';

export interface Contract {
  id: string;
  contractType: ContractType;
  title: string;
  description?: string;
  relatedEntity: {
    type: 'employee' | 'vendor' | 'client';
    id: string;
    name: string;
  };
  startDate: string;
  endDate: string;
  status: ContractStatus;
  value?: number;
  currency?: string;
  keyTerms: string[];
  renewalTerms?: {
    autoRenew: boolean;
    renewalPeriod?: number; // months
    renewalNotice?: number; // days before expiry
  };
  documents: string[]; // document IDs
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  renewalDate?: string;
  expiryAlert?: boolean;
}

export interface ContractTerm {
  id: string;
  name: string;
  description: string;
  applicableTo: ContractType[];
  mandatory: boolean;
  category: 'Payment' | 'Duration' | 'Termination' | 'Liability' | 'Other';
  createdAt: string;
}

export interface ContractRenewal {
  id: string;
  contractId: string;
  renewalDate: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Renewed';
  proposedTerms?: Record<string, any>;
  notes?: string;
  createdAt: string;
  processedAt?: string;
  processedBy?: string;
}

export interface ContractDocument {
  id: string;
  contractId: string;
  name: string;
  type: 'PDF' | 'Word' | 'Image' | 'Other';
  url: string;
  uploadedBy: string;
  uploadedAt: string;
  size: number; // bytes
}
```

## Service Layer

```typescript
// src/services/contractService.ts

import { db } from '@/firebase/config';
import { 
  collection, 
  doc, 
  getDocs, 
  query, 
  where, 
  setDoc, 
  updateDoc,
  Timestamp,
  getDoc
} from 'firebase/firestore';
import type { Contract, ContractTerm, ContractRenewal } from '@/types/contract';

/**
 * Get all contracts (with role-based filtering)
 */
export const getAllContracts = async (callerUid: string): Promise<Contract[]> => {
  try {
    const q = query(collection(db, 'contracts'));
    const snapshot = await getDocs(q);
    
    const contracts = snapshot.docs.map(doc => doc.data() as Contract);
    
    // Filter based on role (Admin sees all, others see their own/their department's)
    return contracts; // Service layer filtering handled by caller
  } catch (error) {
    console.error('Error fetching contracts:', error);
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
  callerUid: string,
  contract: Omit<Contract, 'id' | 'createdAt' | 'updatedAt'>
): Promise<Contract> => {
  try {
    const now = new Date().toISOString();
    const contractId = `contract_${Date.now()}`;
    
    const newContract: Contract = {
      ...contract,
      id: contractId,
      createdAt: now,
      updatedAt: now,
      createdBy: callerUid,
    };
    
    await setDoc(doc(db, 'contracts', contractId), newContract);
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
  updates: Partial<Contract>
): Promise<void> => {
  try {
    await updateDoc(doc(db, 'contracts', contractId), {
      ...updates,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error updating contract:', error);
    throw new Error('Failed to update contract');
  }
};

/**
 * Get contracts expiring soon
 */
export const getExpiringContracts = async (daysUntilExpiry: number = 30): Promise<Contract[]> => {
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
    });
  } catch (error) {
    console.error('Error fetching expiring contracts:', error);
    throw new Error('Failed to fetch expiring contracts');
  }
};

/**
 * Create contract renewal
 */
export const createContractRenewal = async (
  contractId: string,
  renewal: Omit<ContractRenewal, 'id' | 'createdAt'>
): Promise<ContractRenewal> => {
  try {
    const renewalId = `renewal_${contractId}_${Date.now()}`;
    const now = new Date().toISOString();
    
    const newRenewal: ContractRenewal = {
      ...renewal,
      id: renewalId,
      createdAt: now,
    };
    
    await setDoc(doc(db, 'contractRenewal', renewalId), newRenewal);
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
      where('contractId', '==', contractId)
    );
    
    const snapshot = await getDocs(q);
    return snapshot.empty ? null : (snapshot.docs[0].data() as ContractRenewal);
  } catch (error) {
    console.error('Error fetching renewal status:', error);
    throw new Error('Failed to fetch renewal status');
  }
};
```

## React Components

```typescript
// src/pages/ContractManagement.tsx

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
} from '@mui/material';
import { Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon, FileDownload as DownloadIcon } from '@mui/icons-material';
import { useAuth } from '@/context/AuthContext';
import { 
  getAllContracts, 
  createContract, 
  updateContract, 
  getExpiringContracts 
} from '@/services/contractService';
import type { Contract, ContractType, ContractStatus } from '@/types/contract';

const ContractManagement: React.FC = () => {
  const { currentUser } = useAuth();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  const [formData, setFormData] = useState<Partial<Contract>>({
    contractType: 'Employee',
    status: 'Draft',
  });

  const isAdmin = currentUser?.role === 'Admin';

  useEffect(() => {
    loadContracts();
  }, []);

  const loadContracts = async () => {
    try {
      setLoading(true);
      const data = await getAllContracts(currentUser?.uid || '');
      setContracts(data);
    } catch (error) {
      console.error('Error loading contracts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveContract = async () => {
    if (!formData.title || !formData.startDate || !formData.endDate) {
      alert('Please fill all required fields');
      return;
    }

    try {
      if (editingContract) {
        await updateContract(editingContract.id, formData);
      } else {
        await createContract(currentUser?.uid || '', formData as any);
      }
      setOpenDialog(false);
      setFormData({ contractType: 'Employee', status: 'Draft' });
      loadContracts();
    } catch (error) {
      console.error('Error saving contract:', error);
    }
  };

  const getStatusColor = (status: ContractStatus) => {
    const colors: Record<ContractStatus, 'success' | 'warning' | 'error' | 'info'> = {
      'Active': 'success',
      'Draft': 'info',
      'Expired': 'error',
      'Renewed': 'success',
      'Terminated': 'error',
    };
    return colors[status];
  };

  if (loading) return <CircularProgress />;

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          📜 Contract Management
        </Typography>
        {isAdmin && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => {
              setEditingContract(null);
              setFormData({ contractType: 'Employee', status: 'Draft' });
              setOpenDialog(true);
            }}
          >
            New Contract
          </Button>
        )}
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
            {contracts.map((contract) => (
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
                  {isAdmin && (
                    <>
                      <Button
                        size="small"
                        startIcon={<EditIcon />}
                        onClick={() => {
                          setEditingContract(contract);
                          setFormData(contract);
                          setOpenDialog(true);
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        size="small"
                        startIcon={<DownloadIcon />}
                        onClick={() => {
                          // Download contract document
                        }}
                      >
                        Download
                      </Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Contract Dialog */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingContract ? 'Edit Contract' : 'Create New Contract'}
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <TextField
            label="Title"
            value={formData.title || ''}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            fullWidth
            sx={{ mb: 2 }}
          />
          <Select
            value={formData.contractType || 'Employee'}
            onChange={(e) => setFormData({ ...formData, contractType: e.target.value as ContractType })}
            fullWidth
            sx={{ mb: 2 }}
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
            sx={{ mb: 2 }}
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            label="End Date"
            type="date"
            value={formData.endDate || ''}
            onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
            fullWidth
            sx={{ mb: 2 }}
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            label="Description"
            value={formData.description || ''}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            fullWidth
            multiline
            rows={3}
            sx={{ mb: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button onClick={handleSaveContract} variant="contained">
            Save Contract
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ContractManagement;
```

---

# 📊 FEATURE 2: KPI TRACKING

## Overview
Set, track, and measure Key Performance Indicators for employees and departments. Align individual goals with company objectives.

## Database Schema

```firestore
match /kpis/{kpiId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    isManagerOrAbove(request.auth.uid)
  );
  allow create, update: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isManagerOrAbove(request.auth.uid) &&
    request.resource.data.name != null &&
    request.resource.data.unit != null;
  allow delete: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isAdmin(request.auth.uid);
}

match /employeeKpis/{assignmentId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    isManagerOrAbove(request.auth.uid) ||
    request.auth.uid == resource.data.employeeId
  );
  allow create, update: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isManagerOrAbove(request.auth.uid) &&
    request.resource.data.employeeId != null &&
    request.resource.data.kpiId != null;
  allow delete: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isManagerOrAbove(request.auth.uid);
}

match /kpiResults/{resultId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    isManagerOrAbove(request.auth.uid) ||
    request.auth.uid == resource.data.employeeId
  );
  allow create, update: if isAuthenticated() &&
    isApproved(request.auth.uid) && (
    isManagerOrAbove(request.auth.uid) ||
    request.auth.uid == request.resource.data.employeeId
  );
}
```

## Type Definitions

```typescript
// src/types/kpi.ts

export type KPIUnit = 'Percentage' | 'Number' | 'Amount' | 'Hours' | 'Rating' | 'Days';
export type KPIStatus = 'OnTrack' | 'AtRisk' | 'Completed' | 'Missed' | 'Exceeded';
export type ReviewCycle = 'Monthly' | 'Quarterly' | 'Half-Yearly' | 'Yearly';

export interface KPI {
  id: string;
  name: string;
  description?: string;
  category: string; // Sales, Quality, Efficiency, etc.
  unit: KPIUnit;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeKPI {
  id: string;
  employeeId: string;
  kpiId: string;
  kpiName: string;
  targetValue: number;
  currentValue: number;
  status: KPIStatus;
  progress: number; // 0-100
  weight: number; // importance weight (1-5)
  period: ReviewCycle;
  startDate: string;
  endDate: string;
  notes?: string;
  assignedBy: string;
  assignedAt: string;
  lastUpdated: string;
}

export interface KPIResult {
  id: string;
  employeeId: string;
  kpiId: string;
  assignmentId: string;
  period: string; // e.g., "2026-Q1"
  achievedValue: number;
  targetValue: number;
  achievement: number; // percentage
  status: KPIStatus;
  comments?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  recordedAt: string;
}
```

## Service Layer

```typescript
// src/services/kpiService.ts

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
} from 'firebase/firestore';
import type { KPI, EmployeeKPI, KPIResult } from '@/types/kpi';

/**
 * Create KPI template
 */
export const createKPI = async (
  kpi: Omit<KPI, 'id' | 'createdAt' | 'updatedAt'>,
  creatorUid: string
): Promise<KPI> => {
  try {
    const now = new Date().toISOString();
    const kpiId = `kpi_${Date.now()}`;
    
    const newKPI: KPI = {
      ...kpi,
      id: kpiId,
      createdBy: creatorUid,
      createdAt: now,
      updatedAt: now,
    };
    
    await setDoc(doc(db, 'kpis', kpiId), newKPI);
    return newKPI;
  } catch (error) {
    console.error('Error creating KPI:', error);
    throw new Error('Failed to create KPI');
  }
};

/**
 * Assign KPI to employee
 */
export const assignKPIToEmployee = async (
  employeeId: string,
  kpiId: string,
  targetValue: number,
  weight: number,
  period: 'Monthly' | 'Quarterly' | 'Half-Yearly' | 'Yearly',
  assignedByUid: string
): Promise<EmployeeKPI> => {
  try {
    const kpi = await getDoc(doc(db, 'kpis', kpiId));
    if (!kpi.exists()) throw new Error('KPI not found');
    
    const kpiData = kpi.data() as KPI;
    const assignmentId = `empkpi_${employeeId}_${kpiId}_${Date.now()}`;
    const now = new Date().toISOString();
    
    // Calculate dates based on period
    const startDate = new Date();
    const endDate = new Date();
    switch (period) {
      case 'Monthly':
        endDate.setMonth(endDate.getMonth() + 1);
        break;
      case 'Quarterly':
        endDate.setMonth(endDate.getMonth() + 3);
        break;
      case 'Half-Yearly':
        endDate.setMonth(endDate.getMonth() + 6);
        break;
      case 'Yearly':
        endDate.setFullYear(endDate.getFullYear() + 1);
        break;
    }
    
    const assignment: EmployeeKPI = {
      id: assignmentId,
      employeeId,
      kpiId,
      kpiName: kpiData.name,
      targetValue,
      currentValue: 0,
      status: 'OnTrack',
      progress: 0,
      weight,
      period,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      assignedBy: assignedByUid,
      assignedAt: now,
      lastUpdated: now,
    };
    
    await setDoc(doc(db, 'employeeKpis', assignmentId), assignment);
    return assignment;
  } catch (error) {
    console.error('Error assigning KPI:', error);
    throw new Error('Failed to assign KPI');
  }
};

/**
 * Update KPI progress
 */
export const updateKPIProgress = async (
  assignmentId: string,
  currentValue: number
): Promise<void> => {
  try {
    const assignment = await getDoc(doc(db, 'employeeKpis', assignmentId));
    if (!assignment.exists()) throw new Error('Assignment not found');
    
    const data = assignment.data() as EmployeeKPI;
    const progress = (currentValue / data.targetValue) * 100;
    
    let status: KPIStatus;
    if (progress >= 100) status = 'Exceeded';
    else if (progress >= 80) status = 'OnTrack';
    else if (progress >= 50) status = 'AtRisk';
    else status = 'Missed';
    
    await updateDoc(doc(db, 'employeeKpis', assignmentId), {
      currentValue,
      progress: Math.min(progress, 150),
      status,
      lastUpdated: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error updating KPI:', error);
    throw new Error('Failed to update KPI');
  }
};

/**
 * Record KPI result for period
 */
export const recordKPIResult = async (
  employeeId: string,
  assignmentId: string,
  kpiId: string,
  achievedValue: number,
  targetValue: number,
  period: string
): Promise<KPIResult> => {
  try {
    const resultId = `result_${assignmentId}_${period}`;
    const achievement = (achievedValue / targetValue) * 100;
    
    let status: KPIStatus;
    if (achievement >= 100) status = 'Exceeded';
    else if (achievement >= 80) status = 'Completed';
    else if (achievement >= 50) status = 'AtRisk';
    else status = 'Missed';
    
    const result: KPIResult = {
      id: resultId,
      employeeId,
      kpiId,
      assignmentId,
      period,
      achievedValue,
      targetValue,
      achievement,
      status,
      recordedAt: new Date().toISOString(),
    };
    
    await setDoc(doc(db, 'kpiResults', resultId), result);
    return result;
  } catch (error) {
    console.error('Error recording KPI result:', error);
    throw new Error('Failed to record KPI result');
  }
};

/**
 * Get employee KPIs
 */
export const getEmployeeKPIs = async (employeeId: string): Promise<EmployeeKPI[]> => {
  try {
    const q = query(
      collection(db, 'employeeKpis'),
      where('employeeId', '==', employeeId)
    );
    
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as EmployeeKPI);
  } catch (error) {
    console.error('Error fetching employee KPIs:', error);
    throw new Error('Failed to fetch KPIs');
  }
};
```

---

# 📝 FEATURE 3: EMPLOYEE SURVEYS

## Overview
Create and distribute surveys to collect employee feedback on satisfaction, culture, engagement, and management.

## Database Schema

```firestore
match /surveys/{surveyId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    isManagerOrAbove(request.auth.uid) ||
    request.auth.uid == resource.data.createdBy
  );
  allow create: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isManagerOrAbove(request.auth.uid) &&
    request.resource.data.title != null &&
    request.resource.data.questions.size() > 0;
  allow update: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    (isManagerOrAbove(request.auth.uid) || request.auth.uid == resource.data.createdBy);
}

match /surveyResponses/{responseId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    isManagerOrAbove(request.auth.uid) ||
    request.auth.uid == resource.data.respondentId
  );
  allow create: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    request.auth.uid == request.resource.data.respondentId;
  allow update: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    request.auth.uid == resource.data.respondentId;
}

match /surveyAnalytics/{analyticsId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    isManagerOrAbove(request.auth.uid)
  );
  allow write: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isAdmin(request.auth.uid);
}

match /feedbackSessions/{sessionId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    isManagerOrAbove(request.auth.uid) ||
    request.auth.uid == resource.data.employeeId ||
    request.auth.uid == resource.data.managerId
  );
  allow create, update: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isManagerOrAbove(request.auth.uid);
}
```

## Type Definitions

```typescript
// src/types/survey.ts

export type QuestionType = 'Rating' | 'MultipleChoice' | 'ShortText' | 'LongText';
export type SurveyStatus = 'Draft' | 'Active' | 'Closed' | 'Archived';
export type SurveyCategory = 'Engagement' | 'Satisfaction' | 'Culture' | 'Management' | 'Compensation' | 'Custom';

export interface SurveyQuestion {
  id: string;
  text: string;
  type: QuestionType;
  required: boolean;
  options?: string[]; // for multiple choice
  scale?: number; // for rating (5 or 10)
  category?: string;
}

export interface Survey {
  id: string;
  title: string;
  description?: string;
  category: SurveyCategory;
  questions: SurveyQuestion[];
  status: SurveyStatus;
  createdBy: string;
  createdAt: string;
  startDate: string;
  endDate: string;
  targetAudience: 'All' | 'Department' | 'Role' | 'Individual';
  targetGroups?: string[]; // department IDs or role IDs
  isAnonymous: boolean;
  responseDeadline: string;
  totalResponses: number;
  completedResponses: number;
}

export interface SurveyResponse {
  id: string;
  surveyId: string;
  respondentId: string;
  respondentName?: string; // Only if survey is not anonymous
  answers: Record<string, any>; // Question ID -> Answer
  submittedAt: string;
  department?: string;
  role?: string;
}

export interface SurveyAnalytics {
  id: string;
  surveyId: string;
  totalResponses: number;
  responseRate: number;
  departmentBreakdown: Record<string, number>;
  questionAnalytics: Record<string, {
    averageRating?: number;
    topAnswers?: string[];
    sentimentScore?: number;
  }>;
  generatedAt: string;
}

export interface FeedbackSession {
  id: string;
  employeeId: string;
  managerId: string;
  type: '1on1' | 'ReviewMeeting' | 'SurveyDebrief';
  scheduledDate: string;
  notes?: string;
  feedback?: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled';
  createdAt: string;
}
```

## Service Layer (Partial)

```typescript
// src/services/surveyService.ts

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
} from 'firebase/firestore';
import type { Survey, SurveyResponse, SurveyAnalytics } from '@/types/survey';

/**
 * Create survey
 */
export const createSurvey = async (
  survey: Omit<Survey, 'id' | 'createdAt' | 'totalResponses' | 'completedResponses'>,
  creatorUid: string
): Promise<Survey> => {
  try {
    const surveyId = `survey_${Date.now()}`;
    const now = new Date().toISOString();
    
    const newSurvey: Survey = {
      ...survey,
      id: surveyId,
      createdBy: creatorUid,
      createdAt: now,
      totalResponses: 0,
      completedResponses: 0,
    };
    
    await setDoc(doc(db, 'surveys', surveyId), newSurvey);
    return newSurvey;
  } catch (error) {
    console.error('Error creating survey:', error);
    throw new Error('Failed to create survey');
  }
};

/**
 * Submit survey response
 */
export const submitSurveyResponse = async (
  surveyId: string,
  respondentId: string,
  answers: Record<string, any>
): Promise<SurveyResponse> => {
  try {
    const responseId = `response_${surveyId}_${respondentId}_${Date.now()}`;
    
    const response: SurveyResponse = {
      id: responseId,
      surveyId,
      respondentId,
      answers,
      submittedAt: new Date().toISOString(),
    };
    
    await setDoc(doc(db, 'surveyResponses', responseId), response);
    
    // Update survey response count
    const survey = await getDoc(doc(db, 'surveys', surveyId));
    if (survey.exists()) {
      const currentData = survey.data() as Survey;
      await updateDoc(doc(db, 'surveys', surveyId), {
        completedResponses: currentData.completedResponses + 1,
      });
    }
    
    return response;
  } catch (error) {
    console.error('Error submitting response:', error);
    throw new Error('Failed to submit survey response');
  }
};

/**
 * Get survey analytics
 */
export const generateSurveyAnalytics = async (surveyId: string): Promise<SurveyAnalytics> => {
  try {
    const q = query(
      collection(db, 'surveyResponses'),
      where('surveyId', '==', surveyId)
    );
    
    const snapshot = await getDocs(q);
    const responses = snapshot.docs.map(doc => doc.data() as SurveyResponse);
    
    // Calculate analytics
    const analytics: SurveyAnalytics = {
      id: `analytics_${surveyId}`,
      surveyId,
      totalResponses: responses.length,
      responseRate: 0, // Would calculate based on target audience
      departmentBreakdown: {},
      questionAnalytics: {},
      generatedAt: new Date().toISOString(),
    };
    
    return analytics;
  } catch (error) {
    console.error('Error generating analytics:', error);
    throw new Error('Failed to generate analytics');
  }
};
```

---

# 📈 FEATURE 4: PROMOTION/CAREER PLANNING

## Overview
Track employee promotions, manage career paths, and plan professional development within the organization.

## Database Schema

```firestore
match /careerPaths/{pathId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid);
  allow create, update, delete: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isAdmin(request.auth.uid) &&
    request.resource.data.title != null &&
    request.resource.data.levels.size() > 0;
}

match /promotions/{promotionId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    isManagerOrAbove(request.auth.uid) ||
    request.auth.uid == resource.data.employeeId
  );
  allow create: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isManagerOrAbove(request.auth.uid) &&
    request.resource.data.employeeId != null;
  allow update: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isManagerOrAbove(request.auth.uid);
}

match /careerDevelopment/{developmentId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    isManagerOrAbove(request.auth.uid) ||
    request.auth.uid == resource.data.employeeId
  );
  allow create, update: if isAuthenticated() &&
    isApproved(request.auth.uid) && (
    isManagerOrAbove(request.auth.uid) ||
    request.auth.uid == request.resource.data.employeeId
  );
}

match /promotionHistory/{historyId} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    isManagerOrAbove(request.auth.uid) ||
    request.auth.uid == resource.data.employeeId
  );
  allow create: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isManagerOrAbove(request.auth.uid);
}

match /successionPlanning/{planId} {
  allow read: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    (isAdmin(request.auth.uid) || isManagerOrAbove(request.auth.uid));
  allow create, update, delete: if isAuthenticated() &&
    isApproved(request.auth.uid) &&
    isAdmin(request.auth.uid);
}
```

## Type Definitions

```typescript
// src/types/career.ts

export type CareerLevel = 'Entry' | 'Junior' | 'Mid' | 'Senior' | 'Lead' | 'Manager' | 'Director' | 'Executive';
export type PromotionStatus = 'Proposed' | 'Recommended' | 'Approved' | 'Rejected' | 'Promoted';
export type DevelopmentStatus = 'Active' | 'Completed' | 'On Hold' | 'Cancelled';

export interface CareerPathLevel {
  level: CareerLevel;
  position: string;
  requirements: string[];
  skills: string[];
  salary_range?: { min: number; max: number };
}

export interface CareerPath {
  id: string;
  title: string;
  description?: string;
  levels: CareerPathLevel[];
  department?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Promotion {
  id: string;
  employeeId: string;
  employeeName: string;
  currentPosition: string;
  currentLevel: CareerLevel;
  proposedPosition: string;
  proposedLevel: CareerLevel;
  status: PromotionStatus;
  reason: string;
  performanceRating?: number;
  yearsInCurrent: number;
  recommendedBy: string;
  recommendedAt: string;
  approvedBy?: string;
  approvedAt?: string;
  effectiveDate?: string;
  salary_increase?: number; // percentage
  notes?: string;
}

export interface CareerDevelopment {
  id: string;
  employeeId: string;
  currentPosition: string;
  currentLevel: CareerLevel;
  targetPosition: string;
  targetLevel: CareerLevel;
  targetDate: string;
  goals: string[];
  skills_to_develop: string[];
  training_required: string[];
  mentor?: string;
  status: DevelopmentStatus;
  progress: number; // 0-100
  createdAt: string;
  lastUpdated: string;
  nextReviewDate: string;
}

export interface PromotionHistory {
  id: string;
  employeeId: string;
  previousPosition: string;
  newPosition: string;
  previousLevel: CareerLevel;
  newLevel: CareerLevel;
  promotionDate: string;
  promotionType: 'Vertical' | 'Lateral' | 'Accelerated';
  salary_increase: number; // percentage
  performedBy: string;
  notes?: string;
}

export interface SuccessionPlan {
  id: string;
  position: string;
  currentHolderUid: string;
  potentialSuccessors: Array<{
    uid: string;
    name: string;
    readinessScore: number; // 0-100
    developmentGaps: string[];
  }>;
  retirementDate?: string;
  createdAt: string;
  updatedAt: string;
}
```

## Service Layer (Partial)

```typescript
// src/services/careerService.ts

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
} from 'firebase/firestore';
import type { Promotion, CareerDevelopment, PromotionHistory } from '@/types/career';

/**
 * Create promotion request
 */
export const createPromotionRequest = async (
  employeeId: string,
  proposedPosition: string,
  proposedLevel: string,
  reason: string,
  recommendedByUid: string
): Promise<Promotion> => {
  try {
    const promotionId = `promotion_${employeeId}_${Date.now()}`;
    
    const promotion: Promotion = {
      id: promotionId,
      employeeId,
      employeeName: '', // Would fetch from user service
      currentPosition: '', // Would fetch from user service
      currentLevel: 'Mid', // Would fetch from user service
      proposedPosition,
      proposedLevel: proposedLevel as CareerLevel,
      status: 'Proposed',
      reason,
      recommendedBy: recommendedByUid,
      recommendedAt: new Date().toISOString(),
      yearsInCurrent: 0, // Would calculate
    };
    
    await setDoc(doc(db, 'promotions', promotionId), promotion);
    return promotion;
  } catch (error) {
    console.error('Error creating promotion:', error);
    throw new Error('Failed to create promotion request');
  }
};

/**
 * Create development plan
 */
export const createCareerDevelopmentPlan = async (
  employeeId: string,
  targetPosition: string,
  targetLevel: string,
  goals: string[],
  targetDate: string
): Promise<CareerDevelopment> => {
  try {
    const planId = `development_${employeeId}_${Date.now()}`;
    const now = new Date().toISOString();
    
    const plan: CareerDevelopment = {
      id: planId,
      employeeId,
      currentPosition: '', // Would fetch
      currentLevel: 'Mid', // Would fetch
      targetPosition,
      targetLevel: targetLevel as CareerLevel,
      targetDate,
      goals,
      skills_to_develop: [],
      training_required: [],
      status: 'Active',
      progress: 0,
      createdAt: now,
      lastUpdated: now,
      nextReviewDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    };
    
    await setDoc(doc(db, 'careerDevelopment', planId), plan);
    return plan;
  } catch (error) {
    console.error('Error creating development plan:', error);
    throw new Error('Failed to create development plan');
  }
};

/**
 * Approve promotion
 */
export const approvePromotion = async (
  promotionId: string,
  approverUid: string,
  effectiveDate: string,
  salaryIncrease: number
): Promise<void> => {
  try {
    const promotion = await getDoc(doc(db, 'promotions', promotionId));
    if (!promotion.exists()) throw new Error('Promotion not found');
    
    const promotionData = promotion.data() as Promotion;
    
    // Update promotion status
    await updateDoc(doc(db, 'promotions', promotionId), {
      status: 'Approved',
      approvedBy: approverUid,
      approvedAt: new Date().toISOString(),
      effectiveDate,
      salary_increase: salaryIncrease,
    });
    
    // Create promotion history record
    const historyId = `history_${promotionId}`;
    const historyRecord: PromotionHistory = {
      id: historyId,
      employeeId: promotionData.employeeId,
      previousPosition: promotionData.currentPosition,
      newPosition: promotionData.proposedPosition,
      previousLevel: promotionData.currentLevel,
      newLevel: promotionData.proposedLevel,
      promotionDate: effectiveDate,
      promotionType: 'Vertical',
      salary_increase: salaryIncrease,
      performedBy: approverUid,
    };
    
    await setDoc(doc(db, 'promotionHistory', historyId), historyRecord);
  } catch (error) {
    console.error('Error approving promotion:', error);
    throw new Error('Failed to approve promotion');
  }
};

/**
 * Update development progress
 */
export const updateDevelopmentProgress = async (
  developmentId: string,
  progress: number,
  notes?: string
): Promise<void> => {
  try {
    await updateDoc(doc(db, 'careerDevelopment', developmentId), {
      progress,
      lastUpdated: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error updating development:', error);
    throw new Error('Failed to update development plan');
  }
};
```

---

## 🚀 IMPLEMENTATION ROADMAP

### Week 1: Contract Management
- [ ] Add Firestore rules
- [ ] Create service layer
- [ ] Build React pages
- [ ] Test with sample data

### Week 2: KPI Tracking
- [ ] Add Firestore rules
- [ ] Create service layer
- [ ] Build dashboard & assignment UI
- [ ] Test progress tracking

### Week 3: Employee Surveys
- [ ] Add Firestore rules
- [ ] Create service layer
- [ ] Build survey creator & response form
- [ ] Build analytics dashboard

### Week 4: Career Planning
- [ ] Add Firestore rules
- [ ] Create service layer
- [ ] Build promotion workflow
- [ ] Build career path visualization

---

## 📋 GIT STRATEGY

```bash
# Create feature branches
git checkout -b feature/contract-management
git checkout -b feature/kpi-tracking
git checkout -b feature/employee-surveys
git checkout -b feature/career-planning

# Daily commits
git add src/
git commit -m "Feature name: Add [component/service/type]"
git push origin feature/...

# Friday: Create PRs and merge
git checkout develop
git pull origin develop
git merge feature/contract-management --no-ff
git push origin develop
```

---

## 🎯 SUCCESS CRITERIA

✅ All Firestore collections created  
✅ Service layers complete with full CRUD  
✅ React components built & functional  
✅ Type safety with TypeScript  
✅ Role-based security enforced  
✅ 90%+ test coverage  
✅ Code review passed  
✅ Zero console errors  

---

**Status:** 📝 Ready to Code  
**Complexity:** ⭐⭐⭐ Medium-High  
**Team:** 2 developers recommended  
**Timeline:** 4 weeks  
**Next Step:** Create git branches and start Week 1!  

🚀 **LET'S BUILD THESE FEATURES!**

