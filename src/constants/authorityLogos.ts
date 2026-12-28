import { AuthorityLogoCode, AuthorityLogoItem } from '../types';
import { getActiveCountryProfile, getCivilLabels } from './countryProfiles';

/**
 * Canonical relational authority slots for institutional & government forms.
 * NOTE: logoDataUrl starts strictly empty ('') — ZERO dummy or hardcoded image data.
 * Admins upload official authority logos once in System Settings → Logos,
 * and every form/report across the system resolves them dynamically by relational code.
 */
const slot = (id: string, code: string, name: string, usage: string): AuthorityLogoItem => ({
  id,
  code,
  name,
  nameBn: name,
  shortLabelBn: name,
  usageModulesBn: usage,
  logoDataUrl: '',
  isSystem: true,
});

/** Authority logo slots for the active country (names update with the country). */
export function getDefaultAuthorityLogoSlots(): AuthorityLogoItem[] {
  const country = getActiveCountryProfile();
  const civil = getCivilLabels(country);
  const examBodies = Array.from(new Set(country.exams.map(e => e.body)));
  return [
    slot('auth_govt', 'govt', `Government of the ${civil.stateName}`, 'Official letters, certificates and registers'),
    slot('auth_moe', 'moe', country.ministries.secondary, 'Secondary school reports and official documents'),
    slot('auth_dshe', 'dshe', country.ministries.basic, 'Primary / basic school reports and official documents'),
    slot('auth_board', 'board', examBodies.join(' / ') || 'Examination body', 'National examination registers and leaving certificates'),
    slot('auth_bmeb', 'bmeb', 'Education Secretariat / Proprietor', 'Mission or private proprietor documents'),
    slot('auth_bteb', 'bteb', 'Technical & Vocational Education Authority', 'Technical and vocational documents'),
  ];
}

/** Snapshot used for the initial store state; refreshed by mergeAuthorityLogoSlots. */
export const DEFAULT_AUTHORITY_LOGO_SLOTS: AuthorityLogoItem[] = getDefaultAuthorityLogoSlots();

/**
 * Ensures all canonical system authority slots exist alongside any user-created custom authorities,
 * preserving every uploaded logoDataUrl.
 */
export function mergeAuthorityLogoSlots(existing?: AuthorityLogoItem[]): AuthorityLogoItem[] {
  const list = Array.isArray(existing) ? existing : [];
  const byIdOrCode = new Map<string, AuthorityLogoItem>();

  const slots = getDefaultAuthorityLogoSlots();
  for (const def of slots) {
    const saved = list.find((item) => item.id === def.id || item.code === def.code);
    // Names always follow the active country; the uploaded logo is kept.
    byIdOrCode.set(def.id, saved ? { ...def, logoDataUrl: saved.logoDataUrl || '', isSystem: true } : { ...def });
  }

  for (const item of list) {
    if (!item || !item.id) continue;
    const isAlreadyMatched = slots.some(
      (s) => s.id === item.id || s.code === item.code
    );
    if (!isAlreadyMatched) {
      byIdOrCode.set(item.id, item);
    }
  }

  return Array.from(byIdOrCode.values());
}

/**
 * Relationally resolves an authority's uploaded logoDataUrl by its canonical code or ID.
 * Falls back cleanly to legacy scholarshipSettings logos if present, otherwise returns ''.
 */
export function resolveAuthorityLogoUrl(
  codeOrId: AuthorityLogoCode,
  authorityLogos?: AuthorityLogoItem[],
  legacyScholarshipSettings?: { pmeatLogo?: string; dsheLogo?: string }
): string {
  const list = Array.isArray(authorityLogos) ? authorityLogos : [];
  const found = list.find(
    (item) => item.code === codeOrId || item.id === codeOrId
  );
  if (found?.logoDataUrl && found.logoDataUrl.trim()) {
    return found.logoDataUrl.trim();
  }

  if (codeOrId === 'pm_trust' && legacyScholarshipSettings?.pmeatLogo) {
    return legacyScholarshipSettings.pmeatLogo;
  }
  if (codeOrId === 'dshe' && legacyScholarshipSettings?.dsheLogo) {
    return legacyScholarshipSettings.dsheLogo;
  }

  return '';
}
