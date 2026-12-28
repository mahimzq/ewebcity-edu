/**
 * Text and number helpers. These names are kept for compatibility; the app
 * runs in English, so the "Bengali" variants return the same text as the
 * English ones and never translate digits or names.
 */

export const toBengaliNumber = (input: string | number | undefined | null): string =>
  input === undefined || input === null ? '' : String(input);

export const toEnglishNumber = (input: string | number | undefined | null): string =>
  input === undefined || input === null ? '' : String(input);

/** Stream / group display name (Science, Arts, Commercial, Série C, …). */
export const getEnglishGroup = (group?: string): string => {
  if (!group || !group.trim()) return 'General';
  const g = group.trim().toLowerCase();
  if (g === 'n/a' || g === 'none' || g === 'all' || g === 'common') return 'General';
  return group.trim();
};
export const getBengaliGroup = getEnglishGroup;

/** Examination body display name, taken as entered (e.g. "Cameroon GCE Board", "WAEC"). */
export const getEnglishBoard = (board?: string): string => (board && board.trim()) || '';
export const getBengaliBoard = getEnglishBoard;

export const getEnglishClassName = (className?: string): string => (className ? String(className).trim() : '');
export const getBengaliClassName = getEnglishClassName;

export const getEnglishSectionName = (sec?: string): string => (sec ? String(sec).trim() : '');
export const getBengaliSectionName = getEnglishSectionName;

/**
 * Relational mapper for Class using academicClasses list from store
 */
export const getRelationalClassName = (
  className: string | undefined, 
  isBn: boolean, 
  academicClasses?: { name: string; nameBn?: string; id?: string }[]
): string => {
  if (!className) return '';
  if (academicClasses && academicClasses.length > 0) {
    const matched = academicClasses.find(
      (c) => c.name === className || c.id === className || c.nameBn === className
    );
    if (matched) {
      if (isBn) {
        return matched.nameBn || getBengaliClassName(matched.name);
      }
      return matched.name || getEnglishClassName(matched.nameBn);
    }
  }
  return isBn ? getBengaliClassName(className) : getEnglishClassName(className);
};

/**
 * Relational mapper for Section using academicSections list from store
 */
export const getRelationalSectionName = (
  sectionName: string | undefined, 
  isBn: boolean, 
  academicSections?: { name: string; nameBn?: string; id?: string }[]
): string => {
  if (!sectionName) return '';
  if (academicSections && academicSections.length > 0) {
    const matched = academicSections.find(
      (s) => s.name === sectionName || s.id === sectionName || s.nameBn === sectionName
    );
    if (matched) {
      if (isBn) {
        return matched.nameBn || getBengaliSectionName(matched.name);
      }
      return matched.name || getEnglishSectionName(matched.nameBn);
    }
  }
  return isBn ? getBengaliSectionName(sectionName) : getEnglishSectionName(sectionName);
};

/**
 * Relational mapper for Group / Department
 */
export const getRelationalGroupName = (
  groupName: string | undefined,
  isBn: boolean,
  academicGroups?: { name: string; nameBn?: string; id?: string }[]
): string => {
  if (!groupName) return isBn ? getBengaliGroup(groupName) : getEnglishGroup(groupName);
  if (academicGroups && academicGroups.length > 0) {
    const matched = academicGroups.find(
      (g) => g.name === groupName || g.id === groupName || g.nameBn === groupName
    );
    if (matched) {
      if (isBn) {
        return matched.nameBn || getBengaliGroup(matched.name);
      }
      return matched.name || getEnglishGroup(matched.nameBn);
    }
  }
  return isBn ? getBengaliGroup(groupName) : getEnglishGroup(groupName);
};

export const getBengaliFormattedDate = (dateString?: string): string => {
  if (!dateString) {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = now.getFullYear();
    return `${day}/${month}/${year}`;
  }
  // Try parsing YYYY-MM-DD or standard date format
  if (dateString.includes('-')) {
    const parts = dateString.split('-');
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        // YYYY-MM-DD -> DD/MM/YYYY
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
    }
  }
  return String(dateString);
};

export const getInstitutionInitials = (nameBn?: string): string => {
  if (!nameBn) return '';
  const words = nameBn.trim().split(/\s+/);
  if (words.length >= 2) {
    const initials = words.map(w => w[0]).join('');
    return initials.length > 5 ? initials.substring(0, 5) : initials;
  }
  return '';
};

const MONTH_NAMES_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES_BN = MONTH_NAMES_EN;

/**
 * Standard date formatter: DD-MMM-YYYY (e.g., 01 May 2012 or 01 May 2012)
 */
export const formatDateStandard = (dateStr?: string | Date | null, isBn: boolean = false): string => {
  if (!dateStr) return '-';
  try {
    let year = 0;
    let monthIdx = -1;
    let day = 0;

    if (typeof dateStr === 'string') {
      const trimmed = dateStr.trim();
      // Check YYYY-MM-DD
      const ymdMatch = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
      if (ymdMatch) {
        year = parseInt(ymdMatch[1], 10);
        monthIdx = parseInt(ymdMatch[2], 10) - 1;
        day = parseInt(ymdMatch[3], 10);
      } else {
        // Check DD-MM-YYYY
        const dmyMatch = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
        if (dmyMatch) {
          day = parseInt(dmyMatch[1], 10);
          monthIdx = parseInt(dmyMatch[2], 10) - 1;
          year = parseInt(dmyMatch[3], 10);
        } else {
          const d = new Date(trimmed);
          if (!isNaN(d.getTime())) {
            year = d.getFullYear();
            monthIdx = d.getMonth();
            day = d.getDate();
          }
        }
      }
    } else if (dateStr instanceof Date && !isNaN(dateStr.getTime())) {
      year = dateStr.getFullYear();
      monthIdx = dateStr.getMonth();
      day = dateStr.getDate();
    }

    if (year > 1900 && monthIdx >= 0 && monthIdx < 12 && day > 0 && day <= 31) {
      const dayStr = String(day).padStart(2, '0');
      if (isBn) {
        return `${String(dayStr)} ${MONTH_NAMES_BN[monthIdx]} ${String(year)}`;
      }
      return `${dayStr} ${MONTH_NAMES_EN[monthIdx]} ${year}`;
    }

    return String(dateStr);
  } catch {
    return String(dateStr);
  }
};

/**
 * Capitalizes each word in a string (e.g. 'md. abdul karim' -> 'Md. Abdul Karim')
 */
export const toCapitalEachWord = (str?: string | null): string => {
  if (!str) return '';
  return str
    .split(' ')
    .map(word => {
      if (!word) return '';
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
};

/**
 * Validates whether string contains only Bengali script, spaces, and standard punctuation.
 */
export const isBengaliOnly = (str: string): boolean => {
  if (!str) return true;
  return /^[\u0980-\u09FF\s\-\.,/()]+$/.test(str);
};

/**
 * Validates whether string contains only English (Latin), numbers, spaces, and punctuation.
 */
export const isEnglishOnly = (str: string): boolean => {
  if (!str) return true;
  return /^[a-zA-Z0-9\s\-\.,/()]+$/.test(str);
};

/**
 * Filter string to preserve only Bengali characters, spaces, and punctuation.
 */
export const filterBengaliOnly = (input: string): string => {
  return input.replace(/[^\u0980-\u09FF\s\-\.,/()]/g, '');
};

/**
 * Filter string to preserve only English (Latin) characters, digits, spaces, and punctuation.
 */
export const filterEnglishOnly = (input: string): string => {
  return input.replace(/[^a-zA-Z0-9\s\-\.,/()]/g, '');
};

/**
 * Extracts Bengali institution acronym by taking the first grapheme of each word,
 * preserving any attached vowel signs ('s ), e.g.:
 * " Higher which" -> ""
 * "  School" -> ""
 */
export const getBengaliInstitutionAcronym = (name?: string | null): string => {
  if (!name || !name.trim()) return '';
  const words = name.trim().split(/\s+/);
  const vowelKarRegex = /[\u09BE-\u09CC\u09D7]/; // , , , , , , , , , , , 
  
  const acronymParts = words.map(word => {
    if (!word) return '';
    const chars = Array.from(word);
    if (chars.length === 0) return '';
    let firstPart = chars[0];
    if (chars[1] && vowelKarRegex.test(chars[1])) {
      firstPart += chars[1];
    }
    return firstPart;
  });

  const result = acronymParts.join('');
  return result || '';
};

