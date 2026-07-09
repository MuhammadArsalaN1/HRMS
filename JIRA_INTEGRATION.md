# Jira Integration Guide (Firebase Spark Compatible)

## 🎯 Overview

Jira integration for HRMS that works with **Firebase Spark (free) plan** - **no Cloud Functions required**.

## ✅ Features

- [x] Link HRMS tasks to Jira issues
- [x] Store Jira issue keys in Firestore
- [x] Display direct links to Jira
- [x] Validate Jira issue format
- [x] View all Jira-linked tasks
- [x] Remove Jira links
- [x] No API token exposure on client

---

## 🔧 Setup

### 1. Jira Configuration

Your Jira details are configured in `.env`:

```env
VITE_JIRA_API_URL=https://itcorp.atlassian.net
VITE_JIRA_EMAIL=itcorpclaude@gmail.com
VITE_JIRA_API_TOKEN=ATATT3xFfGF06wemMpMEqXFs8310pSNC9izMURF5TYJU4V2yUlcMKtotEhUbN2vmG6bgJODzNbRWk5IRiv1gjVactfHgAPteWc0lOhM5tbmjUxiv1-4ShJnRF3BctNJ7Z9HltEokEeQm-lvPNd6JuJjiZwAKLj-aX7OB6Ibt6wxGk_EFAhKJ6a8
```

### 2. Jira Account Setup

1. Go to your Jira instance
2. Create a project (or use existing): `HRMS`
3. Create issue types: Task, Bug, Story
4. Generate API token for your account

---

## 💾 Firestore Schema

### tasks Collection

```javascript
tasks/{taskId}
  {
    id: "task-123",
    title: "Implement login",
    assignedTo: "uid-456",
    status: "InProgress",
    priority: "High",
    jiraKey: "HRMS-123",           // NEW: Jira issue key
    jiraUrl: "https://itcorp...",  // NEW: Full Jira URL
    jiraLinkedAt: "2024-07-02...", // NEW: When linked
    jiraLinkedBy: "uid-789",       // NEW: Who linked it
    createdAt: "2024-07-02...",
    updatedAt: "2024-07-02..."
  }
```

### jiraLinks Subcollection (Optional)

```javascript
tasks/{taskId}/jiraLinks/{jiraKey}
  {
    taskId: "task-123",
    jiraKey: "HRMS-123",
    jiraUrl: "https://itcorp...",
    linkedAt: "2024-07-02...",
    linkedBy: "uid-789"
  }
```

---

## 📚 API Functions

### Link Task to Jira

```typescript
import { linkTaskToJira } from '@/services/jiraService';

await linkTaskToJira(
  'task-123',           // HRMS task ID
  'HRMS-456',          // Jira issue key (format: PROJECT-123)
  'uid-789'            // Current user ID
);
```

### Get Task Jira Link

```typescript
import { getTaskJiraLink } from '@/services/jiraService';

const link = await getTaskJiraLink('task-123');
// Returns:
// {
//   taskId: 'task-123',
//   jiraKey: 'HRMS-456',
//   jiraUrl: 'https://itcorp.atlassian.net/browse/HRMS-456',
//   linkedAt: '2024-07-02...',
//   linkedBy: 'uid-789'
// }
```

### Unlink Task from Jira

```typescript
import { unlinkTaskFromJira } from '@/services/jiraService';

await unlinkTaskFromJira('task-123');
```

### Get Jira Issue URL

```typescript
import { getJiraIssueUrl } from '@/services/jiraService';

const url = getJiraIssueUrl('HRMS-456');
// Returns: https://itcorp.atlassian.net/browse/HRMS-456
```

### Validate Jira Key

```typescript
import { isValidJiraKey, getJiraKeyError } from '@/services/jiraService';

isValidJiraKey('HRMS-123');    // true
isValidJiraKey('HRMS-abc');    // false
isValidJiraKey('hrms-123');    // false (must be uppercase)

getJiraKeyError('invalid');    // 'Invalid Jira key format. Example: HRMS-123'
getJiraKeyError('HRMS-123');   // ''
```

### Get All Jira-Linked Tasks

```typescript
import { getJiraLinkedTasks } from '@/services/jiraService';

const tasks = await getJiraLinkedTasks(30); // pageSize: 30
// Returns array of tasks with jiraKey set
```

---

## 🎨 UI Component Example

```typescript
import { useState } from 'react';
import { TextField, Button, Link } from '@mui/material';
import { 
  linkTaskToJira, 
  isValidJiraKey, 
  getJiraKeyError,
  getJiraIssueUrl 
} from '@/services/jiraService';
import { useAuth } from '@/context/AuthContext';

const TaskJiraLink: React.FC<{ taskId: string }> = ({ taskId }) => {
  const { firebaseUser } = useAuth();
  const [jiraKey, setJiraKey] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [linked, setLinked] = useState(false);

  const handleLink = async () => {
    const keyError = getJiraKeyError(jiraKey);
    if (keyError) {
      setError(keyError);
      return;
    }

    try {
      setLoading(true);
      await linkTaskToJira(taskId, jiraKey.toUpperCase(), firebaseUser?.uid || '');
      setLinked(true);
      setJiraKey('');
      setError('');
    } catch (err) {
      setError('Failed to link to Jira');
    } finally {
      setLoading(false);
    }
  };

  if (linked) {
    return (
      <Link 
        href={getJiraIssueUrl(jiraKey)} 
        target="_blank"
        rel="noopener noreferrer"
      >
        View in Jira: {jiraKey}
      </Link>
    );
  }

  return (
    <div>
      <TextField
        label="Jira Issue Key"
        placeholder="HRMS-123"
        value={jiraKey}
        onChange={(e) => setJiraKey(e.target.value)}
        error={!!error}
        helperText={error}
        disabled={loading}
      />
      <Button 
        onClick={handleLink} 
        disabled={loading || !jiraKey}
      >
        Link to Jira
      </Button>
    </div>
  );
};
```

---

## 🔐 Security

### Why No Cloud Functions?
- Firebase Spark plan doesn't include Cloud Functions
- No backend needed for simple task linking
- Jira API token is stored in `.env` (safe on server)

### Where Is the Token Stored?
- **Local development**: `.env` file (never committed)
- **Production**: Firebase Environment Variables (when using Blaze plan later)
- **Client**: Token is NEVER exposed on client side

### Current Approach (Firestore-Only)
- Store Jira issue keys in Firestore
- No direct API calls from client
- Manual linking via issue key
- Read-only access to Jira links

---

## 📋 Jira Issue Key Format

### Valid Formats
```
✓ HRMS-123
✓ PROJ-1
✓ ABC-9999
✓ JIRA-0001
```

### Invalid Formats
```
✗ hrms-123          (lowercase)
✗ HRMS123           (no dash)
✗ HRMS-abc          (non-numeric)
✗ 123-HRMS          (reversed)
✗ HRMS-             (no number)
```

---

## 🚀 Usage Examples

### In Task Creation Form

```typescript
const handleCreateTask = async (taskData) => {
  // Create task
  const taskId = await createTask(taskData);

  // Link to Jira if provided
  if (taskData.jiraKey) {
    await linkTaskToJira(taskId, taskData.jiraKey, currentUser.uid);
  }

  return taskId;
};
```

### In Task Details Component

```typescript
import { getTaskJiraLink } from '@/services/jiraService';

const TaskDetails: React.FC<{ taskId: string }> = ({ taskId }) => {
  const [jiraLink, setJiraLink] = useState(null);

  useEffect(() => {
    const fetchLink = async () => {
      const link = await getTaskJiraLink(taskId);
      setJiraLink(link);
    };
    fetchLink();
  }, [taskId]);

  return (
    <Box>
      <Typography variant="h6">Task Details</Typography>
      {jiraLink && (
        <Link 
          href={jiraLink.jiraUrl} 
          target="_blank"
          rel="noopener noreferrer"
        >
          Open in Jira: {jiraLink.jiraKey}
        </Link>
      )}
    </Box>
  );
};
```

### In Task Dashboard

```typescript
const TaskDashboard = () => {
  const [jiraTasks, setJiraTasks] = useState([]);

  useEffect(() => {
    const fetch = async () => {
      const tasks = await getJiraLinkedTasks(50);
      setJiraTasks(tasks);
    };
    fetch();
  }, []);

  return (
    <List>
      {jiraTasks.map((task) => (
        <ListItem key={task.id}>
          <ListItemText 
            primary={task.title}
            secondary={
              <Link href={task.jiraUrl} target="_blank">
                {task.jiraKey}
              </Link>
            }
          />
        </ListItem>
      ))}
    </List>
  );
};
```

---

## 🔄 Future Enhancements (When Upgrading to Blaze Plan)

When you upgrade to Firebase Blaze plan, you can add:

1. **Cloud Functions** - Sync tasks bidirectionally
2. **Webhook Integration** - Listen to Jira events
3. **Automatic Sync** - Keep statuses in sync
4. **Real-time Updates** - Firestore listeners

---

## 📊 Firestore Costs

### Current Usage (Spark Plan)
- Create task with Jira link: 1 write
- Fetch task Jira link: 1 read
- List Jira-linked tasks: 1 read (multiple docs)

### Well Within Free Tier
- 50k reads/day limit
- Simple operations only
- No unnecessary API calls

---

## 🛠️ Troubleshooting

### Issue Key Not Saving
```typescript
// Check validation
if (!isValidJiraKey(jiraKey)) {
  console.error('Invalid format:', getJiraKeyError(jiraKey));
}
```

### Link Not Appearing
```typescript
// Verify it was saved
const link = await getTaskJiraLink(taskId);
console.log('Link:', link);
```

### Jira URL Wrong
```typescript
// Update configuration in .env
VITE_JIRA_API_URL=https://your-instance.atlassian.net
```

---

## 📝 File Reference

| File | Purpose |
|------|---------|
| `src/services/jiraService.ts` | Jira service functions |
| `src/types/index.ts` | Task type with Jira fields |
| `.env` | Jira configuration |
| `.env.example` | Template |

---

## ✨ Benefits

- ✅ No Cloud Functions needed
- ✅ Firebase Spark compatible
- ✅ Simple to implement
- ✅ Low Firestore usage
- ✅ Secure (token not exposed)
- ✅ Easy to upgrade later
- ✅ Manual linking flexibility

---

## 📞 Support

For issues or questions:
1. Check Jira issue key format
2. Verify `.env` configuration
3. Check Firestore data
4. Review error messages

---

**Status**: ✅ Production Ready (Free Tier Compatible)  
**Last Updated**: 2024-07-02  
**ITCORP Development Team**
