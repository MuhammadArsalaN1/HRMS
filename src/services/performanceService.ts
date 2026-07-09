import { db } from '@/firebase/config';
import { doc, updateDoc, getDocs, query, collection, where } from 'firebase/firestore';
import { logAction } from '@/services/auditService';

/**
 * Manager sets productivity percentage for an employee (5-100%)
 * This percentage is used to calculate a performance bonus on salary
 */
export const setEmployeeProductivity = async (
  employeeId: string,
  productivityPercentage: number,
  managerId: string
): Promise<void> => {
  // Clamp percentage between 5 and 100
  const clamped = Math.max(5, Math.min(100, productivityPercentage));

  const now = new Date().toISOString();
  const salaryId = `salary_${employeeId}`;

  await updateDoc(doc(db, 'salaries', salaryId), {
    productivityPercentage: clamped,
    productivityUpdatedBy: managerId,
    productivityUpdatedAt: now,
    updatedAt: now,
  });

  await logAction(
    managerId,
    'SalaryChanged',
    `Set productivity percentage to ${clamped}% for employee ${employeeId}`
  );
};

/**
 * Get employee's current productivity percentage
 */
export const getEmployeeProductivity = async (employeeId: string): Promise<number | null> => {
  const snapshot = await getDocs(
    query(collection(db, 'salaries'), where('uid', '==', employeeId))
  );
  const docs = snapshot.docs.map((d) => d.data());
  return docs.length > 0 ? (docs[0].productivityPercentage || 0) : null;
};

/**
 * Calculate salary with productivity bonus
 */
export const calculateSalaryWithProductivity = (
  baseSalary: number,
  productivityPercentage: number,
  additions?: Record<string, number>,
  deductions?: Record<string, number>
): { netSalary: number; productivityBonus: number } => {
  const productivityBonus = baseSalary * (productivityPercentage / 100);
  const totalAdditions = Object.values(additions || {}).reduce((a, b) => a + b, 0) + productivityBonus;
  const totalDeductions = Object.values(deductions || {}).reduce((a, b) => a + b, 0);
  const netSalary = baseSalary + totalAdditions - totalDeductions;

  return {
    netSalary: Math.max(netSalary, 0),
    productivityBonus,
  };
};
