import { StaffDesignationItem, StaffSubjectItem, ManagingCommitteeInfo } from '../types';

const d = (
  id: string,
  name: string,
  category: StaffDesignationItem['category'],
  sanctionedPosts: number,
  staffType: 'teaching' | 'non_teaching',
  payGrade: string,
  description: string
): StaffDesignationItem => ({ id, name, nameBn: name, category, sanctionedPosts, staffType, payGrade, description } as StaffDesignationItem);

export const defaultStaffDesignations: StaffDesignationItem[] = [
  d('des_head_teacher', 'Principal / Head Teacher', 'administrative', 1, 'teaching', 'Scale A', 'Head of the school'),
  d('des_asst_head_teacher', 'Vice Principal / Deputy Head', 'administrative', 1, 'teaching', 'Scale B', 'Assists the head with academic and school administration'),
  d('des_asst_teacher', 'Teacher', 'subject_based', 12, 'teaching', 'Scale D', 'Subject and class teacher'),
  d('des_trade_instructor', 'Technical / Vocational Instructor', 'vocational_trade', 4, 'teaching', 'Scale D', 'Teaches technical and vocational subjects'),
  d('des_computer_lab_operator', 'Computer Lab Technician', 'science_computer', 1, 'non_teaching', 'Scale F', 'Runs the computer laboratory and supports ICT lessons'),
  d('des_trade_assistant', 'Workshop Assistant', 'vocational_trade', 2, 'non_teaching', 'Scale F', 'Assists in technical workshops'),
  d('des_office_assistant_computer', 'Secretary / Office Assistant', 'administrative', 2, 'non_teaching', 'Scale F', 'Office correspondence and data entry'),
  d('des_security_guard', 'Security Guard', 'support_staff', 2, 'non_teaching', 'Scale G', 'Campus and student security'),
  d('des_cleaner', 'Cleaner', 'support_staff', 2, 'non_teaching', 'Scale G', 'Cleaning of classrooms and the campus'),
  d('des_night_guard', 'Night Watchman', 'support_staff', 1, 'non_teaching', 'Scale G', 'Night-time security'),
  d('des_ayah', 'Nursery Assistant', 'support_staff', 2, 'non_teaching', 'Scale G', 'Supports nursery and young pupils'),
  d('des_office_support', 'Messenger / Office Attendant', 'support_staff', 2, 'non_teaching', 'Scale G', 'Office errands and file movement'),
];

const sub = (id: string, name: string, code: string, type: 'general' | 'vocational'): StaffSubjectItem =>
  ({ id, name, nameBn: name, code, type } as StaffSubjectItem);

/** Subjects a teacher can be recruited for (used in HR, not the class curriculum). */
export const defaultStaffSubjects: StaffSubjectItem[] = [
  // General subjects
  sub('sub_english', 'English Language', 'ENG', 'general'),
  sub('sub_bangla', 'French', 'FRE', 'general'),
  sub('sub_mathematics', 'Mathematics', 'MAT', 'general'),
  sub('sub_physics', 'Physics', 'PHY', 'general'),
  sub('sub_chemistry', 'Chemistry', 'CHE', 'general'),
  sub('sub_biology', 'Biology', 'BIO', 'general'),
  sub('sub_ict', 'Computer Science / ICT', 'ICT', 'general'),
  sub('sub_social_science', 'History, Geography & Citizenship', 'HGC', 'general'),
  sub('sub_business_studies', 'Economics & Commerce', 'ECO', 'general'),
  sub('sub_religion', 'Religious & Moral Education', 'RME', 'general'),
  sub('sub_physical_education', 'Physical Education & Sports', 'PES', 'general'),
  sub('sub_agriculture', 'Agricultural Science', 'AGR', 'general'),
  sub('sub_home_science', 'Home Economics', 'HEC', 'general'),
  sub('sub_arts_crafts', 'Creative Arts & Music', 'ART', 'general'),
  sub('sub_library_science', 'Literature', 'LIT', 'general'),
  // Technical & vocational
  sub('sub_trade_food_processing', 'Food & Nutrition', 'VOC-01', 'vocational'),
  sub('sub_trade_civil_construction', 'Building Construction', 'VOC-02', 'vocational'),
  sub('sub_trade_general_electrical', 'Electrical Installation', 'VOC-03', 'vocational'),
  sub('sub_trade_general_electronics', 'Electronics', 'VOC-04', 'vocational'),
  sub('sub_trade_dress_making', 'Clothing & Textiles', 'VOC-05', 'vocational'),
  sub('sub_trade_ict', 'Computer Maintenance & Networking', 'VOC-06', 'vocational'),
  sub('sub_trade_general_mechanics', 'Motor Vehicle Mechanics', 'VOC-07', 'vocational'),
  sub('sub_trade_refrigeration_ac', 'Refrigeration & Air Conditioning', 'VOC-08', 'vocational'),
  sub('sub_trade_plumbing', 'Plumbing', 'VOC-09', 'vocational'),
  sub('sub_trade_welding', 'Welding & Fabrication', 'VOC-10', 'vocational'),
  sub('sub_trade_tourism', 'Tourism & Hospitality', 'VOC-11', 'vocational'),
  sub('sub_trade_beautification', 'Cosmetology', 'VOC-12', 'vocational'),
];

export const defaultManagingCommittee: ManagingCommitteeInfo = {
 id: '',

 title: '',

 titleBn: '',

 hasCommittee: false,
 year: '',

 committeeType: '',

 committeeTypeId: '',

 approvalResolutionNo: '',

 resolutionNo: '',

 approvalDate: '',

 firstMeetingDate: '',

 startDate: '',

 endDate: '',

 electionDate: '',

 attachmentName: '',

 attachmentSizeKb: 0,
 remarks: '',

 status: 'none',

 members: [],
 meetings: []
};

export const defaultPastCommitteesList: ManagingCommitteeInfo[] = [];

export const STAFF_CATEGORY_LABELS: Record<string, { en: string; bn: string; badgeColor: string }> = {
 administrative: {
 en: 'Administrative',

 bn: 'Administrative',

 badgeColor: 'bg-sky-50 text-sky-700 border-sky-200'

 },
 subject_based: {
 en: 'Subject-Based',

 bn: 'Subject-Based',

 badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200'

 },
 vocational_trade: {
 en: 'Vocational Trade',

 bn: 'Vocational Trade',

 badgeColor: 'bg-amber-50 text-amber-800 border-amber-200'

 },
 science_computer: {
 en: 'Science & Computer',

 bn: 'Science & Computer',

 badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200'

 },
 support_staff: {
 en: 'Support Staff',

 bn: 'Support Staff',

 badgeColor: 'bg-slate-100 text-slate-700 border-slate-200'

 }
};
