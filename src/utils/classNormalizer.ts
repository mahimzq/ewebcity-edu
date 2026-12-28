import { AcademicClass, AcademicGroup, AcademicSection, AcademicSession, AdmissionYearItem } from '../types';

/**
 * Normalizes and validates class names to prevent duplicate or rogue classes from being created
 * during manual entry, Excel import, or AI parsing.
 */
export function normalizeClassName(
  rawClass: string | undefined | null,
  registeredClasses: AcademicClass[],
  fallbackClass?: string
): string {
  const fallback = fallbackClass || registeredClasses.find(c => c.isDefault)?.name || registeredClasses[0]?.name || 'Class 6';
  if (!rawClass || typeof rawClass !== 'string') return fallback;

  const clean = rawClass.trim();
  if (!clean) return fallback;

  // 1. Direct exact or case-insensitive match against id, code, name, nameBn
  const lower = clean.toLowerCase();
  const exact = registeredClasses.find(
    c =>
      c.id?.toLowerCase() === lower ||
      c.code?.toLowerCase() === lower ||
      c.name.toLowerCase() === lower ||
      (c.nameBn && c.nameBn.trim() === clean)
  );
  if (exact) return exact.name;

  // 2. Numeric / Bengali number / English word match (e.g., "6", "6", "Class 6", "6", "Six", " Class")
  const classPatterns: Array<{ digits: string[]; words: string[]; bnWords: string[] }> = [
    { digits: ['6', '06', '6'], words: ['six', 'class 6', 'class-6', 'class6', 'grade 6', 'cls_six', 'c_6'], bnWords: ['6', ''] },
    { digits: ['7', '07', '7'], words: ['seven', 'class 7', 'class-7', 'class7', 'grade 7', 'cls_seven', 'c_7'], bnWords: ['7', ''] },
    { digits: ['8', '08', '8'], words: ['eight', 'class 8', 'class-8', 'class8', 'grade 8', 'cls_eight', 'c_8', 'jsc'], bnWords: ['8', ''] },
    { digits: ['9', '09', '9'], words: ['nine', 'class 9', 'class-9', 'class9', 'grade 9', 'cls_nine', 'c_9'], bnWords: ['9', ''] },
    { digits: ['10', '10'], words: ['ten', 'class 10', 'class-10', 'class10', 'grade 10', 'cls_ten', 'c_10', 'ssc'], bnWords: ['10', ''] },
    { digits: ['11', '11'], words: ['eleven', 'class 11', 'class-11', 'class11', 'grade 11', 'cls_eleven', 'hsc 1'], bnWords: ['11', ''] },
    { digits: ['12', '12'], words: ['twelve', 'class 12', 'class-12', 'class12', 'grade 12', 'cls_twelve', 'hsc 2'], bnWords: ['12', 'excluded'] },
  ];

  for (const pat of classPatterns) {
    const inputMatchesPattern =
      pat.digits.includes(clean) ||
      pat.words.some(w => lower === w || lower.includes(w)) ||
      pat.bnWords.some(bw => clean.includes(bw));

    if (inputMatchesPattern) {
      const matchedRc = registeredClasses.find(rc => {
        const rcNameLower = rc.name.toLowerCase();
        const rcIdLower = (rc.id || '').toLowerCase();
        const rcCode = (rc.code || '').trim();
        const rcBn = rc.nameBn || '';
        return (
          pat.digits.includes(rcCode) ||
          pat.digits.includes(rc.name.trim()) ||
          pat.words.some(w => rcNameLower === w || rcNameLower.includes(w) || rcIdLower === w) ||
          pat.bnWords.some(bw => rcBn.includes(bw) || rc.name.includes(bw))
        );
      });
      if (matchedRc) return matchedRc.name;
    }
  }

  for (const rc of registeredClasses) {
    if (rc.name.toLowerCase().includes('play') && (lower.includes('play'))) return rc.name;
    if (rc.name.toLowerCase().includes('nursery') && (clean.includes('No') || lower.includes('nursery'))) return rc.name;
    if (rc.name.toLowerCase().includes('kg') && (clean.includes(' to') || lower.includes('kg'))) return rc.name;
  }

  // 3. Fallback to specified registered class to prevent rogue classes
  return fallback;
}

/**
 * Normalizes Group / Department (Division) names against registered groups.
 */
export function normalizeGroupName(
  rawGroup: string | undefined | null,
  registeredGroups: AcademicGroup[],
  fallbackGroup?: string
): string {
  const fallback = fallbackGroup || registeredGroups.find(g => g.isDefault)?.name || registeredGroups[0]?.name || 'applicable ';
  if (!rawGroup || typeof rawGroup !== 'string') return fallback;

  const clean = rawGroup.trim();
  if (!clean || clean === '-' || clean.toLowerCase() === 'na' || clean.toLowerCase() === 'n/a' || clean === 'none') {
    return registeredGroups.find(g => g.name === 'applicable ' || g.name.toLowerCase() === 'general' || g.id === 'grp_none')?.name || fallback;
  }

  // Exact / case-insensitive match against id, code, name, nameBn
  const lower = clean.toLowerCase();
  const exact = registeredGroups.find(
    g =>
      g.id?.toLowerCase() === lower ||
      (g as any).code?.toLowerCase() === lower ||
      g.name.toLowerCase() === lower ||
      (g.nameBn && g.nameBn.trim() === clean)
  );
  if (exact) return exact.name;

  // Semantic matches
  if (lower.includes('science') || clean.includes('Science')) {
    const sci = registeredGroups.find(g => g.name.includes('Science') || g.nameBn?.includes('Science') || g.name.toLowerCase().includes('science'));
    if (sci) return sci.name;
  }
  if (lower.includes('humanities') || lower.includes('arts')) {
    const hum = registeredGroups.find(g => g.name.toLowerCase().includes('humanities'));
    if (hum) return hum.name;
  }
  if (lower.includes('business') || lower.includes('commerce') || clean.includes('or') || clean.includes('Business') || clean.includes('Business')) {
    const bus = registeredGroups.find(g => g.name.includes('Business') || g.name.includes('or') || g.nameBn?.includes('Business') || g.name.toLowerCase().includes('business') || g.name.toLowerCase().includes('commerce'));
    if (bus) return bus.name;
  }
  if (lower.includes('general') || clean.includes('General') || clean.includes('applicable ') || lower.includes('none')) {
    const na = registeredGroups.find(g => g.name.includes('applicable ') || g.name.includes('General') || g.nameBn?.includes('applicable ') || g.name.toLowerCase().includes('none'));
    if (na) return na.name;
  }

  // Strict matching: if not found, use fallback
  return fallback;
}

/**
 * Normalizes Section (Section) names against registered sections.
 */
export function normalizeSectionName(
  rawSection: string | undefined | null,
  registeredSections: AcademicSection[],
  fallbackSection?: string
): string {
  const fallback = fallbackSection || registeredSections.find(s => s.isDefault)?.name || registeredSections[0]?.name || 'applicable ';
  if (!rawSection || typeof rawSection !== 'string') return fallback;

  const clean = rawSection.trim();
  if (!clean || clean === '-' || clean.toLowerCase() === 'na' || clean.toLowerCase() === 'n/a' || clean === 'none') {
    return registeredSections.find(s => s.name === 'applicable ' || s.id === 'sec_none' || s.name.toLowerCase() === 'none')?.name || fallback;
  }

  // Exact / case-insensitive match against id, code, name, nameBn
  const lower = clean.toLowerCase();
  const exact = registeredSections.find(
    s =>
      s.id?.toLowerCase() === lower ||
      (s as any).code?.toLowerCase() === lower ||
      s.name.toLowerCase() === lower ||
      (s.nameBn && s.nameBn.trim() === clean)
  );
  if (exact) return exact.name;

  // Semantic matches (e.g. A -> , B -> , C -> , etc. or direct matches)
  if (lower === 'a' || lower === 'section a' || lower === 'Section ' || clean === '') {
    const s = registeredSections.find(sec => sec.name === '' || sec.nameBn === '' || sec.name.toLowerCase() === 'a');
    if (s) return s.name;
  }
  if (lower === 'b' || lower === 'section b' || lower === 'Section ' || clean === '') {
    const s = registeredSections.find(sec => sec.name === '' || sec.nameBn === '' || sec.name.toLowerCase() === 'b');
    if (s) return s.name;
  }
  if (lower === 'c' || lower === 'section c' || lower === 'Section ' || clean === '') {
    const s = registeredSections.find(sec => sec.name === '' || sec.nameBn === '' || sec.name.toLowerCase() === 'c');
    if (s) return s.name;
  }
  if (lower === 'd' || lower === 'section d' || lower === 'Section ' || clean === '') {
    const s = registeredSections.find(sec => sec.name === '' || sec.nameBn === '' || sec.name.toLowerCase() === 'd');
    if (s) return s.name;
  }

  return fallback;
}

/**
 * Normalizes academic session / year (e.g., "2026", "2025-2026")
 */
export function normalizeSession(
  rawSession: string | undefined | null,
  registeredSessions: AcademicSession[],
  fallbackSession?: string
): string {
  const fallback = fallbackSession || registeredSessions.find(s => s.isDefault)?.name || registeredSessions[0]?.name || new Date().getFullYear().toString();
  if (!rawSession || typeof rawSession !== 'string') return fallback;

  const clean = rawSession.trim();
  if (!clean) return fallback;

  const exact = registeredSessions.find(s => s.name.toLowerCase() === clean.toLowerCase());
  if (exact) return exact.name;

  return fallback;
}

export function normalizeYear(
  rawYear: string | undefined | null,
  registeredYears: AdmissionYearItem[],
  fallbackYear?: string
): string {
  const fallback = fallbackYear || registeredYears.find(y => y.isDefault)?.year || registeredYears[0]?.year || new Date().getFullYear().toString();
  if (!rawYear || typeof rawYear !== 'string') return fallback;

  const clean = rawYear.trim();
  if (!clean) return fallback;

  const exact = registeredYears.find(y => y.year.toLowerCase() === clean.toLowerCase() || y.yearBn === clean);
  if (exact) return exact.year;

  return fallback;
}
