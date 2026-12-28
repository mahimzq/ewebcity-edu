/**
 * eWebCity Edu SaaS — HTTP API (/api/saas/*)
 *  - School sign-up, sign-in and sign-out
 *  - Workspace data sync (each school's data is isolated by tenant id)
 *  - Platform admin: schools, plans, payments
 */
import express, { Request, Response } from 'express';
import crypto from 'crypto';
import { passwordResetRequest, passwordResetConfirm } from './integrations';
import { q } from './saasDb';
const sha256Hex = (v: string) => crypto.createHash('sha256').update(v).digest('hex');
import {
  hashSecret, verifySecret, verifyAppUserHash, validatePasswordStrength,
  createSession, readSession, destroySession, destroyTenantSessions, setSessionCookie, clearSessionCookie,
  slugFromHost, getBaseDomain, getTenantBySlug, getTenantById, tenantAccess,
  requireSchoolSession, requirePlatformSession, checkLoginThrottle, recordLoginFailure, clearLoginFailures,
  TenantRow, readCookie, SESSION_COOKIE, switchSessionRole, readAppUsers, updateAppUser, hashAppUserPassword, roleGrants,
} from './auth';
import { scopedWorkspace, PushGuard, ADMIN_ROLES } from './access';
import { PLANS, getPlan, isValidSlug, normalizeSlug, TRIAL_DAYS, TenantStatus } from '../plans';
import { strictRateLimit, getClientIp } from '../../security/serverSecurity';

const router = express.Router();

// Sign-in / sign-up endpoints: small bodies and strict per-client limits against brute force and mass registration.
const authBody = express.json({ limit: '16kb' });
const loginLimit = strictRateLimit(20, 15 * 60 * 1000, 'login');
const signupLimit = strictRateLimit(5, 60 * 60 * 1000, 'signup');
router.post('/login', loginLimit, authBody);
router.post('/platform/login', loginLimit, authBody);
router.post('/verify-password', loginLimit, authBody);
router.post('/change-password', loginLimit, authBody);
router.post('/signup', signupLimit, authBody);
const resetLimit = strictRateLimit(5, 15 * 60 * 1000, 'pwreset');
router.post('/password-reset/request', resetLimit, authBody, (req, res) => { passwordResetRequest(req, res).catch(() => res.status(500).json({ success: false, message: 'Something went wrong.' })); });
router.post('/password-reset/confirm', resetLimit, authBody, (req, res) => { passwordResetConfirm(req, res).catch(() => res.status(500).json({ success: false, message: 'Something went wrong.' })); });
router.use(express.json({ limit: '80mb' }));

const COUNTRY_PROFILE_IDS = new Set(['CM_EN', 'CM_FR', 'NG', 'GH', 'KE']);
const TABLE_NAME_RE = /^[A-Za-z][A-Za-z0-9_]{0,80}$/;
const newId = (prefix: string) => `${prefix}_${crypto.randomBytes(9).toString('base64url')}`;
const clean = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max);

function publicTenant(t: TenantRow) {
  const plan = getPlan(t.plan);
  return {
    id: t.id,
    slug: t.slug,
    name: t.name,
    countryCode: t.country_code,
    plan: plan.id,
    planName: plan.name,
    maxStudents: plan.maxStudents,
    status: t.status,
    trialEndsAt: t.trial_ends_at,
    paidUntil: t.paid_until,
    studentCount: t.student_count,
    access: tenantAccess(t),
  };
}

// ---------------- config & session ----------------
router.get('/config', async (req: Request, res: Response) => {
  const slug = slugFromHost(req);
  let tenant = null;
  if (slug) {
    const t = await getTenantBySlug(slug);
    if (t) tenant = { slug: t.slug, name: t.name, status: t.status };
  }
  res.json({
    baseDomain: getBaseDomain(),
    hostSlug: slug,
    tenant,
    signupOpen: process.env.EWEBCITY_SIGNUP_OPEN !== 'false',
    plans: PLANS,
    trialDays: TRIAL_DAYS,
  });
});

router.get('/me', async (req: Request, res: Response) => {
  const s = await readSession(req);
  if (!s) return res.status(401).json({ success: false });
  if (s.kind === 'platform') return res.json({ success: true, kind: 'platform', user: { username: s.username, role: s.role } });
  const t = s.tenantId ? await getTenantById(s.tenantId) : null;
  const hostSlug = slugFromHost(req);
  if (!t || (hostSlug && hostSlug !== t.slug)) return res.status(401).json({ success: false });
  q(`UPDATE saas_tenants SET last_active_at=now() WHERE id=$1`, [t.id]).catch(() => {});
  const ob = await q(`SELECT value FROM saas_tenant_kv WHERE tenant_id=$1 AND key='ls:isOnboarded'`, [t.id]);
  res.json({
    workspaceReady: String(ob.rows[0]?.value ?? '').replace(/"/g, '') === 'true',
    success: true,
    kind: 'school',
    tenant: publicTenant(t),
    user: { username: s.username, role: s.role, displayName: s.displayName, linkedId: s.linkedId || null, allowedRoles: s.allowedRoles || [s.role], mustChangePassword: Boolean(s.mustChange) },
  });
});

/** Switch the active role. Only roles assigned to this account are accepted. */
router.post('/switch-role', requireSchoolSession(), async (req: Request, res: Response) => {
  const role = clean(req.body?.role, 40);
  const ok = await switchSessionRole(req, role);
  if (!ok) return res.status(403).json({ success: false, message: 'That role is not assigned to your account.' });
  res.json({ success: true });
});

/**
 * Caddy "on-demand TLS" check: only issue certificates for the base domain, admin., www. and existing school subdomains.
 * Not behind CSRF/origin checks because Caddy calls it server-to-server.
 */
export async function tlsAskHandler(req: Request, res: Response) {
  const domain = String(req.query.domain || '').toLowerCase();
  const base = getBaseDomain();
  if (!domain || !base || base === 'localhost') return res.status(404).end();
  if (domain === base || domain === `www.${base}` || domain === `admin.${base}`) return res.status(200).end();
  if (!domain.endsWith(`.${base}`)) return res.status(404).end();
  const slug = domain.slice(0, -(base.length + 1));
  if (slug.includes('.')) return res.status(404).end();
  const t = await getTenantBySlug(slug).catch(() => null);
  return res.status(t && t.status !== 'cancelled' ? 200 : 404).end();
}

router.get('/slug-available', async (req: Request, res: Response) => {
  const slug = normalizeSlug(String(req.query.slug || ''));
  if (!isValidSlug(slug)) return res.json({ available: false, slug, message: 'Use 3–40 letters, numbers or hyphens.' });
  const t = await getTenantBySlug(slug);
  res.json({ available: !t, slug, message: t ? 'That school address is already taken.' : null });
});

// ---------------- sign-up ----------------
router.post('/signup', async (req: Request, res: Response) => {
  try {
    if (process.env.EWEBCITY_SIGNUP_OPEN === 'false') {
      return res.status(403).json({ success: false, message: 'New school registration is closed. Please contact eWebCity.' });
    }
    const b = req.body || {};
    const schoolName = clean(b.schoolName, 160);
    const slug = normalizeSlug(b.slug || schoolName);
    const countryProfileId = clean(b.countryProfileId, 10);
    const ownerName = clean(b.ownerName, 120);
    const email = clean(b.email, 160).toLowerCase();
    const phone = clean(b.phone, 40);
    const username = clean(b.username, 60).toLowerCase();
    const password = String(b.password || '');

    if (schoolName.length < 3) return res.status(400).json({ success: false, message: 'Enter the school name.' });
    if (!isValidSlug(slug)) return res.status(400).json({ success: false, message: 'Choose a valid school address (3–40 letters, numbers or hyphens).' });
    if (!COUNTRY_PROFILE_IDS.has(countryProfileId)) return res.status(400).json({ success: false, message: 'Choose the country education system.' });
    if (ownerName.length < 2) return res.status(400).json({ success: false, message: 'Enter your full name.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    if (!/^[a-z0-9._-]{3,60}$/.test(username)) return res.status(400).json({ success: false, message: 'Username: 3–60 letters, numbers, dots, dashes or underscores.' });
    const pwErr = validatePasswordStrength(password);
    if (pwErr) return res.status(400).json({ success: false, message: pwErr });
    if (!b.acceptTerms) return res.status(400).json({ success: false, message: 'Please accept the terms of service.' });

    if (await getTenantBySlug(slug)) return res.status(409).json({ success: false, message: 'That school address is already taken.' });

    const tenantId = newId('t');
    const trialEnds = new Date(Date.now() + TRIAL_DAYS * 86400000).toISOString();
    await q(
      `INSERT INTO saas_tenants (id, slug, name, country_code, plan, status, trial_ends_at, owner_name, owner_email, owner_phone)
       VALUES ($1,$2,$3,$4,'trial','trial',$5,$6,$7,$8)`,
      [tenantId, slug, schoolName, countryProfileId, trialEnds, ownerName, email, phone]
    );
    await q(
      `INSERT INTO saas_accounts (id, tenant_id, username, display_name, email, password_hash, role, is_owner)
       VALUES ($1,$2,$3,$4,$5,$6,'super_admin',true)`,
      [newId('acc'), tenantId, username, ownerName, email, hashSecret(password)]
    );
    // Seed hints the in-app setup wizard reads to prefill the school name and country.
    await q(
      `INSERT INTO saas_tenant_kv (tenant_id, key, value) VALUES ($1,'saas:signup',$2)`,
      [tenantId, JSON.stringify({ schoolName, countryProfileId, ownerName, username, email, phone })]
    );

    const token = await createSession({ kind: 'school', tenantId, username, role: 'super_admin', displayName: ownerName });
    setSessionCookie(req, res, token);
    res.json({ success: true, slug, tenantId });
  } catch (err: any) {
    console.error('[SaaS] signup failed:', err?.message);
    res.status(500).json({ success: false, message: 'Registration failed. Please try again.' });
  }
});

// ---------------- sign-in ----------------
interface AppUserRecord { username?: string; salt?: string; passHash?: string; role?: string; isActive?: boolean; name?: string }

async function findAppUsers(tenantId: string): Promise<AppUserRecord[]> {
  const out: AppUserRecord[] = [];
  const r = await q(
    `SELECT key, value FROM saas_tenant_kv WHERE tenant_id=$1 AND key IN ('ls:ewebcity-edu_setting_authUsersBackup','ls:ewebcity-edu_setting_localAdminAuthBackup','ewebcity-edu_auth_vault_v1')`,
    [tenantId]
  );
  for (const row of r.rows) {
    let v = row.value;
    try { if (typeof v === 'string') v = JSON.parse(v); } catch { /* keep */ }
    if (row.key.endsWith('authUsersBackup') && Array.isArray(v)) out.push(...v);
    else if (row.key.endsWith('localAdminAuthBackup') && v && typeof v === 'object') out.push({ ...v, role: 'super_admin', isActive: true });
    else if (row.key === 'ewebcity-edu_auth_vault_v1' && v && typeof v === 'object') {
      if (v.localAdminAuth) out.push({ ...v.localAdminAuth, role: 'super_admin', isActive: true });
      if (Array.isArray(v.users)) out.push(...v.users);
    }
  }
  return out;
}

router.post('/login', async (req: Request, res: Response) => {
  try {
    const slug = normalizeSlug(slugFromHost(req) || req.body?.school || '');
    const username = clean(req.body?.username, 60);
    const password = String(req.body?.password || '');
    if (!slug || !username || !password) return res.status(400).json({ success: false, message: 'Enter your school address, username and password.' });

    const throttleKey = `${getClientIp(req)}|${slug}|${username.toLowerCase()}`;
    const blocked = checkLoginThrottle(throttleKey);
    if (blocked) return res.status(429).json({ success: false, message: blocked });

    const fail = () => {
      recordLoginFailure(throttleKey);
      return res.status(401).json({ success: false, message: 'Incorrect school address, username or password.' });
    };

    const tenant = await getTenantBySlug(slug);
    if (!tenant) return fail();
    const access = tenantAccess(tenant);
    if (!access.canRead) return res.status(402).json({ success: false, code: 'SUBSCRIPTION_INACTIVE', message: access.reason });

    let identity: { username: string; role: string; displayName: string | null; linkedId?: string | null; allowedRoles?: string[]; mustChange?: boolean } | null = null;
    const acc = await q(
      `SELECT username, display_name, password_hash, role, active, linked_id, extra_roles, must_change_password FROM saas_accounts WHERE tenant_id=$1 AND lower(username)=lower($2)`,
      [tenant.id, username]
    );
    const a = acc.rows[0];
    if (a && a.active && verifySecret(password, a.password_hash)) {
      let extra = a.extra_roles;
      if (typeof extra === 'string') { try { extra = JSON.parse(extra); } catch { extra = []; } }
      identity = { username: a.username, role: a.role, displayName: a.display_name, linkedId: a.linked_id, allowedRoles: Array.isArray(extra) ? extra : [], mustChange: Boolean(a.must_change_password) };
    }
    if (!identity) {
      const users = await findAppUsers(tenant.id);
      const match = users.find(
        (u) => u && u.isActive !== false && u.username && u.username.toLowerCase() === username.toLowerCase() && u.salt && u.passHash
      );
      if (match && verifyAppUserHash(password, match.salt!, match.passHash!)) {
        identity = { username: match.username!, role: match.role || 'teacher', displayName: match.name || null, linkedId: (match as any).staffId || match.username || null, mustChange: Boolean((match as any).mustChangePassword) };
      }
    }
    if (!identity) return fail();

    clearLoginFailures(throttleKey);
    // Extra roles an administrator has assigned to this person
    const grants = await roleGrants(tenant.id, identity.username);
    identity.allowedRoles = [...(identity.allowedRoles || []), ...grants.map((g) => g.role)];
    const token = await createSession({ kind: 'school', tenantId: tenant.id, ...identity });
    setSessionCookie(req, res, token);
    res.json({ success: true, slug: tenant.slug, mustChangePassword: Boolean(identity.mustChange) });
  } catch (err: any) {
    console.error('[SaaS] login failed:', err?.message);
    res.status(500).json({ success: false, message: 'Sign-in failed. Please try again.' });
  }
});

router.post('/logout', async (req: Request, res: Response) => {
  await destroySession(req).catch(() => {});
  clearSessionCookie(req, res);
  res.json({ success: true });
});

/** Confirms the signed-in user's password (used by the setup wizard before it stores the local admin login). */
router.post('/verify-password', requireSchoolSession(), async (req: Request, res: Response) => {
  const s = req.saas!;
  const password = String(req.body?.password || '');
  const key = `${getClientIp(req)}|verify|${s.tenantId}|${s.username}`;
  const blocked = checkLoginThrottle(key);
  if (blocked) return res.status(429).json({ success: false, message: blocked });
  const r = await q(`SELECT password_hash FROM saas_accounts WHERE tenant_id=$1 AND username=$2 AND active=true`, [s.tenantId, s.username]);
  let ok = Boolean(r.rows[0] && verifySecret(password, r.rows[0].password_hash));
  if (!ok) {
    const users = await findAppUsers(s.tenantId!);
    const m = users.find((u) => u?.username?.toLowerCase() === s.username.toLowerCase() && u.salt && u.passHash);
    ok = Boolean(m && verifyAppUserHash(password, m.salt!, m.passHash!));
  }
  if (!ok) {
    recordLoginFailure(key);
    return res.status(401).json({ success: false, message: 'That password is not correct.' });
  }
  clearLoginFailures(key);
  res.json({ success: true });
});

router.post('/change-password', requireSchoolSession({ allowPendingPassword: true }), async (req: Request, res: Response) => {
  const s = req.saas!;
  const current = String(req.body?.currentPassword || '');
  const next = String(req.body?.newPassword || '');
  const pwErr = validatePasswordStrength(next);
  if (pwErr) return res.status(400).json({ success: false, message: pwErr });
  if (current === next) return res.status(400).json({ success: false, message: 'Choose a password different from the current one.' });
  const key = `${getClientIp(req)}|chpw|${s.tenantId}|${s.username}`;
  const blocked = checkLoginThrottle(key);
  if (blocked) return res.status(429).json({ success: false, message: blocked });

  let changed = false;
  const r = await q(`SELECT id, password_hash FROM saas_accounts WHERE tenant_id=$1 AND lower(username)=lower($2)`, [s.tenantId, s.username]);
  const a = r.rows[0];
  if (a) {
    if (!verifySecret(current, a.password_hash)) { recordLoginFailure(key); return res.status(401).json({ success: false, message: 'Current password is incorrect.' }); }
    await q(`UPDATE saas_accounts SET password_hash=$1, must_change_password=false WHERE id=$2`, [hashSecret(next), a.id]);
    changed = true;
  } else {
    // Staff user created in User Management: the password lives in the school workspace.
    const users = await readAppUsers(s.tenantId!);
    const u = users.find((x) => String(x.username).toLowerCase() === s.username.toLowerCase());
    if (!u || !u.salt || !u.passHash || !verifyAppUserHash(current, u.salt, u.passHash)) { recordLoginFailure(key); return res.status(401).json({ success: false, message: 'Current password is incorrect.' }); }
    const h = hashAppUserPassword(next);
    changed = await updateAppUser(s.tenantId!, s.username, (x) => ({ ...x, ...h, mustChangePassword: false }));
  }
  if (!changed) return res.status(500).json({ success: false, message: 'The password could not be changed.' });
  clearLoginFailures(key);
  // Sign this user out everywhere else and lift the "must change" hold on this session.
  const token = readCookie(req, SESSION_COOKIE);
  const th = token ? sha256Hex(token) : '';
  await q(`DELETE FROM saas_sessions WHERE tenant_id=$1 AND lower(username)=lower($2) AND token_hash<>$3`, [s.tenantId, s.username, th]);
  await q(`UPDATE saas_sessions SET must_change=false WHERE token_hash=$1`, [th]);
  res.json({ success: true });
});

function recordDenied(req: Request, denied: Array<{ tbl: string; key: string; reason: string }>) {
  const s = req.saas!;
  console.warn(`[SaaS] denied ${denied.length} write(s) by ${s.username} (${s.role}) in ${s.tenantId}: ${denied.slice(0, 5).map((d) => `${d.tbl}/${d.key}`).join(', ')}`);
  q(`INSERT INTO portal_audit (id, tenant_id, actor, role, action, details) VALUES ($1,$2,$3,$4,'access.denied_write',$5)`,
    [newId('au'), s.tenantId, s.username, s.role, JSON.stringify({ count: denied.length, sample: denied.slice(0, 10) })]).catch(() => {});
}

/** Audit trail: who recorded or changed attendance and marks, with the previous value. Unchanged rows are skipped. */
const TRAIL: Record<string, { name: string; pick: (r: any) => Record<string, unknown> }> = {
  studentAttendance: { name: 'attendance', pick: (r) => ({ studentId: r.studentId, date: r.date, status: r.status, note: r.note || undefined }) },
  examResults: { name: 'marks', pick: (r) => ({ studentId: r.studentDbId || r.studentId, examId: r.examId, classId: r.classId, subjectId: r.subjectId, total: r.isAbsent ? 'absent' : (r.totalMarksObtained ?? r.total ?? null), grade: r.grade || undefined }) },
};
async function recordTrail(req: Request, rowOps: Array<{ tbl: string; key: string; data: unknown }>) {
  const s = req.saas!;
  try {
    for (const tbl of Object.keys(TRAIL)) {
      const ops = rowOps.filter((o) => o.tbl === tbl);
      if (!ops.length) continue;
      const prev = await q(`SELECT row_key, data FROM saas_tenant_rows WHERE tenant_id=$1 AND tbl=$2 AND row_key = ANY($3)`, [s.tenantId, tbl, ops.map((o) => String(o.key))]);
      const before = new Map<string, any>(prev.rows.map((r: any) => [r.row_key, typeof r.data === 'string' ? JSON.parse(r.data) : r.data]));
      const { name, pick } = TRAIL[tbl];
      for (const op of ops) {
        const old = before.get(String(op.key));
        const was = old ? pick(old) : null;
        const now = op.data ? pick(op.data as any) : null;
        if (!was && !now) continue;
        if (was && now && JSON.stringify(was) === JSON.stringify(now)) continue;
        const action = `${name}.${!now ? 'delete' : was ? 'change' : 'record'}`;
        await q(`INSERT INTO portal_audit (id, tenant_id, actor, role, action, details) VALUES ($1,$2,$3,$4,$5,$6)`,
          [newId('au'), s.tenantId, s.username, s.role, action, JSON.stringify({ key: op.key, ...(now || was), previous: was && now ? was : undefined })]);
      }
    }
  } catch (err: any) {
    console.error('[SaaS] audit trail failed:', err?.message);
    throw new Error('Audit trail could not be written; the change was not saved.');
  }
}

// ---------------- workspace sync ----------------
router.get('/sync/pull', requireSchoolSession({ staffOnly: true }), async (req: Request, res: Response) => {
  const s = req.saas!;
  // Each role receives only the records its permissions allow (see access.ts).
  const { kv, rows } = await scopedWorkspace({ tenantId: s.tenantId!, role: s.role, username: s.username, linkedId: s.linkedId });
  res.json({ success: true, kv, rows, scoped: !ADMIN_ROLES.includes(s.role), serverTime: new Date().toISOString() });
});

router.post('/sync/push', requireSchoolSession({ write: true, staffOnly: true }), async (req: Request, res: Response) => {
  const tenant = req.saas!.tenant!;
  const tenantId = tenant.id;
  const body = req.body || {};
  let clears: string[] = Array.isArray(body.clear) ? body.clear : [];
  let kvOps: Array<{ key: string; value: unknown }> = Array.isArray(body.kv) ? body.kv : [];
  let rowOps: Array<{ tbl: string; key: string; data: unknown }> = Array.isArray(body.rows) ? body.rows : [];
  const denied: Array<{ tbl: string; key: string; reason: string }> = [];
  let ignored = 0;

  try {
    // Server-side authorisation of every change. Nothing the role is not allowed to write is stored.
    const guard = new PushGuard({ tenantId, role: req.saas!.role, username: req.saas!.username, linkedId: req.saas!.linkedId });
    if (!guard.isAdmin) {
      await guard.init();
      kvOps = kvOps.filter((op) => { const d = guard.kv(String(op?.key || '')); if (!d.allow) ignored++; return d.allow; });
      clears = clears.filter((tbl) => { const d = guard.clear(String(tbl)); if (!d.allow) { if (d.quiet) ignored++; else denied.push({ tbl, key: '*', reason: d.reason || 'Not allowed.' }); } return d.allow; });
      const okRows: typeof rowOps = [];
      for (const op of rowOps) {
        const d = await guard.row(String(op?.tbl || ''), String(op?.key ?? ''), op?.data);
        if (d.allow) okRows.push(op);
        else if (d.quiet) ignored++;
        else denied.push({ tbl: String(op?.tbl), key: String(op?.key), reason: d.reason || 'Not allowed.' });
      }
      rowOps = okRows;
      if (denied.length) recordDenied(req, denied);
    }

    // Plan limit: block adding new students beyond the plan's maximum.
    const plan = getPlan(tenant.plan);
    const newStudentKeys = rowOps.filter((o) => o.tbl === 'students' && o.data !== null).map((o) => String(o.key));
    if (plan.maxStudents > 0 && newStudentKeys.length > 0) {
      const existing = await q(
        `SELECT row_key FROM saas_tenant_rows WHERE tenant_id=$1 AND tbl='students' AND row_key = ANY($2)`,
        [tenantId, newStudentKeys]
      );
      const existingSet = new Set(existing.rows.map((r: any) => r.row_key));
      const added = newStudentKeys.filter((k) => !existingSet.has(k)).length;
      if (added > 0) {
        const c = await q(`SELECT count(*)::int AS n FROM saas_tenant_rows WHERE tenant_id=$1 AND tbl='students'`, [tenantId]);
        if ((c.rows[0]?.n || 0) + added > plan.maxStudents) {
          return res.status(402).json({
            success: false,
            code: 'PLAN_LIMIT',
            message: `Your ${plan.name} plan allows up to ${plan.maxStudents} students. Upgrade your plan to add more.`,
          });
        }
      }
    }

    for (const tbl of clears) {
      if (TABLE_NAME_RE.test(tbl)) await q(`DELETE FROM saas_tenant_rows WHERE tenant_id=$1 AND tbl=$2`, [tenantId, tbl]);
    }
    for (const op of kvOps) {
      const key = String(op?.key || '');
      if (!key || key.length > 300 || key.startsWith('saas:')) continue;
      if (op.value === null || op.value === undefined) {
        await q(`DELETE FROM saas_tenant_kv WHERE tenant_id=$1 AND key=$2`, [tenantId, key]);
      } else {
        await q(
          `INSERT INTO saas_tenant_kv (tenant_id, key, value, updated_at) VALUES ($1,$2,$3,now())
           ON CONFLICT (tenant_id, key) DO UPDATE SET value=excluded.value, updated_at=now()`,
          [tenantId, key, JSON.stringify(op.value)]
        );
      }
    }
    await recordTrail(req, rowOps);
    for (const op of rowOps) {
      const tbl = String(op?.tbl || '');
      const key = String(op?.key ?? '');
      if (!TABLE_NAME_RE.test(tbl) || !key || key.length > 500) continue;
      if (op.data === null || op.data === undefined) {
        await q(`DELETE FROM saas_tenant_rows WHERE tenant_id=$1 AND tbl=$2 AND row_key=$3`, [tenantId, tbl, key]);
      } else {
        await q(
          `INSERT INTO saas_tenant_rows (tenant_id, tbl, row_key, data, updated_at) VALUES ($1,$2,$3,$4,now())
           ON CONFLICT (tenant_id, tbl, row_key) DO UPDATE SET data=excluded.data, updated_at=now()`,
          [tenantId, tbl, key, JSON.stringify(op.data)]
        );
      }
    }
    if (rowOps.some((o) => o.tbl === 'students') || clears.includes('students')) {
      await q(
        `UPDATE saas_tenants SET student_count=(SELECT count(*) FROM saas_tenant_rows WHERE tenant_id=$1 AND tbl='students'), updated_at=now() WHERE id=$1`,
        [tenantId]
      );
    }
    res.json({ success: true, applied: kvOps.length + rowOps.length + clears.length, ignored, denied: denied.slice(0, 25), deniedCount: denied.length });
  } catch (err: any) {
    console.error('[SaaS] push failed:', err?.message);
    res.status(500).json({ success: false, message: 'Could not save changes to the server.' });
  }
});

// ---------------- platform admin ----------------
async function ensurePlatformAdmin(): Promise<void> {
  const r = await q(`SELECT count(*)::int AS n FROM saas_platform_admins`);
  if ((r.rows[0]?.n || 0) > 0) return;
  const username = (process.env.PLATFORM_ADMIN_USERNAME || '').trim();
  const password = process.env.PLATFORM_ADMIN_PASSWORD || '';
  if (username && password) {
    await q(`INSERT INTO saas_platform_admins (username, password_hash) VALUES ($1,$2)`, [username, hashSecret(password)]);
    console.log(`[SaaS] Platform admin "${username}" created from environment variables.`);
  } else if (process.env.NODE_ENV !== 'production') {
    const generated = crypto.randomBytes(9).toString('base64url');
    await q(`INSERT INTO saas_platform_admins (username, password_hash) VALUES ('platform',$1)`, [hashSecret(generated)]);
    console.log('\n[SaaS] ─────────────────────────────────────────────');
    console.log('[SaaS] Development platform admin created (shown once):');
    console.log(`[SaaS]   URL:      http://localhost:${process.env.PORT || 3000}/platform`);
    console.log('[SaaS]   Username: platform');
    console.log(`[SaaS]   Password: ${generated}`);
    console.log('[SaaS] Set PLATFORM_ADMIN_USERNAME / PLATFORM_ADMIN_PASSWORD for production.');
    console.log('[SaaS] ─────────────────────────────────────────────\n');
  } else {
    console.warn('[SaaS] No platform admin exists. Set PLATFORM_ADMIN_USERNAME and PLATFORM_ADMIN_PASSWORD and restart.');
  }
}
export const bootstrapPlatformAdmin = () => {
  ensurePlatformAdmin().catch((e) => console.error('[SaaS] platform admin bootstrap failed:', e?.message));
  const purge = () => q(`DELETE FROM saas_sessions WHERE expires_at < now()`).catch(() => {});
  purge();
  setInterval(purge, 6 * 60 * 60 * 1000).unref();
};

router.post('/platform/login', async (req: Request, res: Response) => {
  const username = clean(req.body?.username, 60);
  const password = String(req.body?.password || '');
  const key = `${getClientIp(req)}|platform|${username}`;
  const blocked = checkLoginThrottle(key);
  if (blocked) return res.status(429).json({ success: false, message: blocked });
  const r = await q(`SELECT username, password_hash FROM saas_platform_admins WHERE username=$1`, [username]);
  const a = r.rows[0];
  if (!a || !verifySecret(password, a.password_hash)) {
    recordLoginFailure(key);
    return res.status(401).json({ success: false, message: 'Incorrect username or password.' });
  }
  clearLoginFailures(key);
  const token = await createSession({ kind: 'platform', tenantId: null, username: a.username, role: 'platform_admin', displayName: a.username });
  setSessionCookie(req, res, token);
  res.json({ success: true });
});

router.get('/platform/overview', requirePlatformSession, async (_req: Request, res: Response) => {
  const r = await q(`SELECT plan, status, student_count, paid_until, trial_ends_at, created_at FROM saas_tenants`);
  const now = Date.now();
  const byStatus: Record<string, number> = {};
  const byPlan: Record<string, number> = {};
  let students = 0, mrr = 0, trialsEndingSoon = 0, newThisMonth = 0;
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  for (const t of r.rows) {
    byStatus[t.status] = (byStatus[t.status] || 0) + 1;
    byPlan[t.plan] = (byPlan[t.plan] || 0) + 1;
    students += Number(t.student_count || 0);
    if (t.status === 'active') mrr += getPlan(t.plan).priceMonthlyGbp;
    if (t.status === 'trial' && t.trial_ends_at) {
      const d = new Date(t.trial_ends_at).getTime() - now;
      if (d > 0 && d < 7 * 86400000) trialsEndingSoon++;
    }
    if (new Date(t.created_at) >= monthStart) newThisMonth++;
  }
  res.json({ success: true, totalSchools: r.rows.length, byStatus, byPlan, students, mrrGbp: mrr, trialsEndingSoon, newThisMonth });
});

router.get('/platform/tenants', requirePlatformSession, async (_req: Request, res: Response) => {
  const r = await q(
    `SELECT t.*, (SELECT coalesce(sum(octet_length(data::text)),0) FROM saas_tenant_rows WHERE tenant_id=t.id)
              + (SELECT coalesce(sum(octet_length(value::text)),0) FROM saas_tenant_kv WHERE tenant_id=t.id) AS data_bytes
       FROM saas_tenants t ORDER BY t.created_at DESC`
  );
  res.json({
    success: true,
    tenants: r.rows.map((t: any) => ({ ...publicTenant(t), ownerName: t.owner_name, ownerEmail: t.owner_email, ownerPhone: t.owner_phone, notes: t.notes, createdAt: t.created_at, lastActiveAt: t.last_active_at, dataBytes: Number(t.data_bytes || 0) })),
  });
});

const STATUSES: TenantStatus[] = ['trial', 'active', 'past_due', 'suspended', 'cancelled'];

router.patch('/platform/tenants/:id', requirePlatformSession, async (req: Request, res: Response) => {
  const t = await getTenantById(req.params.id);
  if (!t) return res.status(404).json({ success: false, message: 'School not found.' });
  const b = req.body || {};
  const plan = b.plan !== undefined ? getPlan(b.plan).id : t.plan;
  const status: TenantStatus = STATUSES.includes(b.status) ? b.status : t.status;
  const trialEndsAt = b.trialEndsAt !== undefined ? (b.trialEndsAt ? new Date(b.trialEndsAt).toISOString() : null) : t.trial_ends_at;
  const paidUntil = b.paidUntil !== undefined ? (b.paidUntil ? new Date(b.paidUntil).toISOString() : null) : t.paid_until;
  const notes = b.notes !== undefined ? clean(b.notes, 4000) : t.notes;
  const name = b.name !== undefined ? clean(b.name, 160) || t.name : t.name;
  await q(
    `UPDATE saas_tenants SET plan=$2, status=$3, trial_ends_at=$4, paid_until=$5, notes=$6, name=$7, updated_at=now() WHERE id=$1`,
    [t.id, plan, status, trialEndsAt, paidUntil, notes, name]
  );
  if (status === 'suspended' || status === 'cancelled') await destroyTenantSessions(t.id);
  await q(
    `INSERT INTO saas_billing_events (id, tenant_id, kind, note, created_by) VALUES ($1,$2,'update',$3,$4)`,
    [newId('ev'), t.id, `plan=${plan}; status=${status}`, req.saas!.username]
  );
  res.json({ success: true });
});

router.post('/platform/tenants/:id/payments', requirePlatformSession, async (req: Request, res: Response) => {
  const t = await getTenantById(req.params.id);
  if (!t) return res.status(404).json({ success: false, message: 'School not found.' });
  const months = Math.max(1, Math.min(36, parseInt(req.body?.months, 10) || 1));
  const amount = Number(req.body?.amount) || 0;
  const currency = clean(req.body?.currency || 'GBP', 8).toUpperCase();
  const reference = clean(req.body?.reference, 120);
  const plan = req.body?.plan ? getPlan(req.body.plan).id : (t.plan === 'trial' ? 'starter' : t.plan);
  const base = t.paid_until && new Date(t.paid_until) > new Date() ? new Date(t.paid_until) : new Date();
  base.setMonth(base.getMonth() + months);
  await q(`UPDATE saas_tenants SET paid_until=$2, status='active', plan=$3, updated_at=now() WHERE id=$1`, [t.id, base.toISOString(), plan]);
  await q(
    `INSERT INTO saas_billing_events (id, tenant_id, kind, amount, currency, reference, note, created_by)
     VALUES ($1,$2,'payment',$3,$4,$5,$6,$7)`,
    [newId('ev'), t.id, amount, currency, reference, `${months} month(s) of ${getPlan(plan).name}`, req.saas!.username]
  );
  res.json({ success: true, paidUntil: base.toISOString() });
});

router.get('/platform/tenants/:id/events', requirePlatformSession, async (req: Request, res: Response) => {
  const r = await q(`SELECT * FROM saas_billing_events WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 100`, [req.params.id]);
  res.json({ success: true, events: r.rows });
});

router.post('/platform/tenants/:id/reset-owner-password', requirePlatformSession, async (req: Request, res: Response) => {
  const r = await q(`SELECT id, username FROM saas_accounts WHERE tenant_id=$1 AND is_owner=true LIMIT 1`, [req.params.id]);
  const a = r.rows[0];
  if (!a) return res.status(404).json({ success: false, message: 'Owner account not found.' });
  const temp = `${crypto.randomBytes(6).toString('base64url')}7a`;
  await q(`UPDATE saas_accounts SET password_hash=$1, must_change_password=true WHERE id=$2`, [hashSecret(temp), a.id]);
  await destroyTenantSessions(req.params.id);
  res.json({ success: true, username: a.username, temporaryPassword: temp });
});

export default router;
