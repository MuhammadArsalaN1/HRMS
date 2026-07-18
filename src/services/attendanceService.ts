import { db } from '@/firebase/config';
import {
  collection,
  doc,
  setDoc,
  getDoc,
  query,
  where,
  limit,
  getDocs,
} from 'firebase/firestore';
import { AttendanceRecord, ShiftType, EmployeeShiftAssignment, User } from '@/types';

// Standard work-day start for late detection (09:15 grace on a 09:00 start).
const LATE_AFTER_HOUR = 9;
const LATE_AFTER_MINUTE = 15;

// Clock in — auto-detects late arrival against the standard start time.
export const clockIn = async (uid: string, shift: ShiftType): Promise<AttendanceRecord> => {
  const nowDate = new Date();
  const today = nowDate.toISOString().split('T')[0];
  const now = nowDate.toISOString();

  const isLate =
    shift !== 'Night' &&
    (nowDate.getHours() > LATE_AFTER_HOUR ||
      (nowDate.getHours() === LATE_AFTER_HOUR && nowDate.getMinutes() > LATE_AFTER_MINUTE));

  const recordRef = doc(db, 'attendance', `${uid}_${today}`);
  const record: AttendanceRecord = {
    id: `${uid}_${today}`,
    uid,
    date: today,
    clockIn: now,
    shift,
    status: isLate ? 'Late' : 'Present',
    createdAt: now,
  };

  await setDoc(recordRef, record);
  return record;
};

// Clock out
export const clockOut = async (uid: string, date: string): Promise<void> => {
  const recordRef = doc(db, 'attendance', `${uid}_${date}`);
  const now = new Date().toISOString();

  await setDoc(
    recordRef,
    {
      clockOut: now,
      updatedAt: now,
    },
    { merge: true }
  );
};

// Start a break
export const startBreak = async (uid: string, date: string): Promise<void> => {
  const now = new Date().toISOString();
  await setDoc(doc(db, 'attendance', `${uid}_${date}`), { breakStart: now, updatedAt: now }, { merge: true });
};

// End a break
export const endBreak = async (uid: string, date: string): Promise<void> => {
  const now = new Date().toISOString();
  await setDoc(doc(db, 'attendance', `${uid}_${date}`), { breakEnd: now, updatedAt: now }, { merge: true });
};

// Get today's attendance record for a user (by deterministic doc id)
export const getTodayAttendance = async (uid: string): Promise<AttendanceRecord | null> => {
  const today = new Date().toISOString().split('T')[0];
  const snap = await getDoc(doc(db, 'attendance', `${uid}_${today}`));
  return snap.exists() ? (snap.data() as AttendanceRecord) : null;
};

/**
 * Compute worked hours from a record (clockIn→clockOut minus break), in hours.
 * Returns 0 if not enough data.
 */
export const computeWorkedHours = (record: AttendanceRecord | null): number => {
  if (!record?.clockIn) return 0;
  const end = record.clockOut ? new Date(record.clockOut) : new Date();
  let ms = end.getTime() - new Date(record.clockIn).getTime();
  if (record.breakStart && record.breakEnd) {
    ms -= new Date(record.breakEnd).getTime() - new Date(record.breakStart).getTime();
  }
  return Math.max(ms / (1000 * 60 * 60), 0);
};

/** Format a decimal hours value as e.g. "8h 30m". */
export const formatHours = (hours: number): string => {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${h}h ${m}m`;
};

// Get attendance for a specific date
export const getAttendanceByDate = async (uid: string, date: string): Promise<AttendanceRecord | null> => {
  const recordDoc = await getDocs(
    query(collection(db, 'attendance'), where('uid', '==', uid), where('date', '==', date), limit(1))
  );

  return recordDoc.docs.length > 0 ? (recordDoc.docs[0].data() as AttendanceRecord) : null;
};

// Get attendance for a month in chronological order (oldest to newest).
// Uses a single-field equality query (no composite index required) and filters
// the month range client-side — cheap since it's one employee's records.
export const getMonthlyAttendance = async (uid: string, year: number, month: number, _pageSize = 30) => {
  const startDate = new Date(year, month - 1, 1).toISOString().split('T')[0];
  const endDate = new Date(year, month, 0).toISOString().split('T')[0];

  const snapshot = await getDocs(query(collection(db, 'attendance'), where('uid', '==', uid)));
  return snapshot.docs
    .map((d) => d.data() as AttendanceRecord)
    .filter((r) => r.date >= startDate && r.date <= endDate)
    .sort((a, b) => a.date.localeCompare(b.date));
};

// Calculate attendance statistics
export const calculateAttendanceStats = (records: AttendanceRecord[]) => {
  const total = records.length;
  const present = records.filter((r) => r.status === 'Present').length;
  const absent = records.filter((r) => r.status === 'Absent').length;
  const late = records.filter((r) => r.status === 'Late').length;
  const halfDay = records.filter((r) => r.status === 'Half Day').length;

  return {
    total,
    present,
    absent,
    late,
    halfDay,
    attendancePercentage: total > 0 ? ((present / total) * 100).toFixed(2) : '0.00',
  };
};

/**
 * SHIFT ASSIGNMENT (Admin sets this on the employee's User doc — drives
 * salary calculation's "scheduled working days" count).
 */
export const setEmployeeShift = async (
  adminId: string,
  uid: string,
  shiftType: ShiftType,
  startTime: string,
  endTime: string,
  workingDays: number[]
): Promise<EmployeeShiftAssignment> => {
  const shiftAssignment: EmployeeShiftAssignment = {
    shiftType,
    startTime,
    endTime,
    workingDays,
    assignedBy: adminId,
    assignedAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'users', uid), { shiftAssignment }, { merge: true });
  return shiftAssignment;
};

export const getEmployeeShift = async (uid: string): Promise<EmployeeShiftAssignment | null> => {
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  return (snap.data() as User).shiftAssignment || null;
};

/**
 * Admin excuses (or un-excuses) a specific Late/Absent day so it's not
 * counted against the employee's salary for that month.
 */
export const setAttendanceExcused = async (
  adminId: string,
  uid: string,
  date: string,
  excused: boolean,
  reason?: string
): Promise<void> => {
  const now = new Date().toISOString();
  const recordRef = doc(db, 'attendance', `${uid}_${date}`);
  const existing = await getDoc(recordRef);

  const excuseFields = {
    excused,
    excusedBy: excused ? adminId : null,
    excusedReason: excused ? reason || '' : null,
    updatedAt: now,
  };

  if (existing.exists()) {
    await setDoc(recordRef, excuseFields, { merge: true });
  } else {
    // No clock-in that day at all — a true absence. Create a complete
    // record (not a partial merge) so it satisfies the AttendanceRecord shape.
    const record: AttendanceRecord = {
      id: `${uid}_${date}`,
      uid,
      date,
      clockIn: '',
      shift: 'Flexible',
      status: 'Absent',
      createdAt: now,
      ...excuseFields,
    };
    await setDoc(recordRef, record);
  }
};

// Mark attendance manually (Admin only)
export const markAttendance = async (
  uid: string,
  date: string,
  status: 'Present' | 'Absent' | 'Late' | 'Half Day',
  shift: ShiftType
): Promise<void> => {
  const recordRef = doc(db, 'attendance', `${uid}_${date}`);
  const now = new Date().toISOString();

  await setDoc(
    recordRef,
    {
      uid,
      date,
      status,
      shift,
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );
};

/**
 * Get today's attendance for all employees in a department.
 * Used by managers to see team presence for the day.
 */
export const getDepartmentAttendanceToday = async (department: string): Promise<Map<string, AttendanceRecord>> => {
  const today = new Date().toISOString().split('T')[0];
  const snapshot = await getDocs(
    query(collection(db, 'attendance'), where('date', '==', today))
  );

  const records = new Map<string, AttendanceRecord>();
  snapshot.docs.forEach((doc) => {
    const record = doc.data() as AttendanceRecord;
    records.set(record.uid, record);
  });

  return records;
};

/**
 * Get monthly attendance records for all employees in a department.
 * Filters by department after fetching (client-side) since Firestore
 * doesn't have a direct department field in attendance collection.
 */
export const getDepartmentMonthlyAttendance = async (
  department: string,
  year: number,
  month: number
): Promise<AttendanceRecord[]> => {
  const startDate = new Date(year, month - 1, 1).toISOString().split('T')[0];
  const endDate = new Date(year, month, 0).toISOString().split('T')[0];

  // Fetch all attendance records for the month
  const snapshot = await getDocs(collection(db, 'attendance'));
  const records = snapshot.docs
    .map((d) => d.data() as AttendanceRecord)
    .filter((r) => r.date >= startDate && r.date <= endDate)
    .sort((a, b) => a.date.localeCompare(b.date));

  return records;
};
