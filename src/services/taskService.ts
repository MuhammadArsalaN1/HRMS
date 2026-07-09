import { db } from '@/firebase/config';
import { collection, doc, setDoc, getDocs, query, where, updateDoc, getDoc, arrayUnion, deleteDoc } from 'firebase/firestore';
import { Task, TaskComment, TaskTimeLog, TaskDependency, UserPoints, ActivityLog, SubmissionDetails, AssignmentHistory, Notification, NotificationType } from '@/types';
import { logAction } from '@/services/auditService';
import { getNextProjectNumber } from '@/services/projectService';

/**
 * Add activity log entry to task
 */
const addActivityLog = async (
  taskId: string,
  action: ActivityLog['action'],
  performedBy: string,
  details: string,
  metadata?: Record<string, any>
): Promise<void> => {
  const logEntry: ActivityLog = {
    id: `log_${taskId}_${Date.now()}`,
    timestamp: new Date().toISOString(),
    action,
    performedBy,
    details,
    metadata,
  };

  await updateDoc(doc(db, 'tasks', taskId), {
    activityHistory: arrayUnion(logEntry),
    updatedAt: new Date().toISOString(),
  });
};

/**
 * Add assignment history entry to task
 * Tracks all reassignments permanently
 */
const addAssignmentHistory = async (
  taskId: string,
  assigneeUid: string,
  assigneeEmail: string,
  assigneeName: string,
  assignedBy: string,
  assignedByEmail: string,
  assignedByName: string,
  reason?: string,
  isInitialAssignment: boolean = false
): Promise<void> => {
  const entry: AssignmentHistory = {
    id: `assign_${taskId}_${Date.now()}`,
    assigneeUid,
    assigneeEmail,
    assigneeName,
    assignedAt: new Date().toISOString(),
    assignedBy,
    assignedByEmail,
    assignedByName,
    reason,
    isInitialAssignment,
  };

  await updateDoc(doc(db, 'tasks', taskId), {
    assignmentHistory: arrayUnion(entry),
  });
};

/**
 * Create a new task. Only managers/admins can create.
 * Auto-generates unique project number (PRJ-0001, PRJ-0002, etc.)
 * Automatically tracks initial assignment in history
 */
export const createTask = async (
  title: string,
  description: string,
  assignedTo: string,
  assignedBy: string,
  dueDate: string,
  priority: 'Low' | 'Medium' | 'High' | 'Urgent',
  project?: string,
  googleDriveLink?: string,
  estimatedHours?: number
): Promise<Task> => {
  const now = new Date().toISOString();
  const id = `task_${assignedBy}_${Date.now()}`;
  const projectNumber = await getNextProjectNumber();

  // Fetch assignee and manager info for assignment history
  const assigneeDoc = await getDoc(doc(db, 'users', assignedTo));
  const managerDoc = await getDoc(doc(db, 'users', assignedBy));

  const assigneeData = assigneeDoc.data();
  const managerData = managerDoc.data();

  const task: Task = {
    id,
    projectNumber,
    projectId: id,
    title,
    description,
    assignedTo,
    assignedBy,
    project: project || '',
    priority,
    status: 'Todo',
    dueDate,
    createdAt: now,
    updatedAt: now,
    progress: 0,
    assignmentHistory: [
      {
        id: `assign_${id}_${Date.now()}`,
        assigneeUid: assignedTo,
        assigneeEmail: assigneeData?.email || '',
        assigneeName: assigneeData?.fullName || '',
        assignedAt: now,
        assignedBy,
        assignedByEmail: managerData?.email || '',
        assignedByName: managerData?.fullName || '',
        isInitialAssignment: true,
      },
    ],
    activityHistory: [
      {
        id: `log_${id}_${Date.now()}`,
        timestamp: now,
        action: 'Assigned',
        performedBy: assignedBy,
        details: `Task "${title}" [${projectNumber}] assigned to ${assigneeData?.fullName || assignedTo}`,
      },
    ],
  };

  // Add optional fields only if they have values
  if (googleDriveLink) {
    (task as any).googleDriveLink = googleDriveLink;
  }
  if (estimatedHours) {
    (task as any).estimatedHours = estimatedHours;
  }

  // Clean any remaining undefined values (recursive)
  const cleanObject = (obj: any): any => {
    if (obj === null || obj === undefined) return null;
    if (Array.isArray(obj)) {
      return obj.map(item => cleanObject(item)).filter(item => item !== null);
    }
    if (typeof obj === 'object') {
      const cleaned: any = {};
      Object.keys(obj).forEach(key => {
        const value = cleanObject(obj[key]);
        if (value !== null && value !== undefined) {
          cleaned[key] = value;
        }
      });
      return Object.keys(cleaned).length > 0 ? cleaned : null;
    }
    return obj !== undefined ? obj : null;
  };

  const cleanedTask = cleanObject(task);
  if (!cleanedTask) throw new Error('Task object is empty after cleaning');
  Object.assign(task, cleanedTask);

  await setDoc(doc(db, 'tasks', id), task);
  await logAction(assignedBy, 'TaskAssigned', `Task "${title}" [${projectNumber}] assigned to ${assigneeData?.fullName || assignedTo}`);
  await createTaskNotification(assignedTo, 'TaskAssigned', 'New Task Assigned', `You've been assigned "${title}" [${projectNumber}]`);

  return task;
};

/**
 * Get tasks assigned to a user.
 */
export const getAssignedTasks = async (uid: string): Promise<Task[]> => {
  const snapshot = await getDocs(query(collection(db, 'tasks'), where('assignedTo', '==', uid)));
  return snapshot.docs.map((d) => d.data() as Task).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

/**
 * Get tasks created by a user (for managers/admins to track their assigned tasks).
 */
export const getCreatedTasks = async (uid: string): Promise<Task[]> => {
  const snapshot = await getDocs(query(collection(db, 'tasks'), where('assignedBy', '==', uid)));
  return snapshot.docs.map((d) => d.data() as Task).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

/**
 * Update task status.
 */
export const updateTaskStatus = async (taskId: string, uid: string, status: Task['status']): Promise<void> => {
  const now = new Date().toISOString();
  await updateDoc(doc(db, 'tasks', taskId), { status, updatedAt: now });
  await logAction(uid, 'TaskAssigned', `Task status updated to ${status}`);
};

/**
 * Update task progress percentage.
 */
export const updateTaskProgress = async (taskId: string, uid: string, progress: number): Promise<void> => {
  const now = new Date().toISOString();
  await updateDoc(doc(db, 'tasks', taskId), {
    progress: Math.min(Math.max(progress, 0), 100),
    updatedAt: now,
  });
  await logAction(uid, 'TaskAssigned', `Task progress updated to ${progress}%`);
};

/**
 * PHASE 6: TIME TRACKING
 * A user may have at most one open (endedAt == null) log at a time —
 * enforced client-side, not by the rules (rules only guard ownership).
 */

export const startTimeLog = async (taskId: string, userId: string): Promise<TaskTimeLog> => {
  const now = new Date().toISOString();
  const id = `timelog_${userId}_${Date.now()}`;
  const log: TaskTimeLog = {
    id,
    taskId,
    userId,
    startedAt: now,
    endedAt: null,
    createdAt: now,
  };
  await setDoc(doc(db, 'taskTimeLogs', id), log);
  return log;
};

/** Stops an open time log and returns the elapsed duration in minutes. */
export const stopTimeLog = async (log: TaskTimeLog): Promise<number> => {
  const now = new Date().toISOString();
  const durationMinutes = Math.max(0, Math.round((new Date(now).getTime() - new Date(log.startedAt).getTime()) / 60000));
  await updateDoc(doc(db, 'taskTimeLogs', log.id), {
    endedAt: now,
    durationMinutes,
    updatedAt: now,
  });
  return durationMinutes;
};

/** All time logs for a user (single equality filter — no composite index needed). */
export const getUserTimeLogs = async (userId: string): Promise<TaskTimeLog[]> => {
  const snapshot = await getDocs(query(collection(db, 'taskTimeLogs'), where('userId', '==', userId)));
  return snapshot.docs.map((d) => d.data() as TaskTimeLog);
};

/** All time logs for a task, most recent first. */
export const getTaskTimeLogs = async (taskId: string): Promise<TaskTimeLog[]> => {
  const snapshot = await getDocs(query(collection(db, 'taskTimeLogs'), where('taskId', '==', taskId)));
  return snapshot.docs
    .map((d) => d.data() as TaskTimeLog)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
};

/**
 * PHASE 5: NOTIFICATIONS
 * Recipient-writes-not-required — create() intentionally allows notifying
 * someone else (see taskNotifications rule); only the recipient can read/update.
 */

export const createTaskNotification = async (
  uid: string,
  type: NotificationType,
  title: string,
  body: string,
  link?: string
): Promise<void> => {
  const now = new Date().toISOString();
  const id = `notif_${uid}_${Date.now()}`;
  const notification: Notification = {
    id,
    uid,
    type,
    title,
    body,
    read: false,
    createdAt: now,
  };
  if (link) notification.link = link;
  await setDoc(doc(db, 'taskNotifications', id), notification);
};

/** Single equality filter on uid — no composite index needed. */
export const getUserTaskNotifications = async (uid: string): Promise<Notification[]> => {
  const snapshot = await getDocs(query(collection(db, 'taskNotifications'), where('uid', '==', uid)));
  return snapshot.docs
    .map((d) => d.data() as Notification)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

export const markNotificationRead = async (notifId: string): Promise<void> => {
  await updateDoc(doc(db, 'taskNotifications', notifId), { read: true });
};

/**
 * PHASE 7: TASK DEPENDENCIES
 * Enforced client-side only (the UI hides "Start" while a dependency is
 * incomplete) — the tasks rule doesn't cross-check this collection, so it's
 * a workflow aid, not a hard security boundary.
 */

export const addTaskDependency = async (taskId: string, dependsOnTaskId: string, managerId: string): Promise<void> => {
  const now = new Date().toISOString();
  const id = `dep_${taskId}_${Date.now()}`;
  const dependency: TaskDependency = {
    id,
    taskId,
    dependsOnTaskId,
    createdBy: managerId,
    createdAt: now,
  };
  await setDoc(doc(db, 'taskDependencies', id), dependency);
};

export const removeTaskDependency = async (depId: string): Promise<void> => {
  await deleteDoc(doc(db, 'taskDependencies', depId));
};

/** No per-document restriction on the read rule, so an unfiltered fetch is safe for any role. */
export const getAllTaskDependencies = async (): Promise<TaskDependency[]> => {
  const snapshot = await getDocs(collection(db, 'taskDependencies'));
  return snapshot.docs.map((d) => d.data() as TaskDependency);
};

/**
 * PHASE 8: REPORTING
 * The actual CSV is generated client-side (nothing to store); this just
 * records that a report was pulled, matching what the `reports` rule expects.
 */
export const logReportGenerated = async (generatedBy: string, taskCount: number): Promise<void> => {
  const now = new Date().toISOString();
  const id = `report_${generatedBy}_${Date.now()}`;
  await setDoc(doc(db, 'reports', id), {
    id,
    type: 'TaskExport',
    generatedBy,
    generatedAt: now,
    taskCount,
  });
};

/**
 * PHASE 14: GAMIFICATION
 * One doc per employee (points/{userId}) holding both total points and
 * earned badges — simpler and avoids a nested subcollection for badges.
 */
const BADGE_THRESHOLDS: { points: number; badge: string }[] = [
  { points: 50, badge: 'Rising Star' },
  { points: 150, badge: 'Reliable Performer' },
  { points: 400, badge: 'Task Master' },
  { points: 1000, badge: 'Legend' },
];

/** Called by a manager on task approval — awards points based on the star rating. */
export const awardPoints = async (userId: string, points: number): Promise<void> => {
  const now = new Date().toISOString();
  const ref = doc(db, 'points', userId);
  const existing = await getDoc(ref);
  const current = existing.exists() ? (existing.data() as UserPoints) : { userId, totalPoints: 0, badges: [], updatedAt: now };

  const totalPoints = current.totalPoints + points;
  const newBadges = BADGE_THRESHOLDS.filter((b) => totalPoints >= b.points && !current.badges.includes(b.badge)).map((b) => b.badge);

  await setDoc(ref, {
    userId,
    totalPoints,
    badges: [...current.badges, ...newBadges],
    updatedAt: now,
  });
};

export const getUserPoints = async (userId: string): Promise<UserPoints | null> => {
  const snap = await getDoc(doc(db, 'points', userId));
  return snap.exists() ? (snap.data() as UserPoints) : null;
};

/** No per-document restriction on the read rule — safe to fetch unfiltered for a leaderboard. */
export const getAllPoints = async (): Promise<UserPoints[]> => {
  const snapshot = await getDocs(collection(db, 'points'));
  return snapshot.docs.map((d) => d.data() as UserPoints).sort((a, b) => b.totalPoints - a.totalPoints);
};

/**
 * Get task completion stats for a user/department.
 */
export const getTaskStats = async (userIds: string[]): Promise<{ completed: number; inProgress: number; todo: number; total: number }> => {
  const snapshot = await getDocs(collection(db, 'tasks'));
  const tasks = snapshot.docs
    .map((d) => d.data() as Task)
    .filter((t) => userIds.includes(t.assignedTo));

  return {
    completed: tasks.filter((t) => t.status === 'Completed').length,
    inProgress: tasks.filter((t) => t.status === 'InProgress').length,
    todo: tasks.filter((t) => t.status === 'Todo').length,
    total: tasks.length,
  };
};

/**
 * Add comment to task (cross-functional discussion)
 */
export const addTaskComment = async (taskId: string, authorId: string, text: string): Promise<TaskComment> => {
  const now = new Date().toISOString();
  const commentId = `comment_${taskId}_${Date.now()}`;

  const comment: TaskComment = {
    id: commentId,
    taskId,
    authorId,
    text,
    timestamp: now,
  };

  await setDoc(doc(db, 'tasks', taskId, 'comments', commentId), comment);
  await logAction(authorId, 'TaskAssigned', `Added comment to task ${taskId}`);

  return comment;
};

/**
 * Get all comments for a task
 */
export const getTaskComments = async (taskId: string): Promise<TaskComment[]> => {
  const snapshot = await getDocs(collection(db, 'tasks', taskId, 'comments'));
  return snapshot.docs
    .map((d) => d.data() as TaskComment)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
};

/**
 * Employee starts working on task (changes status to InProgress)
 */
export const startTask = async (taskId: string, uid: string): Promise<void> => {
  const now = new Date().toISOString();
  await updateDoc(doc(db, 'tasks', taskId), {
    status: 'InProgress',
    updatedAt: now,
  });
  await logAction(uid, 'TaskAssigned', `Started working on task: ${taskId}`);
};

// REMOVED: submitTaskForReview2 - duplicate of submitTaskForCompletion
// Use submitTaskForCompletion instead

/**
 * Employee or Manager cancels task
 */
export const cancelTask = async (taskId: string, uid: string, reason: string): Promise<void> => {
  const now = new Date().toISOString();
  await updateDoc(doc(db, 'tasks', taskId), {
    status: 'Cancelled',
    cancelledBy: uid,
    cancelledAt: now,
    cancelReason: reason,
    updatedAt: now,
  });
  await logAction(uid, 'TaskAssigned', `Cancelled task ${taskId}. Reason: ${reason}`);
};

// REMOVED: reassignTask - duplicate of reassignTaskToEmployee
// Use reassignTaskToEmployee instead

// REMOVED: rateAndCompleteTask - use approveTaskSubmission instead with rating parameter

/**
 * Manager/Admin edits task details
 */
export const editTask = async (
  taskId: string,
  updates: Partial<Task>,
  managerId: string
): Promise<void> => {
  const now = new Date().toISOString();
  const safeUpdates = {
    ...updates,
    updatedAt: now,
  };

  // Remove sensitive fields from updates
  delete (safeUpdates as any).id;
  delete (safeUpdates as any).projectNumber;
  delete (safeUpdates as any).createdAt;

  await updateDoc(doc(db, 'tasks', taskId), safeUpdates);
  await logAction(managerId, 'TaskAssigned', `Edited task ${taskId}`);
};

/**
 * PROFESSIONAL WORKFLOW FUNCTIONS
 */

/**
 * Employee starts working on task (Todo → InProgress)
 *
 * The activity-log entry is written in the SAME updateDoc call as the status
 * change, not a separate one. A second write after the status transition
 * would land while resource.data.status is already 'InProgress' — fine here
 * since that happens to match the "no status change" employee branch, but
 * see submitTaskForCompletion for why a second write is NOT always safe.
 */
export const startTaskWork = async (taskId: string, employeeId: string): Promise<void> => {
  const now = new Date().toISOString();
  const logEntry: ActivityLog = {
    id: `log_${taskId}_${Date.now()}`,
    timestamp: now,
    action: 'Started',
    performedBy: employeeId,
    details: 'Employee started working on the task',
  };
  await updateDoc(doc(db, 'tasks', taskId), {
    status: 'InProgress',
    startedAt: now,
    updatedAt: now,
    activityHistory: arrayUnion(logEntry),
  });
  await logAction(employeeId, 'TaskAssigned', `Started working on task ${taskId}`);
};

/**
 * Employee submits task with completion details (InProgress/Returned → Submitted)
 *
 * IMPORTANT: the activity-log entry must be written in the SAME updateDoc
 * call as the status change. The Firestore rules only grant the employee an
 * update when resource.data.status transitions InProgress→Submitted or
 * Returned→Submitted; once status is already 'Submitted', there is no
 * employee-permitted branch for a same-status follow-up write (unlike
 * managers, who have a blanket allow). A separate addActivityLog() call
 * here used to fire right after the status write and get rejected with
 * "missing or insufficient permissions" — the fix is one atomic write.
 */
export const submitTaskForCompletion = async (
  taskId: string,
  employeeId: string,
  submissionDetails: SubmissionDetails
): Promise<void> => {
  const now = new Date().toISOString();
  const logEntry: ActivityLog = {
    id: `log_${taskId}_${Date.now()}`,
    timestamp: now,
    action: 'Submitted',
    performedBy: employeeId,
    details: 'Employee submitted task for review',
    metadata: { completionSummary: submissionDetails.completionSummary },
  };

  await updateDoc(doc(db, 'tasks', taskId), {
    status: 'Submitted',
    submittedAt: now,
    submittedBy: employeeId,
    submissionDetails,
    progress: 100,
    updatedAt: now,
    activityHistory: arrayUnion(logEntry),
  });

  await logAction(employeeId, 'TaskAssigned', `Submitted task ${taskId} for review`);

  const taskDoc = await getDoc(doc(db, 'tasks', taskId));
  const taskData = taskDoc.data() as Task | undefined;
  if (taskData?.assignedBy) {
    await createTaskNotification(taskData.assignedBy, 'TaskAssigned', 'Task Submitted for Review', `"${taskData.title}" was submitted and is awaiting your review`);
  }
};

/**
 * Manager approves submitted task (Submitted → Completed)
 * Optional: Add rating (1-5 stars) and comments
 */
export const approveTaskSubmission = async (
  taskId: string,
  managerId: string,
  rating?: number,
  managerComments?: string
): Promise<void> => {
  const now = new Date().toISOString();
  const clampedRating = rating ? Math.max(1, Math.min(5, Math.round(rating))) : undefined;

  await updateDoc(doc(db, 'tasks', taskId), {
    status: 'Completed',
    approvedAt: now,
    rating: clampedRating,
    managerComments,
    managerCommentsAt: now,
    managerCommentsBy: managerId,
    updatedAt: now,
    completedAt: now,
  });

  await addActivityLog(taskId, 'Approved', managerId, `Manager approved the task${clampedRating ? ` with ${clampedRating}/5 stars` : ''}`, {
    rating: clampedRating,
    comments: managerComments,
  });

  await logAction(managerId, 'TaskAssigned', `Approved task ${taskId}${clampedRating ? ` - ${clampedRating}/5 stars` : ''}`);

  const taskDoc = await getDoc(doc(db, 'tasks', taskId));
  const taskData = taskDoc.data() as Task | undefined;
  if (taskData?.assignedTo) {
    await createTaskNotification(taskData.assignedTo, 'TaskAssigned', 'Task Approved', `"${taskData.title}" was approved${clampedRating ? ` with ${clampedRating}/5 stars` : ''}`);
    // PHASE 14: 20 points per star (or 10 flat if unrated) for completing the task
    await awardPoints(taskData.assignedTo, clampedRating ? clampedRating * 20 : 10);
  }
};

/**
 * Manager requests revision (Submitted → Returned)
 */
export const requestTaskRevision = async (
  taskId: string,
  managerId: string,
  revisionNotes: string
): Promise<void> => {
  const now = new Date().toISOString();

  await updateDoc(doc(db, 'tasks', taskId), {
    status: 'Returned',
    returnedAt: now,
    managerComments: revisionNotes,
    managerCommentsAt: now,
    managerCommentsBy: managerId,
    updatedAt: now,
  });

  await addActivityLog(taskId, 'Returned', managerId, 'Manager requested revision', {
    revisionNotes,
  });

  await logAction(managerId, 'TaskAssigned', `Requested revision on task ${taskId}`);

  const taskDoc = await getDoc(doc(db, 'tasks', taskId));
  const taskData = taskDoc.data() as Task | undefined;
  if (taskData?.assignedTo) {
    await createTaskNotification(taskData.assignedTo, 'TaskAssigned', 'Revision Requested', `"${taskData.title}" was returned for revision: ${revisionNotes}`);
  }
};

/**
 * Manager/Admin reopens an already-Completed task and sends it back for
 * revision (Completed → Returned). Uses the same Returned status and
 * managerComments fields as requestTaskRevision, so it shows up identically
 * in the employee's queue as a revision request — just reachable from a
 * task that had already been approved. Managers/admins already have a
 * blanket allow in the tasks rule, so no rules change is needed for this.
 */
export const reopenCompletedTask = async (
  taskId: string,
  managerId: string,
  revisionNotes: string
): Promise<void> => {
  const now = new Date().toISOString();
  const logEntry: ActivityLog = {
    id: `log_${taskId}_${Date.now()}`,
    timestamp: now,
    action: 'Returned',
    performedBy: managerId,
    details: 'Manager reopened the completed task for revision',
    metadata: { revisionNotes, reopenedFromCompleted: true },
  };

  await updateDoc(doc(db, 'tasks', taskId), {
    status: 'Returned',
    returnedAt: now,
    managerComments: revisionNotes,
    managerCommentsAt: now,
    managerCommentsBy: managerId,
    reopenedAt: now,
    reopenedBy: managerId,
    updatedAt: now,
    activityHistory: arrayUnion(logEntry),
  });

  await logAction(managerId, 'TaskAssigned', `Reopened completed task ${taskId} for revision`);

  const taskDoc = await getDoc(doc(db, 'tasks', taskId));
  const taskData = taskDoc.data() as Task | undefined;
  if (taskData?.assignedTo) {
    await createTaskNotification(taskData.assignedTo, 'TaskAssigned', 'Task Reopened for Revision', `"${taskData.title}" was reopened and needs revision: ${revisionNotes}`);
  }
};

/**
 * Manager cancels task (Any → Cancelled)
 */
export const cancelTaskWork = async (
  taskId: string,
  managerId: string,
  cancelReason: string
): Promise<void> => {
  const now = new Date().toISOString();

  const taskDocBefore = await getDoc(doc(db, 'tasks', taskId));
  const taskDataBefore = taskDocBefore.data() as Task | undefined;

  await updateDoc(doc(db, 'tasks', taskId), {
    status: 'Cancelled',
    cancelledAt: now,
    cancelledBy: managerId,
    cancelReason,
    updatedAt: now,
  });

  await addActivityLog(taskId, 'Cancelled', managerId, `Manager cancelled the task: ${cancelReason}`, {
    reason: cancelReason,
  });

  await logAction(managerId, 'TaskAssigned', `Cancelled task ${taskId}`);

  if (taskDataBefore?.assignedTo) {
    await createTaskNotification(taskDataBefore.assignedTo, 'TaskAssigned', 'Task Cancelled', `"${taskDataBefore.title}" was cancelled: ${cancelReason}`);
  }
};

/**
 * Manager reassigns task to different employee (Any → Reassigned)
 * Maintains complete assignment history permanently
 */
export const reassignTaskToEmployee = async (
  taskId: string,
  newAssigneeId: string,
  managerId: string,
  reassignmentReason?: string
): Promise<void> => {
  const now = new Date().toISOString();

  // Fetch task to get current assignee
  const taskDoc = await getDoc(doc(db, 'tasks', taskId));
  const taskData = taskDoc.data() as Task;
  const currentAssigneeId = taskData.assignedTo;

  // Fetch user info for assignment history
  const newAssigneeDoc = await getDoc(doc(db, 'users', newAssigneeId));
  const managerDoc = await getDoc(doc(db, 'users', managerId));
  const currentAssigneeDoc = await getDoc(doc(db, 'users', currentAssigneeId));

  const newAssigneeData = newAssigneeDoc.data();
  const managerData = managerDoc.data();
  const currentAssigneeData = currentAssigneeDoc.data();

  // Add to assignment history (permanent record)
  const assignmentEntry: AssignmentHistory = {
    id: `assign_${taskId}_${Date.now()}`,
    assigneeUid: newAssigneeId,
    assigneeEmail: newAssigneeData?.email,
    assigneeName: newAssigneeData?.fullName,
    assignedAt: now,
    assignedBy: managerId,
    assignedByEmail: managerData?.email,
    assignedByName: managerData?.fullName,
    reason: reassignmentReason,
    isInitialAssignment: false,
  };

  await updateDoc(doc(db, 'tasks', taskId), {
    status: 'Reassigned',
    assignedTo: newAssigneeId,
    reassignedAt: now,
    reassignedBy: managerId,
    reassignmentReason,
    updatedAt: now,
    assignmentHistory: arrayUnion(assignmentEntry),
  });

  await addActivityLog(taskId, 'Reassigned', managerId, `Task reassigned from ${currentAssigneeData?.fullName || currentAssigneeId} to ${newAssigneeData?.fullName || newAssigneeId}${reassignmentReason ? `. Reason: ${reassignmentReason}` : ''}`, {
    fromAssignee: currentAssigneeId,
    toAssignee: newAssigneeId,
    reason: reassignmentReason,
  });

  await logAction(managerId, 'TaskAssigned', `Reassigned task ${taskId} from ${currentAssigneeData?.fullName || currentAssigneeId} to ${newAssigneeData?.fullName || newAssigneeId}${reassignmentReason ? `: ${reassignmentReason}` : ''}`);

  await createTaskNotification(newAssigneeId, 'TaskAssigned', 'Task Reassigned to You', `"${taskData.title}" has been reassigned to you${reassignmentReason ? `: ${reassignmentReason}` : ''}`);
};

/**
 * PHASE 3: BULK ACTIONS
 * Records an audit entry in `bulkActions` after the individual task
 * updates succeed — each task write still goes through the normal
 * per-document tasks rule, this just logs that it happened as a batch.
 */
const logBulkAction = async (
  initiatedBy: string,
  actionType: 'reassign' | 'cancel',
  taskIds: string[],
  details?: Record<string, any>
): Promise<void> => {
  const now = new Date().toISOString();
  const id = `bulk_${initiatedBy}_${Date.now()}`;
  await setDoc(doc(db, 'bulkActions', id), {
    id,
    initiatedBy,
    initiatedAt: now,
    actionType,
    taskIds,
    ...details,
  });
};

export const bulkCancelTasks = async (taskIds: string[], managerId: string, reason: string): Promise<void> => {
  await Promise.all(taskIds.map((id) => cancelTaskWork(id, managerId, reason)));
  await logBulkAction(managerId, 'cancel', taskIds, { reason });
};

export const bulkReassignTasks = async (
  taskIds: string[],
  newAssigneeId: string,
  managerId: string,
  reason?: string
): Promise<void> => {
  await Promise.all(taskIds.map((id) => reassignTaskToEmployee(id, newAssigneeId, managerId, reason)));
  await logBulkAction(managerId, 'reassign', taskIds, { newAssigneeId, reason });
};

/**
 * Delete task (only creator or admin)
 * Project number cannot be reused
 */
export const deleteTask = async (taskId: string, uid: string): Promise<void> => {
  const taskRef = doc(db, 'tasks', taskId);
  const taskSnapshot = await getDoc(taskRef);

  if (!taskSnapshot.exists()) {
    throw new Error('Task not found');
  }

  // Project number is retired (cannot be reused)
  // Just delete the task - the project counter keeps incrementing

  await updateDoc(taskRef, {
    status: 'Cancelled',
    updatedAt: new Date().toISOString(),
    _deletedBy: uid,
    _deletedAt: new Date().toISOString(),
  });

  await logAction(uid, 'TaskAssigned', `Deleted task ${taskId}`);
};
