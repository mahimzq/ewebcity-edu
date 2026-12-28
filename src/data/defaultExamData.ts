import { ExamTerm, SubjectItem, GradingRule, ExamRoutineItem, AdmitCardSettings, MarksheetStudioSettings } from '../types';
import { defaultCurriculumMappings } from './defaultCurriculumData';
import { getActiveCountryProfile, getGradingScale } from '../constants/countryProfiles';

function yearNow(): string {
  return String(new Date().getFullYear());
}

/** Terms of the active country's academic year (Cameroon also uses 2 sequences per term) */
export function getCountryExamTerms(): ExamTerm[] {
  const country = getActiveCountryProfile();
  const year = yearNow();
  const terms: ExamTerm[] = [];
  country.termNames.forEach((termName, idx) => {
    const n = idx + 1;
    if (country.sequencesPerTerm) {
      for (let k = 1; k <= country.sequencesPerTerm; k++) {
        const seq = idx * country.sequencesPerTerm + k;
        const name = country.reportLanguage === 'fr' ? `Séquence ${seq}` : `Sequence ${seq}`;
        terms.push({
          id: `term_${n}_seq_${seq}`,
          name: `${name} — ${termName}`,
          nameBn: `${name} — ${termName}`,
          year,
          termCode: `SEQ-${seq}`,
          status: 'upcoming',
          isDefault: seq === 1,
          description: `${name} evaluation (${termName}).`,
        });
      }
    } else {
      terms.push({
        id: `term_${n}`,
        name: `${termName} Examination`,
        nameBn: `${termName} Examination`,
        year,
        termCode: `TERM-0${n}`,
        status: 'upcoming',
        isDefault: n === 1,
        description: `End of ${termName.toLowerCase()} examination.`,
      });
    }
  });
  return terms;
}

/** Grading rules from the active country's main grading scale */
export function getCountryGradingRules(scaleId?: string): GradingRule[] {
  const scale = getGradingScale(scaleId);
  return scale.bands.map((b) => ({
    id: `grade_${scale.id}_${b.grade.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    grade: b.grade,
    gpa: b.points,
    minMarks: b.min,
    maxMarks: Math.floor(b.max),
    remarks: b.remark,
    remarksBn: b.remark,
  }));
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

export const defaultExamTerms: ExamTerm[] = liveArray(getCountryExamTerms);

export const defaultGradingRules: GradingRule[] = liveArray(() => getCountryGradingRules());

export const defaultSubjects: SubjectItem[] = liveArray(() => defaultCurriculumMappings.map(m => ({
  id: m.id,
  code: m.subjectCode,
  name: m.name,
  nameBn: m.nameBn,
  classId: m.classId,
  className: m.className,
  groupId: m.groupId,
  fullMarks: m.fullMarks,
  passMarks: m.passMarks,
  cqMarks: m.cqMarks,
  cqPassMarks: m.cqPassMarks,
  mcqMarks: m.mcqMarks,
  mcqPassMarks: m.mcqPassMarks,
  practicalMarks: m.practicalMarks,
  practicalPassMarks: m.practicalPassMarks,
  continuousMarks: m.continuousMarks,
  weeklyPeriods: m.weeklyPeriods,
  subjectType: m.subjectType,
  electiveGroupId: m.electiveGroupId,
  isOptional: m.isOptional || m.subjectType === 'optional_4th',

  isActive: true,
  groupName: m.groupName,
  passLogic: m.passLogic || 'individual_separator',

  cqMcqPassType: m.cqMcqPassType || (m.passLogic === 'individual_separator' ? 'separate' : 'combined'),
  paperPassType: m.paperPassType || ((m.combinedWithSubjectCode || m.combinedWithCode) ? 'combined' : undefined),
  combinedWithSubjectCode: m.combinedWithSubjectCode || m.combinedWithCode,
  combinedWithCode: m.combinedWithCode || m.combinedWithSubjectCode,
  combinedTotalMarks: m.combinedTotalMarks,
  combinedPassMarks: m.combinedPassMarks,
  combinedCqTotal: m.combinedCqTotal,
  combinedCqPass: m.combinedCqPass,
  grossPassNoteBn: m.grossPassNoteBn,
  coefficient: m.coefficient,
  displayOrder: m.displayOrder
})));

export const defaultExamRoutines: ExamRoutineItem[] = [];

export const defaultAdmitCardSettings: AdmitCardSettings = {
  instructions: [
    'Examinees must enter the examination hall at least 30 minutes before the exam begins.',
    'No student will be allowed inside the examination hall without an official Admit Card.',
    'Mobile phones, digital smartwatches, and programmable devices are strictly prohibited.',
    'Any scratching, tampering, or overwriting on this admit card will render it invalid.',
    'Misconduct or violation of examination discipline will lead to immediate cancellation.'

  ],
  instructionsBn: [
    'Examinees must enter the examination hall at least 30 minutes before the exam begins.',
    'No student will be allowed inside the examination hall without an official Admit Card.',
    'Mobile phones, digital smartwatches, and programmable devices are strictly prohibited.',
    'Any scratching, tampering, or overwriting on this admit card will render it invalid.',
    'Misconduct or violation of examination discipline will lead to immediate cancellation.'
  ],
  showPhoto: true,
  showRoutine: true,
  showQrCode: true,
  showLogo: true,
  signatoryTitle: 'Principal / Head Teacher',

  signatoryName: '',

  issueDate: new Date().toISOString().split('T')[0]
};

export const defaultMarksheetSettings: MarksheetStudioSettings = {
  showLogo: true,
  showStudentPhoto: true,
  showGradingScale: true,
  showBehaviorSection: true,
  showPolicyNote: true,
  showSignatures: true,
  showAutoSignature: false,
  showCombinedPaperTotal: false,
  qrPosition: 'behavior_right',

  qrContentMode: 'verify_link',

  qrSizePx: 68,
  fontSizeScale: 'normal',

  rowDensity: 'normal',

  showHighestMarks: true,
  showSubjectCode: true,
  pageMarginMm: 12,
  baseFontSizePx: 11.5,
  headerTitleSizePx: 20,
  rowPaddingY: 5,
  sectionGapPx: 10,
  logoSizePx: 58,
  photoWidthPx: 58,
  signatureGapPx: 28,
  borderStyle: 'emerald',

  customTitleBn: '',

  customTitleEn: ''

};


