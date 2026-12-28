/**
 * Bank & mobile-money master list for the active country.
 * Branches start empty; schools add the branches they use.
 */
import { BankMasterItem } from '../types';
import { getActiveCountryProfile } from '../constants/countryProfiles';

const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

export function getCountryBankMaster(): BankMasterItem[] {
  const country = getActiveCountryProfile();
  return [
    ...country.banks.map((name) => ({
      id: `bank_${country.countryCode.toLowerCase()}_${slug(name)}`,
      nameEn: name,
      nameBn: name,
      category: 'private_commercial' as const,
      branches: [],
    })),
    ...country.mobileMoney.map((name) => ({
      id: `momo_${country.countryCode.toLowerCase()}_${slug(name)}`,
      nameEn: name,
      nameBn: name,
      category: 'specialized' as const,
      categoryBn: 'Mobile money',
      branches: [],
    })),
  ];
}

export const defaultMasterBanks: BankMasterItem[] = new Proxy([] as BankMasterItem[], {
  get(_t, prop) {
    const live = getCountryBankMaster();
    const value = (live as unknown as Record<string | symbol, unknown>)[prop];
    return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(live) : value;
  },
});
