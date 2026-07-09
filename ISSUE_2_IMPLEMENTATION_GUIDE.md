# 📋 Issue #2: Employee Task Details Visibility - Implementation Guide

**Status:** 🟡 PENDING - Requires UI Component Changes  
**Priority:** HIGH  
**Difficulty:** MEDIUM  
**Estimated Time:** 1-2 hours  

---

## 🎯 Objective

Enable employees to view ALL task details assigned to them, not just a summary. Currently employees can only see:
- Project ID, Title, Status, Priority, Due Date, Progress

Employees should see ALL available task information:
- Description, Estimated Hours, Google Drive Link, Department, Project Name, Notes, Category, etc.

---

## 📊 Current State Analysis

### What's Already Working ✅

**Service Layer (`src/services/taskService.ts`):**
```typescript
// Line 172-175
export const getAssignedTasks = async (uid: string): Promise<Task[]> => {
  const snapshot = await getDocs(query(collection(db, 'tasks'), where('assignedTo', '==', uid)));
  return snapshot.docs.map((d) => d.data() as Task).sort(...);
  // ✅ Returns COMPLETE Task objects with all fields
};
```

**Database Schema (`src/types/index.ts`):**
```typescript
// All these fields are stored and available
export interface Task {
  projectNumber: string;
  title: string;
  description?: string;         // ✅ Available but not shown
  project?: string;              // ✅ Available but not shown
  projectName?: string;           // ✅ Available but not shown
  estimatedHours?: number;        // ✅ Available but not shown
  googleDriveLink?: string;       // ✅ Available but not shown
  priority: string;
  dueDate: string;
  assignedTo: string;
  assignmentHistory?: AssignmentHistory[];  // ✅ Available but not shown
  activityHistory?: ActivityLog[];          // ✅ Available but not shown
  department?: string;            // ✅ Available but not shown
  // ... many more fields
}
```

### What's NOT Working ❌

**UI Component (`src/pages/TaskManagementHub.tsx`):**
- Lines 1323-1382: "My Assigned Tasks" table only displays 8 columns
- Missing columns: description, estimatedHours, googleDriveLink, department, projectName
- Employees have no way to view full task details

---

## 🛠️ Implementation Options

### Option A: Task Detail Modal (RECOMMENDED)
**Best for:** User experience, clean interface  
**Pros:** 
- No table clutter
- Full details easily visible
- Can display rich content (assignments, history, comments)
**Cons:** 
- Extra click to view details

**How to implement:**
1. Add detail modal state to component
2. Add "View Details" button/link to each task row
3. Create modal component showing all task fields
4. Display in modal on click

### Option B: Expandable Table Rows
**Best for:** Quick preview without leaving table  
**Pros:**
- See details without leaving table
- Keeps all data in one view
**Cons:**
- Makes table very wide
- Hard to read on small screens

**How to implement:**
1. Add expansion toggle button
2. Add expanded content below each row
3. Show additional fields in expanded section

### Option C: Collapsible Details Panel
**Best for:** Mobile/responsive design  
**Pros:**
- Responsive to screen size
- Progressive disclosure
**Cons:**
- Takes up vertical space
- May require scrolling

**How to implement:**
1. Add collapsible section below each task
2. Toggle on task row click
3. Show all details in section

### Option D: Dedicated Task Details Page
**Best for:** Complex workflow, many operations  
**Pros:**
- Unlimited space for details
- Can add more features (comments, time logs, etc.)
**Cons:**
- Navigation overhead
- Context switching

**How to implement:**
1. Create new route `/task/:taskId`
2. Display full task details on page
3. Add navigation from task list

---

## 🚀 RECOMMENDED IMPLEMENTATION: Option A (Modal)

### Step 1: Add Modal State to Component

**Location:** `src/pages/TaskManagementHub.tsx`  
**Add after line 156 (with other modal states):**

```typescript
// Around line 156 - add task details modal state
const [openTaskDetailsModal, setOpenTaskDetailsModal] = useState(false);
const [taskDetailsSelected, setTaskDetailsSelected] = useState<Task | null>(null);

const handleOpenTaskDetails = (task: Task) => {
  setTaskDetailsSelected(task);
  setOpenTaskDetailsModal(true);
};

const handleCloseTaskDetails = () => {
  setOpenTaskDetailsModal(false);
  setTaskDetailsSelected(null);
};
```

### Step 2: Add "View Details" Button to Task Row

**Location:** `src/pages/TaskManagementHub.tsx`  
**In the renderMyTaskActions function (around line 410):**

```typescript
// Add before or within the renderMyTaskActions function
const viewDetailsButton = (
  <Tooltip title="View Full Details">
    <IconButton
      size="small"
      onClick={() => handleOpenTaskDetails(task)}
      sx={{ color: '#2563EB' }}
    >
      <DescriptionIcon fontSize="small" />
    </IconButton>
  </Tooltip>
);

// Include this in the actions that get rendered
```

Or add as a simple link in the title:

```typescript
// Around line 1296 (mobile) and 1349 (desktop)
<Typography 
  variant="subtitle1" 
  sx={{ fontWeight: 700, cursor: 'pointer', '&:hover': { color: '#2563EB' } }}
  onClick={() => handleOpenTaskDetails(task)}
>
  {task.title}
</Typography>
```

### Step 3: Create Task Details Modal Component

**Create new file:** `src/components/TaskDetailsModal.tsx`

```typescript
import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Stack,
  Divider,
  Chip,
  Link,
  Grid,
  Card,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import { Task, User } from '@/types';
import { formatDate } from '@/utils/dateFormatter'; // or create this util

interface TaskDetailsModalProps {
  open: boolean;
  task: Task | null;
  onClose: () => void;
  assignedByName?: string;
  employees: User[];
}

const TaskDetailsModal: React.FC<TaskDetailsModalProps> = ({
  open,
  task,
  onClose,
  assignedByName,
  employees,
}) => {
  if (!task) return null;

  const getEmployeeName = (uid: string) => 
    employees.find(e => e.uid === uid)?.fullName || uid;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, bgcolor: '#f5f5f5' }}>
        {task.projectNumber} • {task.title}
      </DialogTitle>
      
      <DialogContent sx={{ mt: 2 }}>
        <Stack spacing={3}>
          {/* Basic Info */}
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              📋 Basic Information
            </Typography>
            <Stack spacing={1}>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Typography variant="body2" color="textSecondary" sx={{ minWidth: 100 }}>
                  Status:
                </Typography>
                <Chip label={task.status} size="small" />
              </Box>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Typography variant="body2" color="textSecondary" sx={{ minWidth: 100 }}>
                  Priority:
                </Typography>
                <Chip label={task.priority} size="small" />
              </Box>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Typography variant="body2" color="textSecondary" sx={{ minWidth: 100 }}>
                  Progress:
                </Typography>
                <Typography variant="body2">{task.progress || 0}%</Typography>
              </Box>
            </Stack>
          </Box>

          <Divider />

          {/* Description */}
          {task.description && (
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                📝 Description
              </Typography>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                {task.description}
              </Typography>
            </Box>
          )}

          {task.description && <Divider />}

          {/* Project Details */}
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              🎯 Project Details
            </Typography>
            <Stack spacing={1}>
              {task.project && (
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <Typography variant="body2" color="textSecondary" sx={{ minWidth: 100 }}>
                    Project:
                  </Typography>
                  <Typography variant="body2">{task.project}</Typography>
                </Box>
              )}
              {task.projectName && (
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <Typography variant="body2" color="textSecondary" sx={{ minWidth: 100 }}>
                    Project Name:
                  </Typography>
                  <Typography variant="body2">{task.projectName}</Typography>
                </Box>
              )}
              {task.department && (
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <Typography variant="body2" color="textSecondary" sx={{ minWidth: 100 }}>
                    Department:
                  </Typography>
                  <Typography variant="body2">{task.department}</Typography>
                </Box>
              )}
            </Stack>
          </Box>

          <Divider />

          {/* Timeline */}
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              📅 Timeline
            </Typography>
            <Stack spacing={1}>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Typography variant="body2" color="textSecondary" sx={{ minWidth: 100 }}>
                  Created:
                </Typography>
                <Typography variant="body2">{formatDate(task.createdAt)}</Typography>
              </Box>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Typography variant="body2" color="textSecondary" sx={{ minWidth: 100 }}>
                  Due:
                </Typography>
                <Typography variant="body2">{formatDate(task.dueDate)}</Typography>
              </Box>
              {task.startedAt && (
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <Typography variant="body2" color="textSecondary" sx={{ minWidth: 100 }}>
                    Started:
                  </Typography>
                  <Typography variant="body2">{formatDate(task.startedAt)}</Typography>
                </Box>
              )}
            </Stack>
          </Box>

          <Divider />

          {/* Work Requirements */}
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              ⚙️ Work Requirements
            </Typography>
            <Stack spacing={1}>
              {task.estimatedHours && (
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <Typography variant="body2" color="textSecondary" sx={{ minWidth: 100 }}>
                    Estimated:
                  </Typography>
                  <Typography variant="body2">{task.estimatedHours}h</Typography>
                </Box>
              )}
              {task.googleDriveLink && (
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <Typography variant="body2" color="textSecondary" sx={{ minWidth: 100 }}>
                    Google Drive:
                  </Typography>
                  <Link 
                    href={task.googleDriveLink} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    variant="body2"
                  >
                    View Files ↗
                  </Link>
                </Box>
              )}
            </Stack>
          </Box>

          <Divider />

          {/* Assignment History */}
          {task.assignmentHistory && task.assignmentHistory.length > 0 && (
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                👥 Assignment History
              </Typography>
              <Stack spacing={1}>
                {task.assignmentHistory.map((history, idx) => (
                  <Card key={history.id} sx={{ p: 1.5, bgcolor: '#f9f9f9' }}>
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>
                      {history.isInitialAssignment ? '✓ Initial' : '↻ Reassigned'}
                    </Typography>
                    <Typography variant="body2">
                      {history.assigneeName || history.assigneeUid}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      {formatDate(history.assignedAt)}
                      {history.reason && ` • ${history.reason}`}
                    </Typography>
                  </Card>
                ))}
              </Stack>
            </Box>
          )}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} variant="contained">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default TaskDetailsModal;
```

### Step 4: Import and Add Modal to TaskManagementHub

**Location:** `src/pages/TaskManagementHub.tsx`  
**Add to imports (line ~56):**

```typescript
import TaskDetailsModal from '@/components/TaskDetailsModal';
```

**Add to JSX (after other modals, around line ~2600):**

```typescript
{/* Task Details Modal */}
<TaskDetailsModal
  open={openTaskDetailsModal}
  task={taskDetailsSelected}
  onClose={handleCloseTaskDetails}
  employees={employees}
  assignedByName={allUsers.find(u => u.uid === taskDetailsSelected?.assignedBy)?.fullName}
/>
```

### Step 5: Add Helper Utility Function

**Create/Update:** `src/utils/dateFormatter.ts`

```typescript
export const formatDate = (dateStr: string): string => {
  try {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return dateStr;
  }
};

export const formatDateTime = (dateStr: string): string => {
  try {
    return new Date(dateStr).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
};
```

---

## 📋 Alternative: Simple Expandable Details

If you prefer not to add a modal, you can add a collapsible details section in the table:

**Add to task row in table (around line 1376):**

```typescript
<TableRow key={task.id} sx={{ '&:hover': { bgcolor: '#fafafa' } }}>
  {/* existing cells... */}
  <TableCell align="center">
    <IconButton 
      size="small"
      onClick={() => toggleTaskDetails(task.id)}
    >
      {expandedTasks.includes(task.id) ? <ExpandLessIcon /> : <ExpandMoreIcon />}
    </IconButton>
  </TableCell>
</TableRow>

{expandedTasks.includes(task.id) && (
  <TableRow sx={{ bgcolor: '#f9f9f9' }}>
    <TableCell colSpan={9}>
      <Stack spacing={1} sx={{ p: 2 }}>
        {task.description && <Typography><strong>Description:</strong> {task.description}</Typography>}
        {task.estimatedHours && <Typography><strong>Estimated:</strong> {task.estimatedHours}h</Typography>}
        {task.department && <Typography><strong>Department:</strong> {task.department}</Typography>}
        {task.googleDriveLink && <Link href={task.googleDriveLink} target="_blank">Google Drive Files</Link>}
      </Stack>
    </TableCell>
  </TableRow>
)}
```

---

## ✅ Testing Checklist

- [ ] Employee can click "View Details" button
- [ ] Modal opens showing all task information
- [ ] All fields display correctly (description, hours, links, history)
- [ ] Google Drive link is clickable and opens in new tab
- [ ] Assignment history shows all reassignments
- [ ] Modal closes properly
- [ ] Works on mobile (responsive)
- [ ] No console errors
- [ ] Performance is acceptable (no lag opening modal)

---

## 🚀 Deployment

1. Create feature branch: `git checkout -b feature/task-details-modal`
2. Implement the modal component
3. Update TaskManagementHub.tsx to use it
4. Test thoroughly
5. Create PR for code review
6. Merge to master
7. Deploy to production

---

## 📞 Questions?

- If modal doesn't show: Check if state is being set correctly
- If fields are missing: Verify task object has all fields from database
- If links don't work: Check googleDriveLink format in database
- If performance issues: Consider lazy-loading modal content

---

**Estimated completion time:** 1-2 hours  
**Difficulty level:** Medium (mostly copy-paste with customization)  
**Dependencies:** None (uses existing MUI components)
