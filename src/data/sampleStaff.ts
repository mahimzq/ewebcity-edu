import { StaffMember, ClassTeacherAssignment, SubjectTeacherAssignment, PayrollMonthlySheet } from '../types';

const des = (id: string, name: string, category: 'teaching' | 'non_teaching', grade: string) => ({ id, name, nameBn: name, category, grade });

export const defaultDesignations = [
  des('des_headmaster', 'Principal / Head Teacher', 'teaching', 'Scale A'),
  des('des_asst_headmaster', 'Vice Principal / Deputy Head', 'teaching', 'Scale B'),
  des('des_senior_teacher', 'Senior Teacher / Head of Department', 'teaching', 'Scale C'),
  des('des_asst_teacher', 'Teacher', 'teaching', 'Scale D'),
  des('des_junior_teacher', 'Physical Education Teacher', 'teaching', 'Scale D'),
  des('des_ict_teacher', 'ICT / Computer Science Teacher', 'teaching', 'Scale D'),
  des('des_religion_teacher', 'Religious & Moral Education Teacher', 'teaching', 'Scale D'),
  des('des_lecturer', 'Upper Secondary Teacher', 'teaching', 'Scale C'),
  des('des_accountant', 'Bursar / Accountant', 'non_teaching', 'Scale E'),
  des('des_office_assistant', 'Secretary / Office Assistant', 'non_teaching', 'Scale F'),
  des('des_lab_assistant', 'Laboratory Attendant', 'non_teaching', 'Scale F'),
  des('des_library_asst', 'Librarian', 'non_teaching', 'Scale F'),
  des('des_mlss', 'Messenger / Office Attendant', 'non_teaching', 'Scale G'),
  des('des_guard', 'Security Guard', 'non_teaching', 'Scale G'),
  des('des_aya', 'Cleaner / Groundsman', 'non_teaching', 'Scale G'),
];

/**
 * School salary scales. Amounts start at 0 because salaries differ by country,
 * employer and contract; each school enters its own figures.
 */
export const payScaleGrades = [
  { grade: 'Scale A', basic: 0, houseRent: 0, medical: 0, title: 'Scale A — senior management' },
  { grade: 'Scale B', basic: 0, houseRent: 0, medical: 0, title: 'Scale B — deputy / vice principal' },
  { grade: 'Scale C', basic: 0, houseRent: 0, medical: 0, title: 'Scale C — senior teacher / head of department' },
  { grade: 'Scale D', basic: 0, houseRent: 0, medical: 0, title: 'Scale D — teacher' },
  { grade: 'Scale E', basic: 0, houseRent: 0, medical: 0, title: 'Scale E — bursar / senior administration' },
  { grade: 'Scale F', basic: 0, houseRent: 0, medical: 0, title: 'Scale F — administration & support' },
  { grade: 'Scale G', basic: 0, houseRent: 0, medical: 0, title: 'Scale G — ancillary staff' },
];

export const initialSampleStaff: StaffMember[] = [];

export const initialClassTeacherAssignments: ClassTeacherAssignment[] = [];

export const initialSubjectTeacherAssignments: SubjectTeacherAssignment[] = [];

export const initialSamplePayroll: PayrollMonthlySheet[] = [];
