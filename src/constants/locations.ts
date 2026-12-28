/**
 * Address hierarchy seed data.
 *
 * Level 1 (Region / State / County) comes from the active country profile.
 * Lower levels (Division / LGA / District / Sub-county, Subdivision / Ward,
 * towns and villages) are entered by the school and remembered as "learned"
 * locations, so the lists grow with the school's own catchment area.
 *
 * Internal type names: 'division' = level 1, 'district' = level 2,
 * 'subdivision' = level 3, 'locality' = town / village.
 */
import { COUNTRY_PROFILE_LIST, getActiveCountryProfile, CountryProfile } from './countryProfiles';

export type LocationType = 'division' | 'district' | 'subdivision' | 'locality' | 'post_office' | 'village';

export interface LocationItem {
  id: string;
  name: string;
  nameBn: string;
  parentId?: string;
  type?: LocationType;
  postCode?: string;
}

const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

export function getRegionsForCountry(country: CountryProfile = getActiveCountryProfile()): LocationItem[] {
  return country.regions.map((name) => ({
    id: `reg_${country.countryCode.toLowerCase()}_${slug(name)}`,
    name,
    nameBn: name,
    type: 'division' as const,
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

/** Level-1 areas (Regions / States / Counties) of the active country */
export const defaultDivisions: LocationItem[] = liveArray(() => getRegionsForCountry());

/** Level-2 and below start empty and are learned from what the school enters */
export const defaultDistricts: LocationItem[] = [];
export const defaultSubdivisions: LocationItem[] = [];
export const defaultLocalities: LocationItem[] = [];

/** Every supported country's level-1 areas (used to recognise regions in imported data) */
export const ALL_COUNTRY_REGIONS: LocationItem[] = COUNTRY_PROFILE_LIST.filter(
  (c, i, arr) => arr.findIndex((x) => x.countryCode === c.countryCode) === i
).flatMap((c) => getRegionsForCountry(c));
