# 🚀 Deploy Fixed Firestore Rules

**Problem Fixed**: Signup now works! Users can create accounts without "Permission denied" errors.

---

## ⚡ Quick Deploy (2 minutes)

### Option 1: Firebase Console (Easiest)
```
1. Go to: https://console.firebase.google.com
2. Select your project (itcorp-hrms)
3. Left sidebar → Firestore Database → Rules tab
4. Click: "Edit Rules"
5. Clear all existing rules
6. Paste contents from: firestore.rules (in your project root)
7. Click: "Publish"
8. Wait for "Deployed successfully" message
```

### Option 2: Firebase CLI (Fastest)
```bash
# In your project directory
firebase deploy --only firestore:rules

# Output should show:
# i deploying firestore...
# ✔ firestore:rules deployed
```

### Option 3: GitHub Actions (Automated)
```bash
# If using GitHub, add to your CI/CD:
# Add firestore:rules to .github/workflows/deploy.yml
```

---

## ✅ Test After Deploy

### Test 1: Try Signup
```
1. Go to: https://hrms.itcorpinc.com/signup (or localhost:5173/signup)
2. Fill form with test data
3. Click "Create Account"
4. Should see: "Dashboard" page (not error)
5. Check Firestore Console → /users/{uid} document exists
```

### Test 2: Check Approval Status
```
1. Go to Firebase Console → Firestore
2. Check collection "users"
3. Find your new test user
4. Should see: approvalStatus = "pending" (if non-admin)
5. Should see: approvalStatus = "approved" (if admin@company.com)
```

### Test 3: Admin Approval Workflow
```
1. Log in as admin (arsalanch336@gmail.com)
2. Go to: Admin → Approvals
3. Find pending user
4. Click: "Approve"
5. Go to: Admin Oversight
6. New user should appear in "Active Employees"
7. Old test user can now login and see dashboard
```

### Test 4: Permission Checks
```bash
# Test that rules are enforced:

# ✅ Should succeed:
- User creates own document on signup
- User reads own profile
- Admin reads any document
- Manager updates assigned tasks

# ❌ Should fail:
- User tries to read peer's salary
- Unapproved user tries to access task
- User tries to change own role to Admin
- User tries to delete own document
```

---

## 🔍 Debug Rules (If Something Breaks)

### Check Rules Syntax
```
Firebase Console → Firestore → Rules
Look for: Red "X" next to line numbers
If found: Rule has syntax error
```

### See Specific Denials
```
Firebase Console → Firestore → Rules → Debug
Filter: Status = "Denied"
Look for: Your app's operations
Check: Why each was denied
```

### Common Errors & Fixes

| Error | Cause | Fix |
|-------|-------|-----|
| "Permission denied" on signup | Old bootstrap rule | Make sure you deployed the new rules |
| "Missing field approvalStatus" | Field-level error | Use `.get('approvalStatus', 'approved')` (already fixed) |
| All operations denied | Deployment failed | Re-deploy: `firebase deploy --only firestore:rules` |
| "Rule has syntax error" | Typo in rules | Check line number, fix and re-deploy |

---

## 📋 Checklist

- [ ] Backup old rules (already done → `firestore.rules`)
- [ ] Read fixed rules in `FIRESTORE_RULES_AUDIT_FIX.md`
- [ ] Deploy new rules via Firebase Console or CLI
- [ ] Test signup flow (create new account)
- [ ] Test approval workflow (admin approves user)
- [ ] Test permission denials (try accessing peer's data)
- [ ] Monitor for 24 hours for unexpected errors
- [ ] Mark as complete ✅

---

## 🎯 Expected Behavior After Deploy

### New Signup
```
User fills form → Submits
↓
Firebase Auth account created ✅
↓
Firestore document created: /users/{uid} ✅
  - approvalStatus: "pending" (unless main admin)
  - role: "Employee" (as selected)
  - status: "Active"
↓
Dashboard loads (redirects to pending screen) ✅
```

### Approval Workflow
```
Pending user tries to access tasks
↓
Rule checks: isApproved() == "pending" ✗
↓
"Access Denied" or redirect to pending screen ✅

Admin approves user
↓
Admin updates: approvalStatus: "approved"
↓
User refreshes → isApproved() == "approved" ✓
↓
Dashboard loads fully ✅
```

### Permission Escalation Blocked
```
User tries: {email, role: "Admin"} update
↓
Rule checks: !request.resource.data.role.exists() 
↓
Role field exists in update → fails check ✗
↓
Update denied, role unchanged ✅
```

---

## 🚨 ROLLBACK (If Something Goes Wrong)

```bash
# If deployment breaks the app:

# Option 1: Allow all (emergency only)
firebase deploy --only firestore:rules
# Then replace rules with:
match /{document=**} {
  allow read, write: if request.auth != null;
}

# Option 2: Restore from backup
# 1. Copy rules from FIRESTORE_RULES_MERGED.txt
# 2. Deploy: firebase deploy --only firestore:rules
# 3. Investigate what broke
```

---

## 📊 Rules Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| v1 | 2026-07-03 | Original rules (has signup bug) | ⚠️ Broken |
| v2 | 2026-07-04 | Fixed 10 critical security issues | ✅ Current |

---

## 💬 Questions?

- **"Signup still failing?"** → Check Firebase Console Rules debug log
- **"Getting new errors?"** → Check error message, search FIRESTORE_RULES_AUDIT_FIX.md
- **"Need to modify rules?"** → Edit firestore.rules, test locally, then deploy
- **"Want to understand a rule?"** → Check FIRESTORE_RULES_AUDIT_FIX.md for detailed explanation

---

**Ready to deploy?** 🚀

```bash
firebase deploy --only firestore:rules
```

Then test signup at: https://hrms.itcorpinc.com/signup (or localhost:5173/signup)
