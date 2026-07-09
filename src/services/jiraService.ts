import { db } from '@/firebase/config';
import { doc, setDoc, getDoc, collection, query, where, getDocs, limit } from 'firebase/firestore';

/**
 * Jira Integration Service (Firebase Spark Compatible)
 *
 * This service stores Jira issue links in Firestore
 * No Cloud Functions needed - works with free Firebase tier
 *
 * Strategy:
 * 1. Store Jira issue key in task document
 * 2. Link task to Jira manually by issue key
 * 3. Display Jira link without direct API calls
 * 4. Users can update Jira directly or copy issue key
 */

interface JiraLink {
  taskId: string;
  jiraKey: string;
  jiraUrl: string;
  linkedAt: string;
  linkedBy: string;
}

/**
 * Get Jira URL from issue key
 */
export const getJiraIssueUrl = (jiraKey: string): string => {
  const jiraUrl = import.meta.env.VITE_JIRA_API_URL || 'https://itcorp.atlassian.net';
  return `${jiraUrl}/browse/${jiraKey}`;
};

/**
 * Link HRMS task to Jira issue (store in Firestore)
 * @param taskId - HRMS task ID
 * @param jiraKey - Jira issue key (e.g., HRMS-123)
 * @param linkedBy - User ID who linked it
 */
export const linkTaskToJira = async (
  taskId: string,
  jiraKey: string,
  linkedBy: string
): Promise<void> => {
  try {
    const jiraLink: JiraLink = {
      taskId,
      jiraKey,
      jiraUrl: getJiraIssueUrl(jiraKey),
      linkedAt: new Date().toISOString(),
      linkedBy,
    };

    // Store link in a jiraLinks subcollection
    const linkRef = doc(db, 'tasks', taskId, 'jiraLinks', jiraKey);
    await setDoc(linkRef, jiraLink);

    // Also update task with jiraKey
    const taskRef = doc(db, 'tasks', taskId);
    await setDoc(taskRef, { jiraKey, jiraUrl: jiraLink.jiraUrl }, { merge: true });
  } catch (error) {
    console.error('Error linking task to Jira:', error);
    throw new Error('Failed to link task to Jira');
  }
};

/**
 * Get Jira link for task
 */
export const getTaskJiraLink = async (taskId: string): Promise<JiraLink | null> => {
  try {
    const taskRef = doc(db, 'tasks', taskId);
    const taskSnap = await getDoc(taskRef);

    if (!taskSnap.exists()) {
      return null;
    }

    const data = taskSnap.data();
    if (!data.jiraKey) {
      return null;
    }

    return {
      taskId,
      jiraKey: data.jiraKey,
      jiraUrl: data.jiraUrl || getJiraIssueUrl(data.jiraKey),
      linkedAt: data.jiraLinkedAt || new Date().toISOString(),
      linkedBy: data.jiraLinkedBy || 'unknown',
    };
  } catch (error) {
    console.error('Error fetching Jira link:', error);
    return null;
  }
};

/**
 * Remove Jira link from task
 */
export const unlinkTaskFromJira = async (taskId: string): Promise<void> => {
  try {
    const taskRef = doc(db, 'tasks', taskId);
    await setDoc(
      taskRef,
      {
        jiraKey: null,
        jiraUrl: null,
      },
      { merge: true }
    );
  } catch (error) {
    console.error('Error unlinking task from Jira:', error);
    throw new Error('Failed to unlink task from Jira');
  }
};

/**
 * Format Jira issue key (validate format: PROJECT-123)
 */
export const formatJiraKey = (key: string): string => {
  return key.toUpperCase().trim();
};

/**
 * Validate Jira issue key format
 */
export const isValidJiraKey = (key: string): boolean => {
  // Format: PROJECT-123
  const pattern = /^[A-Z][A-Z0-9]+-\d+$/;
  return pattern.test(formatJiraKey(key));
};

/**
 * Get Jira key error message
 */
export const getJiraKeyError = (key: string): string => {
  if (!key) {
    return 'Jira issue key is required';
  }

  if (!isValidJiraKey(key)) {
    return 'Invalid Jira key format. Example: HRMS-123';
  }

  return '';
};

/**
 * Get all tasks linked to Jira
 */
export const getJiraLinkedTasks = async (pageSize: number = 30) => {
  try {
    const q = query(
      collection(db, 'tasks'),
      where('jiraKey', '!=', null),
      limit(pageSize)
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      taskId: doc.id,
      ...doc.data(),
    }));
  } catch (error) {
    console.error('Error fetching Jira linked tasks:', error);
    return [];
  }
};
