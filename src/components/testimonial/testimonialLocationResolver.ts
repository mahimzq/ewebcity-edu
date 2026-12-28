import { LocationItem } from '../../constants/locations';
import { Institution } from '../../types';

/**
 * Checks if a string contains Bengali Unicode characters.
 */
export const isBengaliScript = (text?: string): boolean => {
  if (!text) return false;
  return /[\u0980-\u09FF]/.test(text);
};

/**
 * Checks if a string contains Latin / English alphabet characters.
 */
export const isEnglishScript = (text?: string): boolean => {
  if (!text) return false;
  return /[a-zA-Z]/.test(text);
};

/**
 * Converts English digits to Bengali digits.
 */
export const toBengaliDigits = (num: string | number): string => {
  const bnDigits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  return String(num).replace(/\d/g, (d) => bnDigits[parseInt(d, 10)]);
};

/**
 * Converts Bengali digits to English digits.
 */
export const toEnglishDigits = (text: string): string => {
  const bnToEnMap: Record<string, string> = {
    '0': '0', '1': '1', '2': '2', '3': '3', '4': '4',
    '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
  };
  return text.replace(/[0-9]/g, (ch) => bnToEnMap[ch] || ch);
};

/**
 * Resolves a single bilingual location (e.g. Subdivision, District, Division)
 * by checking explicit fields, script detection, and relational learned locations.
 */
export function resolveBilingualLocation(
  enVal?: string,
  bnVal?: string,
  lookupId?: string,
  learnedLocations: LocationItem[] = []
): { en: string; bn: string } {
  const cleanEn = (enVal || '').trim();
  const cleanBn = (bnVal || '').trim();

  // 1. Try relational ID lookup
  if (lookupId && learnedLocations.length > 0) {
    const matched = learnedLocations.find(l => l.id === lookupId);
    if (matched) {
      return {
        en: matched.name || (isEnglishScript(cleanEn) ? cleanEn : ''),
        bn: matched.nameBn || (isBengaliScript(cleanBn) ? cleanBn : (isBengaliScript(cleanEn) ? cleanEn : '')),
      };
    }
  }

  // 2. Try matching learned locations by name or nameBn
  if (learnedLocations.length > 0) {
    const termEn = cleanEn.toLowerCase();
    const termBn = cleanBn;

    const matched = learnedLocations.find(l => {
      const lName = (l.name || '').toLowerCase();
      const lNameBn = l.nameBn || '';
      return (
        (cleanEn && (lName === termEn || lNameBn === cleanEn)) ||
        (cleanBn && (lNameBn === termBn || lName === termBn.toLowerCase()))
      );
    });

    if (matched) {
      return {
        en: matched.name,
        bn: matched.nameBn,
      };
    }
  }

  // 3. Script-Aware Deduction:
  // If cleanEn actually contains Bengali script, it was stored in the wrong field.
  let resolvedBn = '';
  let resolvedEn = '';

  if (isBengaliScript(cleanBn)) {
    resolvedBn = cleanBn;
  } else if (isBengaliScript(cleanEn)) {
    resolvedBn = cleanEn;
  }

  if (isEnglishScript(cleanEn)) {
    resolvedEn = cleanEn;
  } else if (isEnglishScript(cleanBn)) {
    resolvedEn = cleanBn;
  }

  return {
    en: resolvedEn,
    bn: resolvedBn,
  };
}

/**
 * Resolves a full set of bilingual address fields for a student record.
 */
export function resolveBilingualAddress(
  item: {
    village?: string;
    villageBn?: string;
    postOffice?: string;
    postOfficeBn?: string;
    subdivision?: string;
    subdivisionBn?: string;
    district?: string;
    districtBn?: string;
    subdivisionId?: string;
    districtId?: string;
  },
  institution?: Institution | null,
  learnedLocations: LocationItem[] = []
): {
  villageEn: string;
  villageBn: string;
  postOfficeEn: string;
  postOfficeBn: string;
  subdivisionEn: string;
  subdivisionBn: string;
  districtEn: string;
  districtBn: string;
} {
  // Village
  const rawVilEn = (item.village || '').trim();
  const rawVilBn = (item.villageBn || '').trim();
  const villageBn = isBengaliScript(rawVilBn) ? rawVilBn : (isBengaliScript(rawVilEn) ? rawVilEn : rawVilBn);
  const villageEn = isEnglishScript(rawVilEn) ? rawVilEn : (isEnglishScript(rawVilBn) ? rawVilBn : '');

  // Post Office
  const rawPoEn = (item.postOffice || '').trim();
  const rawPoBn = (item.postOfficeBn || '').trim();
  const postOfficeBn = isBengaliScript(rawPoBn) ? rawPoBn : (isBengaliScript(rawPoEn) ? rawPoEn : rawPoBn);
  const postOfficeEn = isEnglishScript(rawPoEn) ? rawPoEn : (isEnglishScript(rawPoBn) ? rawPoBn : '');

  // Subdivision (fallback to institution subdivision if student has none)
  const subdivisionEnInput = item.subdivision || institution?.subdivision || institution?.defaultSubdivision;
  const subdivisionBnInput = item.subdivisionBn || institution?.subdivisionBn || (isBengaliScript(institution?.subdivision) ? institution?.subdivision : '');
  const subdivisionRes = resolveBilingualLocation(subdivisionEnInput, subdivisionBnInput, item.subdivisionId, learnedLocations);

  // District (fallback to institution district if student has none)
  const distEnInput = item.district || institution?.district || institution?.defaultDistrict;
  const distBnInput = item.districtBn || institution?.districtBn || (isBengaliScript(institution?.district) ? institution?.district : '');
  const districtRes = resolveBilingualLocation(distEnInput, distBnInput, item.districtId, learnedLocations);

  return {
    villageEn,
    villageBn,
    postOfficeEn,
    postOfficeBn,
    subdivisionEn: subdivisionRes.en,
    subdivisionBn: subdivisionRes.bn,
    districtEn: districtRes.en,
    districtBn: districtRes.bn,
  };
}

/**
 * Resolves the Exam Center Name for both English and Bengali versions.
  * e.g. "Buea Centre 1"
 */
export function resolveBilingualCenter(
  itemCenter?: string,
  itemCenterBn?: string,
  examCenterDefault?: string,
  examCenterBnDefault?: string,
  subdivisionEn?: string,
  subdivisionBn?: string,
  learnedLocations: LocationItem[] = []
): { en: string; bn: string } {
  const rawCenter = (itemCenter || examCenterDefault || '').trim();
  const rawCenterBn = (itemCenterBn || examCenterBnDefault || '').trim();

  let centerEn = '';
  let centerBn = '';

  if (isBengaliScript(rawCenterBn)) {
    centerBn = rawCenterBn;
  } else if (isBengaliScript(rawCenter)) {
    centerBn = rawCenter;
  }

  if (isEnglishScript(rawCenter)) {
    centerEn = rawCenter;
  } else if (isEnglishScript(rawCenterBn)) {
    centerEn = rawCenterBn;
  }

  // If one language is missing, attempt to translate base name
  if (!centerBn && centerEn) {
    // Check if starts with an English subdivision name, e.g. "Nangalkot-1"
    const match = centerEn.match(/^([a-zA-Z\s]+)(-\d+)?$/);
    if (match) {
      const baseName = match[1].trim();
      const suffix = match[2] || '';
      const loc = learnedLocations.find(l => l.name.toLowerCase() === baseName.toLowerCase());
      if (loc && loc.nameBn) {
        centerBn = `${loc.nameBn}${toBengaliDigits(suffix)}`;
      } else if (subdivisionBn) {
        centerBn = `${subdivisionBn}${toBengaliDigits(suffix || '-1')}`;
      }
    }
  }

  if (!centerEn && centerBn) {
    // Strip a trailing centre number, e.g. "Buea-1"
    const match = centerBn.match(/^([\u0980-\u09FF\s]+)(-[0-9]+)?$/);
    if (match) {
      const baseName = match[1].trim();
      const suffix = match[2] ? toEnglishDigits(match[2]) : '';
      const loc = learnedLocations.find(l => l.nameBn === baseName);
      if (loc && loc.name) {
        centerEn = `${loc.name}${suffix}`;
      } else if (subdivisionEn) {
        centerEn = `${subdivisionEn}${suffix || '-1'}`;
      }
    }
  }

  // Do not guess or invent center if empty — leave empty so readiness gate enforces official data
  return {
    en: centerEn,
    bn: centerBn,
  };
}
