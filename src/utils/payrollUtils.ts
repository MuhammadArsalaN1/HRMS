import { MAIN_ADMIN_EMAIL } from '@/constants/config';
import { User } from '@/types';

/**
 * Check if user is the Primary Administrator.
 * Only arsalanch336@gmail.com has exclusive payroll rights.
 */
export const isPrimaryAdmin = (user: User | null | undefined): boolean => {
  if (!user || !user.email) return false;
  return user.email.toLowerCase() === MAIN_ADMIN_EMAIL.toLowerCase();
};

/**
 * Format currency for display.
 */
export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
  }).format(amount);
};

/**
 * Format payroll period as "July 2026" from year and month.
 */
export const formatPayrollPeriod = (year: number, month: number): string => {
  const date = new Date(year, month - 1, 1);
  return date.toLocaleString('en-US', { month: 'long', year: 'numeric' });
};

/**
 * Get payroll period ID from year and month.
 */
export const getPayrollPeriodId = (year: number, month: number): string => {
  return `payroll_${year}_${String(month).padStart(2, '0')}`;
};

/**
 * Parse payroll period ID to year and month.
 */
export const parsePayrollPeriodId = (periodId: string): { year: number; month: number } | null => {
  const match = periodId.match(/^payroll_(\d{4})_(\d{2})$/);
  if (!match) return null;
  return {
    year: parseInt(match[1]),
    month: parseInt(match[2]),
  };
};

/**
 * Get current payroll period (current month).
 */
export const getCurrentPayrollPeriod = (): { year: number; month: number; id: string } => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  return {
    year,
    month,
    id: getPayrollPeriodId(year, month),
  };
};

/**
 * Get payroll status badge color.
 */
export const getPayrollStatusColor = (status: string): string => {
  const colors: Record<string, string> = {
    Draft: '#FFC107', // Amber
    Generated: '#2196F3', // Blue
    Approved: '#4CAF50', // Green
    Published: '#2196F3', // Blue
    Locked: '#FF9800', // Orange
    Paid: '#4CAF50', // Green
  };
  return colors[status] || '#9E9E9E';
};

/**
 * Format date for display.
 */
export const formatDate = (dateString: string): string => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};
