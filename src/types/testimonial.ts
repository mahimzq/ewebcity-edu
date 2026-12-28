import { getActiveCountryProfile } from '../constants/countryProfiles';
import { Institution, Student, TestimonialSettings, IssuedTestimonial, ExamResult } from './index';

export interface TestimonialExam {
  id: string;
  institutionId?: string;
  examType: string; // e.g. 'GCE O Level', 'BEPC', 'WASSCE', 'KJSEA'

  examTypeId: string;
  year: string;
  session?: string; // e.g. '2026'

  board: string; // examination body, e.g. 'Cameroon GCE Board', 'WAEC'

  boardBn?: string;
  displayName: string;
  displayNameBn: string;
  examCenter?: string;
  examCenterBn?: string;
  gradingScale?: string;

  status?: 'active' | 'archived';
  isFixture?: boolean; // clearly marks demo/fixture records
  createdAt?: string;
  updatedAt?: string;
}

export interface TestimonialRosterItem {
  id: string; // ExamResult id
  studentId: string; // Display student code (e.g. STU-1001)
  studentDbId: string; // Internal immutable database ID (Student.id)
  examId?: string;
  examName: string;
  examNameBn?: string;
  passingYear: string;
  session: string;
  sessionBn?: string;
  group: string;
  groupBn?: string;
  boardRollNo: string;
  boardRollNoBn?: string;
  registrationNo: string;
  registrationNoBn?: string;
  gpa: string;
  gpaBn?: string;
  letterGrade?: string;
  board: string;
  boardBn?: string;
  examCenter?: string;
  examCenterBn?: string;

  // Canonical student identity
  name: string;
  nameBn?: string;
  fatherName: string;
  fatherNameBn?: string;
  motherName: string;
  motherNameBn?: string;
  dateOfBirth: string;
  gender?: string;

  // Canonical address
  village: string;
  villageBn?: string;
  postOffice: string;
  postOfficeBn?: string;
  locality?: string;
  localityBn?: string;
  subdivision: string;
  subdivisionBn?: string;
  district: string;
  districtBn?: string;

  // Statuses & Issuance Linkage
  isIssued?: boolean;
  issuedId?: string;
  issuedSerialNo?: string;
  issuedDate?: string;
  verificationToken?: string;
  issuanceStatus?: 'issued' | 'revoked' | 'reissued';
  distributionStatus?: 'pending' | 'distributed' | 'returned';

  // Official Readiness Gate
  isReady?: boolean;
  missingOfficialFields?: string[];
  activeMissing?: string[];
  missingFieldsBn?: string[];
  missingFieldsEn?: string[];
  isCompleteBn?: boolean;
  isCompleteEn?: boolean;
}

export interface TestimonialReadinessResult {
  isReady: boolean;
  missingFields: string[];
  missingFieldLabelsBn: string[];
  missingFieldLabelsEn: string[];
}

export interface DistributionRegisterEntry {
  id: string;
  examId: string;
  examName: string;
  studentId: string;
  studentDbId?: string;
  studentName: string;
  studentNameBn?: string;
  boardRollNo: string;
  registrationNo: string;
  serialNo: string;
  issueDate: string;
  language: 'bn' | 'en';
  issuanceStatus: 'issued' | 'revoked' | 'reissued';
  distributionStatus: 'pending' | 'distributed' | 'returned';
  distributedAt?: string;
  receivedBy?: string;
  receiverRelation?: string;
  distributedBy?: string;
  remarks?: string;
  verificationToken: string;
  snapshot?: Record<string, any>;
  history?: Array<{
    action: string;
    timestamp: string;
    actor?: string;
    details?: string;
  }>;
}

/**
 * Examination bodies for the active country (live: reflects the selected
 * country profile each time it is read).
 */
const liveList = <T,>(build: () => T[]): T[] =>
  new Proxy([] as T[], {
    get(_t, prop) {
      const arr = build() as any;
      const v = arr[prop];
      return typeof v === 'function' ? v.bind(arr) : v;
    },
    has(_t, prop) { return prop in (build() as any); },
    ownKeys() { return Reflect.ownKeys(build() as any); },
    getOwnPropertyDescriptor(_t, prop) { return Object.getOwnPropertyDescriptor(build() as any, prop); },
  });

export const EXAM_BODY_OPTIONS = liveList(() => {
  const seen = new Set<string>();
  return getActiveCountryProfile().exams
    .map(e => e.body)
    .filter(b => (seen.has(b) ? false : (seen.add(b), true)))
    .map(b => ({ id: b.toLowerCase().replace(/[^a-z0-9]+/g, '_'), nameEn: b, nameBn: b }));
});
/** @deprecated use EXAM_BODY_OPTIONS */
export const BANGLADESH_EDUCATION_BOARDS = EXAM_BODY_OPTIONS;

export const DEFAULT_EXAM_TYPES = liveList(() => [
  ...getActiveCountryProfile().exams.map(e => ({ id: e.id, name: e.shortName, nameBn: e.name, fullName: e.name, body: e.body })),
  { id: 'school_leaving', name: 'School Leaving', nameBn: 'End of school', fullName: 'End of course (no public examination)', body: '' },
]);

export const DEFAULT_BOARD_TESTIMONIAL_SETTINGS: Partial<TestimonialSettings> = {
  format: 'board_standard',

  layoutFormat: 'board_standard',

  language: 'en',

  paperSize: 'a4',

  paperOrientation: 'landscape',

  borderStyle: 'classic_navy',

  showWatermark: true,
  watermarkType: 'logo',

  watermarkOpacity: 0.07,
  logoSize: 64,
  pageMargin: 0.35,
  frameInnerPadding: 0.28,
  bodyLineHeight: 2.2,
  bodyFontSize: 15,
  instNameFontSize: 28,
  instNameColor: '#15803d',

  showLogo: true,
  showQrCode: true,
  showSignatures: true,
  includeSignature: true,
};
