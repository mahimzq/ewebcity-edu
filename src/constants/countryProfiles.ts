/**
 * eWebCity Edu — Country Education Profiles
 *
 * Single source of truth for everything that differs between the education
 * systems eWebCity Edu supports: class ladders, national examinations, grading
 * scales, terms, administrative divisions, currency, identity documents,
 * banks and mobile-money providers.
 *
 * Supported systems:
 *   CM_EN  Cameroon — English-speaking subsystem (MINEDUB / MINESEC, GCE Board)
 *   CM_FR  Cameroon — French-speaking subsystem (MINEDUB / MINESEC, OBC)
 *   NG     Nigeria (6-3-3-4, WAEC / NECO)
 *   GH     Ghana (KG-Basic-JHS-SHS, WAEC)
 *   KE     Kenya (Competency-Based Education 2-6-3-3, KNEC)
 */

import type { EducationLevel, InstitutionType } from '../types';

export type CountryProfileId = 'CM_EN' | 'CM_FR' | 'NG' | 'GH' | 'KE';

export const DEFAULT_COUNTRY_PROFILE_ID: CountryProfileId = 'CM_EN';

export interface CountryClassDef {
  id: string;
  name: string;
  /** Short label for tables, e.g. "F1", "6e", "JSS1" */
  short: string;
  level: EducationLevel;
  order: number;
}

export interface CountryExamDef {
  id: string;
  name: string;
  shortName: string;
  /** Class id at the end of which the exam is written */
  afterClassId: string;
  body: string;
}

export interface CountryGradeBand {
  grade: string;
  /** Lower bound in percent (inclusive) */
  min: number;
  /** Upper bound in percent (inclusive) */
  max: number;
  points: number;
  remark: string;
  pass: boolean;
}

export interface CountryGradingScale {
  id: string;
  name: string;
  /** Marks are entered out of this value (20 for Cameroon, 100 elsewhere) */
  markScale: number;
  passMark: number;
  bands: CountryGradeBand[];
}

export interface CountryInstitutionTypeDef {
  type: InstitutionType;
  label: string;
  shortDesc: string;
  description: string;
  classIds: string[];
  /** Optional nursery classes offered as an add-on wing */
  optionalClassIds?: string[];
  levels: EducationLevel[];
  regulator: string;
  headTitle: string;
  publicExamIds: string[];
  gradingScaleId: string;
}

export interface CountryProfile {
  id: CountryProfileId;
  countryCode: 'CM' | 'NG' | 'GH' | 'KE';
  countryName: string;
  systemName: string;
  flag: string;
  /** Language report cards and certificates print in */
  reportLanguage: 'en' | 'fr';
  currency: { code: string; symbol: string; name: string; locale: string; decimals: number };
  phone: { dialCode: string; placeholder: string; localDigits: number };
  timezone: string;
  /** Labels for the address hierarchy, most general first */
  adminLevels: { level1: string; level2: string; level3: string; locality: string };
  regions: string[];
  identity: {
    schoolRegistration: string;
    schoolRegistrationPlaceholder: string;
    examCentre: string;
    studentNationalId: string;
    birthCertificate: string;
    parentNationalId: string;
    teacherRegistration: string;
  };
  ministries: { basic: string; secondary: string; curriculum: string };
  termNames: string[];
  /** Cameroon secondary schools assess in 6 sequences (2 per term) */
  sequencesPerTerm?: number;
  classes: CountryClassDef[];
  institutionTypes: CountryInstitutionTypeDef[];
  exams: CountryExamDef[];
  gradingScales: CountryGradingScale[];
  /** Typical continuous assessment / exam split in percent */
  assessmentSplit: { continuous: number; exam: number };
  mobileMoney: string[];
  banks: string[];
  religions: string[];
  /** Labels for public / aided (mission, faith-based) / private ownership */
  subtypeLabels: { government: string; aided: string; private: string };
  academicYear: { startMonth: number; endMonth: number; label: string };
}

/* ------------------------------------------------------------------ */
/* Shared grading scales                                               */
/* ------------------------------------------------------------------ */

const CAMEROON_SECONDARY_EN: CountryGradingScale = {
  id: 'cm_sec_20',
  name: 'Cameroon secondary (marks out of 20)',
  markScale: 20,
  passMark: 10,
  bands: [
    { grade: 'A', min: 90, max: 100, points: 5, remark: 'Excellent', pass: true },
    { grade: 'B', min: 80, max: 89.99, points: 4, remark: 'Very Good', pass: true },
    { grade: 'C', min: 70, max: 79.99, points: 3, remark: 'Good', pass: true },
    { grade: 'D', min: 60, max: 69.99, points: 2, remark: 'Fairly Good', pass: true },
    { grade: 'E', min: 50, max: 59.99, points: 1, remark: 'Average', pass: true },
    { grade: 'F', min: 0, max: 49.99, points: 0, remark: 'Fail', pass: false },
  ],
};

const CAMEROON_SECONDARY_FR: CountryGradingScale = {
  id: 'cm_sec_20_fr',
  name: 'Cameroun secondaire (notes sur 20)',
  markScale: 20,
  passMark: 10,
  bands: [
    { grade: 'A', min: 90, max: 100, points: 5, remark: 'Excellent', pass: true },
    { grade: 'B', min: 80, max: 89.99, points: 4, remark: 'Très bien', pass: true },
    { grade: 'C', min: 70, max: 79.99, points: 3, remark: 'Bien', pass: true },
    { grade: 'D', min: 60, max: 69.99, points: 2, remark: 'Assez bien', pass: true },
    { grade: 'E', min: 50, max: 59.99, points: 1, remark: 'Passable', pass: true },
    { grade: 'F', min: 0, max: 49.99, points: 0, remark: 'Insuffisant', pass: false },
  ],
};

/** MINEDUB competence-based primary scale (also used on the Cameroon report card) */
const CAMEROON_PRIMARY: CountryGradingScale = {
  id: 'cm_primary_competence',
  name: 'MINEDUB competence-based (primary)',
  markScale: 20,
  passMark: 10,
  bands: [
    { grade: 'A+', min: 90, max: 100, points: 4, remark: 'Expert', pass: true },
    { grade: 'A', min: 75, max: 89.99, points: 3, remark: 'Competence acquired', pass: true },
    { grade: 'B', min: 50, max: 74.99, points: 2, remark: 'Competence being acquired', pass: true },
    { grade: 'C', min: 0, max: 49.99, points: 1, remark: 'Competence not acquired', pass: false },
  ],
};

const WAEC_NIGERIA: CountryGradingScale = {
  id: 'waec_ng',
  name: 'WAEC / NECO (A1–F9)',
  markScale: 100,
  passMark: 40,
  bands: [
    { grade: 'A1', min: 75, max: 100, points: 8, remark: 'Excellent', pass: true },
    { grade: 'B2', min: 70, max: 74.99, points: 7, remark: 'Very Good', pass: true },
    { grade: 'B3', min: 65, max: 69.99, points: 6, remark: 'Good', pass: true },
    { grade: 'C4', min: 60, max: 64.99, points: 5, remark: 'Credit', pass: true },
    { grade: 'C5', min: 55, max: 59.99, points: 4, remark: 'Credit', pass: true },
    { grade: 'C6', min: 50, max: 54.99, points: 3, remark: 'Credit', pass: true },
    { grade: 'D7', min: 45, max: 49.99, points: 2, remark: 'Pass', pass: true },
    { grade: 'E8', min: 40, max: 44.99, points: 1, remark: 'Pass', pass: true },
    { grade: 'F9', min: 0, max: 39.99, points: 0, remark: 'Fail', pass: false },
  ],
};

const WAEC_GHANA: CountryGradingScale = {
  id: 'waec_gh',
  name: 'WAEC Ghana (A1–F9)',
  markScale: 100,
  passMark: 40,
  bands: [
    { grade: 'A1', min: 80, max: 100, points: 8, remark: 'Excellent', pass: true },
    { grade: 'B2', min: 70, max: 79.99, points: 7, remark: 'Very Good', pass: true },
    { grade: 'B3', min: 65, max: 69.99, points: 6, remark: 'Good', pass: true },
    { grade: 'C4', min: 60, max: 64.99, points: 5, remark: 'Credit', pass: true },
    { grade: 'C5', min: 55, max: 59.99, points: 4, remark: 'Credit', pass: true },
    { grade: 'C6', min: 50, max: 54.99, points: 3, remark: 'Credit', pass: true },
    { grade: 'D7', min: 45, max: 49.99, points: 2, remark: 'Pass', pass: true },
    { grade: 'E8', min: 40, max: 44.99, points: 1, remark: 'Pass', pass: true },
    { grade: 'F9', min: 0, max: 39.99, points: 0, remark: 'Fail', pass: false },
  ],
};

/** KNEC Competency-Based Education 8-level achievement scale (KJSEA) */
const KENYA_CBE: CountryGradingScale = {
  id: 'ke_cbe_8',
  name: 'CBE achievement levels (EE1–BE2)',
  markScale: 100,
  passMark: 41,
  bands: [
    { grade: 'EE1', min: 90, max: 100, points: 8, remark: 'Exceptional', pass: true },
    { grade: 'EE2', min: 75, max: 89.99, points: 7, remark: 'Very Good', pass: true },
    { grade: 'ME1', min: 58, max: 74.99, points: 6, remark: 'Good', pass: true },
    { grade: 'ME2', min: 41, max: 57.99, points: 5, remark: 'Fair', pass: true },
    { grade: 'AE1', min: 31, max: 40.99, points: 4, remark: 'Needs Improvement', pass: false },
    { grade: 'AE2', min: 21, max: 30.99, points: 3, remark: 'Below Average', pass: false },
    { grade: 'BE1', min: 11, max: 20.99, points: 2, remark: 'Well Below Average', pass: false },
    { grade: 'BE2', min: 0, max: 10.99, points: 1, remark: 'Minimal', pass: false },
  ],
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const range = (prefix: string, label: string, short: string, from: number, to: number, level: EducationLevel, orderStart: number): CountryClassDef[] => {
  const out: CountryClassDef[] = [];
  for (let i = from; i <= to; i++) {
    out.push({ id: `${prefix}${i}`, name: `${label} ${i}`, short: `${short}${i}`, level, order: orderStart + (i - from) });
  }
  return out;
};

const ids = (list: CountryClassDef[], level?: EducationLevel) =>
  list.filter((c) => !level || c.level === level).map((c) => c.id);

/* ------------------------------------------------------------------ */
/* Cameroon — English-speaking subsystem                               */
/* ------------------------------------------------------------------ */

const CM_REGIONS = ['Adamawa', 'Centre', 'East', 'Far North', 'Littoral', 'North', 'North-West', 'South', 'South-West', 'West'];
const CM_BANKS = [
  'Afriland First Bank', 'BICEC', 'Société Générale Cameroun', 'SCB Cameroun', 'Ecobank Cameroon',
  'UBA Cameroon', 'Standard Chartered Cameroon', 'Commercial Bank Cameroon (CBC)', 'CCA Bank', 'Citibank Cameroon',
];
const CM_MOMO = ['MTN Mobile Money', 'Orange Money'];

const CM_EN_CLASSES: CountryClassDef[] = [
  { id: 'cm_nur1', name: 'Nursery 1', short: 'N1', level: 'pre_primary', order: -1 },
  { id: 'cm_nur2', name: 'Nursery 2', short: 'N2', level: 'pre_primary', order: 0 },
  ...range('cm_c', 'Class', 'C', 1, 6, 'primary', 1),
  ...range('cm_f', 'Form', 'F', 1, 5, 'secondary', 7),
  { id: 'cm_l6', name: 'Lower Sixth', short: 'L6', level: 'higher_secondary', order: 12 },
  { id: 'cm_u6', name: 'Upper Sixth', short: 'U6', level: 'higher_secondary', order: 13 },
];

const CM_EN: CountryProfile = {
  id: 'CM_EN',
  countryCode: 'CM',
  countryName: 'Cameroon',
  systemName: 'English-speaking subsystem',
  flag: '🇨🇲',
  reportLanguage: 'en',
  currency: { code: 'XAF', symbol: 'FCFA', name: 'Central African CFA franc', locale: 'en-CM', decimals: 0 },
  phone: { dialCode: '+237', placeholder: '6XX XXX XXX', localDigits: 9 },
  timezone: 'Africa/Douala',
  adminLevels: { level1: 'Region', level2: 'Division', level3: 'Subdivision', locality: 'Town / Village' },
  regions: CM_REGIONS,
  identity: {
    schoolRegistration: 'School Code / Authorisation No.',
    schoolRegistrationPlaceholder: 'e.g. MINESEC authorisation number',
    examCentre: 'GCE Centre Number',
    studentNationalId: 'National ID Card (CNI) No.',
    birthCertificate: 'Birth Certificate No.',
    parentNationalId: 'National ID Card (CNI) No.',
    teacherRegistration: 'Matricule',
  },
  ministries: {
    basic: 'Ministry of Basic Education (MINEDUB)',
    secondary: 'Ministry of Secondary Education (MINESEC)',
    curriculum: 'MINEDUB / MINESEC Inspectorates of Pedagogy',
  },
  termNames: ['First Term', 'Second Term', 'Third Term'],
  sequencesPerTerm: 2,
  classes: CM_EN_CLASSES,
  institutionTypes: [
    {
      type: 'primary', label: 'Nursery & Primary', shortDesc: 'Class 1 – Class 6 (FSLC)',
      description: 'Nursery & Primary School (Class 1 – Class 6)', classIds: ids(CM_EN_CLASSES, 'primary'),
      optionalClassIds: ids(CM_EN_CLASSES, 'pre_primary'), levels: ['pre_primary', 'primary'],
      regulator: 'Ministry of Basic Education (MINEDUB)', headTitle: 'Head Teacher',
      publicExamIds: ['cm_fslc', 'cm_common_entrance'], gradingScaleId: 'cm_primary_competence',
    },
    {
      type: 'secondary', label: 'Secondary School', shortDesc: 'Form 1 – Form 5 (GCE O Level)',
      description: 'Secondary School (Form 1 – Form 5)', classIds: ids(CM_EN_CLASSES, 'secondary'),
      levels: ['secondary'], regulator: 'Ministry of Secondary Education (MINESEC)', headTitle: 'Principal',
      publicExamIds: ['cm_gce_ol'], gradingScaleId: 'cm_sec_20',
    },
    {
      type: 'school_and_college', label: 'Secondary & High School', shortDesc: 'Form 1 – Upper Sixth (O & A Level)',
      description: 'Comprehensive College (Form 1 – Upper Sixth)', classIds: [...ids(CM_EN_CLASSES, 'secondary'), ...ids(CM_EN_CLASSES, 'higher_secondary')],
      levels: ['secondary', 'higher_secondary'], regulator: 'Ministry of Secondary Education (MINESEC)', headTitle: 'Principal',
      publicExamIds: ['cm_gce_ol', 'cm_gce_al'], gradingScaleId: 'cm_sec_20',
    },
    {
      type: 'college', label: 'High School', shortDesc: 'Lower & Upper Sixth (GCE A Level)',
      description: 'High School (Lower Sixth – Upper Sixth)', classIds: ids(CM_EN_CLASSES, 'higher_secondary'),
      levels: ['higher_secondary'], regulator: 'Ministry of Secondary Education (MINESEC)', headTitle: 'Principal',
      publicExamIds: ['cm_gce_al'], gradingScaleId: 'cm_sec_20',
    },
  ],
  exams: [
    { id: 'cm_fslc', name: 'First School Leaving Certificate', shortName: 'FSLC', afterClassId: 'cm_c6', body: 'MINEDUB' },
    { id: 'cm_common_entrance', name: 'Common Entrance Examination', shortName: 'Common Entrance', afterClassId: 'cm_c6', body: 'MINESEC' },
    { id: 'cm_gce_ol', name: 'GCE Ordinary Level', shortName: 'GCE O Level', afterClassId: 'cm_f5', body: 'Cameroon GCE Board' },
    { id: 'cm_gce_al', name: 'GCE Advanced Level', shortName: 'GCE A Level', afterClassId: 'cm_u6', body: 'Cameroon GCE Board' },
  ],
  gradingScales: [CAMEROON_SECONDARY_EN, CAMEROON_PRIMARY],
  assessmentSplit: { continuous: 50, exam: 50 },
  mobileMoney: CM_MOMO,
  banks: CM_BANKS,
  religions: ['Christianity (Catholic)', 'Christianity (Protestant)', 'Islam', 'Traditional', 'Other', 'None'],
  subtypeLabels: { government: 'Public (Government)', aided: 'Private Confessional (Mission)', private: 'Private Lay' },
  academicYear: { startMonth: 9, endMonth: 6, label: 'September – June' },
};

/* ------------------------------------------------------------------ */
/* Cameroon — French-speaking subsystem                                */
/* ------------------------------------------------------------------ */

const CM_FR_CLASSES: CountryClassDef[] = [
  { id: 'cmf_ps', name: 'Petite Section (PS)', short: 'PS', level: 'pre_primary', order: -2 },
  { id: 'cmf_ms', name: 'Moyenne Section (MS)', short: 'MS', level: 'pre_primary', order: -1 },
  { id: 'cmf_gs', name: 'Grande Section (GS)', short: 'GS', level: 'pre_primary', order: 0 },
  { id: 'cmf_sil', name: 'SIL', short: 'SIL', level: 'primary', order: 1 },
  { id: 'cmf_cp', name: 'CP', short: 'CP', level: 'primary', order: 2 },
  { id: 'cmf_ce1', name: 'CE1', short: 'CE1', level: 'primary', order: 3 },
  { id: 'cmf_ce2', name: 'CE2', short: 'CE2', level: 'primary', order: 4 },
  { id: 'cmf_cm1', name: 'CM1', short: 'CM1', level: 'primary', order: 5 },
  { id: 'cmf_cm2', name: 'CM2', short: 'CM2', level: 'primary', order: 6 },
  { id: 'cmf_6e', name: '6ème', short: '6e', level: 'secondary', order: 7 },
  { id: 'cmf_5e', name: '5ème', short: '5e', level: 'secondary', order: 8 },
  { id: 'cmf_4e', name: '4ème', short: '4e', level: 'secondary', order: 9 },
  { id: 'cmf_3e', name: '3ème', short: '3e', level: 'secondary', order: 10 },
  { id: 'cmf_2nde', name: 'Seconde (2nde)', short: '2nde', level: 'higher_secondary', order: 11 },
  { id: 'cmf_1ere', name: 'Première (1ère)', short: '1ère', level: 'higher_secondary', order: 12 },
  { id: 'cmf_tle', name: 'Terminale (Tle)', short: 'Tle', level: 'higher_secondary', order: 13 },
];

const CM_FR: CountryProfile = {
  ...CM_EN,
  id: 'CM_FR',
  systemName: 'French-speaking subsystem (sous-système francophone)',
  reportLanguage: 'fr',
  currency: { ...CM_EN.currency, locale: 'fr-CM' },
  identity: {
    ...CM_EN.identity,
    schoolRegistration: "Code établissement / N° d'autorisation",
    schoolRegistrationPlaceholder: "ex. numéro d'autorisation MINESEC",
    examCentre: "N° de centre d'examen",
  },
  termNames: ['First Term (1er trimestre)', 'Second Term (2e trimestre)', 'Third Term (3e trimestre)'],
  classes: CM_FR_CLASSES,
  institutionTypes: [
    {
      type: 'primary', label: 'École maternelle & primaire', shortDesc: 'SIL – CM2 (CEP)',
      description: 'École primaire (SIL – CM2)', classIds: ids(CM_FR_CLASSES, 'primary'),
      optionalClassIds: ids(CM_FR_CLASSES, 'pre_primary'), levels: ['pre_primary', 'primary'],
      regulator: "Ministère de l'Éducation de Base (MINEDUB)", headTitle: 'Directeur / Directrice',
      publicExamIds: ['cmf_cep', 'cmf_concours_6e'], gradingScaleId: 'cm_primary_competence',
    },
    {
      type: 'secondary', label: 'Collège (1er cycle)', shortDesc: '6ème – 3ème (BEPC)',
      description: "Collège d'enseignement secondaire (6ème – 3ème)", classIds: ids(CM_FR_CLASSES, 'secondary'),
      levels: ['secondary'], regulator: "Ministère des Enseignements Secondaires (MINESEC)", headTitle: 'Principal',
      publicExamIds: ['cmf_bepc'], gradingScaleId: 'cm_sec_20_fr',
    },
    {
      type: 'school_and_college', label: 'Lycée (1er & 2nd cycle)', shortDesc: '6ème – Terminale (BEPC, Probatoire, Bac)',
      description: 'Lycée (6ème – Terminale)', classIds: [...ids(CM_FR_CLASSES, 'secondary'), ...ids(CM_FR_CLASSES, 'higher_secondary')],
      levels: ['secondary', 'higher_secondary'], regulator: "Ministère des Enseignements Secondaires (MINESEC)", headTitle: 'Proviseur',
      publicExamIds: ['cmf_bepc', 'cmf_probatoire', 'cmf_bac'], gradingScaleId: 'cm_sec_20_fr',
    },
    {
      type: 'college', label: 'Lycée (2nd cycle)', shortDesc: 'Seconde – Terminale (Probatoire, Bac)',
      description: 'Second cycle (Seconde – Terminale)', classIds: ids(CM_FR_CLASSES, 'higher_secondary'),
      levels: ['higher_secondary'], regulator: "Ministère des Enseignements Secondaires (MINESEC)", headTitle: 'Proviseur',
      publicExamIds: ['cmf_probatoire', 'cmf_bac'], gradingScaleId: 'cm_sec_20_fr',
    },
  ],
  exams: [
    { id: 'cmf_cep', name: "Certificat d'Études Primaires", shortName: 'CEP', afterClassId: 'cmf_cm2', body: 'MINEDUB' },
    { id: 'cmf_concours_6e', name: "Concours d'entrée en 6ème", shortName: 'Concours 6e', afterClassId: 'cmf_cm2', body: 'MINESEC' },
    { id: 'cmf_bepc', name: "Brevet d'Études du Premier Cycle", shortName: 'BEPC', afterClassId: 'cmf_3e', body: 'MINESEC' },
    { id: 'cmf_probatoire', name: 'Probatoire', shortName: 'Probatoire', afterClassId: 'cmf_1ere', body: 'Office du Baccalauréat du Cameroun (OBC)' },
    { id: 'cmf_bac', name: 'Baccalauréat', shortName: 'Bac', afterClassId: 'cmf_tle', body: 'Office du Baccalauréat du Cameroun (OBC)' },
  ],
  gradingScales: [CAMEROON_SECONDARY_FR, CAMEROON_PRIMARY],
  subtypeLabels: { government: 'Public', aided: 'Privé confessionnel', private: 'Privé laïc' },
};

/* ------------------------------------------------------------------ */
/* Nigeria                                                             */
/* ------------------------------------------------------------------ */

const NG_CLASSES: CountryClassDef[] = [
  { id: 'ng_nur1', name: 'Nursery 1', short: 'N1', level: 'pre_primary', order: -1 },
  { id: 'ng_nur2', name: 'Nursery 2', short: 'N2', level: 'pre_primary', order: 0 },
  ...range('ng_p', 'Primary', 'P', 1, 6, 'primary', 1),
  ...range('ng_jss', 'JSS', 'JSS', 1, 3, 'secondary', 7),
  ...range('ng_ss', 'SS', 'SS', 1, 3, 'higher_secondary', 10),
];

const NG: CountryProfile = {
  id: 'NG',
  countryCode: 'NG',
  countryName: 'Nigeria',
  systemName: '6-3-3-4 system',
  flag: '🇳🇬',
  reportLanguage: 'en',
  currency: { code: 'NGN', symbol: '₦', name: 'Nigerian naira', locale: 'en-NG', decimals: 2 },
  phone: { dialCode: '+234', placeholder: '080X XXX XXXX', localDigits: 11 },
  timezone: 'Africa/Lagos',
  adminLevels: { level1: 'State', level2: 'Local Government Area (LGA)', level3: 'Ward', locality: 'Town / Community' },
  regions: [
    'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta',
    'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT (Abuja)', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina',
    'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers',
    'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
  ],
  identity: {
    schoolRegistration: 'School Registration No. / EMIS Code',
    schoolRegistrationPlaceholder: 'e.g. state approval number',
    examCentre: 'WAEC / NECO Centre No.',
    studentNationalId: 'National Identification Number (NIN)',
    birthCertificate: 'Birth Certificate No.',
    parentNationalId: 'National Identification Number (NIN)',
    teacherRegistration: 'TRCN Registration No.',
  },
  ministries: {
    basic: 'State Universal Basic Education Board (SUBEB)',
    secondary: 'State Ministry of Education',
    curriculum: 'Nigerian Educational Research and Development Council (NERDC)',
  },
  termNames: ['First Term', 'Second Term', 'Third Term'],
  classes: NG_CLASSES,
  institutionTypes: [
    {
      type: 'primary', label: 'Nursery & Primary', shortDesc: 'Primary 1 – Primary 6',
      description: 'Nursery & Primary School (Primary 1 – 6)', classIds: ids(NG_CLASSES, 'primary'),
      optionalClassIds: ids(NG_CLASSES, 'pre_primary'), levels: ['pre_primary', 'primary'],
      regulator: 'State Universal Basic Education Board (SUBEB)', headTitle: 'Head Teacher',
      publicExamIds: ['ng_common_entrance'], gradingScaleId: 'waec_ng',
    },
    {
      type: 'secondary', label: 'Junior Secondary School', shortDesc: 'JSS 1 – JSS 3 (BECE)',
      description: 'Junior Secondary School (JSS 1 – 3)', classIds: ids(NG_CLASSES, 'secondary'),
      levels: ['secondary'], regulator: 'State Universal Basic Education Board (SUBEB)', headTitle: 'Principal',
      publicExamIds: ['ng_bece'], gradingScaleId: 'waec_ng',
    },
    {
      type: 'school_and_college', label: 'Secondary School (JSS & SS)', shortDesc: 'JSS 1 – SS 3 (BECE, WASSCE / NECO)',
      description: 'Secondary School (JSS 1 – SS 3)', classIds: [...ids(NG_CLASSES, 'secondary'), ...ids(NG_CLASSES, 'higher_secondary')],
      levels: ['secondary', 'higher_secondary'], regulator: 'State Ministry of Education', headTitle: 'Principal',
      publicExamIds: ['ng_bece', 'ng_wassce', 'ng_neco'], gradingScaleId: 'waec_ng',
    },
    {
      type: 'college', label: 'Senior Secondary School', shortDesc: 'SS 1 – SS 3 (WASSCE / NECO)',
      description: 'Senior Secondary School (SS 1 – 3)', classIds: ids(NG_CLASSES, 'higher_secondary'),
      levels: ['higher_secondary'], regulator: 'State Ministry of Education', headTitle: 'Principal',
      publicExamIds: ['ng_wassce', 'ng_neco'], gradingScaleId: 'waec_ng',
    },
  ],
  exams: [
    { id: 'ng_common_entrance', name: 'National Common Entrance Examination', shortName: 'Common Entrance', afterClassId: 'ng_p6', body: 'NECO' },
    { id: 'ng_bece', name: 'Basic Education Certificate Examination', shortName: 'BECE', afterClassId: 'ng_jss3', body: 'NECO / State Examination Board' },
    { id: 'ng_wassce', name: 'West African Senior School Certificate Examination', shortName: 'WASSCE', afterClassId: 'ng_ss3', body: 'WAEC' },
    { id: 'ng_neco', name: 'Senior School Certificate Examination', shortName: 'NECO SSCE', afterClassId: 'ng_ss3', body: 'NECO' },
  ],
  gradingScales: [WAEC_NIGERIA],
  assessmentSplit: { continuous: 40, exam: 60 },
  mobileMoney: ['OPay', 'PalmPay', 'Moniepoint', 'MTN MoMo PSB', 'Airtel SmartCash'],
  banks: [
    'Access Bank', 'Zenith Bank', 'Guaranty Trust Bank (GTBank)', 'First Bank of Nigeria', 'United Bank for Africa (UBA)',
    'Fidelity Bank', 'Locality Bank', 'Sterling Bank', 'Stanbic IBTC Bank', 'Ecobank Nigeria', 'Wema Bank', 'Polaris Bank',
  ],
  religions: ['Christianity', 'Islam', 'Traditional', 'Other', 'None'],
  subtypeLabels: { government: 'Public (Government)', aided: 'Mission / Faith-based', private: 'Private' },
  academicYear: { startMonth: 9, endMonth: 7, label: 'September – July' },
};

/* ------------------------------------------------------------------ */
/* Ghana                                                               */
/* ------------------------------------------------------------------ */

const GH_CLASSES: CountryClassDef[] = [
  { id: 'gh_kg1', name: 'KG 1', short: 'KG1', level: 'pre_primary', order: -1 },
  { id: 'gh_kg2', name: 'KG 2', short: 'KG2', level: 'pre_primary', order: 0 },
  ...range('gh_b', 'Basic', 'B', 1, 6, 'primary', 1),
  ...range('gh_jhs', 'JHS', 'JHS', 1, 3, 'secondary', 7),
  ...range('gh_shs', 'SHS', 'SHS', 1, 3, 'higher_secondary', 10),
];

const GH: CountryProfile = {
  id: 'GH',
  countryCode: 'GH',
  countryName: 'Ghana',
  systemName: 'KG – Basic – JHS – SHS',
  flag: '🇬🇭',
  reportLanguage: 'en',
  currency: { code: 'GHS', symbol: 'GH₵', name: 'Ghanaian cedi', locale: 'en-GH', decimals: 2 },
  phone: { dialCode: '+233', placeholder: '02X XXX XXXX', localDigits: 10 },
  timezone: 'Africa/Accra',
  adminLevels: { level1: 'Region', level2: 'District', level3: 'Circuit', locality: 'Town / Community' },
  regions: [
    'Ahafo', 'Ashanti', 'Bono', 'Bono East', 'Central', 'Eastern', 'Greater Accra', 'North East', 'Northern',
    'Oti', 'Savannah', 'Upper East', 'Upper West', 'Volta', 'Western', 'Western North',
  ],
  identity: {
    schoolRegistration: 'EMIS Code',
    schoolRegistrationPlaceholder: 'e.g. GES EMIS code',
    examCentre: 'WAEC Centre No.',
    studentNationalId: 'Ghana Card No.',
    birthCertificate: 'Birth Certificate No.',
    parentNationalId: 'Ghana Card No.',
    teacherRegistration: 'NTC Licence No.',
  },
  ministries: {
    basic: 'Ghana Education Service (GES)',
    secondary: 'Ghana Education Service (GES)',
    curriculum: 'National Council for Curriculum and Assessment (NaCCA)',
  },
  termNames: ['Term 1', 'Term 2', 'Term 3'],
  classes: GH_CLASSES,
  institutionTypes: [
    {
      type: 'primary', label: 'KG & Primary', shortDesc: 'KG 1 – Basic 6',
      description: 'Kindergarten & Primary School (Basic 1 – 6)', classIds: ids(GH_CLASSES, 'primary'),
      optionalClassIds: ids(GH_CLASSES, 'pre_primary'), levels: ['pre_primary', 'primary'],
      regulator: 'Ghana Education Service (GES)', headTitle: 'Head Teacher',
      publicExamIds: [], gradingScaleId: 'waec_gh',
    },
    {
      type: 'secondary', label: 'Junior High School', shortDesc: 'JHS 1 – JHS 3 (BECE)',
      description: 'Junior High School (JHS 1 – 3)', classIds: ids(GH_CLASSES, 'secondary'),
      levels: ['secondary'], regulator: 'Ghana Education Service (GES)', headTitle: 'Head Teacher',
      publicExamIds: ['gh_bece'], gradingScaleId: 'waec_gh',
    },
    {
      type: 'school_and_college', label: 'JHS & SHS', shortDesc: 'JHS 1 – SHS 3 (BECE, WASSCE)',
      description: 'Junior & Senior High School (JHS 1 – SHS 3)', classIds: [...ids(GH_CLASSES, 'secondary'), ...ids(GH_CLASSES, 'higher_secondary')],
      levels: ['secondary', 'higher_secondary'], regulator: 'Ghana Education Service (GES)', headTitle: 'Headmaster / Headmistress',
      publicExamIds: ['gh_bece', 'gh_wassce'], gradingScaleId: 'waec_gh',
    },
    {
      type: 'college', label: 'Senior High School', shortDesc: 'SHS 1 – SHS 3 (WASSCE)',
      description: 'Senior High School (SHS 1 – 3)', classIds: ids(GH_CLASSES, 'higher_secondary'),
      levels: ['higher_secondary'], regulator: 'Ghana Education Service (GES)', headTitle: 'Headmaster / Headmistress',
      publicExamIds: ['gh_wassce'], gradingScaleId: 'waec_gh',
    },
  ],
  exams: [
    { id: 'gh_bece', name: 'Basic Education Certificate Examination', shortName: 'BECE', afterClassId: 'gh_jhs3', body: 'WAEC' },
    { id: 'gh_wassce', name: 'West African Senior School Certificate Examination', shortName: 'WASSCE', afterClassId: 'gh_shs3', body: 'WAEC' },
  ],
  gradingScales: [WAEC_GHANA],
  assessmentSplit: { continuous: 30, exam: 70 },
  mobileMoney: ['MTN MoMo', 'Telecel Cash', 'AT Money'],
  banks: [
    'GCB Bank', 'Ecobank Ghana', 'Stanbic Bank Ghana', 'Absa Bank Ghana', 'Fidelity Bank Ghana', 'CalBank',
    'Standard Chartered Ghana', 'Zenith Bank Ghana', 'Agricultural Development Bank (ADB)', 'Republic Bank Ghana',
  ],
  religions: ['Christianity', 'Islam', 'Traditional', 'Other', 'None'],
  subtypeLabels: { government: 'Public (Government)', aided: 'Mission / Faith-based', private: 'Private' },
  academicYear: { startMonth: 9, endMonth: 7, label: 'September – July' },
};

/* ------------------------------------------------------------------ */
/* Kenya                                                               */
/* ------------------------------------------------------------------ */

const KE_CLASSES: CountryClassDef[] = [
  { id: 'ke_pp1', name: 'PP1', short: 'PP1', level: 'pre_primary', order: -1 },
  { id: 'ke_pp2', name: 'PP2', short: 'PP2', level: 'pre_primary', order: 0 },
  ...range('ke_g', 'Grade', 'G', 1, 6, 'primary', 1),
  ...range('ke_g', 'Grade', 'G', 7, 9, 'secondary', 7),
  ...range('ke_g', 'Grade', 'G', 10, 12, 'higher_secondary', 10),
];

const KE: CountryProfile = {
  id: 'KE',
  countryCode: 'KE',
  countryName: 'Kenya',
  systemName: 'Competency-Based Education (2-6-3-3)',
  flag: '🇰🇪',
  reportLanguage: 'en',
  currency: { code: 'KES', symbol: 'KSh', name: 'Kenyan shilling', locale: 'en-KE', decimals: 2 },
  phone: { dialCode: '+254', placeholder: '07XX XXX XXX', localDigits: 10 },
  timezone: 'Africa/Nairobi',
  adminLevels: { level1: 'County', level2: 'Sub-county', level3: 'Ward', locality: 'Town / Village' },
  regions: [
    'Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu', 'Garissa', 'Homa Bay', 'Isiolo', 'Kajiado',
    'Kakamega', 'Kericho', 'Kiambu', 'Kilifi', 'Kirinyaga', 'Kisii', 'Kisumu', 'Kitui', 'Kwale', 'Laikipia', 'Lamu',
    'Machakos', 'Makueni', 'Mandera', 'Marsabit', 'Meru', 'Migori', 'Mombasa', "Murang'a", 'Nairobi', 'Nakuru',
    'Nandi', 'Narok', 'Nyamira', 'Nyandarua', 'Nyeri', 'Samburu', 'Siaya', 'Taita-Taveta', 'Tana River',
    'Tharaka-Nithi', 'Trans-Nzoia', 'Turkana', 'Uasin Gishu', 'Vihiga', 'Wajir', 'West Pokot',
  ],
  identity: {
    schoolRegistration: 'KNEC Code / School UIC',
    schoolRegistrationPlaceholder: 'e.g. KNEC school code',
    examCentre: 'KNEC Centre Code',
    studentNationalId: 'Assessment No. / UPI',
    birthCertificate: 'Birth Certificate No.',
    parentNationalId: 'National ID No.',
    teacherRegistration: 'TSC No.',
  },
  ministries: {
    basic: 'Ministry of Education',
    secondary: 'Ministry of Education',
    curriculum: 'Kenya Institute of Curriculum Development (KICD)',
  },
  termNames: ['Term 1', 'Term 2', 'Term 3'],
  classes: KE_CLASSES,
  institutionTypes: [
    {
      type: 'primary', label: 'Pre-primary & Primary', shortDesc: 'PP1 – Grade 6 (KPSEA)',
      description: 'Primary School (Grade 1 – 6)', classIds: ids(KE_CLASSES, 'primary'),
      optionalClassIds: ids(KE_CLASSES, 'pre_primary'), levels: ['pre_primary', 'primary'],
      regulator: 'Ministry of Education', headTitle: 'Head Teacher',
      publicExamIds: ['ke_kpsea'], gradingScaleId: 'ke_cbe_8',
    },
    {
      type: 'secondary', label: 'Junior School', shortDesc: 'Grade 7 – Grade 9 (KJSEA)',
      description: 'Junior School (Grade 7 – 9)', classIds: ids(KE_CLASSES, 'secondary'),
      levels: ['secondary'], regulator: 'Ministry of Education', headTitle: 'Head Teacher',
      publicExamIds: ['ke_kjsea'], gradingScaleId: 'ke_cbe_8',
    },
    {
      type: 'school_and_college', label: 'Comprehensive School', shortDesc: 'Grade 7 – Grade 12',
      description: 'Junior & Senior School (Grade 7 – 12)', classIds: [...ids(KE_CLASSES, 'secondary'), ...ids(KE_CLASSES, 'higher_secondary')],
      levels: ['secondary', 'higher_secondary'], regulator: 'Ministry of Education', headTitle: 'Principal',
      publicExamIds: ['ke_kjsea'], gradingScaleId: 'ke_cbe_8',
    },
    {
      type: 'college', label: 'Senior School', shortDesc: 'Grade 10 – Grade 12 (pathways)',
      description: 'Senior School (Grade 10 – 12)', classIds: ids(KE_CLASSES, 'higher_secondary'),
      levels: ['higher_secondary'], regulator: 'Ministry of Education', headTitle: 'Principal',
      publicExamIds: [], gradingScaleId: 'ke_cbe_8',
    },
  ],
  exams: [
    { id: 'ke_kpsea', name: 'Kenya Primary School Education Assessment', shortName: 'KPSEA', afterClassId: 'ke_g6', body: 'KNEC' },
    { id: 'ke_kjsea', name: 'Kenya Junior School Education Assessment', shortName: 'KJSEA', afterClassId: 'ke_g9', body: 'KNEC' },
  ],
  gradingScales: [KENYA_CBE],
  assessmentSplit: { continuous: 40, exam: 60 },
  mobileMoney: ['M-Pesa', 'Airtel Money', 'T-Kash'],
  banks: [
    'KCB Bank', 'Equity Bank', 'Co-operative Bank of Kenya', 'NCBA Bank', 'Absa Bank Kenya', 'Stanbic Bank Kenya',
    'Standard Chartered Kenya', 'Diamond Trust Bank (DTB)', 'I&M Bank', 'Family Bank',
  ],
  religions: ['Christianity', 'Islam', 'Hinduism', 'Traditional', 'Other', 'None'],
  subtypeLabels: { government: 'Public', aided: 'Faith-based (Sponsored)', private: 'Private' },
  academicYear: { startMonth: 1, endMonth: 11, label: 'January – November' },
};

/* ------------------------------------------------------------------ */
/* Registry & active-profile helpers                                   */
/* ------------------------------------------------------------------ */

export const COUNTRY_PROFILES: Record<CountryProfileId, CountryProfile> = { CM_EN, CM_FR, NG, GH, KE };

export const COUNTRY_PROFILE_LIST: CountryProfile[] = [CM_EN, CM_FR, NG, GH, KE];

export function isCountryProfileId(value: unknown): value is CountryProfileId {
  return typeof value === 'string' && value in COUNTRY_PROFILES;
}

let activeCountryProfileId: CountryProfileId = DEFAULT_COUNTRY_PROFILE_ID;
const listeners = new Set<(id: CountryProfileId) => void>();

try {
  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('ewebcity_country_profile') : null;
  if (isCountryProfileId(saved)) activeCountryProfileId = saved;
} catch {
  /* storage unavailable */
}

export function getActiveCountryProfileId(): CountryProfileId {
  return activeCountryProfileId;
}

export function getActiveCountryProfile(): CountryProfile {
  return COUNTRY_PROFILES[activeCountryProfileId];
}

export function getCountryProfile(id?: string | null): CountryProfile {
  return isCountryProfileId(id) ? COUNTRY_PROFILES[id] : getActiveCountryProfile();
}

export function setActiveCountryProfileId(id?: string | null): void {
  if (!isCountryProfileId(id) || id === activeCountryProfileId) return;
  activeCountryProfileId = id;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem('ewebcity_country_profile', id);
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((fn) => fn(id));
}

export function subscribeCountryProfile(fn: (id: CountryProfileId) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getGradingScale(scaleId?: string, profile: CountryProfile = getActiveCountryProfile()): CountryGradingScale {
  return profile.gradingScales.find((s) => s.id === scaleId) || profile.gradingScales[0];
}

export function getClassDef(classId: string, profile: CountryProfile = getActiveCountryProfile()): CountryClassDef | undefined {
  return profile.classes.find((c) => c.id === classId);
}

export function formatCurrency(amount: number, profile: CountryProfile = getActiveCountryProfile()): string {
  const { symbol, decimals, locale } = profile.currency;
  const value = Number.isFinite(amount) ? amount : 0;
  let num: string;
  try {
    num = value.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  } catch {
    num = value.toFixed(decimals);
  }
  return profile.currency.code === 'XAF' ? `${num} ${symbol}` : `${symbol}${num}`;
}

/** Normalises a local phone number to international format for WhatsApp / tel: links */
export function toInternationalPhone(raw: string, profile: CountryProfile = getActiveCountryProfile()): string {
  const digits = String(raw || '').replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) return digits;
  const dial = profile.phone.dialCode.replace('+', '');
  if (digits.startsWith(dial)) return `+${digits}`;
  return `+${dial}${digits.replace(/^0/, '')}`;
}

/* ------------------------------------------------------------------ */
/* Civil / HR labels                                                   */
/* ------------------------------------------------------------------ */

const CIVIL_LABELS: Record<CountryProfile['countryCode'], {
  nationality: string;
  stateName: string;
  stateMotto: string;
  govtPaid: string;
  schoolPaid: string;
  govtPayrollNo: string;
}> = {
  CM: {
    nationality: 'Cameroonian',
    stateName: 'Republic of Cameroon',
    stateMotto: 'Peace – Work – Fatherland',
    govtPaid: 'Government-paid (civil servant / contract)',
    schoolPaid: 'School-paid (PTA / proprietor)',
    govtPayrollNo: 'Matricule',
  },
  NG: {
    nationality: 'Nigerian',
    stateName: 'Federal Republic of Nigeria',
    stateMotto: 'Unity and Faith, Peace and Progress',
    govtPaid: 'Government-paid (state / federal)',
    schoolPaid: 'School-paid (PTA / proprietor)',
    govtPayrollNo: 'Staff File / IPPIS No.',
  },
  GH: {
    nationality: 'Ghanaian',
    stateName: 'Republic of Ghana',
    stateMotto: 'Freedom and Justice',
    govtPaid: 'Government-paid (GES)',
    schoolPaid: 'School-paid (PTA / proprietor)',
    govtPayrollNo: 'GES Staff ID',
  },
  KE: {
    nationality: 'Kenyan',
    stateName: 'Republic of Kenya',
    stateMotto: 'Harambee',
    govtPaid: 'Government-paid (TSC)',
    schoolPaid: 'School-paid (BOM / proprietor)',
    govtPayrollNo: 'TSC Number',
  },
};

export function getCivilLabels(profile: CountryProfile = getActiveCountryProfile()) {
  return CIVIL_LABELS[profile.countryCode];
}

/** Label for the staff employment type value stored on staff records. */
export function getEmploymentTypeLabel(type?: string, profile: CountryProfile = getActiveCountryProfile()): string {
  const c = CIVIL_LABELS[profile.countryCode];
  switch (type) {
    case 'mpo': return c.govtPaid;
    case 'non_mpo': return c.schoolPaid;
    case 'contractual': return 'Contract';
    case 'part_time': return 'Part-time';
    case 'revenue': return 'Volunteer / other';
    default: return c.schoolPaid;
  }
}

export const EMPLOYMENT_TYPE_VALUES = ['mpo', 'non_mpo', 'contractual', 'part_time', 'revenue'] as const;
