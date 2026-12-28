/**
 * Institution profiles — built from the active country education profile.
 *
 * An institution profile = country system × institution type × ownership.
 * Everything country-specific (classes, exams, regulators, head titles,
 * identifier labels) comes from constants/countryProfiles.ts.
 */
import {
  AcademicClass,
  AcademicWingId,
  EducationLevel,
  Institution,
  InstitutionSubtype,
  InstitutionType,
  ManagementType,
  OwnershipType,
} from '../types';
import {
  CountryProfile,
  CountryProfileId,
  getActiveCountryProfile,
  getCountryProfile,
} from './countryProfiles';

export const INSTITUTION_PROFILE_SCHEMA_VERSION = 3;

export interface IdentifierRequirement {
  applicable: boolean;
  required: boolean;
  labelBn: string;
  labelEn: string;
  placeholder: string;
}

export interface InstitutionProfileDefinition {
  id: string;
  countryProfileId: CountryProfileId;
  type: InstitutionType;
  subtype: InstitutionSubtype;
  typeLabelBn: string;
  typeLabelEn: string;
  subtypeLabelBn: string;
  subtypeLabelEn: string;
  descriptionBn: string;
  descriptionEn: string;
  ownershipType?: OwnershipType;
  managementType?: ManagementType;
  defaultWings?: AcademicWingId[];
  optionalWings?: AcademicWingId[];
  namePlaceholderBn?: string;
  namePlaceholderEn?: string;
  hasExamCenter?: boolean;
  policyIds?: string[];
  educationLevels: EducationLevel[];
  regulatoryAuthorityBn: string;
  regulatoryAuthorityEn: string;
  defaultBoard: string;
  applicableBoards: { id: string; nameEn: string; nameBn: string }[];
  headDesignation: { id: string; nameEn: string; nameBn: string };
  identifiers: {
    registration: IdentifierRequirement;
    examCentre: IdentifierRequirement;
  };
  hasAcademicGroups: boolean;
  curriculumProfileId: string;
  gradingScaleId: string;
  defaultClasses: { id: string; name: string; nameBn: string; level: EducationLevel; order: number }[];
  moduleCapabilities: {
    academicGroups: boolean;
    boardRegistration: boolean;
    practicalAssessment: boolean;
    continuousAssessment: boolean;
    publicExams: string[];
  };
}

export interface InstitutionTypeCatalogEntry {
  type: InstitutionType;
  labelBn: string;
  labelEn: string;
  shortDescBn: string;
  shortDescEn: string;
  subtypes: { subtype: InstitutionSubtype; labelBn: string; labelEn: string }[];
}

export const EDUCATION_LEVEL_LABELS: Record<EducationLevel, { bn: string; en: string }> = {
  pre_primary: { bn: 'Nursery / Pre-primary', en: 'Nursery / Pre-primary' },
  primary: { bn: 'Primary', en: 'Primary' },
  junior_secondary: { bn: 'Junior Secondary', en: 'Junior Secondary' },
  secondary: { bn: 'Lower Secondary', en: 'Lower Secondary' },
  higher_secondary: { bn: 'Upper Secondary', en: 'Upper Secondary' },
};

const SUBTYPES: InstitutionSubtype[] = ['government', 'aided', 'private'];

const HEAD_DESIGNATION_IDS: Record<string, string> = {
  'Head Teacher': 'des_head_teacher',
  Principal: 'des_principal',
  Proviseur: 'des_proviseur',
  'Directeur / Directrice': 'des_directeur',
  'Headmaster / Headmistress': 'des_headmaster',
};

const LEVEL_TO_WING: Record<EducationLevel, AcademicWingId> = {
  pre_primary: 'pre_primary_wing',
  primary: 'primary_wing',
  junior_secondary: 'secondary_wing',
  secondary: 'secondary_wing',
  higher_secondary: 'higher_secondary_wing',
};

function subtypeLabel(country: CountryProfile, subtype: InstitutionSubtype): string {
  return country.subtypeLabels[subtype] || subtype;
}

function namePlaceholder(country: CountryProfile, type: InstitutionType, subtype: InstitutionSubtype): string {
  const fr = country.id === 'CM_FR';
  const gov = subtype === 'government';
  switch (type) {
    case 'primary':
      return fr ? 'ex. École Publique de Bastos' : gov ? 'e.g. Government Primary School, Bamenda' : 'e.g. Sunrise Nursery & Primary School';
    case 'secondary':
      return fr ? "ex. Collège d'Enseignement Secondaire de Mfou" : country.countryCode === 'KE' ? 'e.g. Riverside Junior School' : gov ? 'e.g. Government Secondary School, Buea' : 'e.g. Unity Secondary School';
    case 'school_and_college':
      return fr ? 'ex. Lycée Bilingue de Yaoundé' : gov ? 'e.g. Government Bilingual High School' : 'e.g. St. Joseph\u2019s College';
    case 'college':
    default:
      return fr ? 'ex. Lycée Classique de Bafoussam' : gov ? 'e.g. Government High School, Limbe' : 'e.g. Excellence High School';
  }
}

function buildProfile(country: CountryProfile, type: InstitutionType, subtype: InstitutionSubtype): InstitutionProfileDefinition {
  const def = country.institutionTypes.find((t) => t.type === type) || country.institutionTypes[0];
  const classDefs = country.classes.filter((c) => def.classIds.includes(c.id));
  const levels = def.levels.filter((l) => l !== 'pre_primary' || (def.optionalClassIds || []).length === 0);
  const coreLevels = Array.from(new Set(classDefs.map((c) => c.level)));
  const defaultWings = Array.from(new Set(coreLevels.map((l) => LEVEL_TO_WING[l])));
  const optionalWings: AcademicWingId[] = [];
  if ((def.optionalClassIds || []).length > 0) optionalWings.push('pre_primary_wing');
  if (type === 'secondary') optionalWings.push('higher_secondary_wing');
  if (type === 'college') optionalWings.push('secondary_wing');
  if (type !== 'primary') optionalWings.push('vocational_wing');

  const exams = country.exams.filter((e) => def.publicExamIds.includes(e.id));
  const boards = Array.from(new Set(exams.map((e) => e.body))).map((body) => ({
    id: body.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
    nameEn: body,
    nameBn: body,
  }));
  const headId = HEAD_DESIGNATION_IDS[def.headTitle] || 'des_principal';
  const typeLabel = def.label;
  const subLabel = subtypeLabel(country, subtype);
  const registrationLabel = country.identity.schoolRegistration;

  return {
    id: `${country.id}::${type}::${subtype}`,
    countryProfileId: country.id,
    type,
    subtype,
    typeLabelBn: typeLabel,
    typeLabelEn: typeLabel,
    subtypeLabelBn: subLabel,
    subtypeLabelEn: subLabel,
    descriptionBn: `${subLabel} — ${def.description}`,
    descriptionEn: `${subLabel} — ${def.description}`,
    ownershipType: subtype === 'government' ? 'government' : 'private',
    managementType: subtype,
    defaultWings,
    optionalWings,
    namePlaceholderBn: namePlaceholder(country, type, subtype),
    namePlaceholderEn: namePlaceholder(country, type, subtype),
    hasExamCenter: exams.length > 0 && type !== 'primary',
    policyIds: [`pol_${country.countryCode.toLowerCase()}_education_law`, `pol_${country.id.toLowerCase()}_curriculum`],
    educationLevels: levels.length ? levels : coreLevels,
    regulatoryAuthorityBn: def.regulator,
    regulatoryAuthorityEn: def.regulator,
    defaultBoard: boards[0]?.nameEn || def.regulator,
    applicableBoards: boards,
    headDesignation: { id: headId, nameEn: def.headTitle, nameBn: def.headTitle },
    identifiers: {
      registration: {
        applicable: true,
        required: subtype === 'government',
        labelBn: registrationLabel,
        labelEn: registrationLabel,
        placeholder: country.identity.schoolRegistrationPlaceholder,
      },
      examCentre: {
        applicable: exams.length > 0 && type !== 'primary',
        required: false,
        labelBn: country.identity.examCentre,
        labelEn: country.identity.examCentre,
        placeholder: '',
      },
    },
    hasAcademicGroups: coreLevels.includes('higher_secondary'),
    curriculumProfileId: `curr_${country.id.toLowerCase()}`,
    gradingScaleId: def.gradingScaleId,
    defaultClasses: classDefs.map((c) => ({ id: c.id, name: c.name, nameBn: c.name, level: c.level, order: c.order })),
    moduleCapabilities: {
      academicGroups: coreLevels.includes('higher_secondary'),
      boardRegistration: exams.length > 0,
      practicalAssessment: type !== 'primary',
      continuousAssessment: true,
      publicExams: exams.map((e) => e.shortName),
    },
  };
}

/** Institution type catalogue for the active (or given) country */
export function getInstitutionTypeCatalog(countryId?: CountryProfileId): InstitutionTypeCatalogEntry[] {
  const country = getCountryProfile(countryId);
  return country.institutionTypes.map((t) => ({
    type: t.type,
    labelBn: t.label,
    labelEn: t.label,
    shortDescBn: t.shortDesc,
    shortDescEn: t.shortDesc,
    subtypes: SUBTYPES.map((s) => ({ subtype: s, labelBn: subtypeLabel(country, s), labelEn: subtypeLabel(country, s) })),
  }));
}

/**
 * Live view of the catalogue for the active country. Kept as an array-like export
 * for components that iterate it directly.
 */
export const INSTITUTION_TYPE_CATALOG: InstitutionTypeCatalogEntry[] = new Proxy([] as InstitutionTypeCatalogEntry[], {
  get(_target, prop) {
    const live = getInstitutionTypeCatalog();
    const value = (live as unknown as Record<string | symbol, unknown>)[prop];
    return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(live) : value;
  },
});

export function getAllInstitutionProfiles(countryId?: CountryProfileId): InstitutionProfileDefinition[] {
  const country = getCountryProfile(countryId);
  return country.institutionTypes.flatMap((t) => SUBTYPES.map((s) => buildProfile(country, t.type, s)));
}

export const ALL_INSTITUTION_PROFILES: readonly InstitutionProfileDefinition[] = new Proxy([] as InstitutionProfileDefinition[], {
  get(_target, prop) {
    const live = getAllInstitutionProfiles();
    const value = (live as unknown as Record<string | symbol, unknown>)[prop];
    return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(live) : value;
  },
});

function normaliseSubtype(subtype?: string): InstitutionSubtype {
  if (subtype === 'government' || subtype === 'aided' || subtype === 'private') return subtype;
  return 'private';
}

function normaliseType(type?: string): InstitutionType {
  if (type === 'primary' || type === 'secondary' || type === 'school_and_college' || type === 'college') return type;
  return 'secondary';
}

export function getInstitutionProfile(
  type?: InstitutionType,
  subtype?: InstitutionSubtype,
  countryId?: CountryProfileId
): InstitutionProfileDefinition {
  const country = getCountryProfile(countryId);
  return buildProfile(country, normaliseType(type), normaliseSubtype(subtype));
}

export function getSubtypesForInstitutionType(type: InstitutionType) {
  return getInstitutionTypeCatalog().find((c) => c.type === type)?.subtypes || [];
}

/** Validates identifier fields according to the active profile. */
export function validateInstitutionIdentifiers(
  institution: Partial<Institution>,
  profile: InstitutionProfileDefinition,
  _isBn?: boolean
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const reg = profile.identifiers.registration;
  if (reg.applicable && reg.required) {
    const value = String(institution.registrationNo || '').trim();
    if (!value || value.length < 3) {
      errors.push(`Please enter the institution's ${reg.labelEn}.`);
    }
  }
  return { valid: errors.length === 0, errors };
}

/** Builds AcademicClass records for a profile plus any optional wings the school turned on. */
export function buildClassesForInstitutionProfile(
  profile: InstitutionProfileDefinition,
  wings?: AcademicWingId[]
): AcademicClass[] {
  const country = getCountryProfile(profile.countryProfileId || getActiveCountryProfile().id);
  const map = new Map<string, InstitutionProfileDefinition['defaultClasses'][number]>();
  for (const c of profile.defaultClasses) map.set(c.id, c);

  const effectiveWings = wings && wings.length > 0 ? wings : profile.defaultWings || [];
  const wingLevels = new Set<EducationLevel>();
  for (const w of effectiveWings) {
    (Object.keys(LEVEL_TO_WING) as EducationLevel[]).forEach((lvl) => {
      if (LEVEL_TO_WING[lvl] === w) wingLevels.add(lvl);
    });
  }
  for (const c of country.classes) {
    if (wingLevels.has(c.level) && !map.has(c.id)) {
      map.set(c.id, { id: c.id, name: c.name, nameBn: c.name, level: c.level, order: c.order });
    }
  }

  return Array.from(map.values())
    .sort((a, b) => a.order - b.order)
    .map((c) => ({ id: c.id, name: c.name, nameBn: c.name, isDefault: true }));
}

export interface LegacyProfileInference {
  type: InstitutionType;
  subtype: InstitutionSubtype;
  confidence: 'high' | 'ambiguous';
  reason: string;
}

/** Infers type & ownership from an institution's name when no profile was saved. */
export function inferLegacyInstitutionProfile(institution?: Partial<Institution> | null): LegacyProfileInference {
  const name = `${institution?.name || ''}`.toLowerCase();
  const gov = /\b(government|govt|gov\.|public|publique|state)\b/.test(name);
  const aided = /\b(catholic|presbyterian|baptist|methodist|anglican|mission|islamic|st\.?|saint|sacred|holy|confessionnel)\b/.test(name);
  const subtype: InstitutionSubtype = gov ? 'government' : aided ? 'aided' : 'private';

  if (/(primary|nursery|kindergarten|école|ecole|basic school|\bkg\b)/.test(name)) {
    return { type: 'primary', subtype, confidence: 'high', reason: 'Matched primary school' };
  }
  if (/(comprehensive|bilingual high|lycée|lycee)/.test(name)) {
    return { type: 'school_and_college', subtype, confidence: 'high', reason: 'Matched full secondary school' };
  }
  if (/(junior secondary|junior high|junior school|\bjss\b|\bjhs\b|collège|college d)/.test(name)) {
    return { type: 'secondary', subtype, confidence: 'high', reason: 'Matched lower secondary school' };
  }
  if (/(high school|senior secondary|senior high|\bshs\b|sixth form)/.test(name)) {
    return { type: 'college', subtype, confidence: 'ambiguous', reason: 'Matched high school' };
  }
  if (/(secondary|college)/.test(name)) {
    return { type: 'school_and_college', subtype, confidence: 'ambiguous', reason: 'Matched secondary school' };
  }
  return { type: 'secondary', subtype, confidence: 'ambiguous', reason: 'Institution type could not be inferred' };
}

/** True when an onboarded institution should confirm its type & ownership once. */
export function needsInstitutionProfileConfirmation(institution?: Partial<Institution> | null): boolean {
  if (!institution) return false;
  if (!String(institution.name || '').trim()) return false;
  if (institution.institutionProfileConfirmed && institution.institutionType && institution.institutionSubtype) return false;
  return !institution.institutionType || !institution.institutionSubtype;
}
