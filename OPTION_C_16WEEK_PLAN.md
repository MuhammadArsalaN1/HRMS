# 🚀 OPTION C: 16-WEEK ENTERPRISE HRMS IMPLEMENTATION PLAN

**Status:** ACTIVE  
**Date Started:** July 19, 2026  
**Target Completion:** November 7, 2026  
**Team Size:** 2-3 developers + 1 QA  
**Deliverable:** Enterprise-grade HRMS with mobile app  

---

## 📅 TIMELINE OVERVIEW

```
PHASE 1: COMPLIANCE (Weeks 1-4)        ← FOUNDATION
├── Payroll Compliance Reporting
├── Attendance-Leave Integration
├── Advanced Leave Policies
└── Two-Factor Authentication

PHASE 2: HR WORKFLOWS (Weeks 5-8)      ← CORE FEATURES
├── Performance Review System
├── Employee Onboarding
└── Organization Chart

PHASE 3: OPERATIONS (Weeks 9-10)       ← EFFICIENCY
├── Email Notifications
└── Data Retention & Archival

PHASE 4: MOBILE (Weeks 11-16)          ← EXPANSION
└── React Native Mobile App
```

---

## 🔴 PHASE 1: COMPLIANCE FOUNDATION (4 WEEKS)

### WEEK 1-2: Payroll Compliance Reporting

#### Sprint Goals
- [x] Design tax calculation engine
- [x] Implement progressive tax slabs
- [x] EOBI calculation system
- [x] Compliance report generator

#### Deliverables

**1. Database Schema Updates**
```typescript
// New collections/documents needed
tax_rules/ {
  slabId: string;
  minSalary: number;
  maxSalary: number;
  taxRate: number;
  applicableYear: number;
  createdAt: string;
}

statutory_config/ {
  companyName: string;
  companyNTN: string;
  taxYear: number;
  eobiContributionRate: number; // Employee %
  employerContribution: number;
  basicTaxableIncome: number; // Minimum
}

compliance_reports/ {
  reportId: string;
  month: number;
  year: number;
  reportType: 'income_tax' | 'eobi' | 'statutory' | 'annual';
  totalEmployees: number;
  totalSalary: number;
  totalTax: number;
  totalEOBI: number;
  generatedBy: string;
  generatedAt: string;
  data: ComplianceData[];
}
```

**2. Tax Calculation Service**
```typescript
// src/services/taxCalculationService.ts

interface TaxSlab {
  minSalary: number;
  maxSalary: number;
  taxRate: number;
}

interface ComplianceCalculation {
  basicSalary: number;
  grossSalary: number;
  deductions: {
    incomeTax: number;
    eobi: number;
    other: number;
  };
  netSalary: number;
  taxableIncome: number;
  eobiContribution: number;
}

export const calculateIncomeTax = async (
  salary: number,
  month: number,
  year: number
): Promise<number> => {
  const rules = await getTaxRules(year);
  const taxableIncome = Math.max(salary - MINIMUM_TAXABLE, 0);
  
  // Progressive tax calculation
  let tax = 0;
  for (const slab of rules) {
    if (taxableIncome > slab.maxSalary) {
      tax += (slab.maxSalary - slab.minSalary) * slab.taxRate;
    } else if (taxableIncome > slab.minSalary) {
      tax += (taxableIncome - slab.minSalary) * slab.taxRate;
      break;
    }
  }
  return tax;
};

export const calculateEOBI = async (
  salary: number,
  isEmployee: boolean
): Promise<number> => {
  const config = await getStatutoryConfig();
  const rate = isEmployee 
    ? config.eobiContributionRate 
    : config.employerContribution;
  return salary * rate;
};
```

**3. Compliance Report Generator**
```typescript
// src/services/complianceReportService.ts

export const generateComplianceReport = async (
  month: number,
  year: number,
  reportType: 'income_tax' | 'eobi' | 'statutory'
): Promise<ComplianceReport> => {
  const employees = await getAllEmployees();
  const payrolls = await getPayrollForMonth(month, year);
  
  const reportData = await Promise.all(
    employees.map(emp => calculateComplianceData(emp, payrolls[emp.uid]))
  );

  const report: ComplianceReport = {
    reportId: `comp_${month}_${year}_${Date.now()}`,
    month,
    year,
    reportType,
    totalEmployees: employees.length,
    totalSalary: reportData.reduce((sum, d) => sum + d.salary, 0),
    totalTax: reportData.reduce((sum, d) => sum + d.tax, 0),
    totalEOBI: reportData.reduce((sum, d) => sum + d.eobi, 0),
    generatedBy: getCurrentUserId(),
    generatedAt: new Date().toISOString(),
    data: reportData,
  };

  await saveComplianceReport(report);
  return report;
};

export const exportComplianceReportPDF = async (
  reportId: string
): Promise<Blob> => {
  const report = await getComplianceReport(reportId);
  return generatePDFReport(report); // Using jsPDF
};
```

**4. UI Components**
- `ComplianceReportGenerator.tsx` - Form to generate reports
- `ComplianceReportViewer.tsx` - Display compliance data
- `TaxRuleManager.tsx` - Admin configuration
- `StatutoryConfigForm.tsx` - Company settings

#### Estimated Effort: 5-6 days per developer

---

### WEEK 2-3: Attendance-Leave Integration

#### Sprint Goals
- [x] Add "Leave" attendance status
- [x] Auto-mark attendance when leave approved
- [x] Prevent manual marking on leave days
- [x] Recalculate payroll automatically
- [x] Create conflict detection

#### Deliverables

**1. Attendance Schema Update**
```typescript
// Update attendance status type
type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Half Day' | 'Leave' | 'On Leave';

// New field in AttendanceRecord
export interface AttendanceRecord {
  // ... existing fields
  leaveId?: string; // Reference to leave request if marked as leave
  isAutoMarked?: boolean; // True if marked by leave approval system
  autoMarkedAt?: string;
  autoMarkedBy?: string; // System user ID
}
```

**2. Integration Logic**
```typescript
// src/services/leaveAttendanceIntegrationService.ts

export const handleLeaveApproval = async (
  leaveId: string,
  leave: LeaveRequest
): Promise<void> => {
  const { startDate, endDate, uid } = leave;
  
  // Get all dates in leave range
  const dateRange = getDateRange(startDate, endDate);
  
  // Check for existing attendance records
  const existingAttendance = await getAttendanceForDateRange(uid, dateRange);
  
  // For each date in leave range
  for (const date of dateRange) {
    const existing = existingAttendance.find(a => a.date === date);
    
    if (existing) {
      // Update existing attendance to "Leave"
      await updateAttendanceRecord(existing.id, {
        status: 'Leave',
        leaveId,
        isAutoMarked: true,
        autoMarkedAt: new Date().toISOString(),
        autoMarkedBy: 'system',
      });
    } else {
      // Create new attendance record for leave date
      await createAttendanceRecord({
        uid,
        date,
        status: 'Leave',
        leaveId,
        shift: 'Flexible',
        isAutoMarked: true,
        autoMarkedAt: new Date().toISOString(),
        autoMarkedBy: 'system',
      });
    }
  }
  
  // Recalculate payroll for affected month
  const month = new Date(startDate).getMonth();
  const year = new Date(startDate).getFullYear();
  await recalculatePayrollForEmployee(uid, month, year);
};

export const canMarkAttendance = async (
  uid: string,
  date: string
): Promise<{ allowed: boolean; reason?: string }> => {
  // Check for approved leave
  const approvedLeaves = await getApprovedLeavesForDate(uid, date);
  
  if (approvedLeaves.length > 0) {
    return {
      allowed: false,
      reason: `Employee is on approved leave: ${approvedLeaves[0].type}`,
    };
  }
  
  return { allowed: true };
};

export const preventConflicts = async (
  uid: string,
  startDate: string,
  endDate: string
): Promise<{ hasConflicts: boolean; conflicts: string[] }> => {
  const conflicts: string[] = [];
  
  // Check for existing attendance marked as Present/Late
  const attendance = await getAttendanceForDateRange(uid, getDateRange(startDate, endDate));
  const markedDays = attendance.filter(a => ['Present', 'Late', 'Half Day'].includes(a.status));
  
  if (markedDays.length > 0) {
    conflicts.push(`Already marked present on ${markedDays.length} days`);
  }
  
  // Check for overlapping leaves
  const overlappingLeaves = await getOverlappingLeaves(uid, startDate, endDate);
  if (overlappingLeaves.length > 0) {
    conflicts.push(`Overlaps with ${overlappingLeaves.length} existing leave requests`);
  }
  
  return {
    hasConflicts: conflicts.length > 0,
    conflicts,
  };
};
```

**3. Updated Leave Approval Flow**
```typescript
// In leaveService.ts - update approveLeave()

export const approveLeave = async (
  leaveId: string,
  adminId: string,
  feedback?: string
): Promise<void> => {
  const now = new Date().toISOString();
  
  // Update leave status
  await updateDoc(doc(db, 'leaveRequests', leaveId), {
    status: 'Approved',
    adminApprovedBy: adminId,
    adminApprovedAt: now,
    adminFeedback: feedback || '',
    updatedAt: now,
  });

  // INTEGRATION: Auto-mark attendance
  const leaveRequest = await getLeaveRequest(leaveId);
  await handleLeaveApproval(leaveId, leaveRequest);

  await logAction(adminId, 'LeaveApproved', `Leave approved and attendance auto-marked`);
};
```

**4. UI Enhancements**
- Update `Attendance.tsx` to show "Leave" status
- Add conflict warnings in `Leave.tsx`
- Show auto-marked attendance with visual indicator
- Create conflict resolution UI

#### Estimated Effort: 3-4 days per developer

---

### WEEK 3-4: Advanced Leave Policies & 2FA

#### Sprint Goals - Leave Policies
- [x] Design policy configuration system
- [x] Implement leave type quotas
- [x] Accrual formula engine
- [x] Carryover rules
- [x] Blackout dates

#### Sprint Goals - 2FA
- [x] Firebase Phone Auth setup
- [x] OTP verification flow
- [x] Authenticator app support
- [x] Backup codes
- [x] Admin enforcement

#### Deliverables

**1. Leave Policy System**
```typescript
// src/services/leavePolicyService.ts

export interface LeavePolicy {
  policyId: string;
  leaveType: LeaveType;
  annualQuota: number;
  accrualFormula: 'fixed' | 'monthly' | 'based_on_tenure';
  accrualAmount: number;
  carryoverLimit: number; // Max days to carry to next year
  carryoverExpiryMonths: number; // How long carried leave is valid
  blackoutDates?: string[]; // ISO dates when leave not allowed
  probationMonths?: number; // Months before leave available
  applicableToRoles: UserRole[];
  createdAt: string;
}

export const applyLeavePolicy = async (
  uid: string,
  startDate: string,
  endDate: string,
  leaveType: LeaveType
): Promise<{ allowed: boolean; reason?: string; daysAvailable: number }> => {
  const policy = await getLeavePolicy(leaveType);
  const balance = await getLeaveBalance(uid);
  const daysRequested = calculateDays(startDate, endDate, leaveType === 'Half Day');

  // Check quotas
  if (balance[leaveType] < daysRequested) {
    return {
      allowed: false,
      reason: `Only ${balance[leaveType]} ${leaveType} days available`,
      daysAvailable: balance[leaveType],
    };
  }

  // Check blackout dates
  const dateRange = getDateRange(startDate, endDate);
  const blackoutConflicts = dateRange.filter(d => policy.blackoutDates?.includes(d));
  if (blackoutConflicts.length > 0) {
    return {
      allowed: false,
      reason: `Cannot take leave on blackout dates`,
      daysAvailable: balance[leaveType],
    };
  }

  // Check probation
  const employee = await getEmployee(uid);
  const monthsEmployed = getMonthsEmployed(employee.joiningDate);
  if (monthsEmployed < policy.probationMonths) {
    return {
      allowed: false,
      reason: `Leave available after ${policy.probationMonths} months`,
      daysAvailable: 0,
    };
  }

  return {
    allowed: true,
    daysAvailable: balance[leaveType],
  };
};

export const calculateLeaveAccrual = async (
  uid: string,
  month: number,
  year: number
): Promise<Record<LeaveType, number>> => {
  const employee = await getEmployee(uid);
  const policies = await getLeavePolicies();
  const accrual: Record<LeaveType, number> = {};

  for (const policy of policies) {
    if (!policy.applicableToRoles.includes(employee.role)) continue;

    if (policy.accrualFormula === 'fixed') {
      accrual[policy.leaveType] = policy.accrualAmount;
    } else if (policy.accrualFormula === 'monthly') {
      accrual[policy.leaveType] = policy.accrualAmount;
    } else if (policy.accrualFormula === 'based_on_tenure') {
      const tenure = getMonthsEmployed(employee.joiningDate);
      const brackets = getTenureBrackets();
      accrual[policy.leaveType] = brackets[tenure] * policy.accrualAmount;
    }
  }

  return accrual;
};
```

**2. Two-Factor Authentication**
```typescript
// src/services/twoFactorAuthService.ts

export interface TwoFactorSetup {
  userId: string;
  method: 'sms' | 'authenticator';
  phoneNumber?: string;
  secret?: string; // For authenticator app
  backupCodes: string[];
  enabled: boolean;
  enabledAt?: string;
}

export const enableTwoFactor = async (
  uid: string,
  method: 'sms' | 'authenticator'
): Promise<{ secret?: string; qrCode?: string; phoneVerification?: boolean }> => {
  if (method === 'sms') {
    // Send OTP to phone
    const phone = await getEmployeePhone(uid);
    const otp = generateOTP(6);
    await sendSMS(phone, `Your OTP is: ${otp}`);
    return { phoneVerification: true };
  } else {
    // Generate authenticator secret
    const secret = speakeasy.generateSecret({
      name: `ITCORP HRMS (${getEmployeeEmail(uid)})`,
      length: 32,
    });
    const qrCode = await qrcode.toDataURL(secret.otpauth_url);
    return { secret: secret.base32, qrCode };
  }
};

export const verifyTwoFactor = async (
  uid: string,
  code: string
): Promise<boolean> => {
  const setup = await getTwoFactorSetup(uid);
  
  if (setup.method === 'sms') {
    return verifyOTP(uid, code);
  } else {
    return speakeasy.totp.verify({
      secret: setup.secret,
      encoding: 'base32',
      token: code,
      window: 2,
    });
  }
};

export const generateBackupCodes = async (uid: string): Promise<string[]> => {
  const codes = Array(10).fill(0).map(() => generateRandomCode(8));
  await updateDoc(doc(db, 'users', uid), {
    twoFactorBackupCodes: codes,
  });
  return codes;
};
```

#### Estimated Effort: Week 3 (5-6 days), Week 4 (3-4 days)

---

## 🟠 PHASE 2: HR WORKFLOWS (4 WEEKS)

### WEEK 5-6: Performance Review System

#### Deliverables
- Review form builder
- 360-degree feedback collection
- Review scheduling
- Performance history
- Analytics dashboard

**Database Schema:**
```typescript
performance_reviews/ {
  reviewId: string;
  employeeUid: string;
  managerUid: string;
  period: string; // "2026-H1", "2026-H2", etc
  reviewDate: string;
  status: 'draft' | 'submitted' | 'approved' | 'completed';
  ratings: {
    performance: number; // 1-5
    communication: number;
    teamwork: number;
    leadership: number;
    technical: number;
  };
  overallRating: number;
  comments: string;
  feedback360: Feedback360[];
  createdAt: string;
}

performance_goals/ {
  goalId: string;
  employeeUid: string;
  title: string;
  description: string;
  target: string;
  dueDate: string;
  progress: number; // 0-100
  status: 'in_progress' | 'completed' | 'abandoned';
}
```

### WEEK 6-7: Employee Onboarding

#### Deliverables
- Onboarding checklist
- Document collection forms
- Equipment tracking
- Training assignments
- Probation period tracking

### WEEK 7-8: Organization Chart

#### Deliverables
- Org chart visualization
- Department hierarchy
- Reporting lines
- Team view
- Export functionality

---

## 🟡 PHASE 3: OPERATIONS (2 WEEKS)

### WEEK 9: Email Notifications

#### Deliverables
```typescript
// Email templates:
- TaskAssignmentEmail
- LeaveApprovalEmail
- PayrollNotificationEmail
- DeadlineReminderEmail
- AdminAlertsEmail

// Notification preferences UI
- Per-email-type preferences
- Digest vs immediate
- Quiet hours
- Channel selection (email/in-app)
```

### WEEK 10: Data Retention & Archival

#### Deliverables
```typescript
// Archive rules
- Attendance >2 years → archive
- Completed tasks >1 year → archive
- Rejected leaves >6 months → archive

// Archive collection
archive/ {
  archiveId: string;
  originalCollection: string;
  originalDocId: string;
  data: any;
  archivedAt: string;
  reason: string;
}

// UI for retrieval
- Search archived data
- Export archives
- Restore if needed
```

---

## 🟢 PHASE 4: MOBILE APP (6 WEEKS)

### WEEK 11-12: Project Setup & Core Features

#### Deliverables
```
React Native (Expo) setup
- Project scaffolding
- Navigation stack
- Authentication (same Firebase)
- Offline sync engine

Core screens:
- Login/2FA
- Dashboard (attendance, tasks, leaves)
- Clock in/out (with offline support)
- Profile
```

### WEEK 13-14: Full Feature Parity

#### Deliverables
```
Mobile versions of:
- Leave management
- Task management
- Work logs
- Salary slips
- Performance reviews (view-only)
- Organization chart
```

### WEEK 15-16: Polish & Deployment

#### Deliverables
```
- Push notifications (Firebase Cloud Messaging)
- App icons & splash screens
- Build for iOS (via EAS)
- Build for Android (via EAS)
- TestFlight & Google Play deployment
- User documentation
```

---

## 🏗️ ARCHITECTURE DECISIONS

### Database Schema Growth
```
Current: 15 collections
Phase 1: +5 collections (tax_rules, compliance_reports, etc)
Phase 2: +6 collections (reviews, goals, onboarding_tasks, etc)
Phase 3: +2 collections (email_logs, archive)
Phase 4: No new collections (reuse existing)

Total: ~28 Firestore collections
Estimated size: 2-5 GB (still within Spark plan)
```

### Cloud Functions Needed
```
Week 1: calculatePayrollCompliance() - triggered on payroll
Week 2: leaveApprovalHandler() - triggered on leave approval
Week 3: monthlyAccrualJobFunction() - Cloud Scheduler monthly
Week 9: sendEmailNotifications() - Cloud Scheduler hourly
Week 10: archiveOldDataFunction() - Cloud Scheduler monthly
Week 14: sendPushNotifications() - triggered on certain events
```

### Performance Optimizations
```
Week 4: Add caching for tax rules, policies
Week 8: Add denormalization for org chart queries
Week 10: Implement archival to reduce collection sizes
Week 14: Add offline sync queue for mobile
```

---

## 👥 TEAM ALLOCATION

### Developer 1 (Full Stack)
- Weeks 1-4: Phase 1 (Compliance)
- Weeks 5-6: Performance reviews (Phase 2)
- Weeks 11-14: Mobile app core + features

### Developer 2 (Backend Focus)
- Weeks 1-4: Phase 1 (Compliance)
- Weeks 6-8: Onboarding + Org Chart
- Weeks 9-10: Email + Archival
- Weeks 15-16: Mobile polish

### Developer 3 (Part-time UI)
- Weeks 1-4: Phase 1 UI components
- Weeks 5-8: Phase 2 UI components
- Weeks 9-10: Phase 3 UI components
- Week 11-16: Mobile UI (if added)

### QA Engineer (Parallel)
- Continuous testing across all phases
- Weekly test reports
- Bug triage and verification

---

## 📊 EFFORT & COST BREAKDOWN

| Phase | Weeks | Devs | Dev Cost | QA Cost | Total |
|-------|-------|------|----------|---------|-------|
| Phase 1 | 4 | 2-3 | $16-24K | $4K | $20-28K |
| Phase 2 | 4 | 2-3 | $16-24K | $4K | $20-28K |
| Phase 3 | 2 | 2 | $8K | $2K | $10K |
| Phase 4 | 6 | 2-3 | $24-36K | $6K | $30-42K |
| **TOTAL** | **16** | **2-3** | **$64-84K** | **$16K** | **$80-100K** |

---

## 🎯 MILESTONES & GO/NO-GO DECISIONS

### End of Week 4: Phase 1 Complete
**Go/No-Go:** Can deploy Phase 1?
- ✅ All compliance features working
- ✅ Attendance-leave sync functioning
- ✅ Tax calculations validated
- ✅ All Phase 1 tests passing

**Decision:** DEPLOY Phase 1 to production

### End of Week 8: Phases 1-2 Complete
**Go/No-Go:** Can deploy Phases 1-2?
- ✅ All HR workflows completed
- ✅ Performance reviews functional
- ✅ Onboarding system operational
- ✅ Org chart rendering correctly

**Decision:** DEPLOY Phases 1-2 to production

### End of Week 10: Phases 1-3 Complete
**Go/No-Go:** Can deploy Phases 1-3?
- ✅ Notifications sending reliably
- ✅ Data archival working
- ✅ All operations features stable
- ✅ No regression in Phases 1-2

**Decision:** DEPLOY Phases 1-3 to production

### End of Week 16: COMPLETE SYSTEM READY
**Go/No-Go:** Can release mobile app + finalize?
- ✅ Mobile app passing user testing
- ✅ All platforms integrated
- ✅ No security issues
- ✅ Performance acceptable
- ✅ Documentation complete

**Decision:** RELEASE Mobile app + finalize web

---

## ✅ WEEKLY CHECKLIST

### Every Week
- [ ] Code review (2x per week)
- [ ] Security audit
- [ ] Performance testing
- [ ] Database backup
- [ ] Team sync (30 min)
- [ ] Client demo (if applicable)

### Every Phase
- [ ] Full regression testing
- [ ] Security penetration test
- [ ] Load testing
- [ ] User acceptance testing
- [ ] Documentation review
- [ ] Go/No-Go decision

---

## 🚀 SUCCESS CRITERIA

### Phase 1 Success
- ✅ All tax calculations accurate
- ✅ Attendance-leave sync never fails
- ✅ Compliance reports exportable
- ✅ 2FA working for all admin accounts
- ✅ Zero data integrity issues

### Phase 2 Success
- ✅ Performance reviews complete on schedule
- ✅ Onboarding checklists enforced
- ✅ Org chart loads <1s
- ✅ All HR workflows functional
- ✅ Employee satisfaction >90%

### Phase 3 Success
- ✅ >95% email delivery rate
- ✅ No data lost during archival
- ✅ Archive retrieval <5s
- ✅ Storage costs reduced by 20%

### Phase 4 Success
- ✅ Mobile app on both App Store & Play Store
- ✅ <100MB app size
- ✅ Works offline with sync
- ✅ >4.5 rating on both stores
- ✅ 50%+ mobile user adoption

---

## 🔴 RISKS & MITIGATION

| Risk | Impact | Probability | Mitigation |
|------|--------|-------------|-----------|
| Tax calculation errors | HIGH | MEDIUM | 3rd party audit, test cases |
| Leave-attendance sync failures | HIGH | MEDIUM | Automated reconciliation, monitoring |
| Mobile app performance | MEDIUM | MEDIUM | Lazy loading, indexing, caching |
| Timeline slip | MEDIUM | MEDIUM | Weekly sprints, buffer weeks |
| Team turnover | HIGH | LOW | Good documentation, knowledge transfer |
| Firestore cost overrun | MEDIUM | LOW | Monitoring, archival, caching |

---

## 📞 START DATE: JULY 22, 2026

**Ready to kick off Phase 1 Week 1?**

Next steps:
1. Confirm timeline with stakeholders
2. Allocate team members
3. Set up project tracking (Jira/Linear)
4. Create detailed sprint boards
5. Schedule kick-off meeting
6. Begin Week 1 development

**16 weeks to enterprise-grade HRMS! Let's build! 🚀**

