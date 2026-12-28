import { AppModuleDefinition, DesignationPermission, Role, StaffDesignationItem } from '../types';

export const SYSTEM_MODULES: AppModuleDefinition[] = [
  {
    id: 'dashboard',

    labelBn: 'Dashboard',

    labelEn: 'Dashboard',

    descriptionBn: 'Overall Information, Notice and Statistics Summary',

    descriptionEn: 'Institutional overview, quick stats and notices',

    path: '/'
  },
  {
    id: 'students',

    labelBn: 'Student Management',

    labelEn: 'Students',

    descriptionBn: 'Admission, Student List, Roll and Details Profile',

    descriptionEn: 'Admission, directory, rolls, and student profiles',

    path: '/students'

  },
  {
    id: 'academic',

    labelBn: 'Academic Activities',

    labelEn: 'Academic',

    descriptionBn: 'Class, Section, Division,  and Routine Management',

    descriptionEn: 'Classes, sections, groups, subjects and routine',

    path: '/academic'

  },
  {
    id: 'hr',

    labelBn: 'Teacher and Staff (HR)',

    labelEn: 'Human Resources',

    descriptionBn: ' Profile, Attendance, Leave and Salary Statement',

    descriptionEn: 'Staff directory, attendance, leaves and payroll',

    path: '/hr'

  },
  {
    id: 'examination',

    labelBn: 'Exam and Results',

    labelEn: 'Examination',

    descriptionBn: 'Number nt, Results Sheet, Sheet and progress card',

    descriptionEn: 'Marks entry, tabulations, marksheets and progress cards',

    path: '/exam'

  },
  {
    id: 'testimonial',

    labelBn: 'Testimonial and ',

    labelEn: 'Testimonial & TC',

    descriptionBn: 'Testimonial, Attestation Document/Letter and Document/Letter Print',

    descriptionEn: 'Testimonials, certifications and transfer certificates',

    path: '/testimonial'

  },
  {
    id: 'communication',

    labelBn: 'Communication and official Document/Letter',

    labelEn: 'Communication',

    descriptionBn: 'Document/Letter, Notice Board, Circular and  Document/Letter',

    descriptionEn: 'Invitations, notices, circulars and forwarding letters',

    path: '/communication'

  },
  {
    id: 'activities',

    labelBn: 'Co--Order to Activities',

    labelEn: 'Co-Curricular',

    descriptionBn: ', Cultural, Club, Scout and Daily Assembly',

    descriptionEn: 'Sports, cultural events, clubs, scouts and daily assembly',

    path: '/activities'

  },
  {
    id: 'committee',

    labelBn: 'ManagementNo Committee',

    labelEn: 'School Board',

    descriptionBn: 'School Board, Sub-committee, Meeting and Resolution Management',

    descriptionEn: 'Managing committee, sub-committees, meetings and resolutions',

    path: '/committee'

  },
  {
    id: 'finance',

    labelBn: 'Finance & Accounts Management',

    labelEn: 'Finance & Accounts',

    descriptionBn: ' , Daily - Voucher, Account Sector and  to ledger',

    descriptionEn: 'Fee collection, daily vouchers, chart of accounts and dues ledger',

    path: '/finance'

  },
  {
    id: 'reports',

    labelBn: 'Reports and ',

    labelEn: 'Reports & Analytics',

    descriptionBn: '  to Summary and  Report Export',

    descriptionEn: 'Executive KPI summary and unified institutional report exports',

    path: '/reports'

  },
  {
    id: 'institution',

    labelBn: 'Institution and or',

    labelEn: 'Institution & Hostel',

    descriptionBn: 'Institutions Information, Address, Months data and  Management',

    descriptionEn: 'Institution profile, address, master data and hostel management',

    path: '/institution'

  },
  {
    id: 'website',

    labelBn: 'and whichMaynt',

    labelEn: 'Website Management',

    descriptionBn: 'Institutional and ntnt, Preview, PublicationNo and Maynt',

    descriptionEn: 'Institutional public website CMS, preview, publishing and deployment',

    path: '/website'

  },
  {
    id: 'system',

    labelBn: 'system Settings and dataBase',

    labelEn: 'System Settings',

    descriptionBn: 'dataBase Backup,  ntRoll and User Account',

    descriptionEn: 'Database backup, access control and admin tools',

    path: '/system'

  },
  {
    id: 'support',

    labelBn: 'Co-that and support',

    labelEn: 'Support Desk',

    descriptionBn: ', Co- guidelines and support hotline',

    descriptionEn: 'Technical assistance, help manual and hotline',

    path: '/support'

  }
];

export const ALL_MODULE_IDS = SYSTEM_MODULES.map(m => m.id);

export const DEFAULT_DESIGNATION_PERMISSIONS: DesignationPermission[] = [
  {
    designationId: 'des_head_teacher',

    designationName: 'Head Teacher / Principal',

    designationNameBn: 'Head of School / Principal',

    role: 'admin',

    allowedModules: ['dashboard', 'students', 'academic', 'activities', 'hr', 'committee', 'finance', 'examination', 'testimonial', 'communication', 'reports', 'institution', 'website', 'system', 'support']

  },
  {
    designationId: 'des_asst_head_teacher',

    designationName: 'Assistant Head Teacher',

    designationNameBn: 'Assistant Head Teacher / Vice',

    role: 'admin',

    allowedModules: ['dashboard', 'students', 'academic', 'activities', 'hr', 'committee', 'finance', 'examination', 'testimonial', 'communication', 'reports', 'institution', 'website', 'support']

  },
  {
    designationId: 'des_asst_teacher',

    designationName: 'Assistant Teacher',

    designationNameBn: 'Assistant Teacher',

    role: 'teacher',

    allowedModules: ['dashboard', 'students', 'academic', 'activities', 'examination', 'testimonial', 'communication', 'reports', 'support']

  },
  {
    designationId: 'des_senior_teacher',

    designationName: 'Senior Teacher',

    designationNameBn: 'Teacher',

    role: 'teacher',

    allowedModules: ['dashboard', 'students', 'academic', 'activities', 'examination', 'testimonial', 'communication', 'reports', 'support']

  },
  {
    designationId: 'des_trade_instructor',

    designationName: 'Trade Instructor',

    designationNameBn: ' ',

    role: 'teacher',

    allowedModules: ['dashboard', 'students', 'academic', 'activities', 'examination', 'reports', 'support']

  },
  {
    designationId: 'des_computer_lab_operator',

    designationName: 'Computer Lab Operator',

    designationNameBn: 'computer which Operator',

    role: 'teacher',

    allowedModules: ['dashboard', 'students', 'examination', 'communication', 'website', 'reports', 'support']

  },
  {
    designationId: 'des_office_assistant_computer',

    designationName: 'Office Assistant cum Computer Operator',

    designationNameBn: 'Office Assistant  computer Operator',

    role: 'admin',

    allowedModules: ['dashboard', 'students', 'hr', 'committee', 'finance', 'testimonial', 'communication', 'reports', 'website', 'support']

  },
  {
    designationId: 'des_accountant',

    designationName: 'Accountant',

    designationNameBn: 'Account',

    role: 'accountant',

    allowedModules: ['dashboard', 'students', 'finance', 'hr', 'reports', 'support']

  },
  {
    designationId: 'des_trade_assistant',

    designationName: 'Trade Assistant',

    designationNameBn: ' Assistant',

    role: 'staff',

    allowedModules: ['dashboard', 'students', 'activities', 'support']

  },
  {
    designationId: 'des_security_guard',

    designationName: 'Security Guard',

    designationNameBn: 'Security ',

    role: 'staff',

    allowedModules: ['dashboard', 'support']

  },
  {
    designationId: 'des_cleaner',

    designationName: 'Cleaner',

    designationNameBn: 'Cleanliness ',

    role: 'staff',

    allowedModules: ['dashboard', 'support']

  },
  {
    designationId: 'des_night_guard',

    designationName: 'Night Guard',

    designationNameBn: ' ',

    role: 'staff',

    allowedModules: ['dashboard', 'support']

  }
];

// Fallback role mappings
export const DEFAULT_ROLE_PERMISSIONS: Record<Role, string[]> = {
  super_admin: ALL_MODULE_IDS,
  admin: ['dashboard', 'students', 'academic', 'activities', 'hr', 'committee', 'finance', 'examination', 'testimonial', 'communication', 'reports', 'institution', 'website', 'support'],

  teacher: ['dashboard', 'students', 'academic', 'activities', 'examination', 'testimonial', 'communication', 'reports', 'support'],

  accountant: ['dashboard', 'students', 'finance', 'hr', 'reports', 'support'],

  staff: ['dashboard', 'students', 'hr', 'committee', 'support'],

  student: ['dashboard', 'students', 'examination', 'support']

};

/**
 * Automatically maps a designation title or category to the most sensible Role
 */
export function inferRoleFromDesignation(designationName?: string, isTeaching?: boolean): Role {
  if (!designationName) return isTeaching ? 'teacher' : 'staff';
  const name = designationName.toLowerCase();

  if (name.includes('Head of School') || name.includes('head') || name.includes('principal') || name.includes('Principal')) {
    return 'admin';
  }
  if (name.includes('Account') || name.includes('account') || name.includes('cash') || name.includes('cashier')) {
    return 'accountant';
  }
  if (name.includes('Office Assistant') || name.includes('Office') || name.includes('office assistant') || name.includes('computer')) {
    return 'admin';
  }
  if (isTeaching || name.includes('Teacher') || name.includes('teacher') || name.includes('instructor')) {
    return 'teacher';
  }
  return 'staff';
}
