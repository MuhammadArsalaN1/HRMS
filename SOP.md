# ITCORP HRMS - Standard Operating Procedures & Protocols

## 📋 Table of Contents

1. [Development Standards](#development-standards)
2. [Git Workflow](#git-workflow)
3. [Code Review Process](#code-review-process)
4. [Firestore Best Practices](#firestore-best-practices)
5. [API & Service Integration](#api--service-integration)
6. [Security Protocols](#security-protocols)
7. [Performance Guidelines](#performance-guidelines)
8. [Testing Standards](#testing-standards)
9. [Deployment Process](#deployment-process)
10. [Documentation](#documentation)
11. [Emergency Procedures](#emergency-procedures)

---

## 🛠️ Development Standards

### Code Style & Formatting

#### TypeScript Conventions

```typescript
// ✅ DO: Explicit types for function parameters and returns
const calculateSalary = (baseSalary: number, deductions: number): number => {
  return baseSalary - deductions;
};

// ❌ DON'T: Implicit any types
const calculateSalary = (baseSalary, deductions) => {
  return baseSalary - deductions;
};
```

#### Component Structure

```typescript
import React from 'react';
import { Box } from '@mui/material';
import { MyComponent } from '@/components/MyComponent';
import { useCustomHook } from '@/hooks/useCustomHook';

interface ComponentProps {
  title: string;
  onSubmit: (data: FormData) => Promise<void>;
}

// Component name matches file name in PascalCase
const MyFeature: React.FC<ComponentProps> = ({ title, onSubmit }) => {
  // State
  const [state, setState] = React.useState<string>('');

  // Custom hooks
  const customData = useCustomHook();

  // Event handlers
  const handleClick = () => {
    // Implementation
  };

  // Render
  return (
    <Box>
      {/* JSX */}
    </Box>
  );
};

export default MyFeature;
```

#### Naming Conventions

| Type | Convention | Example |
|------|-----------|---------|
| **Components** | PascalCase | `UserProfile.tsx`, `Dashboard.tsx` |
| **Hooks** | camelCase with `use` prefix | `useAuth.ts`, `useFetchUsers.ts` |
| **Services** | camelCase with `Service` suffix | `authService.ts`, `attendanceService.ts` |
| **Constants** | UPPER_SNAKE_CASE | `MAX_RETRIES`, `DEFAULT_PAGE_SIZE` |
| **Variables** | camelCase | `userName`, `isLoading` |
| **Files** | match export name | `UserService.ts` exports `UserService` |

#### Import Organization

```typescript
// 1. External libraries (alphabetical)
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button } from '@mui/material';
import axios from 'axios';

// 2. Internal absolute imports (alphabetical)
import { useAuth } from '@/context/AuthContext';
import { getUserById } from '@/services/authService';
import { User } from '@/types';

// 3. Relative imports
import { MyComponent } from './components/MyComponent';
```

#### Comment Standards

```typescript
// Use single-line comments for simple explanations
const maxRetries = 3; // Number of times to retry API calls

// Use block comments for complex logic or warnings
/*
 * This function recalculates attendance percentage.
 * Note: Excluded half-days from present count per company policy (2024-Q1).
 */
const calculateAttendance = (records: AttendanceRecord[]): number => {
  // Implementation
};

// Use JSDoc for exported functions/components
/**
 * Fetches employee records from Firestore with pagination.
 * @param departmentId - Filter by department (optional)
 * @param pageSize - Number of records per page (default: 30)
 * @returns Promise<EmployeeRecord[]>
 * @throws FirebaseError if Firestore query fails
 */
export const fetchEmployees = async (
  departmentId?: string,
  pageSize: number = 30
): Promise<EmployeeRecord[]> => {
  // Implementation
};
```

### File Organization

```
src/
├── components/
│   ├── ui/              # Reusable UI components (Button, Input, etc.)
│   ├── features/        # Feature-specific components
│   └── layouts/         # Layout components
├── pages/
│   ├── Auth/            # Login, Signup, Password Reset
│   ├── Dashboard/       # Dashboard pages
│   └── Admin/           # Admin panel pages
├── hooks/
│   ├── useAuth.ts       # Authentication hook
│   ├── useFetch.ts      # Data fetching hook
│   └── useForm.ts       # Form handling hook
├── services/
│   ├── authService.ts
│   ├── firestoreService.ts
│   └── jiraService.ts
├── firebase/
│   ├── config.ts        # Firebase initialization
│   ├── auth.ts          # Auth utilities
│   └── firestore.ts     # Firestore utilities
├── context/
│   ├── AuthContext.tsx
│   └── ThemeContext.tsx
├── types/
│   └── index.ts         # All TypeScript types
├── utils/
│   ├── validation.ts    # Form validation utilities
│   ├── formatting.ts    # Data formatting utilities
│   └── helpers.ts       # General helper functions
├── constants/
│   ├── apiEndpoints.ts
│   ├── permissions.ts
│   └── config.ts
└── styles/
    ├── theme.ts         # MUI theme
    └── global.css       # Global styles
```

---

## 🌿 Git Workflow

### Branch Naming Convention

```
main                    # Production branch
├── develop            # Development branch
├── feature/xxx        # Feature branches
├── fix/xxx            # Bug fix branches
├── chore/xxx          # Maintenance branches
└── docs/xxx           # Documentation branches
```

### Branch Naming Examples

```
feature/attendance-tracking
feature/leave-management
fix/login-validation-error
chore/update-dependencies
docs/api-documentation
```

### Commit Message Format

Follow the Conventional Commits specification:

```
<type>(<scope>): <subject>
<blank line>
<body>
<blank line>
<footer>
```

#### Commit Types

| Type | Description |
|------|------------|
| **feat** | New feature |
| **fix** | Bug fix |
| **docs** | Documentation changes |
| **style** | Code style changes (no logic change) |
| **refactor** | Code refactoring |
| **perf** | Performance improvement |
| **test** | Test additions/changes |
| **chore** | Build, dependencies, config |

#### Examples

```bash
# Feature commit
git commit -m "feat(attendance): add clock-in/clock-out functionality"

# Bug fix
git commit -m "fix(auth): correct email validation regex pattern"

# Documentation
git commit -m "docs(README): add Firebase setup instructions"

# With body
git commit -m "feat(payroll): implement salary calculation

- Calculate base salary minus deductions
- Add support for overtime bonuses
- Include tax calculation per company policy

Fixes #123"
```

### Pull Request Process

1. **Create Feature Branch**
   ```bash
   git checkout -b feature/attendance-tracking
   ```

2. **Make Changes**
   ```bash
   # Code, test, commit regularly
   git commit -m "feat(...): description"
   ```

3. **Push to Remote**
   ```bash
   git push origin feature/attendance-tracking
   ```

4. **Create Pull Request**
   - Title: Clear, concise description
   - Description: What changed and why
   - Link related issues: Fixes #123

5. **Code Review** (See Code Review Process)

6. **Merge**
   - Squash commits if needed
   - Delete branch after merge

---

## 👀 Code Review Process

### Before Submitting PR

- [ ] Code follows style guidelines
- [ ] TypeScript strict mode compliance
- [ ] No console.log or debug code
- [ ] Added necessary comments
- [ ] No security vulnerabilities
- [ ] Tested locally
- [ ] No breaking changes documented
- [ ] Dependencies updated if needed

### Review Checklist

1. **Functionality**
   - Does it do what the PR title says?
   - Are edge cases handled?
   - Error handling in place?

2. **Code Quality**
   - Follows TypeScript conventions?
   - Proper error handling?
   - Efficient algorithms?
   - No code duplication?

3. **Performance**
   - No unnecessary re-renders?
   - Proper pagination for lists?
   - Firestore queries optimized?
   - No memory leaks?

4. **Security**
   - No hardcoded secrets?
   - Proper Firebase rules applied?
   - Input validation present?
   - XSS/Injection vulnerabilities?

5. **Documentation**
   - Comments for complex logic?
   - Updated README if needed?
   - TypeScript types complete?

### Review Comments

```typescript
// ✅ Approve format
Looks good! The attendance calculation properly handles all edge cases.

// 🤔 Request changes
This Firestore query might hit pagination limits. Consider adding a 
subcollection or restructuring the data model. See:
[link to Firestore docs]

// 💡 Suggestion (non-blocking)
nit: Consider extracting the date formatting to a utility function 
to avoid duplication. See utils/formatting.ts
```

---

## 🔥 Firestore Best Practices

### Query Optimization

#### ✅ DO: Paginate Large Collections

```typescript
// Good: Paginated query
const getEmployees = async (pageSize = 30, lastDoc = null) => {
  let q = query(
    collection(db, 'users'),
    where('status', '==', 'Active'),
    orderBy('createdAt', 'desc'),
    limit(pageSize)
  );

  if (lastDoc) {
    q = query(..., startAfter(lastDoc));
  }

  const snapshot = await getDocs(q);
  return snapshot.docs;
};
```

#### ❌ DON'T: Fetch Entire Collection

```typescript
// Bad: No pagination, heavy on reads
const getAllEmployees = async () => {
  const snapshot = await getDocs(collection(db, 'users'));
  return snapshot.docs;
};
```

### Index Management

Create composite indexes in Firestore console for:

```
Collection: attendance
Fields:
  - uid (Ascending)
  - date (Descending)

Collection: tasks
Fields:
  - assignedTo (Ascending)
  - status (Ascending)
  - dueDate (Descending)

Collection: users
Fields:
  - department (Ascending)
  - role (Ascending)
  - status (Ascending)
```

### Data Modeling

#### ✅ DO: Flat Document Structure

```firestore
users/{uid}
  - email: "user@company.com"
  - fullName: "John Doe"
  - department: "Engineering"  // Reference as string, not nested object
  - role: "Employee"
  - permissions: ["read:tasks", "write:tasks"]
```

#### ❌ DON'T: Deeply Nested Data

```firestore
users/{uid}
  - email: "user@company.com"
  - profile:
      - personal:
          - firstName: "John"
          - lastName: "Doe"
      - department:
          - id: "eng-1"
          - name: "Engineering"
```

### Read/Write Optimization

```typescript
// ✅ Single read with multiple documents
const [user, department, tasks] = await Promise.all([
  getDoc(doc(db, 'users', uid)),
  getDoc(doc(db, 'departments', deptId)),
  getDocs(query(collection(db, 'tasks'), where('assignedTo', '==', uid))),
]);

// ❌ Separate reads (inefficient)
const user = await getDoc(doc(db, 'users', uid));
const department = await getDoc(doc(db, 'departments', user.data().deptId));
const tasks = await getDocs(query(collection(db, 'tasks'), where('assignedTo', '==', uid)));
```

---

## 🔌 API & Service Integration

### Service Layer Structure

```typescript
// src/services/employeeService.ts

import { db } from '@/firebase/config';
import { User } from '@/types';

// Constants (internal to service)
const EMPLOYEES_COLLECTION = 'users';
const DEFAULT_PAGE_SIZE = 30;

/**
 * Fetches paginated employee list
 */
export const fetchEmployees = async (
  filters?: EmployeeFilters,
  pageSize: number = DEFAULT_PAGE_SIZE,
  lastDoc?: QueryDocumentSnapshot
): Promise<EmployeeResult> => {
  try {
    // Build query
    let q = query(collection(db, EMPLOYEES_COLLECTION));

    // Apply filters
    if (filters?.department) {
      q = query(q, where('department', '==', filters.department));
    }

    // Pagination
    if (lastDoc) {
      q = query(q, startAfter(lastDoc));
    }

    q = query(q, limit(pageSize));

    // Execute
    const snapshot = await getDocs(q);
    const lastVisible = snapshot.docs[snapshot.docs.length - 1];

    return {
      employees: snapshot.docs.map((doc) => doc.data() as User),
      lastDoc: lastVisible,
      hasMore: snapshot.docs.length === pageSize,
    };
  } catch (error) {
    console.error('Error fetching employees:', error);
    throw new Error('Failed to fetch employees');
  }
};

/**
 * Fetches single employee by ID
 */
export const getEmployee = async (uid: string): Promise<User> => {
  try {
    const docRef = doc(db, EMPLOYEES_COLLECTION, uid);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) {
      throw new Error('Employee not found');
    }

    return docSnap.data() as User;
  } catch (error) {
    console.error('Error fetching employee:', error);
    throw error;
  }
};
```

### Error Handling

```typescript
// ✅ Good: Specific error messages
try {
  const employee = await getEmployee(uid);
} catch (error) {
  if (error instanceof FirebaseError) {
    if (error.code === 'permission-denied') {
      throw new Error('You do not have permission to view this employee');
    }
    if (error.code === 'not-found') {
      throw new Error('Employee not found');
    }
  }
  throw new Error('Failed to fetch employee data');
}

// ❌ Bad: Generic error message
try {
  const employee = await getEmployee(uid);
} catch (error) {
  throw new Error('Error');
}
```

### Jira Integration

#### Cloud Function Handler (Firebase)

```typescript
// functions/src/jiraSync.ts
import * as functions from 'firebase-functions';
import axios from 'axios';

const JIRA_API_URL = process.env.JIRA_API_URL;
const JIRA_EMAIL = process.env.JIRA_EMAIL;
const JIRA_TOKEN = process.env.JIRA_TOKEN;

export const syncTaskToJira = functions.https.onCall(async (data, context) => {
  // Verify user is authenticated
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be logged in');
  }

  try {
    const response = await axios.post(
      `${JIRA_API_URL}/rest/api/3/issue`,
      {
        fields: {
          project: { key: 'HRMS' },
          summary: data.title,
          description: data.description,
          assignee: { emailAddress: data.assigneeEmail },
        },
      },
      {
        auth: {
          username: JIRA_EMAIL,
          password: JIRA_TOKEN,
        },
      }
    );

    return { success: true, jiraId: response.data.id };
  } catch (error) {
    console.error('Jira sync error:', error);
    throw new functions.https.HttpsError('internal', 'Failed to sync with Jira');
  }
});
```

#### Client-Side Usage

```typescript
// src/services/jiraService.ts
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/firebase/config';

export const syncTaskToJira = async (taskData: TaskData) => {
  const syncFunction = httpsCallable(functions, 'syncTaskToJira');
  try {
    const result = await syncFunction(taskData);
    return result.data;
  } catch (error) {
    console.error('Failed to sync task:', error);
    throw error;
  }
};
```

---

## 🔒 Security Protocols

### Firebase Security Rules

```firestore
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    
    // Verify user is authenticated
    function isAuth() {
      return request.auth != null;
    }
    
    // Check if user is admin
    function isAdmin() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'Admin';
    }
    
    // Check if user is manager
    function isManager() {
      let role = get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role;
      return role == 'Manager' || role == 'Admin';
    }
    
    // Users can only read their own data
    match /users/{uid} {
      allow read: if isAuth() && request.auth.uid == uid;
      allow write: if isAuth() && request.auth.uid == uid;
    }
    
    // Managers can read their department
    match /users/{uid} {
      allow read: if isManager();
    }
    
    // Only admins can write all data
    match /{document=**} {
      allow read, write: if isAdmin();
    }
    
    // Audit all changes
    match /auditLogs/{logId} {
      allow create: if isAuth();
      allow read: if isAdmin();
    }
  }
}
```

### Environment Variables

Never commit sensitive data:

```bash
# ✅ DO: Use .env file (in .gitignore)
VITE_FIREBASE_API_KEY=xxx

# ❌ DON'T: Hardcode in source
const apiKey = 'xxx';

# ❌ DON'T: Commit .env file
git add .env  # NEVER DO THIS
```

### Input Validation

```typescript
// Always validate user input at component boundaries
import { useForm } from 'react-hook-form';

const LoginForm = () => {
  const { register, formState: { errors } } = useForm({
    mode: 'onBlur',
  });

  return (
    <TextField
      {...register('email', {
        required: 'Email is required',
        pattern: {
          value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
          message: 'Invalid email format',
        },
        maxLength: {
          value: 255,
          message: 'Email too long',
        },
      })}
      error={!!errors.email}
      helperText={errors.email?.message}
    />
  );
};
```

---

## ⚡ Performance Guidelines

### React Component Optimization

```typescript
// Memoize expensive components
const EmployeeCard = React.memo(({ employee }: Props) => {
  return <Card>{/* Component */}</Card>;
});

// Use useCallback for stable function references
const Dashboard = () => {
  const handleSearch = useCallback((query: string) => {
    // Search logic
  }, []);

  return <SearchBox onSearch={handleSearch} />;
};

// Use useMemo for expensive calculations
const EmployeeStats = ({ employees }: Props) => {
  const stats = useMemo(() => {
    return {
      total: employees.length,
      active: employees.filter(e => e.status === 'Active').length,
    };
  }, [employees]);

  return <StatsCard stats={stats} />;
};
```

### Lazy Loading

```typescript
// Code splitting with React.lazy
import { lazy, Suspense } from 'react';

const AdminPanel = lazy(() => import('@/pages/Admin/AdminPanel'));

export const Routes = () => (
  <Suspense fallback={<LoadingSpinner />}>
    <AdminPanel />
  </Suspense>
);
```

### List Virtualization

```typescript
import { FixedSizeList as List } from 'react-window';

const EmployeeList = ({ employees }) => (
  <List
    height={600}
    itemCount={employees.length}
    itemSize={60}
    width="100%"
  >
    {({ index, style }) => (
      <div style={style}>
        <EmployeeCard employee={employees[index]} />
      </div>
    )}
  </List>
);
```

---

## 🧪 Testing Standards

### Unit Tests

```typescript
// src/services/authService.test.ts
import { describe, it, expect, vi } from 'vitest';
import { calculateEmployeeId } from '@/services/authService';

describe('authService', () => {
  describe('calculateEmployeeId', () => {
    it('should generate unique employee IDs', () => {
      const id1 = calculateEmployeeId(1);
      const id2 = calculateEmployeeId(2);

      expect(id1).toBe('ITC-000001');
      expect(id2).toBe('ITC-000002');
      expect(id1).not.toBe(id2);
    });

    it('should format ID with leading zeros', () => {
      const id = calculateEmployeeId(123);
      expect(id).toBe('ITC-000123');
    });
  });
});
```

### Component Tests

```typescript
// src/pages/Login.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Login from '@/pages/Login';

describe('Login Component', () => {
  it('should render login form', () => {
    render(<Login />);
    expect(screen.getByText('Welcome Back')).toBeInTheDocument();
  });

  it('should validate email format', async () => {
    render(<Login />);
    const emailInput = screen.getByLabelText('Email Address');

    await userEvent.type(emailInput, 'invalid-email');
    expect(screen.getByText('Invalid email address')).toBeInTheDocument();
  });
});
```

---

## 🚀 Deployment Process

### Pre-Deployment Checklist

- [ ] All tests passing
- [ ] No TypeScript errors
- [ ] No console errors/warnings
- [ ] Security rules updated
- [ ] Environment variables configured
- [ ] Performance optimized
- [ ] Documentation updated
- [ ] PR reviewed and approved

### Deployment Steps

```bash
# 1. Build production version
npm run build

# 2. Test production build locally
npm run preview

# 3. Deploy to Firebase
firebase deploy

# 4. Verify deployment
# Visit: https://your-project.firebaseapp.com

# 5. Monitor logs
firebase functions:log
```

### Rollback Procedure

```bash
# If issues occur after deployment:
1. Check Firebase Console for errors
2. Review recent commits
3. Identify problematic code
4. Revert commit: git revert <commit-hash>
5. Build and redeploy

# For critical issues:
1. Revert to previous Firebase deployment version
2. Investigate root cause
3. Create hotfix branch
4. Test thoroughly
5. Redeploy
```

---

## 📚 Documentation

### Code Documentation

Every exported function/component should have JSDoc:

```typescript
/**
 * Calculates total employee compensation including bonuses.
 *
 * @param baseSalary - Monthly base salary in PKR
 * @param bonuses - Array of bonus objects {name, amount}
 * @param deductions - Array of deduction objects {name, amount}
 *
 * @returns Total monthly compensation
 *
 * @example
 * const total = calculateCompensation(50000, [{name: 'performance', amount: 5000}], []);
 * // Returns: 55000
 *
 * @throws Error if baseSalary is negative
 */
export const calculateCompensation = (
  baseSalary: number,
  bonuses: Bonus[],
  deductions: Deduction[]
): number => {
  if (baseSalary < 0) throw new Error('Base salary cannot be negative');
  return baseSalary + sumBonuses(bonuses) - sumDeductions(deductions);
};
```

### README Requirements

- Project overview
- Tech stack
- Installation instructions
- Configuration guide
- Usage examples
- API reference
- Troubleshooting
- License

---

## 🚨 Emergency Procedures

### Server Down

1. Check Firebase Console status
2. Review Cloud Functions logs
3. Check Firestore quota usage
4. Verify security rules
5. Contact Firebase support if needed

### Data Breach

1. Immediately notify security team
2. Review audit logs
3. Identify compromised data
4. Notify affected users
5. Update security rules
6. Rotate credentials

### Rollback

```bash
# View deployment history
firebase functions:log

# Revert commit
git revert <commit-hash>

# Rebuild and redeploy
npm run build
firebase deploy
```

---

**Document Version**: 1.0.0  
**Last Updated**: 2024  
**Owner**: ITCORP Development Team

All developers must follow these standards for code quality, security, and consistency.
