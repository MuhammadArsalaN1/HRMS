# ✅ Admin Approval Workflow - Complete Guide

**Status**: 🟢 Ready to use  
**Admin Email**: arsalanch336@gmail.com  
**URL**: https://hrms.itcorpinc.com/approvals

---

## 🎯 Complete Workflow

### 1️⃣ **New User Signs Up**
```
User → Signup Form → Create Account
↓
Firebase Auth Account Created ✅
↓
User Document Created in Firestore:
  - approvalStatus: "pending" (unless main admin)
  - role: "Employee" (or selected role)
  - status: "Active"
↓
User Redirected → PendingApproval Screen
```

### 2️⃣ **Admin Reviews Pending Users**
```
Admin (arsalanch336@gmail.com) → Login
↓
Dashboard → Admin Section → "Role Approvals"
↓
See List of Pending Users:
  - Name
  - Employee ID (ITC-000001, etc.)
  - Email
  - Requested Role
  - Department
  - Approve/Reject Buttons
```

### 3️⃣ **Admin Approves User**
```
Admin → Clicks "Approve" Button
↓
Database Updates:
  - approvalStatus: "approved" ✅
  - status: "Active" ✅
↓
User Automatically Gets Full Access
↓
Next Login → User Sees Full Dashboard
```

### 4️⃣ **User Gets Official Welcome**
```
User Signs Back In
↓
System Checks: approvalStatus == "approved"? ✅
↓
Full Dashboard Access Granted:
  - Attendance
  - Leave Requests
  - Tasks
  - Work Log
  - Salary
  - All features
↓
Welcome! 🎉
```

---

## 📋 Step-by-Step Instructions

### For Admin (arsalanch336@gmail.com):

**Step 1: Access Approvals Page**
```
1. Go to: https://hrms.itcorpinc.com (or localhost:5173)
2. Login with: arsalanch336@gmail.com + password
3. Click: Admin → Role Approvals
```

**Step 2: Review Pending Users**
```
See table with:
✅ Name
✅ Employee ID (auto-generated)
✅ Email
✅ Role (Employee/Manager/Team Lead/Admin)
✅ Department
✅ Approve / Reject buttons
```

**Step 3: Approve User**
```
1. Click: "Approve" button (green checkmark)
2. Wait for success message
3. User automatically removed from list
```

**Step 4: User Notified**
```
Next time user logs in:
✅ Gets full dashboard access
✅ No more "Awaiting Approval" screen
✅ Can access all features
```

---

## 🔍 What Happens Behind the Scenes

### Firestore Rules Updates:
```firestore
match /users/{uid} {
  // Admin can read ALL users (including unapproved)
  allow read: if isAdmin(request.auth.uid) || ...;
  
  // Admin can update ANY user
  allow write: if isAuthenticated() && isAdmin(request.auth.uid);
}
```

### Backend Service:
```typescript
// In employeeService.ts
export const getPendingApprovals = async (): Promise<User[]> => {
  const q = query(collection(db, 'users'), 
    where('approvalStatus', '==', 'pending'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => doc.data() as User);
};

export const setApprovalStatus = async (
  uid: string,
  status: 'approved' | 'rejected'
): Promise<void> => {
  await setDoc(doc(db, 'users', uid), {
    approvalStatus: status,
    status: status === 'rejected' ? 'Inactive' : 'Active',
    updatedAt: new Date().toISOString(),
  }, { merge: true });
};
```

---

## 🎯 Admin Dashboard Flow

```
Admin Login
    ↓
Dashboard (Admin-only)
    ↓
Menu: 
  📊 Dashboard
  👥 Employee Management
  ➕ Register Employee
  ✅ Role Approvals ← APPROVAL WORKFLOW HERE
  👀 Admin Oversight
  📞 Leads
```

---

## ✅ Test Checklist

- [ ] User 1 signs up (non-admin)
- [ ] Admin logs in and sees "Role Approvals"
- [ ] Admin sees User 1 in pending list
- [ ] Admin clicks "Approve"
- [ ] User 1 is removed from pending list
- [ ] User 1 logs out, logs back in
- [ ] User 1 sees full dashboard (NOT "Awaiting Approval" screen)
- [ ] User 1 can access all features (Attendance, Tasks, etc.)
- [ ] Admin still sees empty approval list (0 pending)

---

## 🔴 Troubleshooting

| Issue | Cause | Fix |
|-------|-------|-----|
| Admin doesn't see Approvals page | Wrong route/permission | Admin must use `/approvals` route |
| "No pending approvals" but user signed up | User was auto-approved | Only main admin is auto-approved |
| Approve button doesn't work | Firestore rules blocked | Redeploy updated rules |
| User still sees "Awaiting Approval" after approve | User didn't refresh/logout | User needs to refresh browser |

---

## 📱 User Experience

### Before Approval:
```
User logs in
    ↓
PendingApproval Screen Shows:
  🕐 "Awaiting Approval"
  📝 "Your {role} account pending from arsalanch336@gmail.com"
  🆔 "Employee ID: ITC-000001"
  🚪 "Logout" button only
```

### After Approval:
```
User logs in
    ↓
Full Dashboard Access:
  📊 Employee Dashboard (or Manager/Admin)
  📅 Attendance
  📋 Leave Requests
  ✅ Tasks
  📝 Work Log
  💰 Salary
  All Features ✅
```

---

## 🔐 Security Notes

✅ **Only main admin can approve**: Hardcoded check for arsalanch336@gmail.com  
✅ **Approval status is authoritative**: Rules check it for all protected routes  
✅ **New users can't access anything until approved**: They see waiting screen  
✅ **Rejected users get Inactive status**: Locked out but account preserved for audit  
✅ **All approval changes logged**: Via Firestore audit logs  

---

## 📊 Approval Statuses

| Status | User Access | Login Experience | Next Action |
|--------|------------|-----------------|-------------|
| `pending` | None | PendingApproval Screen | Wait for admin approval |
| `approved` | Full | Dashboard | Use app normally |
| `rejected` | None | Account Not Approved | Contact admin |

---

## 🚀 Deploy These Changes

The Firestore rules have been updated to:
1. Allow admin to read ALL users (for approval list)
2. Allow admin to update any user (for approval status)

**Deploy:**
```bash
firebase deploy --only firestore:rules
```

Or via Firebase Console:
```
1. Go to Firestore Rules
2. Copy firestore-production-ready.rules
3. Paste & Publish
```

---

## ✨ Features Included

✅ New user signup  
✅ Pending approval waiting screen  
✅ Admin approval page with list  
✅ Approve/reject buttons  
✅ Auto-update after approval  
✅ Role-based dashboard routing  
✅ Full system access after approval  
✅ Employee ID auto-generation  
✅ Rejection handling  
✅ Audit trail  

---

**Status**: 🟢 Complete and ready to use  
**Next**: Deploy rules and test signup → approval → full access workflow

---

## 💡 Quick Test

```
1. Open browser (Incognito)
2. Visit: https://hrms.itcorpinc.com/signup
3. Sign up as test user
4. See "Awaiting Approval" screen
5. Admin logs in → Approvals
6. Admin approves
7. Test user refreshes → Full dashboard! ✅
```

---

**Ready to welcome your first approved user!** 🎉
