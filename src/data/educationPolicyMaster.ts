/**
 * Education policy, staff designation and recruitment-subject master data
 * for the supported African education systems.
 */
import {
  AcademicWingId,
  DesignationRecruitmentSubjectMapping,
  EducationLevel,
  InstitutionType,
  MasterSubject,
  PolicyRegulation,
  StaffCategoryType,
  StaffDesignationItem,
  StaffSubjectItem,
} from '../types';
import { CountryProfileId, getActiveCountryProfileId } from '../constants/countryProfiles';

export const EDUCATION_POLICY_SEED_VERSION = 2;

const ALL_TYPES: InstitutionType[] = ['primary', 'secondary', 'school_and_college', 'college'];
const SECONDARY_TYPES: InstitutionType[] = ['secondary', 'school_and_college', 'college'];

/* ------------------------------------------------------------------ */
/* Policies & regulations                                              */
/* ------------------------------------------------------------------ */

const policy = (
  id: string,
  code: string,
  title: string,
  authority: string,
  version: string,
  effectiveDate: string,
  applicableInstitutionTypes: InstitutionType[] = ALL_TYPES
): PolicyRegulation => ({
  id, code, titleBn: title, titleEn: title, authorityBn: authority, authorityEn: authority,
  version, effectiveDate, applicableInstitutionTypes,
});

export const POLICY_REGULATIONS: PolicyRegulation[] = [
  policy('pol_cm_education_law', 'CM-LAW-98-004', 'Law No. 98/004 of 14 April 1998 to lay down guidelines for education in Cameroon', 'Republic of Cameroon', '1998', '1998-04-14'),
  policy('pol_cm_en_curriculum', 'CM-EN-CURR', 'MINEDUB / MINESEC curricula — English-speaking subsystem', 'MINEDUB / MINESEC', '2018', '2018-09-01'),
  policy('pol_cm_fr_curriculum', 'CM-FR-CURR', 'Programmes MINEDUB / MINESEC — sous-système francophone', 'MINEDUB / MINESEC', '2018', '2018-09-01'),
  policy('pol_ng_education_law', 'NG-UBE-2004', 'Compulsory, Free Universal Basic Education Act, 2004', 'Federal Republic of Nigeria', '2004', '2004-05-26'),
  policy('pol_ng_curriculum', 'NG-NERDC', 'Basic & Senior Secondary Education Curriculum', 'Nigerian Educational Research and Development Council (NERDC)', 'current', '2014-09-01'),
  policy('pol_gh_education_law', 'GH-ACT-1049', 'Pre-Tertiary Education Act, 2020 (Act 1049)', 'Republic of Ghana', '2020', '2020-10-06'),
  policy('pol_gh_curriculum', 'GH-NACCA-SBC', 'Standards-Based Curriculum (KG – JHS) and SHS curriculum', 'National Council for Curriculum and Assessment (NaCCA)', '2019', '2019-09-01'),
  policy('pol_ke_education_law', 'KE-BEA-2013', 'Basic Education Act, 2013 (No. 14 of 2013)', 'Republic of Kenya', '2013', '2013-01-25'),
  policy('pol_ke_curriculum', 'KE-KICD-CBE', 'Competency-Based Education curriculum designs', 'Kenya Institute of Curriculum Development (KICD)', '2017', '2017-01-01'),
];

export function getPolicyRegulationById(policyId?: string): PolicyRegulation | undefined {
  return POLICY_REGULATIONS.find((p) => p.id === policyId);
}

/* ------------------------------------------------------------------ */
/* Academic wings                                                      */
/* ------------------------------------------------------------------ */

export const ACADEMIC_WING_LABELS: Record<AcademicWingId, { bn: string; en: string; levels: EducationLevel[] }> = {
  pre_primary_wing: { bn: 'Nursery section', en: 'Nursery section', levels: ['pre_primary'] },
  primary_wing: { bn: 'Primary section', en: 'Primary section', levels: ['primary'] },
  secondary_wing: { bn: 'Lower secondary section', en: 'Lower secondary section', levels: ['secondary'] },
  higher_secondary_wing: { bn: 'Upper secondary / high school section', en: 'Upper secondary / high school section', levels: ['higher_secondary'] },
  vocational_wing: { bn: 'Technical & vocational section', en: 'Technical & vocational section', levels: ['secondary', 'higher_secondary'] },
};

/* ------------------------------------------------------------------ */
/* Staff designations                                                  */
/* ------------------------------------------------------------------ */

type DesignationSeed = {
  id: string;
  name: string;
  category: StaffCategoryType;
  staffType: 'teaching' | 'non_teaching';
  types?: InstitutionType[];
  levels?: EducationLevel[];
  countries?: CountryProfileId[];
  head?: boolean;
  duty?: boolean;
  subject?: boolean;
  posts?: number;
  description?: string;
};

const EN_SYSTEMS: CountryProfileId[] = ['CM_EN', 'NG', 'GH', 'KE'];
const PRIMARY_LEVELS: EducationLevel[] = ['pre_primary', 'primary'];
const SECONDARY_LEVELS: EducationLevel[] = ['secondary', 'higher_secondary'];

const DESIGNATION_SEEDS: DesignationSeed[] = [
  // Heads
  { id: 'des_head_teacher', name: 'Head Teacher', category: 'administrative', staffType: 'teaching', types: ALL_TYPES, levels: ['pre_primary', 'primary', 'secondary'], countries: EN_SYSTEMS, head: true, posts: 1, description: 'Head of a nursery / primary school (also junior schools in Ghana and Kenya)' },
  { id: 'des_principal', name: 'Principal', category: 'administrative', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: ['CM_EN', 'CM_FR', 'NG', 'KE'], head: true, posts: 1, description: 'Head of a secondary school / collège' },
  { id: 'des_headmaster', name: 'Headmaster / Headmistress', category: 'administrative', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: ['GH'], head: true, posts: 1, description: 'Head of a senior high school' },
  { id: 'des_proviseur', name: 'Proviseur', category: 'administrative', staffType: 'teaching', types: ['school_and_college', 'college'], levels: SECONDARY_LEVELS, countries: ['CM_FR'], head: true, posts: 1, description: 'Chef d’établissement d’un lycée' },
  { id: 'des_directeur', name: 'Directeur / Directrice', category: 'administrative', staffType: 'teaching', types: ['primary'], levels: PRIMARY_LEVELS, countries: ['CM_FR'], head: true, posts: 1, description: 'Directeur d’école maternelle / primaire' },
  { id: 'des_acting_head', name: 'Acting Head (additional duty)', category: 'administrative', staffType: 'teaching', types: ALL_TYPES, head: true, duty: true, posts: 1 },

  // Deputies & management
  { id: 'des_deputy_head_teacher', name: 'Deputy Head Teacher', category: 'administrative', staffType: 'teaching', types: ['primary', 'secondary'], levels: ['primary', 'secondary'], countries: EN_SYSTEMS, posts: 1 },
  { id: 'des_vice_principal_academic', name: 'Vice Principal (Academic)', category: 'administrative', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: ['CM_EN', 'NG'], posts: 1 },
  { id: 'des_vice_principal_admin', name: 'Vice Principal (Administration)', category: 'administrative', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: ['CM_EN', 'NG'], posts: 1 },
  { id: 'des_deputy_principal', name: 'Deputy Principal', category: 'administrative', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: ['KE'], posts: 2 },
  { id: 'des_assistant_head_academic', name: 'Assistant Headmaster (Academic)', category: 'administrative', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: ['GH'], posts: 1 },
  { id: 'des_assistant_head_admin', name: 'Assistant Headmaster (Administration)', category: 'administrative', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: ['GH'], posts: 1 },
  { id: 'des_censeur', name: 'Censeur', category: 'administrative', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: ['CM_FR'], posts: 2, description: 'Responsable de la vie pédagogique' },
  { id: 'des_surveillant_general', name: 'Surveillant Général', category: 'administrative', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: ['CM_FR'], posts: 2, description: 'Responsable de la discipline' },
  { id: 'des_dean_of_studies', name: 'Dean of Studies', category: 'administrative', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: ['CM_EN', 'NG', 'GH', 'KE'], posts: 1 },
  { id: 'des_senior_master', name: 'Senior Master / Mistress', category: 'administrative', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: ['KE', 'GH'], posts: 1 },
  { id: 'des_discipline_master', name: 'Discipline Master / Mistress', category: 'administrative', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: ['CM_EN', 'NG', 'GH'], posts: 2 },
  { id: 'des_hod', name: 'Head of Department', category: 'subject_based', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, duty: true, posts: 6 },
  { id: 'des_animateur', name: 'Animateur pédagogique', category: 'subject_based', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: ['CM_FR'], duty: true, posts: 6 },
  { id: 'des_class_teacher', name: 'Class Teacher / Form Master', category: 'subject_based', staffType: 'teaching', types: ALL_TYPES, duty: true, posts: 12 },
  { id: 'des_guidance_counsellor', name: 'Guidance Counsellor', category: 'administrative', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: EN_SYSTEMS, posts: 1 },
  { id: 'des_conseiller_orientation', name: "Conseiller d'orientation", category: 'administrative', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: ['CM_FR'], posts: 1 },

  // Teachers
  { id: 'des_nursery_teacher', name: 'Nursery Teacher', category: 'subject_based', staffType: 'teaching', types: ['primary'], levels: ['pre_primary'], countries: EN_SYSTEMS, posts: 4 },
  { id: 'des_educatrice', name: 'Éducatrice (maternelle)', category: 'subject_based', staffType: 'teaching', types: ['primary'], levels: ['pre_primary'], countries: ['CM_FR'], posts: 3 },
  { id: 'des_primary_teacher', name: 'Class Teacher (Primary)', category: 'subject_based', staffType: 'teaching', types: ['primary'], levels: ['primary'], countries: EN_SYSTEMS, posts: 6 },
  { id: 'des_instituteur', name: 'Instituteur / Institutrice', category: 'subject_based', staffType: 'teaching', types: ['primary'], levels: ['primary'], countries: ['CM_FR'], posts: 6 },
  { id: 'des_subject_teacher', name: 'Subject Teacher', category: 'subject_based', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: EN_SYSTEMS, subject: true, posts: 20 },
  { id: 'des_professeur', name: 'Professeur', category: 'subject_based', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, countries: ['CM_FR'], subject: true, posts: 20 },
  { id: 'des_ict_teacher', name: 'ICT / Computer Science Teacher', category: 'science_computer', staffType: 'teaching', types: ALL_TYPES, subject: true, posts: 1 },
  { id: 'des_pe_teacher', name: 'Physical Education Teacher', category: 'subject_based', staffType: 'teaching', types: ALL_TYPES, subject: true, posts: 1 },
  { id: 'des_technical_teacher', name: 'Technical / Vocational Teacher', category: 'vocational_trade', staffType: 'teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, subject: true, posts: 2 },
  { id: 'des_pta_teacher', name: 'PTA Teacher (part-time)', category: 'subject_based', staffType: 'teaching', types: ALL_TYPES, countries: ['CM_EN', 'CM_FR'], subject: true, posts: 4, description: 'Teacher paid by the Parent-Teacher Association' },

  // Support staff
  { id: 'des_bursar', name: 'Bursar', category: 'support_staff', staffType: 'non_teaching', types: ALL_TYPES, countries: EN_SYSTEMS, posts: 1 },
  { id: 'des_intendant', name: 'Intendant', category: 'support_staff', staffType: 'non_teaching', types: ALL_TYPES, countries: ['CM_FR'], posts: 1 },
  { id: 'des_accountant', name: 'Accountant', category: 'support_staff', staffType: 'non_teaching', types: ALL_TYPES, posts: 1 },
  { id: 'des_secretary', name: 'Secretary', category: 'support_staff', staffType: 'non_teaching', types: ALL_TYPES, posts: 1 },
  { id: 'des_librarian', name: 'Librarian', category: 'support_staff', staffType: 'non_teaching', types: ALL_TYPES, posts: 1 },
  { id: 'des_lab_technician', name: 'Laboratory Technician', category: 'science_computer', staffType: 'non_teaching', types: SECONDARY_TYPES, levels: SECONDARY_LEVELS, posts: 2 },
  { id: 'des_ict_officer', name: 'ICT Officer', category: 'science_computer', staffType: 'non_teaching', types: ALL_TYPES, posts: 1 },
  { id: 'des_nurse', name: 'School Nurse', category: 'support_staff', staffType: 'non_teaching', types: ALL_TYPES, posts: 1 },
  { id: 'des_matron', name: 'Matron / Boarding Master', category: 'support_staff', staffType: 'non_teaching', types: ALL_TYPES, posts: 1 },
  { id: 'des_store_keeper', name: 'Store Keeper', category: 'support_staff', staffType: 'non_teaching', types: ALL_TYPES, posts: 1 },
  { id: 'des_driver', name: 'Driver', category: 'support_staff', staffType: 'non_teaching', types: ALL_TYPES, posts: 1 },
  { id: 'des_cook', name: 'Cook', category: 'support_staff', staffType: 'non_teaching', types: ALL_TYPES, posts: 2 },
  { id: 'des_security', name: 'Security Guard / Watchman', category: 'support_staff', staffType: 'non_teaching', types: ALL_TYPES, posts: 2 },
  { id: 'des_cleaner', name: 'Cleaner / Messenger', category: 'support_staff', staffType: 'non_teaching', types: ALL_TYPES, posts: 2 },
];

function toDesignation(seed: DesignationSeed): StaffDesignationItem {
  return {
    id: seed.id,
    code: seed.id.replace(/^des_/, 'DES-').toUpperCase(),
    name: seed.name,
    nameBn: seed.name,
    category: seed.category,
    sanctionedPosts: seed.posts ?? 1,
    staffType: seed.staffType,
    description: seed.description,
    applicableInstitutionTypes: seed.types || ALL_TYPES,
    applicableLevels: seed.levels,
    originType: seed.duty ? 'conditional' : 'official',
    isHeadDesignation: Boolean(seed.head),
    isAdditionalDuty: Boolean(seed.duty),
    isSubjectSpecific: Boolean(seed.subject),
    isActive: true,
    isDiscontinued: false,
  };
}

export function getDesignationMaster(countryId: CountryProfileId = getActiveCountryProfileId()): StaffDesignationItem[] {
  return DESIGNATION_SEEDS.filter((d) => !d.countries || d.countries.includes(countryId)).map(toDesignation);
}

function liveArray<T>(producer: () => T[]): T[] {
  return new Proxy([] as T[], {
    get(_t, prop) {
      const live = producer();
      const value = (live as unknown as Record<string | symbol, unknown>)[prop];
      return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(live) : value;
    },
  });
}

/** Designations for the active country system */
export const GLOBAL_DESIGNATION_MASTER: StaffDesignationItem[] = liveArray(() => getDesignationMaster());

/* ------------------------------------------------------------------ */
/* Recruitment subjects (teaching specialisms)                         */
/* ------------------------------------------------------------------ */

const rs = (id: string, name: string, codes: string[], type: StaffSubjectItem['type'] = 'general', types: InstitutionType[] = ALL_TYPES): StaffSubjectItem => ({
  id, name, nameBn: name, code: codes[0], type, applicableInstitutionTypes: types, mappedCurriculumSubjectCodes: codes, isActive: true,
});

export const GLOBAL_RECRUITMENT_SUBJECT_MASTER: StaffSubjectItem[] = [
  rs('sub_english', 'English Language', ['ENG', 'ANG', 'LIT', 'LANG']),
  rs('sub_french', 'French', ['FRE', 'FR']),
  rs('sub_mathematics', 'Mathematics', ['MATH', 'MTH', 'CMATH', 'EMATH', 'PMM', 'PMS', 'FMATH', 'FMT', 'AMATH', 'NUM']),
  rs('sub_physics', 'Physics', ['PHY', 'PCT'], 'general', SECONDARY_TYPES),
  rs('sub_chemistry', 'Chemistry', ['CHEM', 'CHM', 'CHE', 'CHIM'], 'general', SECONDARY_TYPES),
  rs('sub_biology', 'Biology', ['BIO', 'SVT'], 'general', SECONDARY_TYPES),
  rs('sub_science', 'Integrated / Basic Science', ['SCI', 'ISCI', 'ISC', 'BSC', 'BST', 'SCT']),
  rs('sub_geography', 'Geography', ['GEO', 'HG']),
  rs('sub_history', 'History', ['HIST', 'HIS']),
  rs('sub_social', 'Social Studies & Citizenship', ['SOC', 'SOS', 'SST', 'CIT', 'CVE', 'ECM', 'OWOP', 'SH']),
  rs('sub_economics', 'Economics', ['ECON', 'ECO'], 'general', SECONDARY_TYPES),
  rs('sub_business', 'Business, Commerce & Accounting', ['COMM', 'COM', 'ACC', 'FACC', 'CACC', 'BM', 'BMGT', 'BUS', 'MKT', 'OFP'], 'general', SECONDARY_TYPES),
  rs('sub_government', 'Government', ['GOV'], 'general', SECONDARY_TYPES),
  rs('sub_ict', 'ICT / Computer Science', ['ICT', 'COMP', 'CMP', 'CSC', 'INFO', 'TIC', 'DPR']),
  rs('sub_religion', 'Religious Studies', ['REL', 'RME', 'RE', 'CRS', 'IRS', 'CRE']),
  rs('sub_philosophy', 'Philosophy', ['PHIL', 'PHILO'], 'general', ['school_and_college', 'college']),
  rs('sub_kiswahili', 'Kiswahili', ['KIS']),
  rs('sub_local_language', 'National / Local Languages', ['NLC', 'LCN', 'NGL', 'GHL', 'IND']),
  rs('sub_foreign_language', 'German / Spanish / Arabic', ['ALL', 'ESP', 'LV2', 'ARA', 'LAT'], 'general', SECONDARY_TYPES),
  rs('sub_pe', 'Physical Education', ['PE', 'PES', 'EPS', 'PHE']),
  rs('sub_arts', 'Creative Arts & Music', ['ART', 'CRA', 'CCA', 'CAD', 'CAS', 'MUS', 'THF', 'GKA', 'PM']),
  rs('sub_agriculture', 'Agriculture', ['AGR', 'AGN']),
  rs('sub_home_economics', 'Home Economics / Food & Nutrition', ['HEC', 'FN', 'MIL', 'CLT']),
  rs('sub_geology', 'Geology', ['GEOL'], 'general', SECONDARY_TYPES),
  rs('sub_technical', 'Technical & Vocational Studies', ['BTE', 'CT', 'PTS', 'TDR', 'TRD', 'ML', 'TM', 'GD', 'TEX'], 'vocational', SECONDARY_TYPES),
];

/** Subject teachers can be recruited for any specialism */
export const GLOBAL_DESIGNATION_SUBJECT_MAPPINGS: DesignationRecruitmentSubjectMapping[] = ['des_subject_teacher', 'des_professeur', 'des_pta_teacher'].flatMap((designationId) =>
  GLOBAL_RECRUITMENT_SUBJECT_MASTER.map((sub) => ({
    id: `map_${designationId}_${sub.id}`,
    designationId,
    recruitmentSubjectId: sub.id,
    curriculumSubjectCodes: sub.mappedCurriculumSubjectCodes,
    isActive: true,
  }))
);

/** Curriculum subjects now come from data/africaCurriculum.ts */
export const MULTI_LEVEL_CURRICULUM_SUBJECTS: MasterSubject[] = [];
