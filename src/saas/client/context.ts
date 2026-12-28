/**
 * eWebCity Edu SaaS — browser-side context: which school (tenant) is active, who is signed in,
 * and a fetch helper for the /api/saas endpoints.
 */

export interface SaasTenantInfo {
  id: string;
  slug: string;
  name: string;
  countryCode: string;
  plan: string;
  planName: string;
  maxStudents: number;
  status: string;
  trialEndsAt: string | null;
  paidUntil: string | null;
  studentCount: number;
  access: { canRead: boolean; canWrite: boolean; reason: string | null };
}

export interface SaasUserInfo {
  username: string;
  role: string;
  displayName?: string | null;
  linkedId?: string | null;
  allowedRoles?: string[];
  mustChangePassword?: boolean;
}

export interface SaasConfig {
  baseDomain: string;
  hostSlug: string | null;
  tenant: { slug: string; name: string; status: string } | null;
  signupOpen: boolean;
  plans: any[];
  trialDays: number;
}

export interface SignupHint { schoolName?: string; countryProfileId?: string; ownerName?: string; username?: string; email?: string; phone?: string }

interface SaasState {
  signupHint: SignupHint | null;
  tenant: SaasTenantInfo | null;
  user: SaasUserInfo | null;
  publicSlug: string | null;
  config: SaasConfig | null;
}

const state: SaasState = { signupHint: null, tenant: null, user: null, publicSlug: null, config: null };

export const saasContext = {
  get tenant() { return state.tenant; },
  get user() { return state.user; },
  get config() { return state.config; },
  get schoolSlug() { return state.tenant?.slug || state.publicSlug || state.config?.hostSlug || null; },
  get isSchoolSession() { return Boolean(state.tenant && state.user); },
  get signupHint() { return state.signupHint; },
  setSignupHint(h: SignupHint | null) { state.signupHint = h; },
  setConfig(c: SaasConfig) { state.config = c; },
  setSession(tenant: SaasTenantInfo, user: SaasUserInfo) { state.tenant = tenant; state.user = user; },
  setTenant(tenant: SaasTenantInfo) { state.tenant = tenant; },
  setPublicSlug(slug: string | null) { state.publicSlug = slug; },
};

/** IndexedDB database name for the active school, so schools never share browser storage. */
export function getTenantDbName(): string {
  if (state.tenant) return `EWebCityEdu_${state.tenant.id}`;
  const slug = state.publicSlug || state.config?.hostSlug;
  return slug ? `EWebCityEdu_public_${slug}` : 'EWebCityEdu_public';
}

export function getTenantStorageNamespace(): string {
  if (state.tenant) return state.tenant.id;
  return `public_${state.publicSlug || state.config?.hostSlug || 'none'}`;
}

export class SaasApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function saasApi<T = any>(path: string, init: { method?: string; body?: unknown; keepalive?: boolean } = {}): Promise<T> {
  const res = await fetch(`/api/saas${path}`, {
    method: init.method || (init.body !== undefined ? 'POST' : 'GET'),
    credentials: 'same-origin',
    keepalive: init.keepalive,
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'EWebCityEduApp',
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  let data: any = null;
  try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) throw new SaasApiError(data?.message || `Request failed (${res.status})`, res.status, data?.code);
  return data as T;
}

let fetchPatched = false;
/**
 * Adds the CSRF header and the active school to every same-origin /api and /Media request the app makes,
 * so existing modules work unchanged in the multi-school cloud.
 */
export function installFetchPatch(): void {
  if (fetchPatched || typeof window === 'undefined' || !window.fetch) return;
  fetchPatched = true;
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    try {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const parsed = new URL(url, window.location.origin);
      if (parsed.origin === window.location.origin && (parsed.pathname.startsWith('/api/') || parsed.pathname.startsWith('/Media/'))) {
        const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
        if (!headers.has('X-Requested-With')) headers.set('X-Requested-With', 'EWebCityEduApp');
        const slug = saasContext.schoolSlug;
        if (slug && !headers.has('X-EWC-School')) headers.set('X-EWC-School', slug);
        return original(input, { ...init, headers, credentials: init?.credentials || 'same-origin' });
      }
    } catch { /* fall through */ }
    return original(input, init);
  };
}

/** Builds the address of a school workspace, e.g. https://mould.ewebcity.app/ or /?school=mould on a single domain. */
export function schoolWorkspaceUrl(slug: string): string {
  const base = state.config?.baseDomain;
  const { protocol, port, hostname } = window.location;
  if (base && base !== 'localhost' && (hostname === base || hostname.endsWith(`.${base}`))) {
    return `${protocol}//${slug}.${base}${port ? `:${port}` : ''}/`;
  }
  return `/?school=${encodeURIComponent(slug)}`;
}
