/**
 * eWebCity Edu SaaS — subscription plans (shared by server and browser).
 * Prices are display values only; billing is recorded manually by the platform admin for now.
 */

export type PlanId = 'trial' | 'starter' | 'standard' | 'premium' | 'enterprise';
export type TenantStatus = 'trial' | 'active' | 'past_due' | 'suspended' | 'cancelled';

export interface PlanDefinition {
  id: PlanId;
  name: string;
  maxStudents: number; // 0 = unlimited
  maxStaffUsers: number; // 0 = unlimited
  storageMb: number;
  priceMonthlyGbp: number;
  description: string;
  features: string[];
}

export const TRIAL_DAYS = 30;

export const PLANS: PlanDefinition[] = [
  {
    id: 'trial',
    name: 'Free trial',
    maxStudents: 150,
    maxStaffUsers: 10,
    storageMb: 500,
    priceMonthlyGbp: 0,
    description: `${TRIAL_DAYS} days with every module, up to 150 students.`,
    features: ['All modules', 'Up to 150 students', 'Email support'],
  },
  {
    id: 'starter',
    name: 'Starter',
    maxStudents: 300,
    maxStaffUsers: 15,
    storageMb: 2000,
    priceMonthlyGbp: 29,
    description: 'Small nursery and primary schools.',
    features: ['Students, attendance & fees', 'Report cards & ID cards', 'Up to 300 students'],
  },
  {
    id: 'standard',
    name: 'Standard',
    maxStudents: 1000,
    maxStaffUsers: 50,
    storageMb: 10000,
    priceMonthlyGbp: 69,
    description: 'Primary and secondary schools.',
    features: ['Everything in Starter', 'Exams, HR & payroll', 'Public school website', 'Up to 1,000 students'],
  },
  {
    id: 'premium',
    name: 'Premium',
    maxStudents: 3000,
    maxStaffUsers: 150,
    storageMb: 30000,
    priceMonthlyGbp: 149,
    description: 'Large colleges and multi-section schools.',
    features: ['Everything in Standard', 'Gate check-in', 'Priority support', 'Up to 3,000 students'],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    maxStudents: 0,
    maxStaffUsers: 0,
    storageMb: 100000,
    priceMonthlyGbp: 0,
    description: 'School groups and ministries. Custom pricing.',
    features: ['Unlimited students', 'Dedicated onboarding', 'Custom domain'],
  },
];

export function getPlan(id: string | null | undefined): PlanDefinition {
  return PLANS.find((p) => p.id === id) || PLANS[0];
}

export const STATUS_LABELS: Record<TenantStatus, string> = {
  trial: 'Trial',
  active: 'Active',
  past_due: 'Payment overdue',
  suspended: 'Suspended',
  cancelled: 'Cancelled',
};

/** Slug rules: 3–40 chars, lowercase letters, digits and hyphens, no leading/trailing hyphen. */
export const RESERVED_SLUGS = new Set([
  'www', 'app', 'api', 'admin', 'platform', 'mail', 'static', 'assets', 'media', 'support', 'help',
  'billing', 'status', 'docs', 'blog', 'login', 'signup', 'register', 'demo', 'test', 'dev', 'staging',
]);

export function normalizeSlug(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(slug) && !RESERVED_SLUGS.has(slug);
}

export interface TenantAccessState {
  canRead: boolean;
  canWrite: boolean;
  reason: string | null;
}

export function evaluateTenantAccess(t: {
  status: TenantStatus;
  trialEndsAt?: string | null;
  paidUntil?: string | null;
}, now = new Date()): TenantAccessState {
  if (t.status === 'suspended') return { canRead: false, canWrite: false, reason: 'This school account is suspended. Please contact eWebCity support.' };
  if (t.status === 'cancelled') return { canRead: false, canWrite: false, reason: 'This school account has been cancelled.' };
  if (t.status === 'trial' && t.trialEndsAt && new Date(t.trialEndsAt) < now) {
    return { canRead: true, canWrite: false, reason: 'Your free trial has ended. Your data is safe — choose a plan to continue making changes.' };
  }
  if ((t.status === 'active' || t.status === 'past_due') && t.paidUntil) {
    const graceEnd = new Date(t.paidUntil);
    graceEnd.setDate(graceEnd.getDate() + 14);
    if (graceEnd < now) {
      return { canRead: true, canWrite: false, reason: 'Your subscription has expired. Your data is safe — renew to continue making changes.' };
    }
  }
  return { canRead: true, canWrite: true, reason: null };
}
