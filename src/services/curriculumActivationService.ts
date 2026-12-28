import {
  AcademicClass,
  AcademicGroup,
  AcademicWingId,
  CurriculumDefinition,
  CurriculumSubjectMapping,
  MasterSubject,
  Student,
  StudentSubjectSelection,
  SubjectCategoryType,
  SubjectItem,
} from '../types';
import { InstitutionProfileDefinition } from '../constants/institutionProfiles';
import { ALL_CURRICULUM_DEFINITIONS, COMPLETE_MASTER_SUBJECT_DIRECTORY } from '../data/curriculumCatalogMaster';
import { deduplicateCurriculumMappings, computeCanonicalCurriculumMappingKey } from '../data/defaultCurriculumData';
import { getCountryCurriculumMappings, getCurriculumIdsForLevels } from '../data/africaCurriculum';
import { getCountryProfile } from '../constants/countryProfiles';
import { findClass, isGroupMatch, linkSubjectIds } from '../utils/academicRelations';
import { resolveEffectiveLevels } from './masterActivationService';

function projectMappingsToSubjects(
  mappings: CurriculumSubjectMapping[],
  classes?: AcademicClass[],
  groups?: AcademicGroup[]
): SubjectItem[] {
  return mappings.map((m) =>
    linkSubjectIds(
      {
        id: m.id,
        code: m.subjectCode,
        name: m.name,
        nameBn: m.nameBn,
        shortName: m.shortName,
        shortNameBn: m.shortNameBn,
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
        paperPassType: m.paperPassType || (m.combinedWithSubjectCode || m.combinedWithCode ? 'combined' : undefined),
        combinedWithSubjectCode: m.combinedWithSubjectCode || m.combinedWithCode,
        combinedWithCode: m.combinedWithCode || m.combinedWithSubjectCode,
        combinedTotalMarks: m.combinedTotalMarks,
        combinedPassMarks: m.combinedPassMarks,
        combinedCqTotal: m.combinedCqTotal,
        combinedCqPass: m.combinedCqPass,
        grossPassNoteBn: m.grossPassNoteBn,
        coefficient: m.coefficient,
      },
      { classes, groups }
    )
  );
}


export type SpecializedHscGroupId = string;

/**
 * Curriculum ids active for an institution profile & its academic wings
 * (one curriculum per education level in the school's country system).
 */
export function resolveActiveCurriculumIdsForProfile(
  profile: InstitutionProfileDefinition,
  wings?: AcademicWingId[]
): string[] {
  const levels = resolveEffectiveLevels(profile, wings);
  const ids = getCurriculumIdsForLevels(levels, profile.countryProfileId);
  if (ids.length === 0) {
    return getCurriculumIdsForLevels(profile.educationLevels, profile.countryProfileId);
  }
  return ids;
}

/**
 * Automatic, idempotent curriculum activation.
 * Existing mappings always win, so marks, pass rules and custom subjects a school
 * has edited are never overwritten; deleted defaults (tombstones) are not re-added.
 */
export function buildAutomaticCurriculumActivation(params: {
  profile: InstitutionProfileDefinition;
  wings?: AcademicWingId[];
  approvedSpecializedGroups?: SpecializedHscGroupId[];
  academicClasses: AcademicClass[];
  academicGroups: AcademicGroup[];
  existingCurriculums: CurriculumDefinition[];
  existingMasterSubjects: MasterSubject[];
  existingMappings: CurriculumSubjectMapping[];
  deletedTombstones?: Set<string>;
}): {
  activeCurriculumIds: string[];
  curriculums: CurriculumDefinition[];
  masterSubjects: MasterSubject[];
  curriculumMappings: CurriculumSubjectMapping[];
  subjects: SubjectItem[];
} {
  const { profile, wings, academicClasses, academicGroups, existingCurriculums, existingMasterSubjects, existingMappings } = params;
  const country = getCountryProfile(profile.countryProfileId);
  const activeCurriculumIds = resolveActiveCurriculumIdsForProfile(profile, wings);
  const primaryDefaultId = activeCurriculumIds[0];

  const currMap = new Map<string, CurriculumDefinition>();
  for (const c of existingCurriculums || []) currMap.set(c.id, c);
  for (const def of ALL_CURRICULUM_DEFINITIONS) {
    if (!currMap.has(def.id)) currMap.set(def.id, def);
  }
  const curriculums = Array.from(currMap.values()).map((c) => ({
    ...c,
    isDefault: c.id === primaryDefaultId,
    isActive: activeCurriculumIds.includes(c.id),
  }));

  const masterMap = new Map<string, MasterSubject>();
  for (const sub of existingMasterSubjects || []) masterMap.set(sub.id, sub);
  for (const verified of COMPLETE_MASTER_SUBJECT_DIRECTORY) {
    if (!masterMap.has(verified.id)) masterMap.set(verified.id, verified);
  }
  const masterSubjects = Array.from(masterMap.values());

  const generated: CurriculumSubjectMapping[] = getCountryCurriculumMappings(country.id, activeCurriculumIds);

  // 4. Bind canonical classId + className from academicClasses & non-destructively merge
  //    (existing mappings ALWAYS win so customized assessment policy & marks distribution are preserved!)
  const bindCanonicalClass = (m: CurriculumSubjectMapping): CurriculumSubjectMapping => {
    if (!academicClasses || academicClasses.length === 0) return m;
    const matched =
      (m.classId ? findClass(m.classId, academicClasses) : undefined) ||
      (m.className ? findClass(m.className, academicClasses) : undefined);
    if (!matched) return m;
    if (m.classId === matched.id && m.className === matched.name) return m;
    return {
      ...m,
      classId: matched.id,
      className: matched.name,
    };
  };

  const normGroup = (g?: string) => {
    const t = (g || '').trim().toLowerCase();
    return !t || t === 'common' || t === 'general' ? 'common' : t;
  };

  const keyOf = (m: CurriculumSubjectMapping) =>
    `${m.curriculumId}::${(m.classId || m.className || '').trim().toLowerCase()}::${normGroup(m.groupName)}::${(m.subjectCode || m.code || '').trim().toLowerCase()}`;

  const existingKeys = new Set<string>();
  const mergedMappings: CurriculumSubjectMapping[] = [];
  const tombstones = params.deletedTombstones || new Set<string>();
  const isTombstoned = (m: CurriculumSubjectMapping): boolean => {
    if (tombstones.size === 0) return false;
    if (m.id && tombstones.has(m.id)) return true;
    const canon = computeCanonicalCurriculumMappingKey(m);
    return Boolean(canon && tombstones.has(canon));
  };

  for (const raw of existingMappings || []) {
    if (isTombstoned(raw)) continue;
    const bound = bindCanonicalClass(raw);
    const k = keyOf(bound);
    if (!existingKeys.has(k)) {
      existingKeys.add(k);
      mergedMappings.push(bound);
    }
  }
  for (const rawGen of generated) {
    const bound = bindCanonicalClass(rawGen);
    if (isTombstoned(bound) || isTombstoned(rawGen)) continue;
    const k = keyOf(bound);
    if (!existingKeys.has(k)) {
      existingKeys.add(k);
      mergedMappings.push(bound);
    }
  }

  const { deduplicated } = deduplicateCurriculumMappings(mergedMappings);

  // 5. Sync active curriculum mappings (isActive !== false) to relational `subjects[]` (Single Source of Truth for Exams/Results/Reports)
  const activeMappings = deduplicated.filter(
    (m) => activeCurriculumIds.includes(m.curriculumId) && m.isActive !== false
  );
  const subjects = projectMappingsToSubjects(activeMappings, academicClasses, academicGroups);

  return {
    activeCurriculumIds,
    curriculums,
    masterSubjects,
    curriculumMappings: deduplicated,
    subjects,
  };
}


/** Religion subject for a student — the supported systems have a single religion subject per class. */
export function resolveStudentReligionSubjectCode(
  _student: Pick<Student, 'religion' | 'subjectSelection'>,
  _classMappings?: CurriculumSubjectMapping[]
): string | undefined {
  return undefined;
}

/**
 * Subject codes a student takes: compulsory common subjects, their stream's subjects,
 * plus any electives they chose.
 */
export function resolveStudentValidationSubjectCodes(params: {
  student: Pick<Student, 'religion' | 'group' | 'groupId' | 'optionalSubjectId' | 'subjectSelection'>;
  classMappings: CurriculumSubjectMapping[];
  nextSelection?: Partial<StudentSubjectSelection>;
  academicGroups?: AcademicGroup[];
  includeInactiveForHistorical?: boolean;
}): { selectedCompulsoryCodes: string[]; selectedCaCodes: string[]; fourthSubjectCode?: string; resolvedReligionCode?: string } {
  const { student, classMappings, nextSelection, academicGroups = [], includeInactiveForHistorical = false } = params;
  const merged: StudentSubjectSelection = { ...(student.subjectSelection || {}), ...(nextSelection || {}) };
  const active = (classMappings || []).filter((m) => (includeInactiveForHistorical ? true : m.isActive !== false));
  const stuGroup = student.group || '';
  const compulsory = active
    .filter((m) => !m.isOptional && m.subjectType !== 'elective' && m.subjectType !== 'optional_4th')
    .filter((m) => {
      if (!m.groupName || m.groupName === 'Common' || m.groupName === 'General') return true;
      return isGroupMatch({ groupName: m.groupName, groupId: m.groupId }, student.groupId || stuGroup, academicGroups);
    })
    .map((m) => String(m.subjectCode || '').trim())
    .filter(Boolean);
  const electives = (merged.electiveSubjectCodes || []).map((c) => String(c || '').trim()).filter(Boolean);
  const optional = (merged.fourthSubjectCode || student.optionalSubjectId || '').trim() || undefined;
  return {
    selectedCompulsoryCodes: Array.from(new Set([...compulsory, ...electives])),
    selectedCaCodes: merged.continuousAssessmentCode ? [String(merged.continuousAssessmentCode).trim()] : [],
    fourthSubjectCode: optional,
    resolvedReligionCode: undefined,
  };
}

/** Basic subject-selection checks: an optional subject may not duplicate a compulsory one. */
export function validateStudentSubjectSelection(params: {
  curriculumId: string;
  className: string;
  groupName?: string;
  selectedCompulsoryCodes: string[];
  selectedCaCodes?: string[];
  fourthSubjectCode?: string;
  approvedSpecializedGroups?: SpecializedHscGroupId[];
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const comp = new Set(params.selectedCompulsoryCodes.map((c) => String(c || '').trim()).filter(Boolean));
  if (params.fourthSubjectCode && comp.has(params.fourthSubjectCode)) {
    errors.push(`Optional subject (${params.fourthSubjectCode}) is already one of the student's compulsory subjects.`);
  }
  return { valid: errors.length === 0, errors };
}

/* --------------------------------------------------------------------- */
/* Continuous-assessment-only subjects                                    */
/* --------------------------------------------------------------------- */

export function isCaSubjectMapping(m: Pick<CurriculumSubjectMapping, 'subjectType' | 'passLogic' | 'category' | 'electiveGroupId'>): boolean {
  return m.subjectType === 'continuous_assessment' || m.passLogic === 'continuous_non_gpa' || m.category === 'continuous_assessment';
}

/** None of the supported systems restrict a class to exactly one CA-only subject. */
export function isClassEligibleForSingleCaSelection(_curriculumId: string, _className: string, _classId?: string): boolean {
  return false;
}

export function getEligibleMasterCaSubjects(_params: {
  curriculumId: string;
  className: string;
  classId?: string;
  masterSubjects: MasterSubject[];
}): MasterSubject[] {
  return [];
}

export interface ClassCaAuditState {
  eligible: boolean;
  status: 'not_applicable' | 'none' | 'single' | 'multiple';
  activeCaMappings: CurriculumSubjectMapping[];
  inactiveCaMappings: CurriculumSubjectMapping[];
}

export function auditClassCaSelectionState(_params: {
  curriculumId: string;
  classId?: string;
  className: string;
  curriculumMappings: CurriculumSubjectMapping[];
  academicClasses: AcademicClass[];
}): ClassCaAuditState {
  return { eligible: false, status: 'not_applicable', activeCaMappings: [], inactiveCaMappings: [] };
}

export interface SingleCaSelectionOutcome {
  applied: boolean;
  requiresConfirmation?: boolean;
  impactedMarkCount?: number;
  impactedStudentCount?: number;
  previousActiveSubjects?: { id: string; code: string; name: string; nameBn: string }[];
  nextMappings?: CurriculumSubjectMapping[];
  activatedMapping?: CurriculumSubjectMapping;
  deactivatedIds?: string[];
}

export function reconcileSingleActiveCaSelection(params: {
  curriculumId: string;
  classId?: string;
  className: string;
  masterSubject: MasterSubject;
  existingMappings: CurriculumSubjectMapping[];
  academicClasses: AcademicClass[];
  examResults?: unknown[];
  examTerms?: unknown[];
  confirmReplacement?: boolean;
}): SingleCaSelectionOutcome {
  return { applied: false, nextMappings: params.existingMappings };
}
