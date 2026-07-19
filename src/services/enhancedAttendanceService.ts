import { db } from '@/firebase/config';
import {
  collection,
  doc,
  setDoc,
  getDoc,
  query,
  where,
  getDocs,
  updateDoc,
  arrayUnion,
  limit,
} from 'firebase/firestore';
import {
  EnhancedAttendanceRecord,
  AttendancePolicy,
  AttendanceSession,
  AttendanceSummary,
  EmployeeTimeTrackingView,
  AttendanceStatus,
  EmployeeShiftAssignment,
} from '@/types';

/**
 * Enhanced Attendance Service - Enterprise HRMS Standards
 *
 * Features:
 * - Multiple check-in/out sessions per day
 * - Flexible working hours support
 * - Shift-based attendance with overnight shifts
 * - Configurable attendance policies
 * - Advanced calculations (overtime, early departure, etc.)
 * - Comprehensive audit trail
 */

// ═══════════════════════════════════════════════════════════════════════
// SESSION MANAGEMENT — Multiple Check-in/Out per day
// ═══════════════════════════════════════════════════════════════════════

export const checkInSession = async (
  uid: string,
  date: string,
  _shiftType: string = 'Morning'
): Promise<AttendanceSession> => {
  const recordId = `${uid}_${date}`;
  const recordRef = doc(db, 'enhancedAttendance', recordId);
  const nowTime = new Date().toISOString();

  const session: AttendanceSession = {
    id: `session-${Date.now()}`,
    checkInTime: nowTime,
    breaks: [],
  };

  // Get existing record or create new one
  const existing = await getDoc(recordRef);
  if (existing.exists()) {
    await updateDoc(recordRef, {
      sessions: arrayUnion(session),
      updatedAt: nowTime,
    });
  } else {
    const record: EnhancedAttendanceRecord = {
      id: recordId,
      uid,
      date,
      sessions: [session],
      totalWorkedMinutes: 0,
      totalBreakMinutes: 0,
      status: 'Present',
      isOvernightShift: false,
      createdAt: nowTime,
      updatedAt: nowTime,
    };
    await setDoc(recordRef, record);
  }

  return session;
};

export const checkOutSession = async (
  uid: string,
  date: string,
  sessionId: string
): Promise<void> => {
  const recordId = `${uid}_${date}`;
  const recordRef = doc(db, 'enhancedAttendance', recordId);
  const nowTime = new Date().toISOString();

  const doc_ = await getDoc(recordRef);
  if (!doc_.exists()) return;

  const record = doc_.data() as EnhancedAttendanceRecord;
  const sessionIndex = record.sessions.findIndex((s) => s.id === sessionId);

  if (sessionIndex !== -1) {
    record.sessions[sessionIndex].checkOutTime = nowTime;
    record.sessions[sessionIndex].durationMinutes = calculateSessionDuration(
      record.sessions[sessionIndex]
    );

    // Recalculate totals and status
    record.totalWorkedMinutes = calculateTotalWorkedMinutes(record.sessions);
    record.status = determineAttendanceStatus(record, null);
    record.updatedAt = nowTime;

    await setDoc(recordRef, record);
  }
};

// ═══════════════════════════════════════════════════════════════════════
// BREAK MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════

export const startBreakSession = async (
  uid: string,
  date: string,
  sessionId: string
): Promise<void> => {
  const recordId = `${uid}_${date}`;
  const recordRef = doc(db, 'enhancedAttendance', recordId);
  const nowTime = new Date().toISOString();

  const doc_ = await getDoc(recordRef);
  if (!doc_.exists()) return;

  const record = doc_.data() as EnhancedAttendanceRecord;
  const session = record.sessions.find((s) => s.id === sessionId);

  if (session) {
    const breakRecord = {
      id: `break-${Date.now()}`,
      startTime: nowTime,
    };
    session.breaks.push(breakRecord);
    record.updatedAt = nowTime;
    await setDoc(recordRef, record);
  }
};

export const endBreakSession = async (
  uid: string,
  date: string,
  sessionId: string,
  breakId: string
): Promise<void> => {
  const recordId = `${uid}_${date}`;
  const recordRef = doc(db, 'enhancedAttendance', recordId);
  const nowTime = new Date().toISOString();

  const doc_ = await getDoc(recordRef);
  if (!doc_.exists()) return;

  const record = doc_.data() as EnhancedAttendanceRecord;
  const session = record.sessions.find((s) => s.id === sessionId);

  if (session) {
    const breakRecord = session.breaks.find((b) => b.id === breakId);
    if (breakRecord) {
      breakRecord.endTime = nowTime;
      breakRecord.durationMinutes = calculateBreakDuration(breakRecord);
      record.totalBreakMinutes = calculateTotalBreakMinutes(record.sessions);
      record.updatedAt = nowTime;
      await setDoc(recordRef, record);
    }
  }
};

// ═══════════════════════════════════════════════════════════════════════
// CALCULATION ENGINE
// ═══════════════════════════════════════════════════════════════════════

export const calculateSessionDuration = (session: AttendanceSession): number => {
  if (!session.checkOutTime) return 0;

  const checkIn = new Date(session.checkInTime).getTime();
  const checkOut = new Date(session.checkOutTime).getTime();
  let duration = (checkOut - checkIn) / (1000 * 60); // in minutes

  // Subtract break times
  for (const breakRecord of session.breaks) {
    if (breakRecord.endTime) {
      const breakStart = new Date(breakRecord.startTime).getTime();
      const breakEnd = new Date(breakRecord.endTime).getTime();
      duration -= (breakEnd - breakStart) / (1000 * 60);
    }
  }

  return Math.max(0, duration);
};

export const calculateBreakDuration = (
  breakRecord: any
): number => {
  if (!breakRecord.endTime) return 0;
  const start = new Date(breakRecord.startTime).getTime();
  const end = new Date(breakRecord.endTime).getTime();
  return (end - start) / (1000 * 60);
};

export const calculateTotalWorkedMinutes = (sessions: AttendanceSession[]): number => {
  return sessions.reduce((total, session) => {
    return total + (calculateSessionDuration(session) || 0);
  }, 0);
};

export const calculateTotalBreakMinutes = (sessions: AttendanceSession[]): number => {
  return sessions.reduce((total, session) => {
    return total + session.breaks.reduce((breakTotal, breakRecord) => {
      return breakTotal + (breakRecord.durationMinutes || 0);
    }, 0);
  }, 0);
};

// ═══════════════════════════════════════════════════════════════════════
// ATTENDANCE STATUS DETERMINATION
// ═══════════════════════════════════════════════════════════════════════

export const determineAttendanceStatus = (
  record: EnhancedAttendanceRecord,
  policy: AttendancePolicy | null
): AttendanceStatus => {
  // No sessions — absent
  if (record.sessions.length === 0) {
    return 'Absent';
  }

  // Multiple sessions
  if (record.sessions.length > 1) {
    return 'MultipleSession';
  }

  const session = record.sessions[0];

  // Check-in but no check-out
  if (!session.checkOutTime) {
    return 'MissingCheckOut';
  }

  // No check-in
  if (!session.checkInTime) {
    return 'MissingCheckIn';
  }

  // Half day logic — less than 50% of required hours
  if (policy) {
    const requiredMinutes = policy.requiredWorkingHoursPerDay * 60;
    if (record.totalWorkedMinutes < requiredMinutes * 0.5) {
      return 'HalfDay';
    }

    // Flexible hours met
    if (policy.policyType === 'Flexible') {
      if (record.totalWorkedMinutes >= requiredMinutes) {
        return 'FlexibleMet';
      } else {
        return 'FlexibleNotMet';
      }
    }

    // Check for late arrival
    if (policy.gracePeriodMinutes > 0) {
      const shiftStart = record.shiftStartTime;
      if (shiftStart) {
        const lateMinutes = calculateLatenessMinutes(session.checkInTime, shiftStart, record.date);
        if (lateMinutes > policy.gracePeriodMinutes) {
          return 'Late';
        }
      }
    }

    // Check for early departure
    const requiredEnd = record.shiftEndTime;
    if (requiredEnd && session.checkOutTime) {
      const earlyMinutes = calculateEarlyDepartureMinutes(session.checkOutTime, requiredEnd, record.date);
      if (earlyMinutes > 0) {
        return 'EarlyDeparture';
      }
    }

    // Check for overtime
    if (record.totalWorkedMinutes > requiredMinutes) {
      record.overtimeMinutes = record.totalWorkedMinutes - requiredMinutes;
      return 'Overtime';
    }
  }

  return 'Present';
};

// ═══════════════════════════════════════════════════════════════════════
// TIME CALCULATIONS
// ═══════════════════════════════════════════════════════════════════════

export const calculateLatenessMinutes = (
  checkInTime: string,
  shiftStartTime: string,
  date: string
): number => {
  const checkIn = new Date(checkInTime);
  const [hours, minutes] = shiftStartTime.split(':').map(Number);
  const shiftStart = new Date(date);
  shiftStart.setHours(hours, minutes, 0, 0);

  if (checkIn > shiftStart) {
    return Math.floor((checkIn.getTime() - shiftStart.getTime()) / (1000 * 60));
  }

  return 0;
};

export const calculateEarlyDepartureMinutes = (
  checkOutTime: string,
  shiftEndTime: string,
  date: string
): number => {
  const checkOut = new Date(checkOutTime);
  const [hours, minutes] = shiftEndTime.split(':').map(Number);
  const shiftEnd = new Date(date);
  shiftEnd.setHours(hours, minutes, 0, 0);

  if (checkOut < shiftEnd) {
    return Math.floor((shiftEnd.getTime() - checkOut.getTime()) / (1000 * 60));
  }

  return 0;
};

export const isOvernightShift = (startTime: string, endTime: string): boolean => {
  const [startHour] = startTime.split(':').map(Number);
  const [endHour] = endTime.split(':').map(Number);
  return endHour < startHour;
};

// ═══════════════════════════════════════════════════════════════════════
// ATTENDANCE SUMMARIES
// ═══════════════════════════════════════════════════════════════════════

export const getAttendanceSummary = async (
  uid: string,
  period: 'day' | 'week' | 'month',
  date: string
): Promise<AttendanceSummary> => {
  const { startDate, endDate } = getDateRange(period, date);

  const snapshot = await getDocs(
    query(
      collection(db, 'enhancedAttendance'),
      where('uid', '==', uid),
      where('date', '>=', startDate),
      where('date', '<=', endDate)
    )
  );

  const records = snapshot.docs.map((d) => d.data() as EnhancedAttendanceRecord);

  const summary: AttendanceSummary = {
    period,
    startDate,
    endDate,
    totalWorkingDays: 0,
    totalWorkedMinutes: 0,
    averageWorkingHoursPerDay: 0,
    presentCount: 0,
    lateCount: 0,
    earlyDepartureCount: 0,
    halfDayCount: 0,
    absentCount: 0,
    overtimeCount: 0,
    totalOvertimeMinutes: 0,
    totalEarlyDepartureMinutes: 0,
    totalLeaveMinutes: 0,
    attendancePercentage: 0,
    onTimePercentage: 0,
    holidays: 0,
    weekends: 0,
    approvedLeaves: 0,
  };

  records.forEach((record) => {
    summary.totalWorkedMinutes += record.totalWorkedMinutes;

    switch (record.status) {
      case 'Present':
        summary.presentCount++;
        break;
      case 'Late':
        summary.lateCount++;
        break;
      case 'EarlyDeparture':
        summary.earlyDepartureCount++;
        break;
      case 'HalfDay':
        summary.halfDayCount++;
        break;
      case 'Absent':
        summary.absentCount++;
        break;
      case 'Overtime':
        summary.overtimeCount++;
        if (record.overtimeMinutes) {
          summary.totalOvertimeMinutes += record.overtimeMinutes;
        }
        break;
    }

    if (record.isHoliday) summary.holidays++;
    if (record.isWeekend) summary.weekends++;
    if (record.appliedLeaveRecord) summary.approvedLeaves++;
  });

  summary.totalWorkingDays = records.length;
  summary.averageWorkingHoursPerDay =
    summary.totalWorkingDays > 0 ? summary.totalWorkedMinutes / 60 / summary.totalWorkingDays : 0;
  summary.attendancePercentage =
    summary.totalWorkingDays > 0
      ? ((summary.presentCount + summary.lateCount + summary.overtimeCount) / summary.totalWorkingDays) * 100
      : 0;
  summary.onTimePercentage =
    summary.totalWorkingDays > 0
      ? ((summary.presentCount + summary.overtimeCount) / summary.totalWorkingDays) * 100
      : 0;

  return summary;
};

// ═══════════════════════════════════════════════════════════════════════
// EMPLOYEE TIME TRACKING VIEW
// ═══════════════════════════════════════════════════════════════════════

export const getEmployeeTimeTrackingView = async (
  uid: string,
  date: string,
  shift?: EmployeeShiftAssignment
): Promise<EmployeeTimeTrackingView> => {
  const recordId = `${uid}_${date}`;
  const recordRef = doc(db, 'enhancedAttendance', recordId);
  const recordSnap = await getDoc(recordRef);

  const record = recordSnap.exists() ? (recordSnap.data() as EnhancedAttendanceRecord) : null;

  const requiredHours = shift ? shift.endTime : '17:00';
  const startTime = shift ? shift.startTime : '09:00';

  let remainingMinutes: number | undefined;
  if (record && record.status === 'Present') {
    const requiredMinutes = 8 * 60; // 8 hours default
    remainingMinutes = Math.max(0, requiredMinutes - record.totalWorkedMinutes);
  }

  return {
    date,
    status: record?.status || 'Absent',
    currentSessionActive: record
      ? record.sessions.some((s) => s.checkInTime && !s.checkOutTime)
      : false,
    currentSessionStartTime: record
      ? record.sessions.find((s) => s.checkInTime && !s.checkOutTime)?.checkInTime
      : undefined,
    currentSessionElapsedMinutes: record
      ? calculateCurrentSessionElapsed(record.sessions)
      : undefined,
    totalWorkedMinutes: record?.totalWorkedMinutes || 0,
    remainingMinutes,
    sessions: (record?.sessions || []).map((s, idx) => ({
      index: idx + 1,
      startTime: s.checkInTime,
      endTime: s.checkOutTime,
      workedMinutes: s.durationMinutes || 0,
    })),
    breaks: (record?.sessions || []).flatMap((s) =>
      s.breaks.map((b) => ({
        startTime: b.startTime,
        endTime: b.endTime,
        durationMinutes: b.durationMinutes,
      }))
    ),
    shift: {
      type: (shift?.shiftType || 'Flexible') as any,
      startTime,
      endTime: requiredHours,
      requiredHours: 8,
    },
  };
};

// ═══════════════════════════════════════════════════════════════════════
// UTILITIES
// ═══════════════════════════════════════════════════════════════════════

const getDateRange = (
  period: 'day' | 'week' | 'month',
  date: string
): { startDate: string; endDate: string } => {
  const d = new Date(date);

  if (period === 'day') {
    return { startDate: date, endDate: date };
  }

  if (period === 'week') {
    const start = new Date(d);
    start.setDate(d.getDate() - d.getDay());
    const end = new Date(start);
    end.setDate(start.getDate() + 6);

    return {
      startDate: start.toISOString().split('T')[0],
      endDate: end.toISOString().split('T')[0],
    };
  }

  // month
  const startDate = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split('T')[0];
  const endDate = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split('T')[0];

  return { startDate, endDate };
};

const calculateCurrentSessionElapsed = (sessions: AttendanceSession[]): number => {
  const activeSession = sessions.find((s) => s.checkInTime && !s.checkOutTime);
  if (!activeSession) return 0;

  const elapsed = (new Date().getTime() - new Date(activeSession.checkInTime).getTime()) / (1000 * 60);
  return Math.floor(elapsed);
};

// ═══════════════════════════════════════════════════════════════════════
// POLICY MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════

export const createAttendancePolicy = async (policy: Omit<AttendancePolicy, 'id' | 'createdAt' | 'updatedAt'>): Promise<AttendancePolicy> => {
  const nowTime = new Date().toISOString();
  const policyWithMeta: AttendancePolicy = {
    ...policy,
    id: `policy-${Date.now()}`,
    createdAt: nowTime,
    updatedAt: nowTime,
  };

  await setDoc(doc(db, 'attendancePolicies', policyWithMeta.id), policyWithMeta);
  return policyWithMeta;
};

export const getAttendancePolicy = async (policyId: string): Promise<AttendancePolicy | null> => {
  const snap = await getDoc(doc(db, 'attendancePolicies', policyId));
  return snap.exists() ? (snap.data() as AttendancePolicy) : null;
};

export const getDefaultAttendancePolicy = async (): Promise<AttendancePolicy | null> => {
  const snapshot = await getDocs(
    query(collection(db, 'attendancePolicies'), where('name', '==', 'Standard 9-5'), limit(1))
  );

  if (snapshot.empty) {
    const defaultPolicy: AttendancePolicy = {
      id: 'default-policy',
      name: 'Standard 9-5',
      policyType: 'Fixed',
      requiredWorkingHoursPerDay: 8,
      requiredWorkingHoursPerWeek: 40,
      gracePeriodMinutes: 15,
      allowFlexibleStartTime: false,
      allowFlexibleEndTime: false,
      minimumSessionDuration: 30,
      autoBreakDeduction: true,
      autoBreakDurationMinutes: 60,
      allowMultipleBreaks: true,
      maxBreakDurationMinutes: 90,
      allowMultipleSessions: true,
      maxSessionsPerDay: 3,
      minTimeBetweenSessions: 15,
      overtimeThresholdMinutes: 480,
      overtimeCompensation: 'Pay',
      weekendAsRegularDay: false,
      holidayRequiresApproval: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await setDoc(doc(db, 'attendancePolicies', defaultPolicy.id), defaultPolicy);
    return defaultPolicy;
  }

  return snapshot.docs[0].data() as AttendancePolicy;
};
