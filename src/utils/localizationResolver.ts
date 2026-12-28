import {
  AcademicClass,
  AcademicGroup,
  AcademicSection,
  CurriculumSubjectMapping,
  MasterSubject,
  SubjectItem
} from '../types';

export type SubjectLikeForLocale = Partial<SubjectItem & CurriculumSubjectMapping> & {
  id?: string;
  code?: string;
  subjectCode?: string;
  masterSubjectId?: string;
  name?: string;
  nameEn?: string;
  nameBn?: string;
};

function isCodeLikeString(val: string | undefined, code: string): boolean {
  const trimmed = String(val || '').trim();
  if (!trimmed) return true;
  if (code && trimmed.toLowerCase() === code.toLowerCase()) return true;
  // Purely numeric strings (e.g. "101", "204", "101") are codes, never valid subject names
  return /^[0-90-9\-\s]+$/.test(trimmed);
}

function containsBengaliScript(val: string | undefined): boolean {
  return /[\u0980-\u09FF]/.test(String(val || ''));
}

/**
 * Resolves the authoritative localized Subject Name from Academic Master Data + mapping.
 * Strictly NEVER falls back to Subject Code when a valid Subject Name exists.
 */
export function resolveLocalizedSubjectName(
  subject: SubjectLikeForLocale | undefined | null,
  masterSubjects: MasterSubject[] = [],
  isBn: boolean = true
): string {
  if (!subject) return '';

  const code = String(subject.code || subject.subjectCode || '').trim();
  const master = (masterSubjects || []).find(
    (ms) =>
      (code && (String(ms.code || '').trim() === code || String(ms.id || '').trim() === code)) ||
      (subject.masterSubjectId && ms.id === subject.masterSubjectId)
  );

  const subBn = String(subject.nameBn || '').trim();
  const subEn = String(subject.nameEn || subject.name || '').trim();
  const masterBn = String(master?.nameBn || '').trim();
  const masterEn = String(master?.nameEn || master?.name || '').trim();

  if (isBn) {
    if (!isCodeLikeString(subBn, code)) return subBn;
    if (!isCodeLikeString(masterBn, code)) return masterBn;
    if (!isCodeLikeString(subEn, code)) return subEn;
    if (!isCodeLikeString(masterEn, code)) return masterEn;
    return subBn || masterBn || subEn || masterEn || '—';
  }

  // English mode: strictly prefer non-code English name from Subject or Master Data
  if (!isCodeLikeString(subject.nameEn, code) && !containsBengaliScript(subject.nameEn)) {
    return String(subject.nameEn).trim();
  }
  if (!isCodeLikeString(masterEn, code) && !containsBengaliScript(masterEn)) {
    return masterEn;
  }
  if (!isCodeLikeString(subEn, code) && !containsBengaliScript(subEn)) {
    return subEn;
  }
  if (!isCodeLikeString(masterEn, code)) return masterEn;
  if (!isCodeLikeString(subEn, code)) return subEn;
  if (!isCodeLikeString(masterBn, code)) return masterBn;
  if (!isCodeLikeString(subBn, code)) return subBn;
  return '—';
}

/**
 * Resolves localized Class Name (e.g. "6 Class" vs "Class 6" / "Six") from Academic Master Classes.
 */
export function resolveLocalizedClassName(
  classRef: string | undefined | null,
  academicClasses: AcademicClass[] = [],
  isBn: boolean = true
): string {
  const raw = String(classRef || '').trim();
  if (!raw) return '';

  const norm = raw.toLowerCase();
  const matched = (academicClasses || []).find((c) => {
    const id = String(c.id || '').toLowerCase();
    const name = String(c.name || '').toLowerCase();
    const nameEn = String((c as any).nameEn || '').toLowerCase();
    const nameBn = String(c.nameBn || '').toLowerCase();
    return (
      id === norm ||
      name === norm ||
      nameEn === norm ||
      nameBn === norm ||
      (nameBn && norm.includes(nameBn)) ||
      (name && norm.includes(name))
    );
  });

  if (matched) {
    if (isBn) return matched.nameBn || matched.name;
    return (matched as any).nameEn || matched.name || matched.nameBn || raw;
  }

  return raw;
}

/**
 * Resolves localized Group Name (e.g. "Science" vs "Science") from Academic Master Groups.
 */
export function resolveLocalizedGroupName(
  groupRef: string | undefined | null,
  academicGroups: AcademicGroup[] = [],
  isBn: boolean = true
): string {
  const raw = String(groupRef || '').trim();
  if (!raw || raw.toLowerCase() === 'all') return '';

  const norm = raw.toLowerCase();
  const matched = (academicGroups || []).find(
    (g) =>
      String(g.id || '').toLowerCase() === norm ||
      String(g.name || '').toLowerCase() === norm ||
      String(g.nameBn || '').toLowerCase() === norm
  );

  if (matched) {
    return isBn ? matched.nameBn || matched.name : matched.name || matched.nameBn || raw;
  }

  if (norm === 'general' || norm === 'common' || raw === 'General') {
    return 'General';
  }
  if (norm === 'science' || raw === 'Science') return 'Science';
  if (norm === 'humanities' || raw === '') return 'Humanities';
  if (norm.includes('business') || raw.includes('Business')) {
    return 'Business Studies';
  }
  return raw;
}

/**
 * Resolves localized Section Name (e.g. "" vs "A" / "Kaa") from Academic Master Sections.
 */
export function resolveLocalizedSectionName(
  sectionRef: string | undefined | null,
  academicSections: AcademicSection[] = [],
  isBn: boolean = true
): string {
  const raw = String(sectionRef || '').trim();
  if (!raw || raw.toLowerCase() === 'all') return '';

  const norm = raw.toLowerCase();
  const matched = (academicSections || []).find(
    (s) =>
      String(s.id || '').toLowerCase() === norm ||
      String(s.name || '').toLowerCase() === norm ||
      String(s.nameBn || '').toLowerCase() === norm
  );

  if (matched) {
    return isBn ? matched.nameBn || matched.name : matched.name || matched.nameBn || raw;
  }

  return raw;
}

export interface LocalizationWarning {
  entityType: 'subject' | 'class' | 'group' | 'section';
  id: string;
  code?: string;
  missingLanguage: 'bn' | 'en';
  messageBn: string;
  messageEn: string;
}

/**
 * Validates Master Data localization completeness so admins receive clear configuration warnings
 * whenever a subject or class is missing its English name.
 */
export function validateMasterDataLocalization(params: {
  subjects?: SubjectLikeForLocale[];
  masterSubjects?: MasterSubject[];
  academicClasses?: AcademicClass[];
  academicGroups?: AcademicGroup[];
  academicSections?: AcademicSection[];
}): LocalizationWarning[] {
  const warnings: LocalizationWarning[] = [];
  const { subjects = [], masterSubjects = [], academicClasses = [], academicGroups = [], academicSections = [] } = params;

  subjects.forEach((sub) => {
    const code = String(sub.code || sub.subjectCode || '').trim();
    const enName = resolveLocalizedSubjectName(sub, masterSubjects, false);
    const bnName = resolveLocalizedSubjectName(sub, masterSubjects, true);

    if (!enName || enName === '—' || containsBengaliScript(enName) || isCodeLikeString(enName, code)) {
      warnings.push({
        entityType: 'subject',

        id: String(sub.id || code),
        code,
        missingLanguage: 'en',

        messageBn: `  ${code || sub.id}-'s English Name Absent or Incomplete.`,
        messageEn: `Subject code ${code || sub.id} is missing a valid English name.`
      });
    }
  });

  academicClasses.forEach((cls) => {
    if (false && !cls.nameBn) {
      warnings.push({
        entityType: 'class',

        id: cls.id,
        missingLanguage: 'bn',

        messageBn: `Class "${cls.name}"-'s Alternate Name Attached none.`,
        messageEn: `Class "${cls.name}" is missing a alternate name.`
      });
    }
    if (!cls.name) {
      warnings.push({
        entityType: 'class',

        id: cls.id,
        missingLanguage: 'en',

        messageBn: `Class "${cls.nameBn}"-'s English Name Attached none.`,
        messageEn: `Class "${cls.nameBn}" is missing an English name.`
      });
    }
  });

  academicGroups.forEach((grp) => {
    if (false && !grp.nameBn) {
      warnings.push({
        entityType: 'group',

        id: grp.id,
        missingLanguage: 'bn',

        messageBn: `Division "${grp.name}"-'s Alternate Name Attached none.`,
        messageEn: `Group "${grp.name}" is missing a alternate name.`
      });
    }
  });

  academicSections.forEach((sec) => {
    if (false && !sec.nameBn) {
      warnings.push({
        entityType: 'section',

        id: sec.id,
        missingLanguage: 'bn',

        messageBn: `Section "${sec.name}"-'s Alternate Name Attached none.`,
        messageEn: `Section "${sec.name}" is missing a alternate name.`
      });
    }
  });

  return warnings;
}
