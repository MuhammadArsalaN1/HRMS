import { db } from '@/firebase/config';
import { collection, doc, setDoc, getDoc, getDocs, deleteDoc, query, where, updateDoc } from 'firebase/firestore';
import { Lead, LeadActivity, LeadSource, LeadStatus, User } from '@/types';
import { logAction } from '@/services/auditService';

/**
 * Admin-only feature end to end. Leads are never assigned to anyone —
 * there is no delegated portal access here or in the Firestore rules.
 */
const checkAdmin = async (callerUid: string): Promise<boolean> => {
  const callerDoc = await getDoc(doc(db, 'users', callerUid));
  return callerDoc.exists() && (callerDoc.data() as User).role === 'Admin';
};

export const getNextLeadNumber = async (): Promise<string> => {
  const counterRef = doc(db, 'leadCounter', 'counter');
  const snapshot = await getDoc(counterRef);
  let currentNumber: number;
  if (!snapshot.exists()) {
    currentNumber = 1;
    await setDoc(counterRef, { currentNumber }, { merge: true });
  } else {
    currentNumber = (snapshot.data().currentNumber || 0) + 1;
    await setDoc(counterRef, { currentNumber }, { merge: true });
  }
  return `LEAD-${String(currentNumber).padStart(4, '0')}`;
};

export interface CreateLeadInput {
  source: LeadSource;
  accountName: string;
  clientName: string;
  contactEmail?: string;
  contactPhone?: string;
  projectTitle: string;
  description?: string;
  estimatedValue?: number;
  currency?: string;
  status?: LeadStatus;
  followUpDate?: string;
}

export const createLead = async (adminId: string, input: CreateLeadInput): Promise<Lead> => {
  if (!(await checkAdmin(adminId))) throw new Error('Permission denied: Only admins can create leads');

  const now = new Date().toISOString();
  const id = `lead_${Date.now()}`;
  const leadNumber = await getNextLeadNumber();
  const lead: Lead = {
    id,
    leadNumber,
    source: input.source,
    accountName: input.accountName,
    clientName: input.clientName,
    contactEmail: input.contactEmail || '',
    contactPhone: input.contactPhone || '',
    projectTitle: input.projectTitle,
    description: input.description || '',
    estimatedValue: input.estimatedValue || 0,
    currency: input.currency || 'USD',
    status: input.status || 'New',
    followUpDate: input.followUpDate || '',
    createdBy: adminId,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(doc(db, 'leads', id), lead);
  await logAction(adminId, 'TaskAssigned', `Created lead ${leadNumber} "${input.clientName}" from ${input.source}`);
  return lead;
};

export const updateLead = async (adminId: string, leadId: string, updates: Partial<CreateLeadInput>): Promise<void> => {
  if (!(await checkAdmin(adminId))) throw new Error('Permission denied: Only admins can edit leads');
  await updateDoc(doc(db, 'leads', leadId), { ...updates, updatedAt: new Date().toISOString() });
};

export const deleteLead = async (adminId: string, leadId: string): Promise<void> => {
  if (!(await checkAdmin(adminId))) throw new Error('Permission denied: Only admins can delete leads');
  await deleteDoc(doc(db, 'leads', leadId));
};

export const updateLeadStatus = async (adminId: string, leadId: string, status: LeadStatus): Promise<void> => {
  if (!(await checkAdmin(adminId))) throw new Error('Permission denied: Only admins can update lead status');
  await updateDoc(doc(db, 'leads', leadId), { status, updatedAt: new Date().toISOString() });
};

/**
 * Marks a lead as needing follow-up and logs a fresh activity note each
 * time — a lead can cycle through Follow Up multiple times, and every
 * cycle gets its own dated note in the activity timeline.
 */
export const markFollowUp = async (
  adminId: string,
  leadId: string,
  note: string,
  followUpDate?: string
): Promise<void> => {
  if (!(await checkAdmin(adminId))) throw new Error('Permission denied: Only admins can update leads');
  const now = new Date().toISOString();
  await updateDoc(doc(db, 'leads', leadId), {
    status: 'FollowUp' as LeadStatus,
    followUpDate: followUpDate || '',
    updatedAt: now,
  });
  if (note.trim()) {
    const id = `leadact_${leadId}_${Date.now()}`;
    const activity: LeadActivity = { id, leadId, note: note.trim(), addedBy: adminId, addedAt: now };
    await setDoc(doc(db, 'leadActivities', id), activity);
  }
};

export const getAllLeads = async (): Promise<Lead[]> => {
  const snapshot = await getDocs(collection(db, 'leads'));
  return snapshot.docs
    .map((d) => d.data() as Lead)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

export const addLeadActivity = async (uid: string, leadId: string, note: string): Promise<LeadActivity> => {
  if (!(await checkAdmin(uid))) throw new Error('Permission denied: Only admins can add lead notes');
  const now = new Date().toISOString();
  const id = `leadact_${leadId}_${Date.now()}`;
  const activity: LeadActivity = { id, leadId, note, addedBy: uid, addedAt: now };
  await setDoc(doc(db, 'leadActivities', id), activity);
  await updateDoc(doc(db, 'leads', leadId), { updatedAt: now });
  return activity;
};

export const getLeadActivities = async (leadId: string): Promise<LeadActivity[]> => {
  const snapshot = await getDocs(query(collection(db, 'leadActivities'), where('leadId', '==', leadId)));
  return snapshot.docs
    .map((d) => d.data() as LeadActivity)
    .sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime());
};
