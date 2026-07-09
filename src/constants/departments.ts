export const DEPARTMENTS = [
  'Software Development',
  'Web Development',
  'Mobile Development',
  'UI/UX',
  'Graphic Design',
  'Illustration',
  '3D Industrial Design',
  '3D Jewelry Design',
  'AR',
  'VR',
  'Sales',
  'Marketing',
  'HR',
  'Accounts',
  'QA',
  'DevOps',
] as const;

export type DepartmentType = (typeof DEPARTMENTS)[number];

export const EMPLOYMENT_TYPES = ['Permanent', 'Contract', 'Intern'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const GENDERS = ['Male', 'Female', 'Other'] as const;
export type Gender = (typeof GENDERS)[number];

export const USER_ROLES = ['Admin', 'Manager', 'Team Lead', 'Employee'] as const;
export type RoleType = (typeof USER_ROLES)[number];
