import {
  EffectiveWithdrawalPolicy,
  TransferApplicantRelation,
  TransferApplicationStatus,
  TransferCopyType,
  WithdrawalModuleSettings,
  WithdrawalReasonItem,
} from '../types/withdrawal';
import { DatabaseProvider } from '../db/DatabaseProvider';

export const WITHDRAWAL_SETTINGS_KEY = 'withdrawalSettings';
const LOCAL_SETTINGS_FALLBACK_KEY = 'ewebcity-edu_withdrawal_settings_v1';

/**
 * Single canonical source of institutional withdrawal reasons.
 * Reasons printed on the transfer certificate.
 */
export const DEFAULT_WITHDRAWAL_REASONS: WithdrawalReasonItem[] = [
  {
    id: 'reason_residence_change',

    labelBn: 'Change of Residence',

    labelEn: 'Change of Residence',

    narrativePhraseBn: 'left the school because the family changed residence.',

    showOnCertificateCheckbox: true,
    isSystem: true,
    isActive: true,
  },
  {
    id: 'reason_guardian_wish',

    labelBn: "Guardian's Wish",

    labelEn: "Guardian's Wish",
    narrativePhraseBn: "left the school at the guardian's request.",

    showOnCertificateCheckbox: true,
    isSystem: true,
    isActive: true,
  },
  {
    id: 'reason_other_institution',

    labelBn: 'Transfer to Another Institution',

    labelEn: 'Transfer to Another Institution',

    narrativePhraseBn: 'left the school to enrol in another institution.',

    showOnCertificateCheckbox: false,
    isSystem: true,
    isActive: true,
  },
  {
    id: 'reason_other',

    labelBn: 'Other Documented Reason',

    labelEn: 'Other Documented Reason',

    narrativePhraseBn: 'left the school for a documented reason.',

    showOnCertificateCheckbox: false,
    isSystem: true,
    isActive: true,
  },
];

export const DEFAULT_WITHDRAWAL_SETTINGS: WithdrawalModuleSettings = {
  withdrawalReasons: DEFAULT_WITHDRAWAL_REASONS,
  effectiveWithdrawalPolicy: 'on_issuance',

  allowApprovalWithOutstandingDues: false,
  tcNumberPrefix: '',

  memoPrefix: '',

  registerPaperSize: 'a4',

  publicVerificationBaseUrl: '',

  publicSubmissionEndpointUrl: '',

  enablePublicOnlineApplication: false,
  includeDigitalSignatureOnTc: false,
};

/**
 * Validated canonical workflow state machine transitions.
 * Prevents skipping approval/issuance stages without authorized transitions.
 */
export const ALLOWED_STATUS_TRANSITIONS: Record<
  TransferApplicationStatus,
  readonly TransferApplicationStatus[]
> = {
  draft: ['submitted', 'cancelled'],

  submitted: ['under_review', 'cancelled'],

  under_review: ['approved', 'correction_required', 'rejected', 'cancelled'],

  correction_required: ['submitted', 'under_review', 'cancelled'],

  approved: ['issued', 'under_review', 'cancelled'],

  rejected: ['under_review'], // Authorized reconsideration only
  issued: ['delivered', 'revoked'],

  delivered: ['completed', 'revoked'],

  completed: ['revoked'],
  cancelled: [],
  revoked: [],
};

export const ACTIVE_APPLICATION_STATUSES: ReadonlySet<TransferApplicationStatus> = new Set([
  'draft',
  'submitted',
  'under_review',
  'correction_required',
  'approved',
  'issued',
]);

export const APPLICATION_STATUS_LABELS_BN: Record<TransferApplicationStatus, string> = {
  draft: 'Draft',

  submitted: 'Submitted',

  under_review: 'Under review',

  correction_required: 'Correction required',

  approved: 'Approved',

  rejected: 'Rejected',

  issued: 'Certificate issued',

  delivered: 'Delivered',

  completed: 'Complete',

  cancelled: 'Cancelled',

  revoked: 'Revoked',

};

export const COPY_TYPE_LABELS_BN: Record<TransferCopyType, string> = {
  original: 'Original',

  office_copy: 'Office Copy',

  reprint: 'Reprint',

  corrected: 'Corrected copy',

  revoked: 'Revoked copy',

};

export const APPLICANT_RELATION_LABELS_BN: Record<TransferApplicantRelation, string> = {
  father: 'Father',

  mother: 'Mother',

  guardian: 'Guardian',

  self: 'Student (self)',

  authorized_representative: 'Authorised representative',

};

export const EFFECTIVE_POLICY_LABELS_BN: Record<EffectiveWithdrawalPolicy, string> = {
  on_approval: 'When the application is approved',

  on_issuance: 'When the certificate is issued (recommended)',

  on_delivery: 'When the certificate is delivered',

};

export function normalizeWithdrawalSettings(
  raw?: Partial<WithdrawalModuleSettings> | null
): WithdrawalModuleSettings {
  const mergedReasons =
    Array.isArray(raw?.withdrawalReasons) && raw.withdrawalReasons.length > 0
      ? raw.withdrawalReasons
      : DEFAULT_WITHDRAWAL_REASONS;

  return {
    ...DEFAULT_WITHDRAWAL_SETTINGS,
    ...(raw || {}),
    withdrawalReasons: mergedReasons,
  };
}

let memoryWithdrawalSettings: WithdrawalModuleSettings | null = null;

export async function loadWithdrawalSettings(): Promise<WithdrawalModuleSettings> {
  try {
    const stored = await DatabaseProvider.getSettings(WITHDRAWAL_SETTINGS_KEY);
    if (stored) {
      const normalized = normalizeWithdrawalSettings(stored as Partial<WithdrawalModuleSettings>);
      memoryWithdrawalSettings = normalized;
      return normalized;
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const ls = typeof window !== 'undefined' ? window.localStorage : (globalThis as any).localStorage;
    if (ls && typeof ls.getItem === 'function') {
      const raw = ls.getItem(LOCAL_SETTINGS_FALLBACK_KEY);
      if (raw) {
        const normalized = normalizeWithdrawalSettings(JSON.parse(raw));
        memoryWithdrawalSettings = normalized;
        return normalized;
      }
    }
  } catch {
    // Ignore corrupt or unavailable localStorage
  }

  if (memoryWithdrawalSettings) {
    return normalizeWithdrawalSettings(memoryWithdrawalSettings);
  }

  return normalizeWithdrawalSettings(null);
}

export async function saveWithdrawalSettings(
  settings: WithdrawalModuleSettings
): Promise<WithdrawalModuleSettings> {
  const normalized = normalizeWithdrawalSettings(settings);
  memoryWithdrawalSettings = normalized;
  try {
    await DatabaseProvider.saveSettings(WITHDRAWAL_SETTINGS_KEY, normalized);
  } catch {
    // Fallback below
  }
  try {
    const ls = typeof window !== 'undefined' ? window.localStorage : (globalThis as any).localStorage;
    if (ls && typeof ls.setItem === 'function') {
      ls.setItem(LOCAL_SETTINGS_FALLBACK_KEY, JSON.stringify(normalized));
    }
  } catch {
    // Ignore storage quota or headless localStorage issues
  }
  return normalized;
}
