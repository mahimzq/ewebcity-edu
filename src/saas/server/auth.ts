/**
 * eWebCity Edu SaaS — password hashing, sessions and tenant resolution.
 */
import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { q } from './saasDb';
import { evaluateTenantAccess, TenantStatus } from '../plans';
import { validatePassword } from '../../security/passwordPolicy';

export const SESSION_COOKIE = 'ewc_session';
const SESSION_DAYS = 14;

// ---------- passwords ----------
export function hashSecret(password: string): string {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt:${salt.toString('hex')}:${key.toString('hex')}`;
}

export function verifySecret(password: string, stored: string): boolean {
  try {
    const [algo, saltHex, keyHex] = String(stored || '').split(':');
    if (algo !== 'scrypt' || !saltHex || !keyHex) return false;
    const key = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64, { N: 16384, r: 8, p: 1 });
    const expected = Buffer.from(keyHex, 'hex');
    return expected.length === key.length && crypto.timingSafeEqual(expected, key);
  } catch {
    return false;
  }
}

/** Verifies the PBKDF2-SHA-256 hashes the school app stores for its own staff users (see utils/security.ts). */
export function verifyAppUserHash(password: string, salt: string, storedHash: string): boolean {
  if (!storedHash || !salt || !storedHash.startsWith('pbkdf2:')) return false;
  const [, iterStr, hex] = storedHash.split(':');
  const iterations = parseInt(iterStr, 10);
  if (!iterations || !hex) return false;
  const derived = crypto
    .pbkdf2Sync(Buffer.from(password.trim(), 'utf8'), Buffer.from(salt.trim(), 'utf8'), iterations, hex.length / 2, 'sha256')
    .toString('hex');
  const a = Buffer.from(derived, 'hex');
  const b = Buffer.from(hex, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Same password policy as the school app (security/passwordPolicy.ts). */
export function validatePasswordStrength(pw: string): string | null {
  if (typeof pw !== 'string') return 'Enter a password.';
  if (pw.length > 200) return 'Password is too long.';
  const r = validatePassword(pw);
  return r.valid ? null : r.reason || 'The password does not meet the security requirements.';
}

// ---------- cookies ----------
export function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

/** Shares the session across school subdomains when a real base domain is configured (not on localhost). */
function cookieDomain(req: Request): string | null {
  const base = (process.env.EWEBCITY_BASE_DOMAIN || '').toLowerCase().replace(/^\.+/, '');
  if (!base || base === 'localhost') return null;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase().split(':')[0];
  return host === base || host.endsWith(`.${base}`) ? `.${base}` : null;
}

function isSecureRequest(req: Request): boolean {
  return req.secure || req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_DAYS * 86400}`,
  ];
  if (isSecureRequest(req)) parts.push('Secure');
  const domain = cookieDomain(req);
  if (domain) parts.push(`Domain=${domain}`);
  res.append('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (isSecureRequest(req)) parts.push('Secure');
  const domain = cookieDomain(req);
  if (domain) parts.push(`Domain=${domain}`);
  res.append('Set-Cookie', parts.join('; '));
}

const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

// ---------- sessions ----------
export interface SessionInfo {
  kind: 'school' | 'platform';
  tenantId: string | null;
  username: string;
  role: string;
  displayName: string | null;
  /** Row id of the linked student / staff record, when the account has one. */
  linkedId?: string | null;
  /** Every role this account may switch between (always includes `role`). */
  allowedRoles?: string[];
  /** True after an administrator-issued password reset, until the user sets their own password. */
  mustChange?: boolean;
}

export async function createSession(info: SessionInfo): Promise<string> {
  const token = crypto.randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 86400 * 1000).toISOString();
  await q(
    `INSERT INTO saas_sessions (token_hash, kind, tenant_id, username, role, display_name, expires_at, linked_id, allowed_roles, must_change)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [sha256(token), info.kind, info.tenantId, info.username, info.role, info.displayName, expires, info.linkedId || null,
      JSON.stringify(Array.from(new Set([info.role, ...(info.allowedRoles || [])]))), Boolean(info.mustChange)]
  );
  return token;
}

export async function readSession(req: Request): Promise<SessionInfo | null> {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token || token.length < 20) return null;
  const r = await q(
    `SELECT kind, tenant_id, username, role, display_name, linked_id, allowed_roles, must_change FROM saas_sessions WHERE token_hash=$1 AND expires_at > now()`,
    [sha256(token)]
  );
  const row = r.rows[0];
  if (!row) return null;
  let allowed = row.allowed_roles;
  if (typeof allowed === 'string') { try { allowed = JSON.parse(allowed); } catch { allowed = null; } }
  return {
    kind: row.kind, tenantId: row.tenant_id, username: row.username, role: row.role, displayName: row.display_name,
    linkedId: row.linked_id || null, allowedRoles: Array.isArray(allowed) && allowed.length ? allowed : [row.role],
    mustChange: Boolean(row.must_change),
  };
}

/** Switches the active role of the current session. Only roles assigned to the account are accepted. */
export async function switchSessionRole(req: Request, role: string): Promise<boolean> {
  const token = readCookie(req, SESSION_COOKIE);
  const s = await readSession(req);
  if (!token || !s || !(s.allowedRoles || []).includes(role)) return false;
  await q(`UPDATE saas_sessions SET role=$1 WHERE token_hash=$2`, [role, sha256(token)]);
  return true;
}

export async function destroyUserSessions(tenantId: string, username: string): Promise<void> {
  await q(`DELETE FROM saas_sessions WHERE tenant_id=$1 AND lower(username)=lower($2)`, [tenantId, username]);
}

/** Roles that use the portal only and must never receive the full school workspace. */
export const PORTAL_ONLY_ROLES = new Set(['student', 'committee']);

export async function destroySession(req: Request): Promise<void> {
  const token = readCookie(req, SESSION_COOKIE);
  if (token) await q(`DELETE FROM saas_sessions WHERE token_hash=$1`, [sha256(token)]);
}

export async function destroyTenantSessions(tenantId: string): Promise<void> {
  await q(`DELETE FROM saas_sessions WHERE tenant_id=$1`, [tenantId]);
}

// ---------- tenant resolution ----------
export function getBaseDomain(): string {
  return (process.env.EWEBCITY_BASE_DOMAIN || 'localhost').toLowerCase().replace(/^\.+/, '');
}

/** Returns the school slug encoded in the Host header (e.g. "mould" for mould.ewebcity.app), or null. */
export function slugFromHost(req: Request): string | null {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase().split(':')[0];
  const base = getBaseDomain();
  if (!host || host === base || !host.endsWith(`.${base}`)) return null;
  const sub = host.slice(0, -(base.length + 1));
  if (!sub || sub.includes('.') || sub === 'www' || sub === 'admin') return null;
  return sub;
}

export function isPlatformHost(req: Request): boolean {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase().split(':')[0];
  return host === `admin.${getBaseDomain()}`;
}

export interface TenantRow {
  id: string;
  slug: string;
  name: string;
  country_code: string;
  plan: string;
  status: TenantStatus;
  trial_ends_at: string | null;
  paid_until: string | null;
  owner_name: string | null;
  owner_email: string | null;
  owner_phone: string | null;
  notes: string | null;
  student_count: number;
  storage_bytes: string | number;
  last_active_at: string | null;
  created_at: string;
}

export async function getTenantBySlug(slug: string): Promise<TenantRow | null> {
  const r = await q<TenantRow>(`SELECT * FROM saas_tenants WHERE slug=$1`, [slug]);
  return r.rows[0] || null;
}

export async function getTenantById(id: string): Promise<TenantRow | null> {
  const r = await q<TenantRow>(`SELECT * FROM saas_tenants WHERE id=$1`, [id]);
  return r.rows[0] || null;
}

export function tenantAccess(t: TenantRow) {
  return evaluateTenantAccess({
    status: t.status,
    trialEndsAt: t.trial_ends_at ? new Date(t.trial_ends_at).toISOString() : null,
    paidUntil: t.paid_until ? new Date(t.paid_until).toISOString() : null,
  });
}

/** Resolves the tenant for public (unauthenticated) pages: subdomain first, then ?school= query. */
export async function resolvePublicTenant(req: Request): Promise<TenantRow | null> {
  const slug = slugFromHost(req) || (typeof req.query.school === 'string' ? req.query.school.toLowerCase() : null);
  if (!slug) return null;
  const t = await getTenantBySlug(slug);
  if (!t || t.status === 'suspended' || t.status === 'cancelled') return null;
  return t;
}

// ---------- middleware ----------
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      saas?: SessionInfo & { tenant?: TenantRow };
    }
  }
}

export function requireSchoolSession(opts: { write?: boolean; staffOnly?: boolean; allowPendingPassword?: boolean } = {}) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const s = await readSession(req);
      if (!s || s.kind !== 'school' || !s.tenantId) {
        return res.status(401).json({ success: false, message: 'Please sign in to your school workspace.' });
      }
      const hostSlug = slugFromHost(req);
      const tenant = await getTenantById(s.tenantId);
      if (!tenant || (hostSlug && hostSlug !== tenant.slug)) {
        return res.status(401).json({ success: false, message: 'Please sign in to this school workspace.' });
      }
      const access = tenantAccess(tenant);
      if (!access.canRead || (opts.write && !access.canWrite)) {
        return res.status(402).json({ success: false, code: 'SUBSCRIPTION_INACTIVE', message: access.reason });
      }
      if (s.mustChange && !opts.allowPendingPassword) {
        return res.status(403).json({ success: false, code: 'PASSWORD_CHANGE_REQUIRED', message: 'Set a new password before continuing.' });
      }
      if (opts.staffOnly && PORTAL_ONLY_ROLES.has(s.role)) {
        return res.status(403).json({ success: false, message: 'You do not have access to this.' });
      }
      req.saas = { ...s, tenant };
      next();
    } catch (err: any) {
      console.error('[SaaS] session check failed:', err?.message);
      res.status(500).json({ success: false, message: 'Session check failed.' });
    }
  };
}

export async function requirePlatformSession(req: Request, res: Response, next: NextFunction) {
  try {
    const s = await readSession(req);
    if (!s || s.kind !== 'platform') return res.status(401).json({ success: false, message: 'Platform admin sign-in required.' });
    req.saas = s;
    next();
  } catch {
    res.status(500).json({ success: false, message: 'Session check failed.' });
  }
}

// ---------- brute-force protection ----------
const attempts = new Map<string, { count: number; until: number }>();
export function checkLoginThrottle(key: string): string | null {
  const rec = attempts.get(key);
  if (rec && rec.until > Date.now() && rec.count >= 8) {
    const mins = Math.ceil((rec.until - Date.now()) / 60000);
    return `Too many failed attempts. Try again in ${mins} minute(s).`;
  }
  return null;
}
export function recordLoginFailure(key: string): void {
  const rec = attempts.get(key);
  if (!rec || rec.until < Date.now()) attempts.set(key, { count: 1, until: Date.now() + 15 * 60000 });
  else rec.count += 1;
}
export function clearLoginFailures(key: string): void {
  attempts.delete(key);
}

/** PBKDF2-SHA-256 hash in the format the school app uses for its staff users. */
export function hashAppUserPassword(password: string): { salt: string; passHash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const iterations = 100000;
  const hex = crypto.pbkdf2Sync(Buffer.from(password.trim(), 'utf8'), Buffer.from(salt, 'utf8'), iterations, 32, 'sha256').toString('hex');
  return { salt, passHash: `pbkdf2:${iterations}:${hex}` };
}

const APP_USER_KEYS = ['ls:ewebcity-edu_setting_authUsersBackup', 'ls:ewebcity-edu_auth_users_v1'];
const AUTH_VAULT_KEY = 'ewebcity-edu_auth_vault_v1';

function parseMaybe(v: unknown): any {
  if (typeof v === 'string') { try { return JSON.parse(v); } catch { return null; } }
  return v;
}

/** Staff users created in User Management, read from the school workspace. */
export async function readAppUsers(tenantId: string): Promise<any[]> {
  const r = await q(`SELECT key, value FROM saas_tenant_kv WHERE tenant_id=$1 AND key = ANY($2)`, [tenantId, [...APP_USER_KEYS, AUTH_VAULT_KEY]]);
  const byName = new Map<string, any>();
  for (const key of [AUTH_VAULT_KEY, APP_USER_KEYS[1], APP_USER_KEYS[0]]) {
    const row = r.rows.find((x: any) => x.key === key);
    if (!row) continue;
    let v = parseMaybe(row.value);
    if (typeof v === 'string') v = parseMaybe(v);
    const list = key === AUTH_VAULT_KEY ? v?.users : v;
    if (Array.isArray(list)) for (const u of list) if (u?.username) byName.set(String(u.username).toLowerCase(), u);
  }
  return Array.from(byName.values());
}

/** Applies a change to one staff user in every stored copy of the user list. Returns false when not found. */
export async function updateAppUser(tenantId: string, username: string, mutate: (u: any) => any): Promise<boolean> {
  const r = await q(`SELECT key, value FROM saas_tenant_kv WHERE tenant_id=$1 AND key = ANY($2)`, [tenantId, [...APP_USER_KEYS, AUTH_VAULT_KEY]]);
  let found = false;
  const apply = (list: any[]) => list.map((u) => { if (u?.username && String(u.username).toLowerCase() === username.toLowerCase()) { found = true; return mutate({ ...u }); } return u; });
  for (const row of r.rows) {
    const wasString = typeof row.value === 'string';
    let v = parseMaybe(row.value);
    const doubly = typeof v === 'string';
    if (doubly) v = parseMaybe(v);
    if (row.key === AUTH_VAULT_KEY) { if (v && Array.isArray(v.users)) v = { ...v, users: apply(v.users) }; else continue; }
    else if (Array.isArray(v)) v = apply(v); else continue;
    const out = doubly ? JSON.stringify(v) : v;
    await q(`UPDATE saas_tenant_kv SET value=$3, updated_at=now() WHERE tenant_id=$1 AND key=$2`, [tenantId, row.key, JSON.stringify(wasString && !doubly ? JSON.stringify(v) : out)]);
  }
  return found;
}

export async function roleGrants(tenantId: string, username: string): Promise<Array<{ role: string; title: string | null; permissions: any }>> {
  const r = await q(`SELECT role, title, permissions FROM saas_role_grants WHERE tenant_id=$1 AND lower(username)=lower($2)`, [tenantId, username]);
  return r.rows.map((x: any) => ({ role: x.role, title: x.title, permissions: parseMaybe(x.permissions) || {} }));
}
