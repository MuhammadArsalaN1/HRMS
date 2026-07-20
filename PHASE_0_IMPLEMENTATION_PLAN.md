# 🔧 PHASE 0: EMERGENCY SECURITY FIXES - IMPLEMENTATION PLAN

**Priority:** CRITICAL  
**Timeline:** 2 weeks  
**Blockers:** All must be fixed before production  
**Status:** IN PROGRESS

---

## FIX #1: Add Department-Based Access Functions to Firestore Rules

### Issue
- Managers can see ALL employees (data privacy breach)
- Managers can see ALL leave requests (data privacy breach)
- Need department-based filtering in security rules

### Files to Modify
- `firestore.rules` - Add helper functions

### Implementation
1. Add `sameDepart()` helper function after line 60 (before users collection)
2. Update leave rules to filter by department
3. Update workLogs rules to filter by department
4. Update employees access to filter by department

### Code Changes
```firestore
// Add after isPrimaryAdmin() function (around line 60)
function sameDepart(uid1, uid2) {
  let user1 = getUserData(uid1);
  let user2 = getUserData(uid2);
  let dept1 = user1.get('department', '');
  let dept2 = user2.get('department', '');
  return dept1 != '' && dept1 == dept2;
}

function sameTeam(uid1, uid2) {
  return sameDepart(uid1, uid2);
}
```

---

## FIX #2: Update Leave Requests Rules (Department Filtering)

### Current Issue
```firestore
// WRONG - Allows all managers to see all leaves
isManagerOrAbove(request.auth.uid)
```

### Fix
```firestore
// Line 597-601: Replace read rule
match /leaveRequests/{document=**} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    (isManagerOrAbove(request.auth.uid) && sameDepart(request.auth.uid, resource.data.uid)) ||
    request.auth.uid == resource.data.uid
  );
  // ... rest remains same
}
```

---

## FIX #3: Update Work Logs Rules (Department Filtering)

### Current Issue
```firestore
// Line 579-580: Allows all team leads to see all work logs
isTeamLeadOrAbove(request.auth.uid)
```

### Fix
```firestore
// Line 576-590: Replace read rule
match /workLogs/{document=**} {
  allow read: if isAuthenticated() && isApproved(request.auth.uid) && (
    isAdmin(request.auth.uid) ||
    (isTeamLeadOrAbove(request.auth.uid) && sameDepart(request.auth.uid, resource.data.uid)) ||
    request.auth.uid == resource.data.uid
  );
  // ... rest remains same
}
```

---

## FIX #4: Update Users Collection Rules (Department Isolation for Managers)

### Current Issue
```firestore
// Line 76-83: Managers can see all users
isAdmin(request.auth.uid) ||
isManager(request.auth.uid) ||
isTeamLead(request.auth.uid)
```

### Fix
```firestore
match /users/{uid} {
  allow read: if isAuthenticated() && (
    isOwner(uid) ||
    isApproved(request.auth.uid) && (
      isAdmin(request.auth.uid) ||
      (isManagerOrAbove(request.auth.uid) && sameDepart(request.auth.uid, uid))
    )
  );
  // ... rest remains same
}
```

---

## FIX #5: Service Layer - Add Permission Checks

### Files to Update
- `src/services/employeeService.ts`
- `src/services/leaveService.ts`
- `src/services/workLogService.ts`
- `src/services/attendanceService.ts`

### Example: employeeService.ts
```typescript
// Add at top of file
const checkDepartmentAccess = async (callerUid: string, targetUid: string) => {
  if (!callerUid) throw new Error('Caller UID required');
  
  const caller = await getUser(callerUid);
  const target = await getUser(targetUid);
  
  // Admin can see all
  if (caller.role === 'Admin') return true;
  
  // Own profile
  if (callerUid === targetUid) return true;
  
  // Manager/Team Lead: same department only
  if (caller.role === 'Manager' || caller.role === 'Team Lead') {
    return caller.department === target.department;
  }
  
  // Employee: cannot view others
  return false;
};

// Update getAllEmployees()
export const getAllEmployees = async (callerUid: string) => {
  const caller = await getUser(callerUid);
  
  let query = collection(db, 'users');
  
  // Admins see all
  if (caller.role !== 'Admin') {
    // Managers/Team Leads: only own department
    query = query.where('department', '==', caller.department);
  }
  
  const snapshot = await getDocs(query);
  return snapshot.docs.map(doc => doc.data() as User);
};
```

---

## FIX #6: Add Permission Guard to All Routes

### Files to Update
- `src/routes/index.tsx`
- `src/components/PermissionGuard.tsx` (enhance existing)

### Implementation Steps
1. Verify PermissionGuard component exists and is working
2. Wrap all admin-only routes with PermissionGuard
3. Wrap all manager-only routes with PermissionGuard
4. Test each route with different roles

### Code Pattern
```typescript
<Route
  path="/employees"
  element={
    <ProtectedRoute>
      <PermissionGuard requiredRoles={['Admin', 'Manager', 'Team Lead']}>
        <EmployeeManagement />
      </PermissionGuard>
    </ProtectedRoute>
  }
/>
```

---

## FIX #7: Remove Development-Only Pages

### Files to Delete
- `src/pages/DemoUsers.tsx`
- `src/pages/FirebaseDebug.tsx` (or make admin-only with special flag)

### Update Routes
- Remove routes from `src/routes/index.tsx`

---

## FIX #8: Fix Department Filtering in UI

### Pages to Update
1. **EmployeeManagement.tsx** (line ~xxx)
   - Add department filter for non-admin users
   - Show "Access Denied" if trying to access other dept

2. **ManagerProductivity.tsx** (line ~xxx)
   - Filter to manager's department only
   - Add department selector (admin only)

3. **AdminDashboard.tsx**
   - Add department filter dropdown for admins
   - Validate department access

4. **Leave.tsx**
   - Filter own leaves (all users)
   - Filter team leaves (managers only)
   - Filter all leaves (admins only)

5. **WorkLog.tsx**
   - Filter own work logs (all users)
   - Filter team work logs (managers/team leads only)
   - Filter all work logs (admins only)

---

## TESTING CHECKLIST

### Test with Employee Role
- [ ] Can see own profile
- [ ] CANNOT see other employees
- [ ] CANNOT see other work logs
- [ ] CAN see own work logs
- [ ] CAN see own leaves
- [ ] CANNOT see other leaves
- [ ] CANNOT access admin pages
- [ ] CANNOT access manager pages

### Test with Team Lead Role
- [ ] Can see own profile
- [ ] Can see team members in own department
- [ ] CANNOT see employees from other departments
- [ ] Can see team work logs
- [ ] CANNOT see work logs from other departments
- [ ] Can see team leaves
- [ ] CANNOT see leaves from other departments
- [ ] CANNOT access admin pages

### Test with Manager Role
- [ ] Can see own profile
- [ ] Can see department employees
- [ ] CANNOT see employees from other departments
- [ ] Can see department work logs
- [ ] CANNOT see work logs from other departments
- [ ] Can see department leaves
- [ ] CANNOT see leaves from other departments
- [ ] CAN access manager pages
- [ ] CANNOT access admin pages (if not admin)

### Test with Admin Role
- [ ] Can see all profiles
- [ ] Can see all employees
- [ ] Can see all work logs
- [ ] Can see all leaves
- [ ] Can access all admin pages

---

## DEPLOYMENT STEPS

### 1. Update Firestore Rules
```bash
firebase deploy --only firestore:rules
```

### 2. Deploy Code Changes
```bash
npm run build
firebase deploy --only hosting
```

### 3. Verification
- [ ] Login with each role
- [ ] Verify access restrictions
- [ ] Check console for errors
- [ ] Monitor Firestore for permission errors

---

## ROLLBACK PLAN

If issues found after deployment:

1. Revert Firestore rules:
   ```bash
   git checkout HEAD~1 firestore.rules
   firebase deploy --only firestore:rules
   ```

2. Revert code:
   ```bash
   git revert <commit-hash>
   npm run build && firebase deploy --only hosting
   ```

---

## SUCCESS CRITERIA

- ✅ Managers cannot see employees from other departments
- ✅ Employees cannot see work logs from other employees
- ✅ Employees cannot see leave requests from other employees
- ✅ All Firestore permission denials logged and visible
- ✅ All routes properly guarded with PermissionGuard
- ✅ Development pages removed
- ✅ All tests passing

---

**Status:** Ready for implementation  
**Next Step:** Start with FIX #1 (Firestore rules)
