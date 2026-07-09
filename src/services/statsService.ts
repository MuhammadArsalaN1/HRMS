import { db } from '@/firebase/config';
import { collection, query, where, getDocs, getCountFromServer } from 'firebase/firestore';

const todayStr = () => new Date().toISOString().split('T')[0];

/**
 * Count documents matching a query using the server-side aggregation
 * (1 read instead of N). Falls back to a full read if aggregation fails.
 */
const countWhere = async (col: string, ...constraints: any[]): Promise<number> => {
  try {
    const q = query(collection(db, col), ...constraints);
    const snap = await getCountFromServer(q);
    return snap.data().count;
  } catch {
    const q = query(collection(db, col), ...constraints);
    const snap = await getDocs(q);
    return snap.size;
  }
};

export interface AdminStats {
  totalEmployees: number;
  presentToday: number;
  absentToday: number;
  pendingApprovals: number;
  pendingLeaves: number;
}

/**
 * Organisation-wide stats for the Admin dashboard. All values are live from
 * Firestore — nothing is hard-coded.
 */
export const getAdminStats = async (): Promise<AdminStats> => {
  const [totalEmployees, presentToday, pendingApprovals, pendingLeaves] = await Promise.all([
    countWhere('users', where('status', '==', 'Active')),
    countWhere('attendance', where('date', '==', todayStr())),
    countWhere('users', where('approvalStatus', '==', 'pending')),
    countWhere('leaveRequests', where('status', '==', 'Pending')),
  ]);

  return {
    totalEmployees,
    presentToday,
    absentToday: Math.max(totalEmployees - presentToday, 0),
    pendingApprovals,
    pendingLeaves,
  };
};

export interface ManagerStats {
  teamMembers: number;
  presentToday: number;
  pendingLeaves: number;
}

/**
 * Department-scoped stats for the Manager / Team Lead dashboard.
 */
export const getManagerStats = async (department: string): Promise<ManagerStats> => {
  if (!department) return { teamMembers: 0, presentToday: 0, pendingLeaves: 0 };

  const teamMembers = await countWhere(
    'users',
    where('department', '==', department),
    where('status', '==', 'Active')
  );

  // Present today within the department requires cross-referencing attendance
  // with department members. On Spark we keep it cheap: fetch today's attendance
  // uids and intersect with department members.
  const [attSnap, deptSnap] = await Promise.all([
    getDocs(query(collection(db, 'attendance'), where('date', '==', todayStr()))),
    getDocs(query(collection(db, 'users'), where('department', '==', department))),
  ]);
  const deptUids = new Set(deptSnap.docs.map((d) => d.id));
  const presentToday = attSnap.docs.filter((d) => deptUids.has((d.data() as any).uid)).length;

  const pendingLeaves = await countWhere('leaveRequests', where('status', '==', 'Pending'));

  return { teamMembers, presentToday, pendingLeaves };
};
