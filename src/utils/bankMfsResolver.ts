import { BankBranchItem, BankMasterItem, MasterLookupItem } from '../types';

export interface ResolvedMasterBank {
  id: string;
  code?: string;
  nameEn: string;
  nameBn: string;
  description?: string;
  branches: BankBranchItem[];
}

export interface ResolvedMasterMfs {
  id: string;
  code?: string;
  /** Canonical storage value (the provider name, e.g. 'MTN Mobile Money', 'M-Pesa') */
  value: string;
  nameEn: string;
  nameBn: string;
  /** Clean short Bengali label suitable for official forms & tables */
  shortLabelBn: string;
}

const KNOWN_MFS_CODES = new Set([
  'BKASH',
  'NAGAD',
  'ROCKET',
  'UPAY',
  'MCASH',
  'TAP',
  'SURECASH',
  'OKWALLET',
  'CELLFIN',
  'TELECASH',
  'MYCASH',
  'FIRSTCASH',
]);

/**
 * Identifies cash / counter collection entries in masterBankPayments so they are excluded
 * from electronic Bank and MFS dropdowns.
 */
export function isCashMasterItem(item: MasterLookupItem): boolean {
  const code = (item.code || '').trim().toUpperCase();
  const id = (item.id || '').trim().toLowerCase();
  if (code === 'CASH' || id === 'bank_cash' || id === 'cash') return true;
  const text = `${item.name || ''} ${item.nameBn || ''}`.toLowerCase();
  return text.includes('counter collection') || text.includes('cash / nt') || text.includes('directly cash');
}

/**
 * Relationally determines whether a Master Data `masterBankPayments` record is an MFS
 * (Mobile Financial Service) provider using its database metadata (code, id, name, description).
 */
export function isMfsMasterItem(item: MasterLookupItem): boolean {
  if (!item) return false;
  if ((item.id || '').toLowerCase().startsWith('momo_')) return true;
  const hay = `${item.id || ''} ${item.code || ''} ${item.name || ''} ${item.description || ''}`.toLowerCase();
  return /mobile money|momo|\bmfs\b|mobile financial|m-pesa|mpesa|airtel money|orange money|opay|palmpay|vodafone cash|telecel cash/.test(hay);
}

/**
 * Relationally determines whether a Master Data `masterBankPayments` record is a Bank
 * (State-Owned, Private Commercial, Islamic, Specialized, or user-added custom bank).
 */
export function isBankMasterItem(item: MasterLookupItem): boolean {
  if (!item) return false;
  return !isCashMasterItem(item) && !isMfsMasterItem(item);
}

function normalizeNameForMatch(s?: string): string {
  return (s || '')
    .toLowerCase()
    .replace(/plc|limited|ltd\.?|||/g, '')
    .replace(/[^a-z0-9\u0980-\u09ff]+/g, '')
    .trim();
}

function findEnrichedBankRecord(
  lookup: MasterLookupItem,
  masterBanks?: BankMasterItem[]
): BankMasterItem | undefined {
  const richList = masterBanks || [];
  if (richList.length === 0) return undefined;

  // 1. Exact ID or bankCode match
  const byId = richList.find(
    (b) =>
      b.id === lookup.id ||
      (lookup.code && b.bankCode && b.bankCode.trim() === lookup.code.trim())
  );
  if (byId) return byId;

  // 2. Normalized EN / BN name match
  const normEn = normalizeNameForMatch(lookup.name);
  const normBn = normalizeNameForMatch(lookup.nameBn);
  return richList.find((b) => {
    const bEn = normalizeNameForMatch(b.nameEn);
    const bBn = normalizeNameForMatch(b.nameBn);
    return (
      (normEn && bEn && (bEn === normEn || bEn.includes(normEn) || normEn.includes(bEn))) ||
      (normBn && bBn && (bBn === normBn || bBn.includes(normBn) || normBn.includes(bBn)))
    );
  });
}

/**
 * Derives the live Bank directory strictly from Master Data (`masterBankPayments`),
 * relationally enriched with branch & routing metadata from `masterBanks`.
 * ZERO hardcoded fallback bank lists!
 */
export function getMasterBanksList(
  masterBankPayments?: MasterLookupItem[],
  masterBanks?: BankMasterItem[]
): ResolvedMasterBank[] {
  const lookups = (masterBankPayments || []).filter(isBankMasterItem);

  return lookups.map((item) => {
    const rich = findEnrichedBankRecord(item, masterBanks);
    return {
      id: item.id,
      code: item.code || rich?.bankCode,
      nameEn: (item.name || rich?.nameEn || '').trim(),
      nameBn: (item.nameBn || item.name || rich?.nameBn || '').trim(),
      description: item.description,
      branches: rich?.branches || [],
    };
  });
}

function deriveCanonicalMfsValue(item: MasterLookupItem): string {
  return (item.name || item.code || item.id).trim();
}

function deriveCleanMfsLabelBn(item: MasterLookupItem): string {
  return (item.name || item.nameBn || '').replace(/\s*\(MFS\)\s*/gi, '').trim();
}

/**
 * Derives the live MFS (Mobile Financial Service) provider list strictly from
 * Master Data (`masterBankPayments`). ZERO hardcoded provider arrays!
 */
export function getMasterMfsProvidersList(
  masterBankPayments?: MasterLookupItem[]
): ResolvedMasterMfs[] {
  const lookups = (masterBankPayments || []).filter(isMfsMasterItem);
  return lookups.map((item) => ({
    id: item.id,
    code: item.code,
    value: deriveCanonicalMfsValue(item),
    nameEn: (item.name || '').trim(),
    nameBn: (item.nameBn || item.name || '').trim(),
    shortLabelBn: deriveCleanMfsLabelBn(item),
  }));
}

/**
 * Relationally resolves an MFS provider's Bengali label from Master Data (`masterBankPayments`).
 */
export function resolveMasterMfsLabelBn(
  value?: string,
  masterBankPayments?: MasterLookupItem[]
): string {
  if (!value || !value.trim()) return '';
  const target = value.trim().toLowerCase();
  const list = getMasterMfsProvidersList(masterBankPayments);
  const found = list.find(
    (p) =>
      p.value.toLowerCase() === target ||
      p.id.toLowerCase() === target ||
      (p.code && p.code.toLowerCase() === target) ||
      p.nameEn.toLowerCase() === target ||
      p.nameBn.toLowerCase() === target ||
      p.shortLabelBn.toLowerCase() === target
  );
  return found ? found.shortLabelBn : value.trim();
}

/**
 * Checks whether a given MFS provider value matches an active record in Master Data.
 */
export function isValidMasterMfsProvider(
  value?: string,
  masterBankPayments?: MasterLookupItem[]
): boolean {
  if (!value || !value.trim()) return false;
  const list = getMasterMfsProvidersList(masterBankPayments);
  if (list.length === 0) return false;
  const target = value.trim().toLowerCase();
  return list.some(
    (p) =>
      p.value.toLowerCase() === target ||
      p.id.toLowerCase() === target ||
      (p.code && p.code.toLowerCase() === target) ||
      p.nameEn.toLowerCase() === target ||
      p.nameBn.toLowerCase() === target ||
      p.shortLabelBn.toLowerCase() === target
  );
}

/**
 * Resolves branch directory entries for a selected bank (by ID or name).
 */
export function getBranchesForMasterBank(
  bankIdOrName?: string,
  masterBankPayments?: MasterLookupItem[],
  masterBanks?: BankMasterItem[]
): BankBranchItem[] {
  if (!bankIdOrName || !bankIdOrName.trim()) return [];
  const target = bankIdOrName.trim();
  const banks = getMasterBanksList(masterBankPayments, masterBanks);
  const matched = banks.find(
    (b) =>
      b.id === target ||
      b.nameBn === target ||
      b.nameEn === target ||
      normalizeNameForMatch(b.nameBn) === normalizeNameForMatch(target) ||
      normalizeNameForMatch(b.nameEn) === normalizeNameForMatch(target)
  );
  return matched?.branches || [];
}
