# ITCORP HRMS Web — Full QA / Security / UI-UX / Performance Audit
**Date**: 2026-07-04
**Scope**: Full repo at `itcorp-hrms-web` (React 18 + Vite 5 + TypeScript + MUI 5 + Firebase 11, client-only, no backend server)
**Method**: Direct read of every service in `src/services/`, every route/layout file, and targeted reads of high-risk pages (`Salary`, `Leave`, `WorkLog`, `FirebaseDebug`, `Approvals`), cross-checked against the prior audits already in the repo (`AUDIT_REPORT.md`, `ROLE_PERMISSION_AUDIT.md`, dated 2026-07-03).

---

## Executive Summary

This is a **single-developer, AI-assisted, Firebase-only HRMS** — no custom backend, all business logic lives in the browser and talks directly to Firestore. Since yesterday's audit (`AUDIT_REPORT.md`), a large number of the 20 previously-logged critical/high issues have genuinely been fixed: task-status inconsistency, duplicate task functions, missing assignment history, missing salary permission checks, and the bloated/duplicate nav menu are all now resolved in code. That's real, verifiable progress.

However, the audit surfaced **one new Critical vulnerability that was not in the prior report**: the `/firebase-debug` route is registered *outside* the `ProtectedRoute` wrapper, making it reachable by anyone on the internet without logging in, and it lets an anonymous visitor create arbitrary Firebase Auth accounts directly from the browser. This needs to be fixed before any public deployment.

The deeper structural issue — flagged already in `ROLE_PERMISSION_AUDIT.md` but still unresolved — is that **route-level authorization does not exist**. `src/routes/index.tsx` only checks "is logged in" and "is approved," never role. All role enforcement is done by the sidebar hiding menu items and by individual pages computing an `isAdmin` boolean for conditional rendering — which is UI convenience, not a security boundary. Combined with Firestore security rules being the *only* real backstop, this is a fragile model: a determined user typing `/employees` or `/leads` directly into the address bar reaches those pages' React code, and whether they see real data depends entirely on whether Firestore rules (not reviewed in this pass — `FIRESTORE_RULES_MERGED.txt` should be diffed against production rules) actually block the read.

Production readiness: **not ready**. No tests of any kind, no error boundary, two dependencies that are shipped but unused (`firebase-admin`, `react-query`), 21 root-level markdown files (many clearly stale/superseded), and no CI pipeline.

---

## 1. Verification of the Prior Audit's 20 Issues (current code, file:line evidence)

| # | Issue (from `AUDIT_REPORT.md`) | Status now | Evidence |
|---|---|---|---|
| 1 | Duplicate task functions (`submitTaskForReview2`, `reassignTask`, `rateAndCompleteTask`) | **FIXED** | [taskService.ts:441](src/services/taskService.ts:441), [:459](src/services/taskService.ts:459), [:462](src/services/taskService.ts:462) — explicitly removed, replaced by `submitTaskForCompletion`, `reassignTaskToEmployee`, `approveTaskSubmission` |
| 2 | No assignment history tracking | **FIXED** | `assignmentHistory` array maintained via `arrayUnion` in [taskService.ts:107-119](src/services/taskService.ts:107) (initial) and [:739-760](src/services/taskService.ts:739) (reassignment) |
| 3 | Inconsistent status values (`'Done'` vs `'Completed'`) | **FIXED** | All status writes now use `'Completed'` consistently, e.g. [taskService.ts:578](src/services/taskService.ts:578) |
| 4 | Task submission sync bug (permission denied on resubmit) | **FIXED, with a documented reason** | [taskService.ts:518-529](src/services/taskService.ts:518) comment explains the root cause (activity log write had to be atomic with the status write, not a separate `updateDoc`) and the fix is applied |
| 5 | Multiple task pages should be merged | **FIXED** | Single `TaskManagementHub.tsx` (2446 lines) now handles all task views; old routes `/tasks`, `/task-approvals` redirect to `/task-management` ([routes/index.tsx:141-144](src/routes/index.tsx:141), [:220-227](src/routes/index.tsx:220)) |
| 6 | No realtime synchronization (`getDocs` instead of `onSnapshot`) | **STILL BROKEN** | Every service function audited (`taskService`, `leaveService`, `workLogService`, `payrollService`) still uses one-shot `getDocs`/`getDoc`. Zero `onSnapshot` usage found anywhere in `src/services/`. Users must still manually refresh to see changes made by others. |
| 7 | Salary permission checks missing | **FIXED** | `checkSalaryPermission()` gates every read/write in [payrollService.ts:12-44](src/services/payrollService.ts:12), enforced in `setSalary`, `getEmployeeSalary`, `getEmployeePayslips`, `applyIncrement`, `calculateMonthlySalary` |
| 8 | Firestore rules may not match code | **UNVERIFIED — recommend re-audit** | `FIRESTORE_RULES_MERGED.txt` exists in root but was not diffed against the actual deployed rules in this pass; several service comments (e.g. [taskService.ts:294-298](src/services/taskService.ts:294), [:317](src/services/taskService.ts:317)) explicitly state some invariants ("no per-document restriction on the read rule") are enforced **client-side only** — meaning any authenticated user can query `taskDependencies` and `points` collections unfiltered. Low sensitivity data, but confirms rules are permissive by design in places. |
| 9 | Attendance logic (who can mark) | Not re-verified this pass | — |
| 10 | Leave approval workflow unclear | **PARTIALLY FIXED** | Code now documents an explicit "ADMIN-DIRECT APPROVAL FLOW" ([leaveService.ts:104-110](src/services/leaveService.ts:104)) superseding the old two-tier manager→admin flow, but the old `approveLeaveAsManager`/`rejectLeaveAsManager` functions are still exported and still callable — dead-but-reachable code that could be invoked by mistake and put a request in a confusing state (manager-approved but not admin-approved, with no UI path to finish it) |
| 11 | No notification system | **FIXED** | Full `taskNotifications` implementation with `createTaskNotification`/`getUserTaskNotifications`/`markNotificationRead` ([taskService.ts:259-291](src/services/taskService.ts:259)), fired from every major task transition |
| 12 | Dashboard may use fake data | Not re-verified this pass | — |
| 13 | Permission checks inconsistent across pages | **STILL PARTIALLY TRUE** | See Section 2 below — no route-level guard exists at all |
| 14 | Navigation bloated/duplicated | **FIXED** | [AppLayout.tsx:62-77](src/layouts/AppLayout.tsx:62) — single clean `NAV_ITEMS` list with `roles`/`mainAdminOnly` filtering, no duplicate Task entries |
| 15-20 | Project mgmt, comments, productivity metrics, empty states, dead TS fields, generic errors | Not re-verified this pass — recommend a follow-up pass focused specifically on these once Section 2's critical item is fixed | — |

---

## 2. NEW Critical Security Finding (not in the prior audit)

### 🔴 CRITICAL: `/firebase-debug` route is public and allows anonymous account creation

**File**: [src/routes/index.tsx:101](src/routes/index.tsx:101)
```tsx
<Route path="/firebase-debug" element={<FirebaseDebug />} />
```
This route is declared *before* and *outside* the `ProtectedRoute`-wrapped routes — unlike every other page, it has no auth check at all.

**File**: [src/pages/FirebaseDebug.tsx:25-41](src/pages/FirebaseDebug.tsx:25)
The page ships a fully public form calling `createUserWithEmailAndPassword(auth, testEmail, testPassword)` and `signInWithEmailAndPassword`, with the Firebase config dumped to `console.log` ([FirebaseDebug.tsx:18](src/pages/FirebaseDebug.tsx:18)) and rendered on-page as JSON ([:82-84](src/pages/FirebaseDebug.tsx:82)).

**Failure scenario**: Anyone who finds `yourdomain.com/firebase-debug` — no login needed — can spam-create Firebase Auth accounts, burning your Firebase Auth quota / triggering abuse alerts, and can trivially confirm which Firebase project/config the app uses.

**Fix**: Delete this page and route entirely (it was already flagged for removal in `ROLE_PERMISSION_AUDIT.md` Issue "FirebaseDebug.tsx ❌", but the *route* fix was never applied — the page still exists and, worse, is unauthenticated rather than merely under-authenticated). Same applies to `DemoUsers.tsx` — it *is* wrapped in `ProtectedRoute` ([routes/index.tsx:191-198](src/routes/index.tsx:191)) so it's not publicly reachable, but it's still a dev-only user-management tool that should not ship to production.

---

## 3. Authorization Architecture Gap (elevates prior Issue #13)

**File**: [src/routes/index.tsx:36-58](src/routes/index.tsx:36)

`ProtectedRoute` only checks two things: is there a `firebaseUser`, and is `approvalStatus === 'approved'`. It never looks at `role`. Every single route below it — `/employees`, `/leads`, `/register-employee`, `/manager-productivity`, `/admin-oversight`, `/approvals` — is reachable by typing the URL as **any** approved user of **any** role (Employee included).

What actually stops an Employee from seeing admin data today is entirely inside each page component, e.g.:
- [EmployeeManagement.tsx:77](src/pages/EmployeeManagement.tsx:77) `const isAdmin = currentUser?.role === 'Admin';`
- [Salary.tsx:87](src/pages/Salary.tsx:87), [WorkLog.tsx:37](src/pages/WorkLog.tsx:37), [Leave.tsx:61](src/pages/Leave.tsx:61) similarly compute `isAdmin` for conditional rendering/data-fetch branching.

This pattern is **not verified to reliably redirect non-admins away** — in most of these files `isAdmin` is used to decide *which data query to run or which UI section to show*, not as an early `return <Navigate />`. That means:
1. The page still mounts and runs for the wrong role.
2. Whether sensitive data actually loads depends on whether the underlying service call (e.g. `getAllEmployeeSalaries`) has its own permission check — which, per Section 1 Issue #7, is true for salary but was never confirmed for `employeeService`, `leadService`, or `adminUserService` in this pass.

**Recommendation**: Implement the `PermissionGuard` component already designed (but never wired in) in `ROLE_PERMISSION_AUDIT.md`, and wrap each route in `routes/index.tsx` with the correct `requiredRoles`. This is the single highest-leverage fix in the whole codebase — it converts "hope every page remembers to self-check" into "the router enforces it once."

---

## 4. Dependency Audit

| Package | Version | Status | Evidence |
|---|---|---|---|
| `firebase-admin` | ^14.1.0 | **Unused — remove** | Zero imports found anywhere in `src/` (`grep -rln "firebase-admin" src/` → no matches). This is a Node-only server SDK; if it were ever imported client-side it would be a critical bug (huge bundle, potential credential misuse), but currently it's just dead weight in `package.json` and `node_modules`. |
| `react-query` | ^3.39.3 | **Unused — remove** | Zero imports found (`grep -rln "from 'react-query'" src/` → no matches). It's also a very old major version (v3, unmaintained since 2022; current is TanStack Query v5) — not worth adopting later either. |
| `firebase` | ^11.0.0 | In use, current | — |
| `react` / `react-dom` | ^18.2.0 | In use, one minor behind latest 18.x | Low priority bump |
| `xlsx` (SheetJS) | ^0.18.5 | In use — **check for known advisories**; the SheetJS npm package has had prototype-pollution/ReDoS CVEs in older 0.18.x builds. Confirm you're on a patched build or consider pinning to the vendor's own registry per their published guidance. | |
| `jspdf`, `jspdf-autotable`, `html2canvas`, `qrcode` | current-ish | In use (payslip/PDF generation) | Not lazy-loaded — see Performance section |

No `.env` secrets are committed (`.env` is git-ignored, `.env.example` only has placeholders) — good practice already followed.

`VITE_JIRA_API_URL`/`VITE_JIRA_EMAIL` are documented as safe to expose (`vite-env.d.ts`), but `VITE_JIRA_API_TOKEN` is also declared in [vite-env.d.ts:13] — **any `VITE_`-prefixed variable is inlined into the client bundle by Vite and is publicly visible in the shipped JS**. If a real Jira API token is ever placed in that env var, it will leak to every visitor's browser. Recommend confirming this token is never actually used client-side (current `jiraService.ts` only reads `VITE_JIRA_API_URL` for building a link, not for authenticated calls — good — but the declared type suggests intent to use it directly from the browser at some point, which would be a Critical secret-leak).

---

## 5. Project Structure / Documentation Hygiene

21 markdown files sit in the repo root: `AUDIT_PROGRESS.md`, `AUDIT_REPORT.md`, `CRITICAL_FIXES_COMPLETED.md`, `DEMO_USERS_GUIDE.md`, `EMPLOYEE_REGISTRATION_FEATURES.md`, `EXTENDED_SESSION_FINAL_SUMMARY.md`, `FILE_STRUCTURE.md`, `FINAL_SESSION_SUMMARY.md`, `FIRESTORE_AUDIT.md`, `FIRESTORE_RULES_MERGED.txt`, `GETTING_STARTED.md`, `JIRA_INTEGRATION.md`, `PROJECT_SUMMARY.md`, `QUICK_REFERENCE.md`, `README.md`, `ROADMAP.md`, `ROLE_PERMISSION_AUDIT.md`, `SESSION_SUMMARY.md`, `SETUP.md`, `SOP.md`, `TASK_MANAGEMENT_HUB.md`, plus this new one.

Several of these ("SESSION_SUMMARY", "FINAL_SESSION_SUMMARY", "EXTENDED_SESSION_FINAL_SUMMARY", "AUDIT_PROGRESS") read as session-log artifacts from prior AI-assisted work sessions rather than living documentation, and are prime candidates for consolidation into a single `docs/` folder or deletion once their content is captured in `README.md`/`SETUP.md`. This is Low severity (doesn't affect runtime) but is real maintainability debt — a new contributor has to guess which of 5 "summary" files is authoritative.

---

## 6. Testing Coverage

**Zero tests exist.** No `*.test.ts(x)`, `*.spec.ts(x)`, `__tests__/` directory, and no test runner (`vitest`, `jest`, `@testing-library/*`) in `package.json` devDependencies. There is also no `.github/workflows` CI config, so nothing runs automatically on push/PR.

Given this is a real payroll/HR system (salary calculations, attendance-based deductions, approval workflows), the complete absence of tests around `payrollService.calculateMonthlySalaryCore` (the late-mark/absence deduction math at [payrollService.ts:217-303](src/services/payrollService.ts:217)) is the highest-value place to start — a silent regression there directly miscalculates someone's pay.

**Recommended minimum test plan**:
1. Unit tests for `payrollService.calculateMonthlySalaryCore` (late-day rounding, half-day handling, current-month day-capping logic)
2. Unit tests for `checkSalaryPermission` (all four role × read/write combinations)
3. Integration test (Firebase emulator) for the Firestore security rules matching what each service function assumes
4. Component test for `ProtectedRoute`/route guarding once `PermissionGuard` is implemented (Section 3)

---

## 7. Production Readiness Checklist

| Item | Status |
|---|---|
| Env vars documented | ✅ `.env.example` present and matches `vite-env.d.ts` |
| Secrets not committed | ✅ `.env` git-ignored |
| Build config | ✅ standard Vite, nothing unusual in `vite.config.ts` |
| Error boundary | ❌ None found (`grep -rln "componentDidCatch|ErrorBoundary" src/` → no matches) — an uncaught render error in any page currently white-screens the whole app |
| Logging/monitoring (Sentry etc.) | ❌ None configured — production errors are invisible to you |
| CI/CD | ❌ No `.github/workflows` |
| Automated tests | ❌ None (Section 6) |
| Dev-only routes removed | ❌ `/firebase-debug` (public!) and `/demo-users` still present and routed |
| Realtime data sync | ❌ Still one-shot fetches everywhere (Section 1, Issue #6) |
| Route-level authorization | ❌ Missing (Section 3) |

**Production readiness score: 3/10.** The core business logic (task workflow, salary calc, permission checks *within* services) is in genuinely good shape and shows real engineering care in the comments/design docs left in the code. But the app is not safe to expose publicly today because of the `/firebase-debug` hole, and it's not operable at scale without realtime sync, monitoring, or tests.

---

## 8. Overall Ratings (out of 10)

| Category | Score | Why |
|---|---|---|
| Code Quality | 6 | Task/payroll services are well-documented with rationale comments explaining *why*, not just what — unusually good for a solo project. Dead exports (`approveLeaveAsManager` etc.) and two unused deps drag it down. |
| Security | 4 | Good permission-checking *pattern* in `payrollService`, but one public unauthenticated route that allows account creation, and no route-level RBAC anywhere else. |
| UI/UX | Not independently re-audited this pass (background agents that were assigned this failed to complete before the session limit reset — recommend a dedicated follow-up pass) | — |
| Performance | Not independently re-audited this pass — flagging `xlsx`/`jspdf`/`html2canvas` as likely-not-lazy-loaded based on `TaskManagementHub.tsx` being 2446 lines and pulling in report/export logic, worth confirming with a bundle analyzer | — |
| Maintainability | 6 | 21 root markdown files is real friction; code itself is reasonably organized by domain (services/pages/types) |
| Scalability | 5 | No realtime listeners, several full-collection `getDocs` scans (e.g. `getAllWorkLogs`, `getPendingWorkLogs`) that will get slow as data grows |
| Testing | 1 | Zero tests |
| Production Readiness | 3 | See Section 7 |

---

## 9. Prioritized Action Plan

**Critical — fix before any deployment**
1. Remove the public `/firebase-debug` route and delete `FirebaseDebug.tsx` entirely ([routes/index.tsx:101](src/routes/index.tsx:101), [src/pages/FirebaseDebug.tsx](src/pages/FirebaseDebug.tsx))
2. Confirm `VITE_JIRA_API_TOKEN` is never wired into client code that would leak it into the bundle
3. Implement `PermissionGuard` and wrap every admin/manager-only route in `routes/index.tsx` (Section 3)

**High**
4. Remove `firebase-admin` and `react-query` from `package.json` (dead weight, and `firebase-admin` in particular should never be near a client bundle)
5. Remove/gate `DemoUsers.tsx` behind a build-time flag so it can't ship to production
6. Add a top-level React error boundary
7. Add Firestore security rules review pass, diffing `FIRESTORE_RULES_MERGED.txt` against what's actually deployed

**Medium**
8. Replace one-shot `getDocs` with `onSnapshot` for at least the task/leave/notification collections users actively collaborate on
9. Remove dead-but-exported `approveLeaveAsManager`/`rejectLeaveAsManager` from `leaveService.ts` (or finish wiring the two-tier flow if it's actually still needed)
10. Add automated tests for payroll calculation and permission checks (Section 6)

**Low**
11. Consolidate the 21 root markdown files into a `docs/` folder, delete stale session-summary files
12. Add basic monitoring (Sentry or similar)
13. Set up a CI workflow running `type-check` + `lint` + tests on every PR

**Follow-up needed**
A dedicated UI/UX and performance pass (responsiveness, accessibility, loading/empty states, bundle size, re-renders) was scoped but not completed in this session due to a tooling issue — recommend running that as its own focused audit.
