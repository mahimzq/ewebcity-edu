/**
 * Curriculum seed facade.
 *
 * Re-exports the country-aware curriculum data from data/africaCurriculum.ts in the
 * shape the rest of the app expects. Everything is resolved for the school's
 * selected country education system.
 */
import { CurriculumDefinition, CurriculumSubjectMapping, MasterSubject } from '../types';
import { getActiveCountryProfile } from '../constants/countryProfiles';
import {
  getCountryCurriculumDefinitions,
  getCountryCurriculumMappings,
  getCountryMasterSubjects,
} from './africaCurriculum';

/** Lazily-evaluated array that always reflects the active country */
function liveArray<T>(producer: () => T[]): T[] {
  return new Proxy([] as T[], {
    get(_t, prop) {
      const live = producer();
      const value = (live as unknown as Record<string | symbol, unknown>)[prop];
      return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(live) : value;
    },
  });
}

export function getDefaultCurriculumId(): string {
  return getCountryCurriculumDefinitions()[0]?.id || 'curr_cm_en_primary';
}

/** Default curriculum id for the active country (first level the country defines) */
export const defaultCurriculumId: string = getDefaultCurriculumId();

export const defaultCurriculums: CurriculumDefinition[] = liveArray(() => getCountryCurriculumDefinitions());

export const defaultMasterSubjects: MasterSubject[] = liveArray(() => getCountryMasterSubjects());

export const defaultCurriculumMappings: CurriculumSubjectMapping[] = liveArray(() => getCountryCurriculumMappings());

export const DEFAULT_SUBJECT_SHORT_NAMES: Record<string, { shortName: string; shortNameBn: string }> = new Proxy(
  {} as Record<string, { shortName: string; shortNameBn: string }>,
  {
    get(_t, prop) {
      if (typeof prop !== 'string') return undefined;
      const sub = getCountryMasterSubjects().find((m) => m.code === prop);
      return sub ? { shortName: sub.shortName || sub.code, shortNameBn: sub.shortName || sub.code } : undefined;
    },
  }
);

export function getSubjectShortNames(code: string, fallbackName?: string, _fallbackNameBn?: string): { shortName: string; shortNameBn: string } {
  const known = DEFAULT_SUBJECT_SHORT_NAMES[code];
  if (known) return known;
  const short = fallbackName?.substring(0, 6).toUpperCase() || code;
  return { shortName: short, shortNameBn: short };
}

export function computeCanonicalCurriculumMappingKey(m: Partial<CurriculumSubjectMapping>): string {
  const curr = String(m.curriculumId || getDefaultCurriculumId()).trim();
  const cls = String(m.classId || m.className || '').toLowerCase().trim();
  const grp = String(m.groupName || m.groupId || 'common').toLowerCase().trim();
  const grpKey = !grp || grp === 'common' || grp === 'general' || grp === 'grp_general' ? 'common' : grp.replace(/^grp_/, '').replace(/[^a-z0-9]+/g, '_');
  const code = String(m.subjectCode || m.code || '').trim();
  return `${curr}::${cls}::${grpKey}::${code}`;
}

export function deduplicateCurriculumMappings(
  mappings: CurriculumSubjectMapping[]
): { deduplicated: CurriculumSubjectMapping[]; removedCount: number } {
  const byKey = new Map<string, CurriculumSubjectMapping>();
  let removedCount = 0;
  for (const item of mappings || []) {
    if (!item || !item.subjectCode) continue;
    const key = computeCanonicalCurriculumMappingKey(item);
    if (byKey.has(key)) removedCount += 1;
    byKey.set(key, item); // later (user-edited) entries win
  }
  return { deduplicated: Array.from(byKey.values()), removedCount };
}

/**
 * Seeds the active country's curriculum on first run and fills in missing master
 * subjects later, without touching marks or settings a school has customised.
 */
export function ensureCurriculumSeed(
  existingMappings: CurriculumSubjectMapping[] | undefined,
  existingMasterSubjects: MasterSubject[] | undefined,
  deletedTombstones?: Set<string>
): { curriculumMappings: CurriculumSubjectMapping[]; masterSubjects: MasterSubject[]; didUpgrade: boolean } {
  let didUpgrade = false;
  const tombstones = deletedTombstones || new Set<string>();
  const isTombstoned = (m: CurriculumSubjectMapping) =>
    tombstones.size > 0 && ((m.id && tombstones.has(m.id)) || tombstones.has(computeCanonicalCurriculumMappingKey(m)));

  const countryPrefix = `curr_${getActiveCountryProfile().id.toLowerCase()}_`;
  const masterMap = new Map<string, MasterSubject>();
  (existingMasterSubjects || []).forEach((ms) => masterMap.set(ms.id, ms));
  for (const def of getCountryMasterSubjects()) {
    if (!masterMap.has(def.id)) {
      masterMap.set(def.id, def);
      didUpgrade = true;
    }
  }
  const masterSubjects = Array.from(masterMap.values());

  const alive = (existingMappings || []).filter((m) => !isTombstoned(m));
  const hasCountrySeed = alive.some((m) => String(m.curriculumId || '').startsWith(countryPrefix));
  if (alive.length !== (existingMappings || []).length) didUpgrade = true;

  let mappings = alive;
  if (!hasCountrySeed) {
    mappings = [...alive, ...getCountryCurriculumMappings().filter((m) => !isTombstoned(m))];
    didUpgrade = true;
  }
  const { deduplicated, removedCount } = deduplicateCurriculumMappings(mappings);
  if (removedCount > 0) didUpgrade = true;
  return { curriculumMappings: deduplicated, masterSubjects, didUpgrade };
}

/** @deprecated kept for older callers — use ensureCurriculumSeed */
export const ensureNctb2025CurriculumSeed = ensureCurriculumSeed;
