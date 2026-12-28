/**
 * eWebCity Edu — portal API (/api/portal/*)
 * Role-based features with every permission enforced on the server:
 *  - accounts for students and committee members (created by administrators only)
 *  - student, teacher and committee dashboards
 *  - timetables, homework + submissions, notices, meetings, audit trail
 * School records (students, staff, attendance, marks, invoices) are read from the school's stored workspace.
 */
import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { q } from '../../saas/server/saasDb';
import {
  readSession, getTenantById, slugFromHost, tenantAccess, hashSecret, validatePasswordStrength,
  destroyUserSessions, SessionInfo, TenantRow, readAppUsers, updateAppUser, hashAppUserPassword, roleGrants,
} from '../../saas/server/auth';
import { getCountryProfile } from '../../constants/countryProfiles';
import { validateMagicBytes } from '../../security/uploadGuard';
import { loadTeacherScope, subjectAllowed } from '../../saas/server/access';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const router = express.Router();
router.use(express.json({ limit: '9mb' }));

const ADMIN = ['super_admin', 'admin'];
const STAFF = [...ADMIN, 'teacher', 'accountant', 'staff'];
const newId = (p: string) => `${p}_${crypto.randomBytes(9).toString('base64url')}`;
const clean = (v: unknown, max = 300) => String(v ?? '').trim().slice(0, max);
const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();
const parseJson = <T,>(v: unknown, fallback: T): T => {
  if (v === null || v === undefined) return fallback;
  if (typeof v === 'string') { try { return JSON.parse(v) as T; } catch { return fallback; } }
  return v as T;
};

type Ctx = SessionInfo & { tenant: TenantRow };
const ctx = (req: Request) => (req as any).portal as Ctx;

/** Session + role guard. Writes are refused when the school's subscription is read-only. */
function allow(roles: string[] | 'any') {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const s = await readSession(req);
      if (!s || s.kind !== 'school' || !s.tenantId) return res.status(401).json({ success: false, message: 'Please sign in.' });
      const tenant = await getTenantById(s.tenantId);
      const hostSlug = slugFromHost(req);
      if (!tenant || (hostSlug && hostSlug !== tenant.slug)) return res.status(401).json({ success: false, message: 'Please sign in to this school.' });
      const access = tenantAccess(tenant);
      const isWrite = req.method !== 'GET' && req.method !== 'HEAD';
      if (!access.canRead || (isWrite && !access.canWrite)) return res.status(402).json({ success: false, code: 'SUBSCRIPTION_INACTIVE', message: access.reason });
      if (s.mustChange) return res.status(403).json({ success: false, code: 'PASSWORD_CHANGE_REQUIRED', message: 'Set a new password before continuing.' });
      if (roles !== 'any' && !roles.includes(s.role)) return res.status(403).json({ success: false, message: 'You do not have permission to do this.' });
      (req as any).portal = { ...s, tenant };
      next();
    } catch (err: any) {
      console.error('[portal] guard failed:', err?.message);
      res.status(500).json({ success: false, message: 'Permission check failed.' });
    }
  };
}

const wrap = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response) => {
  fn(req, res).catch((err) => {
    console.error('[portal]', req.method, req.path, err?.message);
    if (!res.headersSent) res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
  });
};

async function audit(c: Ctx, action: string, details: Record<string, unknown> = {}) {
  await q(`INSERT INTO portal_audit (id, tenant_id, actor, role, action, details) VALUES ($1,$2,$3,$4,$5,$6)`,
    [newId('au'), c.tenant.id, c.username, c.role, action, JSON.stringify(details)]).catch(() => {});
}

// ------------------------------------------------------------------ workspace readers
async function rows<T = any>(tenantId: string, tbl: string): Promise<T[]> {
  const r = await q(`SELECT data FROM saas_tenant_rows WHERE tenant_id=$1 AND tbl=$2`, [tenantId, tbl]);
  return r.rows.map((x: any) => parseJson<T>(x.data, {} as T));
}
async function rowById<T = any>(tenantId: string, tbl: string, key: string): Promise<T | null> {
  const r = await q(`SELECT data FROM saas_tenant_rows WHERE tenant_id=$1 AND tbl=$2 AND row_key=$3`, [tenantId, tbl, key]);
  return r.rows[0] ? parseJson<T>(r.rows[0].data, null as any) : null;
}
async function setting<T>(tenantId: string, name: string, fallback: T): Promise<T> {
  const r = await q(`SELECT value FROM saas_tenant_kv WHERE tenant_id=$1 AND key=$2`, [tenantId, `ls:ewebcity-edu_setting_${name}`]);
  if (!r.rows[0]) return fallback;
  return parseJson<T>(parseJson<any>(r.rows[0].value, fallback), fallback);
}

const isActiveStudent = (s: any) => {
  const st = norm(s?.status);
  return !st || st === 'active';
};

function schoolClock(tenant: TenantRow) {
  const profile = getCountryProfile(tenant.country_code);
  const tz = profile.timezone || 'UTC';
  const now = new Date();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(now);
  const wd = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(now);
  const day = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[wd] || 1;
  return { today, time, day, tz, profile };
}

async function schoolInfo(tenant: TenantRow) {
  const inst = await setting<any>(tenant.id, 'institution', {});
  const { profile } = schoolClock(tenant);
  return {
    name: inst?.name || tenant.name,
    logoUrl: inst?.logoUrl || null,
    motto: inst?.motto || inst?.slogan || null,
    currency: profile.currency,
    country: profile.countryName,
  };
}

async function findStaff(tenantId: string, linkedId?: string | null) {
  if (!linkedId) return null;
  const all = await rows<any>(tenantId, 'staff');
  return all.find((s) => s.id === linkedId || s.customStaffId === linkedId || s.pdsId === linkedId) || null;
}

/** Classes / subjects a teacher is assigned to (subject teacher or class teacher). */
async function teacherScope(tenantId: string, linkedId?: string | null) {
  const staff = await findStaff(tenantId, linkedId);
  const ids = new Set([linkedId, staff?.id, staff?.customStaffId, staff?.pdsId].filter(Boolean) as string[]);
  const out: Array<{ className: string; section: string; subject: string | null; classTeacher: boolean }> = [];
  if (!ids.size) return { staff, assignments: out };
  const mine = (a: any) => ids.has(a.teacherId) || ids.has(a.teacherCustomId);
  for (const a of await rows<any>(tenantId, 'subjectTeacherAssignments')) {
    if (mine(a) && norm(a.status) !== 'inactive') out.push({ className: a.className, section: a.sectionName || '', subject: a.subjectName || null, classTeacher: false });
  }
  for (const a of await rows<any>(tenantId, 'classTeacherAssignments')) {
    if (mine(a) && norm(a.status) !== 'inactive') out.push({ className: a.className, section: a.sectionName || '', subject: null, classTeacher: true });
  }
  return { staff, assignments: out };
}

function teacherCanUseClass(assignments: Array<{ className: string; section: string; subject: string | null }>, className: string, section: string, subject?: string) {
  return assignments.some((a) =>
    norm(a.className) === norm(className) &&
    (!a.section || !section || norm(a.section) === norm(section)) &&
    (!subject || !a.subject || norm(a.subject) === norm(subject))
  );
}

async function studentRecord(c: Ctx) {
  if (c.role !== 'student' || !c.linkedId) return null;
  return rowById<any>(c.tenant.id, 'students', c.linkedId);
}

const studentKeys = (st: any) => new Set([st?.id, st?.studentId].filter(Boolean) as string[]);

/** Committee title and permissions: from the committee account, or from a role assigned to a staff user. */
async function committeeProfile(c: Ctx): Promise<{ title: string; permissions: Record<string, boolean> }> {
  const a = await q(`SELECT title, permissions FROM saas_accounts WHERE tenant_id=$1 AND lower(username)=lower($2) AND role='committee'`, [c.tenant.id, c.username]);
  if (a.rows[0]) return { title: a.rows[0].title || 'Member', permissions: parseJson(a.rows[0].permissions, {}) };
  const g = (await roleGrants(c.tenant.id, c.username)).find((x) => x.role === 'committee');
  return { title: g?.title || 'Member', permissions: g?.permissions || {} };
}

// ------------------------------------------------------------------ notices (shared)
function roleAudience(role: string) {
  if (ADMIN.includes(role)) return 'admin';
  if (role === 'teacher') return 'teacher';
  if (role === 'student') return 'student';
  if (role === 'committee') return 'committee';
  return 'staff';
}

async function noticesFor(c: Ctx, studentClass?: string | null) {
  const { today } = schoolClock(c.tenant);
  const r = await q(
    `SELECT n.*, (SELECT 1 FROM portal_notice_reads x WHERE x.notice_id=n.id AND x.username=$2) AS is_read
       FROM portal_notices n WHERE n.tenant_id=$1 AND n.status='published' ORDER BY n.published_at DESC NULLS LAST LIMIT 200`,
    [c.tenant.id, c.username]
  );
  const aud = roleAudience(c.role);
  return r.rows
    .filter((n: any) => {
      if (n.expires_at && new Date(n.expires_at).toISOString().slice(0, 10) < today) return false;
      const roles = parseJson<string[]>(n.target_roles, []);
      const classes = parseJson<string[]>(n.target_classes, []);
      if (roles.length && !roles.includes(aud) && !(aud === 'admin')) return false;
      if (aud === 'student' && classes.length && !classes.some((k) => norm(k) === norm(studentClass))) return false;
      return true;
    })
    .map((n: any) => ({
      id: n.id, title: n.title, body: n.body, publishedAt: n.published_at, expiresAt: n.expires_at,
      targetRoles: parseJson<string[]>(n.target_roles, []), targetClasses: parseJson<string[]>(n.target_classes, []), read: Boolean(n.is_read),
    }));
}

// ------------------------------------------------------------------ bootstrap (name, role, school)
router.get('/bootstrap', allow('any'), wrap(async (req, res) => {
  const c = ctx(req);
  const school = await schoolInfo(c.tenant);
  let name = c.displayName || c.username;
  let photo: string | null = null;
  let detail = '';
  let studentClass: string | null = null;
  if (c.role === 'student') {
    const st = await studentRecord(c);
    if (!st) return res.status(403).json({ success: false, message: 'Your student record could not be found. Please contact the school office.' });
    name = st.name || name;
    photo = st.photo || st.photoUrl || null;
    studentClass = st.class || null;
    detail = [st.class, st.section ? `Section ${st.section}` : '', st.roll ? `Roll ${st.roll}` : ''].filter(Boolean).join(' | ');
  } else if (c.role === 'committee') {
    detail = (await committeeProfile(c)).title;
    const staff = await findStaff(c.tenant.id, c.linkedId);
    if (staff) { name = staff.name || name; photo = staff.photo || staff.photoUrl || null; }
  } else {
    const staff = await findStaff(c.tenant.id, c.linkedId);
    if (staff) { name = staff.name || name; photo = staff.photo || staff.photoUrl || null; detail = staff.subject || staff.designation || ''; }
  }
  const notices = await noticesFor(c, studentClass);
  const ROLE_LABEL: Record<string, string> = { super_admin: 'Administrator', admin: 'Administrator', teacher: 'Teacher', accountant: 'Accountant', staff: 'Staff', student: 'Student', committee: 'Committee Member' };
  res.json({
    success: true,
    user: { username: c.username, name, role: c.role, roleLabel: ROLE_LABEL[c.role] || c.role, detail, photo, allowedRoles: c.allowedRoles || [c.role] },
    school,
    unreadNotices: notices.filter((n) => !n.read).length,
    unreadNotifications: (await q(`SELECT count(*)::int AS n FROM portal_notifications WHERE tenant_id=$1 AND recipient=$2 AND read_at IS NULL`, [c.tenant.id, norm(c.username)])).rows[0]?.n || 0,
  });
}));


// ------------------------------------------------------------------ notifications (one row per recipient, so read state is per user)
/** Recipients are always resolved on the server from the event itself; a notification carries only what its recipient may already see. */
async function notify(tenantId: string, recipients: Iterable<string>, kind: string, title: string, body: string, link: string, except?: string) {
  const seen = new Set<string>();
  for (const raw of recipients) {
    const u = norm(raw);
    if (!u || seen.has(u) || u === norm(except)) continue;
    seen.add(u);
    await q(`INSERT INTO portal_notifications (id, tenant_id, recipient, kind, title, body, link) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [newId('nt'), tenantId, u, kind, clean(title, 160), clean(body, 300), link]).catch(() => {});
  }
}
async function adminUsernames(tenantId: string): Promise<string[]> {
  const owners = await q(`SELECT username FROM saas_accounts WHERE tenant_id=$1 AND role IN ('admin','super_admin') AND active=true`, [tenantId]);
  const app = (await readAppUsers(tenantId)).filter((u: any) => ADMIN.includes(u.role) && u.active !== false && u.isActive !== false);
  return [...owners.rows.map((r: any) => r.username), ...app.map((u: any) => u.username)];
}
async function studentUsernames(tenantId: string, className: string, section?: string | null): Promise<string[]> {
  const ids = (await rows<any>(tenantId, 'students')).filter((st) => isActiveStudent(st) && norm(st.class) === norm(className) && (!section || norm(st.section) === norm(section))).map((st) => st.id);
  if (!ids.length) return [];
  const r = await q(`SELECT username FROM saas_accounts WHERE tenant_id=$1 AND role='student' AND active=true AND linked_id = ANY($2)`, [tenantId, ids]);
  return r.rows.map((x: any) => x.username);
}
async function committeeUsernames(tenantId: string): Promise<Array<{ username: string; name: string; title: string }>> {
  const a = await q(`SELECT username, display_name, title FROM saas_accounts WHERE tenant_id=$1 AND role='committee' AND active=true`, [tenantId]);
  const g = await q(`SELECT username, title FROM saas_role_grants WHERE tenant_id=$1 AND role='committee'`, [tenantId]);
  const out = new Map<string, { username: string; name: string; title: string }>();
  for (const m of a.rows as any[]) out.set(norm(m.username), { username: norm(m.username), name: m.display_name || m.username, title: m.title || 'Member' });
  const app = new Map<string, any>((await readAppUsers(tenantId)).map((u: any) => [norm(u.username), u]));
  for (const m of g.rows as any[]) if (!out.has(norm(m.username))) out.set(norm(m.username), { username: norm(m.username), name: app.get(norm(m.username))?.name || m.username, title: m.title || 'Member' });
  return [...out.values()].sort((x, y) => x.name.localeCompare(y.name));
}

// ------------------------------------------------------------------ accounts (administrators only)
router.get('/accounts', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`SELECT id, username, display_name, role, linked_id, title, permissions, active, is_owner, created_at FROM saas_accounts WHERE tenant_id=$1 ORDER BY created_at DESC`, [c.tenant.id]);
  const students = await rows<any>(c.tenant.id, 'students');
  const byId = new Map(students.map((s) => [s.id, s]));
  res.json({
    success: true,
    accounts: r.rows.map((a: any) => {
      const st = a.role === 'student' ? byId.get(a.linked_id) : null;
      return {
        id: a.id, username: a.username, displayName: st?.name || a.display_name, role: a.role, linkedId: a.linked_id, title: a.title,
        permissions: parseJson(a.permissions, {}), active: a.active, isOwner: a.is_owner, createdAt: a.created_at,
        detail: st ? [st.class, st.section, st.roll ? `Roll ${st.roll}` : ''].filter(Boolean).join(' · ') : a.title || '',
      };
    }),
  });
}));

router.get('/accounts/student-candidates', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const students = (await rows<any>(c.tenant.id, 'students')).filter(isActiveStudent);
  const r = await q(`SELECT linked_id FROM saas_accounts WHERE tenant_id=$1 AND role='student'`, [c.tenant.id]);
  const taken = new Set(r.rows.map((x: any) => x.linked_id));
  res.json({
    success: true,
    students: students.map((s) => ({ id: s.id, studentId: s.studentId, name: s.name, class: s.class, section: s.section || '', roll: s.roll || '', hasAccount: taken.has(s.id) }))
      .sort((a, b) => String(a.class).localeCompare(String(b.class)) || String(a.name).localeCompare(String(b.name))),
  });
}));

router.post('/accounts', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const role = clean(req.body?.role, 20);
  if (!['student', 'committee'].includes(role)) return res.status(400).json({ success: false, message: 'Choose Student or Committee Member. Staff accounts are created in User Management.' });
  const username = clean(req.body?.username, 60).toLowerCase();
  const password = String(req.body?.password || '');
  if (!/^[a-z0-9._-]{3,60}$/.test(username)) return res.status(400).json({ success: false, message: 'Username: 3–60 letters, numbers, dots, dashes or underscores.' });
  const pwErr = validatePasswordStrength(password);
  if (pwErr) return res.status(400).json({ success: false, message: pwErr });
  const dup = await q(`SELECT 1 FROM saas_accounts WHERE tenant_id=$1 AND lower(username)=$2`, [c.tenant.id, username]);
  if (dup.rows[0]) return res.status(409).json({ success: false, message: 'That username is already in use.' });
  const staffUsers = await setting<any[]>(c.tenant.id, 'authUsersBackup', []);
  if (Array.isArray(staffUsers) && staffUsers.some((u) => norm(u?.username) === username)) return res.status(409).json({ success: false, message: 'A staff user already has that username.' });

  let linkedId: string | null = null;
  let displayName = clean(req.body?.displayName, 120);
  let title: string | null = null;
  let permissions: Record<string, boolean> = {};
  if (role === 'student') {
    linkedId = clean(req.body?.linkedId, 120);
    const st = linkedId ? await rowById<any>(c.tenant.id, 'students', linkedId) : null;
    if (!st) return res.status(400).json({ success: false, message: 'Choose the student this account belongs to.' });
    const existing = await q(`SELECT 1 FROM saas_accounts WHERE tenant_id=$1 AND role='student' AND linked_id=$2`, [c.tenant.id, linkedId]);
    if (existing.rows[0]) return res.status(409).json({ success: false, message: 'This student already has an account.' });
    displayName = st.name || displayName;
  } else {
    if (displayName.length < 2) return res.status(400).json({ success: false, message: 'Enter the committee member\'s full name.' });
    title = clean(req.body?.title, 80) || 'Member';
    permissions = { finance: Boolean(req.body?.permissions?.finance) };
  }
  const id = newId('acc');
  await q(
    `INSERT INTO saas_accounts (id, tenant_id, username, display_name, password_hash, role, is_owner, linked_id, title, permissions, must_change_password, email)
     VALUES ($1,$2,$3,$4,$5,$6,false,$7,$8,$9,true,$10)`,
    [id, c.tenant.id, username, displayName, hashSecret(password), role, linkedId, title, JSON.stringify(permissions), /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(req.body?.email, 200)) ? clean(req.body?.email, 200) : null]
  );
  await audit(c, 'account.create', { username, role, linkedId });
  res.status(201).json({ success: true, id });
}));

router.patch('/accounts/:id', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`SELECT * FROM saas_accounts WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  const a = r.rows[0];
  if (!a) return res.status(404).json({ success: false, message: 'Account not found.' });
  if (!['student', 'committee'].includes(a.role)) return res.status(400).json({ success: false, message: 'Staff and owner accounts are managed in User Management.' });
  const b = req.body || {};
  if (typeof b.active === 'boolean') {
    await q(`UPDATE saas_accounts SET active=$1 WHERE id=$2`, [b.active, a.id]);
    if (!b.active) await destroyUserSessions(c.tenant.id, a.username); // access removed immediately
    await audit(c, b.active ? 'account.activate' : 'account.deactivate', { username: a.username });
  }
  if (b.password) {
    const pwErr = validatePasswordStrength(String(b.password));
    if (pwErr) return res.status(400).json({ success: false, message: pwErr });
    await q(`UPDATE saas_accounts SET password_hash=$1, must_change_password=true WHERE id=$2`, [hashSecret(String(b.password)), a.id]);
    await destroyUserSessions(c.tenant.id, a.username);
    await audit(c, 'account.password_reset', { username: a.username });
  }
  if (a.role === 'committee') {
    if (b.permissions) await q(`UPDATE saas_accounts SET permissions=$1 WHERE id=$2`, [JSON.stringify({ finance: Boolean(b.permissions.finance) }), a.id]);
    if (b.title !== undefined) await q(`UPDATE saas_accounts SET title=$1 WHERE id=$2`, [clean(b.title, 80) || 'Member', a.id]);
    if (b.permissions || b.title !== undefined) await audit(c, 'account.update', { username: a.username });
  }
  res.json({ success: true });
}));

router.delete('/accounts/:id', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`SELECT username, role FROM saas_accounts WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  const a = r.rows[0];
  if (!a) return res.status(404).json({ success: false, message: 'Account not found.' });
  if (!['student', 'committee'].includes(a.role)) return res.status(400).json({ success: false, message: 'This account cannot be deleted here.' });
  await q(`DELETE FROM saas_accounts WHERE id=$1`, [req.params.id]);
  await destroyUserSessions(c.tenant.id, a.username);
  await audit(c, 'account.delete', { username: a.username });
  res.json({ success: true });
}));

// ------------------------------------------------------------------ staff users: extra roles and password resets
const GRANTABLE = ['teacher', 'accountant', 'staff', 'committee'];

router.get('/staff-users', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const users = await readAppUsers(c.tenant.id);
  const g = await q(`SELECT username, role, title, permissions FROM saas_role_grants WHERE tenant_id=$1`, [c.tenant.id]);
  const staff = await rows<any>(c.tenant.id, 'staff');
  res.json({
    success: true, grantable: GRANTABLE,
    users: users.map((u) => ({
      username: u.username, name: u.name, role: u.role, isActive: u.isActive !== false, mustChangePassword: Boolean(u.mustChangePassword),
      staffId: u.staffId || null, staffName: staff.find((s) => s.id === u.staffId)?.name || null,
      extraRoles: g.rows.filter((x: any) => norm(x.username) === norm(u.username)).map((x: any) => ({ role: x.role, title: x.title, permissions: parseJson(x.permissions, {}) })),
    })),
  });
}));

/** Replace the extra roles of one staff user. Administrator roles cannot be granted here. */
router.put('/staff-users/:username/roles', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const username = clean(req.params.username, 60);
  const users = await readAppUsers(c.tenant.id);
  const u = users.find((x) => norm(x.username) === norm(username));
  if (!u) return res.status(404).json({ success: false, message: 'Staff user not found.' });
  const wanted: string[] = Array.from(new Set((Array.isArray(req.body?.roles) ? req.body.roles : []).map((r: unknown) => String(r))));
  if (wanted.some((r) => !GRANTABLE.includes(r))) return res.status(400).json({ success: false, message: 'Only Teacher, Accountant, Staff and Committee Member can be added as extra roles.' });
  const extra = wanted.filter((r) => r !== u.role);
  await q(`DELETE FROM saas_role_grants WHERE tenant_id=$1 AND lower(username)=lower($2)`, [c.tenant.id, username]);
  for (const role of extra) {
    await q(`INSERT INTO saas_role_grants (tenant_id, username, role, title, permissions, granted_by) VALUES ($1,$2,$3,$4,$5,$6)`,
      [c.tenant.id, u.username, role, role === 'committee' ? clean(req.body?.committeeTitle, 80) || 'Member' : null,
        JSON.stringify(role === 'committee' ? { finance: Boolean(req.body?.committeeFinance) } : {}), c.username]);
  }
  await destroyUserSessions(c.tenant.id, u.username); // new roles apply from the next sign-in
  await audit(c, 'roles.assign', { username: u.username, roles: extra });
  res.json({ success: true, roles: extra });
}));

/** Administrator-issued reset: the user must choose a new password at next sign-in; all sessions end now. */
router.post('/staff-users/:username/reset-password', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const username = clean(req.params.username, 60);
  if (norm(username) === norm(c.username)) return res.status(400).json({ success: false, message: 'Use Change Password for your own account.' });
  const pwErr = validatePasswordStrength(String(req.body?.password || ''));
  if (pwErr) return res.status(400).json({ success: false, message: pwErr });
  const h = hashAppUserPassword(String(req.body.password));
  const ok = await updateAppUser(c.tenant.id, username, (u) => ({ ...u, ...h, mustChangePassword: true, failedLoginAttempts: 0, lockedUntil: undefined }));
  if (!ok) return res.status(404).json({ success: false, message: 'Staff user not found.' });
  await destroyUserSessions(c.tenant.id, username);
  await audit(c, 'account.password_reset', { username });
  res.json({ success: true });
}));

// ------------------------------------------------------------------ reference lists for forms
router.get('/options', allow(STAFF), wrap(async (req, res) => {
  const c = ctx(req);
  const [classes, sections, staff, subjects] = await Promise.all([
    rows<any>(c.tenant.id, 'classes'), rows<any>(c.tenant.id, 'sections'), rows<any>(c.tenant.id, 'staff'), rows<any>(c.tenant.id, 'masterSubjects'),
  ]);
  const scope = c.role === 'teacher' ? await teacherScope(c.tenant.id, c.linkedId) : null;
  // The school's own class order (as arranged in Academic settings) when available.
  const ordered = await setting<any[]>(c.tenant.id, 'academicClasses', []);
  const classNames = Array.isArray(ordered) && ordered.length ? ordered.map((k) => k?.name).filter(Boolean) : classes.map((k) => k.name);
  res.json({
    success: true,
    classes: Array.from(new Set(classNames)),
    sections: Array.from(new Set(sections.map((s) => s.name))).filter(Boolean),
    teachers: staff.filter((s) => s.staffType !== 'non_teaching' && (!s.status || s.status === 'active')).map((s) => ({ id: s.id, name: s.name, subject: s.subject || '' })),
    subjects: Array.from(new Set(subjects.filter((s) => s.isActive !== false).map((s) => s.name))).filter(Boolean).sort(),
    myAssignments: scope?.assignments || null,
    linkedStaff: scope ? Boolean(scope.staff) : null,
  });
}));

// ------------------------------------------------------------------ timetable
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const ttOut = (r: any) => ({ id: r.id, className: r.class_name, section: r.section, day: r.day, startTime: r.start_time, endTime: r.end_time, subject: r.subject, teacherStaffId: r.teacher_staff_id, teacherName: r.teacher_name, room: r.room });

router.get('/timetable', allow([...STAFF, 'student']), wrap(async (req, res) => {
  const c = ctx(req);
  let where = `tenant_id=$1`;
  const params: any[] = [c.tenant.id];
  if (c.role === 'student') {
    const st = await studentRecord(c);
    if (!st) return res.status(403).json({ success: false, message: 'Student record not found.' });
    params.push(norm(st.class)); where += ` AND lower(class_name)=$${params.length}`;
    params.push(norm(st.section)); where += ` AND (section='' OR lower(section)=$${params.length})`;
  } else if (req.query.mine === '1') {
    const scope = await teacherScope(c.tenant.id, c.linkedId);
    const ids = [c.linkedId, scope.staff?.id, scope.staff?.customStaffId].filter(Boolean);
    if (!ids.length) return res.json({ success: true, entries: [] });
    params.push(ids); where += ` AND teacher_staff_id = ANY($${params.length})`;
  } else {
    if (req.query.class) { params.push(norm(req.query.class)); where += ` AND lower(class_name)=$${params.length}`; }
    if (req.query.section) { params.push(norm(req.query.section)); where += ` AND (section='' OR lower(section)=$${params.length})`; }
    if (req.query.teacher) { params.push(String(req.query.teacher)); where += ` AND teacher_staff_id=$${params.length}`; }
  }
  const r = await q(`SELECT * FROM portal_timetable WHERE ${where} ORDER BY day, start_time`, params);
  res.json({ success: true, entries: r.rows.map(ttOut) });
}));

async function timetableConflict(tenantId: string, e: any, ignoreId?: string): Promise<string | null> {
  const r = await q(`SELECT * FROM portal_timetable WHERE tenant_id=$1 AND day=$2 AND start_time < $3 AND end_time > $4 AND id <> $5`,
    [tenantId, e.day, e.endTime, e.startTime, ignoreId || '']);
  for (const x of r.rows) {
    const sameClass = norm(x.class_name) === norm(e.className) && (!x.section || !e.section || norm(x.section) === norm(e.section));
    if (sameClass) return `${x.class_name}${x.section ? ` ${x.section}` : ''} already has ${x.subject} at ${x.start_time}–${x.end_time}.`;
    if (e.teacherStaffId && x.teacher_staff_id === e.teacherStaffId) return `${x.teacher_name || 'This teacher'} is already teaching ${x.class_name} at ${x.start_time}–${x.end_time}.`;
    if (e.room && x.room && norm(x.room) === norm(e.room)) return `Room ${x.room} is already used by ${x.class_name} at ${x.start_time}–${x.end_time}.`;
  }
  return null;
}

async function readTimetableBody(c: Ctx, b: any) {
  const e = {
    className: clean(b?.className, 80), section: clean(b?.section, 40), day: Number(b?.day),
    startTime: clean(b?.startTime, 5), endTime: clean(b?.endTime, 5), subject: clean(b?.subject, 120),
    teacherStaffId: clean(b?.teacherStaffId, 120) || null, teacherName: null as string | null, room: clean(b?.room, 40) || null,
  };
  if (!e.className || !e.subject) return { error: 'Class and subject are required.' };
  if (!(e.day >= 1 && e.day <= 7)) return { error: 'Choose a day.' };
  if (!TIME_RE.test(e.startTime) || !TIME_RE.test(e.endTime) || e.startTime >= e.endTime) return { error: 'Enter a valid start and end time (end after start).' };
  if (e.teacherStaffId) {
    const staff = await findStaff(c.tenant.id, e.teacherStaffId);
    if (!staff) return { error: 'Teacher not found.' };
    e.teacherStaffId = staff.id;
    e.teacherName = staff.name;
  }
  return { e };
}

router.post('/timetable', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const { e, error } = await readTimetableBody(c, req.body);
  if (!e) return res.status(400).json({ success: false, message: error });
  const conflict = await timetableConflict(c.tenant.id, e);
  if (conflict) return res.status(409).json({ success: false, message: `Timetable clash: ${conflict}` });
  const id = newId('tt');
  await q(`INSERT INTO portal_timetable (id, tenant_id, class_name, section, day, start_time, end_time, subject, teacher_staff_id, teacher_name, room) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [id, c.tenant.id, e.className, e.section, e.day, e.startTime, e.endTime, e.subject, e.teacherStaffId, e.teacherName, e.room]);
  await audit(c, 'timetable.create', { id, className: e.className, day: e.day, startTime: e.startTime });
  res.status(201).json({ success: true, id });
}));

router.patch('/timetable/:id', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const cur = await q(`SELECT 1 FROM portal_timetable WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  if (!cur.rows[0]) return res.status(404).json({ success: false, message: 'Period not found.' });
  const { e, error } = await readTimetableBody(c, req.body);
  if (!e) return res.status(400).json({ success: false, message: error });
  const conflict = await timetableConflict(c.tenant.id, e, req.params.id);
  if (conflict) return res.status(409).json({ success: false, message: `Timetable clash: ${conflict}` });
  await q(`UPDATE portal_timetable SET class_name=$3, section=$4, day=$5, start_time=$6, end_time=$7, subject=$8, teacher_staff_id=$9, teacher_name=$10, room=$11, updated_at=now() WHERE tenant_id=$1 AND id=$2`,
    [c.tenant.id, req.params.id, e.className, e.section, e.day, e.startTime, e.endTime, e.subject, e.teacherStaffId, e.teacherName, e.room]);
  await audit(c, 'timetable.update', { id: req.params.id });
  res.json({ success: true });
}));

router.delete('/timetable/:id', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  await q(`DELETE FROM portal_timetable WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  await audit(c, 'timetable.delete', { id: req.params.id });
  res.json({ success: true });
}));

// ------------------------------------------------------------------ homework
const hwOut = (h: any) => ({
  id: h.id, className: h.class_name, section: h.section, subject: h.subject, title: h.title, instructions: h.instructions,
  dueDate: h.due_date ? new Date(h.due_date).toISOString().slice(0, 10) : null, allowLate: h.allow_late,
  maxMarks: h.max_marks === null ? null : Number(h.max_marks), createdBy: h.created_by, teacherName: h.created_by_name, createdAt: h.created_at,
});
const subOut = (s: any, withFile = true) => ({
  id: s.id, homeworkId: s.homework_id, studentRowId: s.student_row_id, studentName: s.student_name, body: s.body,
  fileName: withFile ? s.file_name : undefined, hasFile: Boolean(s.file_name), submittedAt: s.submitted_at, isLate: s.is_late,
  marks: s.marks === null ? null : Number(s.marks), feedback: s.feedback, reviewedAt: s.reviewed_at,
});

/** A teacher may manage only homework they created; administrators may manage all. */
async function ownedHomework(c: Ctx, id: string) {
  const r = await q(`SELECT * FROM portal_homework WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, id]);
  const h = r.rows[0];
  if (!h) return { status: 404 as const };
  if (!ADMIN.includes(c.role) && norm(h.created_by) !== norm(c.username)) return { status: 403 as const };
  return { h };
}

router.get('/homework', allow([...ADMIN, 'teacher', 'student']), wrap(async (req, res) => {
  const c = ctx(req);
  if (c.role === 'student') {
    const st = await studentRecord(c);
    if (!st) return res.status(403).json({ success: false, message: 'Student record not found.' });
    const r = await q(
      `SELECT h.*, s.id AS sub_id, s.submitted_at, s.is_late, s.marks, s.feedback, s.body AS sub_body, s.file_name AS sub_file, s.reviewed_at
         FROM portal_homework h LEFT JOIN portal_submissions s ON s.homework_id=h.id AND s.student_row_id=$2
        WHERE h.tenant_id=$1 AND lower(h.class_name)=$3 AND (h.section='' OR lower(h.section)=$4) ORDER BY h.due_date DESC`,
      [c.tenant.id, st.id, norm(st.class), norm(st.section)]
    );
    const { today } = schoolClock(c.tenant);
    return res.json({
      success: true,
      homework: r.rows.map((h: any) => {
        const due = new Date(h.due_date).toISOString().slice(0, 10);
        const status = h.sub_id ? (h.reviewed_at ? 'reviewed' : 'submitted') : due < today ? (h.allow_late ? 'overdue' : 'closed') : 'pending';
        return {
          ...hwOut(h), status,
          submission: h.sub_id ? { id: h.sub_id, body: h.sub_body, fileName: h.sub_file, submittedAt: h.submitted_at, isLate: h.is_late, marks: h.marks === null ? null : Number(h.marks), feedback: h.feedback, reviewedAt: h.reviewed_at } : null,
        };
      }),
    });
  }
  const mineOnly = !ADMIN.includes(c.role);
  const r = await q(
    `SELECT h.*, (SELECT count(*)::int FROM portal_submissions s WHERE s.homework_id=h.id) AS submitted,
            (SELECT count(*)::int FROM portal_submissions s WHERE s.homework_id=h.id AND s.reviewed_at IS NULL) AS to_review
       FROM portal_homework h WHERE h.tenant_id=$1 ${mineOnly ? 'AND lower(h.created_by)=$2' : ''} ORDER BY h.created_at DESC`,
    mineOnly ? [c.tenant.id, norm(c.username)] : [c.tenant.id]
  );
  res.json({ success: true, homework: r.rows.map((h: any) => ({ ...hwOut(h), submitted: h.submitted, toReview: h.to_review })) });
}));

async function readHomeworkBody(c: Ctx, b: any) {
  const h = {
    className: clean(b?.className, 80), section: clean(b?.section, 40), subject: clean(b?.subject, 120), title: clean(b?.title, 200),
    instructions: clean(b?.instructions, 6000), dueDate: clean(b?.dueDate, 10), allowLate: b?.allowLate !== false,
    maxMarks: b?.maxMarks === '' || b?.maxMarks === null || b?.maxMarks === undefined ? null : Number(b.maxMarks),
  };
  if (!h.className || !h.subject || !h.title) return { error: 'Class, subject and title are required.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(h.dueDate)) return { error: 'Choose a due date.' };
  if (h.maxMarks !== null && (!Number.isFinite(h.maxMarks) || h.maxMarks <= 0 || h.maxMarks > 1000)) return { error: 'Maximum marks must be between 1 and 1000.' };
  if (c.role === 'teacher') {
    const scope = await teacherScope(c.tenant.id, c.linkedId);
    if (!teacherCanUseClass(scope.assignments, h.className, h.section, h.subject)) {
      return { error: 'You can only set homework for classes and subjects assigned to you. Ask an administrator to update your teaching assignments.', status: 403 };
    }
  }
  return { h };
}

router.post('/homework', allow([...ADMIN, 'teacher']), wrap(async (req, res) => {
  const c = ctx(req);
  const { h, error, status } = await readHomeworkBody(c, req.body) as any;
  if (!h) return res.status(status || 400).json({ success: false, message: error });
  const boot = await findStaff(c.tenant.id, c.linkedId);
  const id = newId('hw');
  await q(`INSERT INTO portal_homework (id, tenant_id, class_name, section, subject, title, instructions, due_date, allow_late, max_marks, created_by, created_by_name, teacher_staff_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
    [id, c.tenant.id, h.className, h.section, h.subject, h.title, h.instructions, h.dueDate, h.allowLate, h.maxMarks, c.username, boot?.name || c.displayName || c.username, boot?.id || null]);
  await audit(c, 'homework.create', { id, className: h.className, subject: h.subject });
  await notify(c.tenant.id, await studentUsernames(c.tenant.id, h.className, h.section), 'homework', `New homework: ${h.title}`, `${h.subject}, due ${h.dueDate}`, '/homework');
  res.status(201).json({ success: true, id });
}));

router.patch('/homework/:id', allow([...ADMIN, 'teacher']), wrap(async (req, res) => {
  const c = ctx(req);
  const own = await ownedHomework(c, req.params.id);
  if (!own.h) return res.status(own.status).json({ success: false, message: own.status === 404 ? 'Homework not found.' : 'You can only edit homework you created.' });
  const { h, error, status } = await readHomeworkBody(c, req.body) as any;
  if (!h) return res.status(status || 400).json({ success: false, message: error });
  await q(`UPDATE portal_homework SET class_name=$3, section=$4, subject=$5, title=$6, instructions=$7, due_date=$8, allow_late=$9, max_marks=$10 WHERE tenant_id=$1 AND id=$2`,
    [c.tenant.id, req.params.id, h.className, h.section, h.subject, h.title, h.instructions, h.dueDate, h.allowLate, h.maxMarks]);
  await audit(c, 'homework.update', { id: req.params.id });
  res.json({ success: true });
}));

router.delete('/homework/:id', allow([...ADMIN, 'teacher']), wrap(async (req, res) => {
  const c = ctx(req);
  const own = await ownedHomework(c, req.params.id);
  if (!own.h) return res.status(own.status).json({ success: false, message: own.status === 404 ? 'Homework not found.' : 'You can only delete homework you created.' });
  await q(`DELETE FROM portal_homework WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  await audit(c, 'homework.delete', { id: req.params.id });
  res.json({ success: true });
}));

router.get('/homework/:id/submissions', allow([...ADMIN, 'teacher']), wrap(async (req, res) => {
  const c = ctx(req);
  const own = await ownedHomework(c, req.params.id);
  if (!own.h) return res.status(own.status).json({ success: false, message: own.status === 404 ? 'Homework not found.' : 'You can only view submissions for homework you created.' });
  const r = await q(`SELECT id, homework_id, student_row_id, student_name, body, file_name, submitted_at, is_late, marks, feedback, reviewed_at FROM portal_submissions WHERE tenant_id=$1 AND homework_id=$2 ORDER BY submitted_at`, [c.tenant.id, req.params.id]);
  const students = (await rows<any>(c.tenant.id, 'students')).filter((s) => isActiveStudent(s) && norm(s.class) === norm(own.h.class_name) && (!own.h.section || norm(s.section) === norm(own.h.section)));
  const done = new Set(r.rows.map((x: any) => x.student_row_id));
  res.json({
    success: true, homework: hwOut(own.h), submissions: r.rows.map((s: any) => subOut(s)),
    notSubmitted: students.filter((s) => !done.has(s.id)).map((s) => ({ id: s.id, name: s.name, roll: s.roll || '' })),
    classSize: students.length,
  });
}));

const FILE_TYPES: Record<string, string> = { '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.txt': 'text/plain' };

router.post('/homework/:id/submit', allow(['student']), wrap(async (req, res) => {
  const c = ctx(req);
  const st = await studentRecord(c);
  if (!st || !isActiveStudent(st)) return res.status(403).json({ success: false, message: 'Student record not found.' });
  const r = await q(`SELECT * FROM portal_homework WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  const h = r.rows[0];
  // Students can only submit homework set for their own class.
  if (!h || norm(h.class_name) !== norm(st.class) || (h.section && norm(h.section) !== norm(st.section))) return res.status(404).json({ success: false, message: 'Homework not found.' });
  const prev = await q(`SELECT id, reviewed_at FROM portal_submissions WHERE homework_id=$1 AND student_row_id=$2`, [h.id, st.id]);
  if (prev.rows[0]?.reviewed_at) return res.status(409).json({ success: false, message: 'Your teacher has already reviewed this submission.' });
  const { today } = schoolClock(c.tenant);
  const due = new Date(h.due_date).toISOString().slice(0, 10);
  const isLate = today > due;
  if (isLate && !h.allow_late) return res.status(409).json({ success: false, message: 'The due date has passed and late submissions are not accepted.' });
  const body = clean(req.body?.body, 20000);
  let fileName: string | null = null, fileType: string | null = null, fileB64: string | null = null;
  if (req.body?.file?.data) {
    fileName = clean(req.body.file.name, 160).replace(/[^\w.\- ()]/g, '_');
    const ext = (fileName.match(/\.[A-Za-z0-9]+$/)?.[0] || '').toLowerCase();
    if (!FILE_TYPES[ext]) return res.status(400).json({ success: false, message: 'Allowed file types: PDF, PNG, JPG, DOCX or TXT.' });
    const buf = Buffer.from(String(req.body.file.data), 'base64');
    if (!buf.length || buf.length > 5 * 1024 * 1024) return res.status(400).json({ success: false, message: 'The file must be smaller than 5 MB.' });
    const sigOk = ext === '.txt' ? !buf.includes(0) : ext === '.docx' ? buf[0] === 0x50 && buf[1] === 0x4b : validateMagicBytes(buf, ext);
    if (!sigOk) return res.status(400).json({ success: false, message: 'The file content does not match its type.' });
    fileType = FILE_TYPES[ext];
    fileB64 = buf.toString('base64');
  }
  if (!body && !fileB64) return res.status(400).json({ success: false, message: 'Write your answer or attach a file.' });
  if (prev.rows[0]) {
    await q(`UPDATE portal_submissions SET body=$2, file_name=COALESCE($3,file_name), file_type=COALESCE($4,file_type), file_b64=COALESCE($5,file_b64), submitted_at=now(), is_late=$6 WHERE id=$1`,
      [prev.rows[0].id, body, fileName, fileType, fileB64, isLate]);
  } else {
    await q(`INSERT INTO portal_submissions (id, tenant_id, homework_id, student_row_id, student_name, body, file_name, file_type, file_b64, is_late) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [newId('sub'), c.tenant.id, h.id, st.id, st.name, body, fileName, fileType, fileB64, isLate]);
  }
  res.json({ success: true, isLate });
}));

router.patch('/submissions/:id', allow([...ADMIN, 'teacher']), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`SELECT s.*, h.created_by, h.max_marks FROM portal_submissions s JOIN portal_homework h ON h.id=s.homework_id WHERE s.tenant_id=$1 AND s.id=$2`, [c.tenant.id, req.params.id]);
  const s = r.rows[0];
  if (!s) return res.status(404).json({ success: false, message: 'Submission not found.' });
  if (!ADMIN.includes(c.role) && norm(s.created_by) !== norm(c.username)) return res.status(403).json({ success: false, message: 'You can only review submissions for homework you created.' });
  const marksRaw = req.body?.marks;
  const marks = marksRaw === '' || marksRaw === null || marksRaw === undefined ? null : Number(marksRaw);
  if (marks !== null) {
    const max = s.max_marks === null ? 1000 : Number(s.max_marks);
    if (!Number.isFinite(marks) || marks < 0 || marks > max) return res.status(400).json({ success: false, message: `Marks must be between 0 and ${max}.` });
  }
  await q(`UPDATE portal_submissions SET marks=$2, feedback=$3, reviewed_at=now(), reviewed_by=$4 WHERE id=$1`, [s.id, marks, clean(req.body?.feedback, 4000), c.username]);
  await audit(c, 'submission.review', { id: s.id, marks });
  { // only the student who handed the work in is told
    const acc = await q(`SELECT username FROM saas_accounts WHERE tenant_id=$1 AND role='student' AND active=true AND linked_id=$2`, [c.tenant.id, s.student_row_id]);
    const hw = await q(`SELECT title FROM portal_homework WHERE id=$1`, [s.homework_id]);
    await notify(c.tenant.id, acc.rows.map((x: any) => x.username), 'feedback', `Feedback on: ${hw.rows[0]?.title || 'your homework'}`, marks === null ? 'Your teacher reviewed your work.' : 'Your teacher reviewed and marked your work.', '/homework');
  }
  res.json({ success: true });
}));

router.get('/submissions/:id/file', allow([...ADMIN, 'teacher', 'student']), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`SELECT s.file_name, s.file_type, s.file_b64, s.student_row_id, h.created_by FROM portal_submissions s JOIN portal_homework h ON h.id=s.homework_id WHERE s.tenant_id=$1 AND s.id=$2`, [c.tenant.id, req.params.id]);
  const s = r.rows[0];
  const permitted = s && (ADMIN.includes(c.role) || (c.role === 'teacher' && norm(s.created_by) === norm(c.username)) || (c.role === 'student' && s.student_row_id === c.linkedId));
  if (!s || !permitted || !s.file_b64) return res.status(404).json({ success: false, message: 'File not found.' });
  res.setHeader('Content-Type', s.file_type || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${String(s.file_name).replace(/"/g, '')}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(Buffer.from(s.file_b64, 'base64'));
}));

// ------------------------------------------------------------------ notices
router.get('/notices', allow('any'), wrap(async (req, res) => {
  const c = ctx(req);
  if (req.query.manage === '1') {
    if (!ADMIN.includes(c.role)) return res.status(403).json({ success: false, message: 'You do not have permission to manage notices.' });
    const r = await q(`SELECT * FROM portal_notices WHERE tenant_id=$1 ORDER BY created_at DESC`, [c.tenant.id]);
    const { today } = schoolClock(c.tenant);
    return res.json({
      success: true,
      notices: r.rows.map((n: any) => {
        const exp = n.expires_at ? new Date(n.expires_at).toISOString().slice(0, 10) : null;
        return { id: n.id, title: n.title, body: n.body, targetRoles: parseJson(n.target_roles, []), targetClasses: parseJson(n.target_classes, []), status: n.status === 'published' && exp && exp < today ? 'expired' : n.status, expiresAt: exp, publishedAt: n.published_at, createdBy: n.created_by, createdAt: n.created_at };
      }),
    });
  }
  const st = c.role === 'student' ? await studentRecord(c) : null;
  res.json({ success: true, notices: await noticesFor(c, st?.class) });
}));

const AUDIENCES = ['admin', 'teacher', 'staff', 'student', 'committee'];
function readNoticeBody(b: any) {
  const n = {
    title: clean(b?.title, 200), body: clean(b?.body, 8000),
    targetRoles: (Array.isArray(b?.targetRoles) ? b.targetRoles : []).filter((r: string) => AUDIENCES.includes(r)),
    targetClasses: (Array.isArray(b?.targetClasses) ? b.targetClasses : []).map((k: unknown) => clean(k, 80)).filter(Boolean).slice(0, 60),
    status: b?.status === 'published' ? 'published' : 'draft',
    expiresAt: /^\d{4}-\d{2}-\d{2}$/.test(String(b?.expiresAt || '')) ? String(b.expiresAt) : null,
  };
  if (!n.title || !n.body) return { error: 'Title and message are required.' };
  return { n };
}

router.post('/notices', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const { n, error } = readNoticeBody(req.body);
  if (!n) return res.status(400).json({ success: false, message: error });
  const id = newId('nt');
  await q(`INSERT INTO portal_notices (id, tenant_id, title, body, target_roles, target_classes, status, expires_at, published_at, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [id, c.tenant.id, n.title, n.body, JSON.stringify(n.targetRoles), JSON.stringify(n.targetClasses), n.status, n.expiresAt, n.status === 'published' ? new Date().toISOString() : null, c.username]);
  await audit(c, n.status === 'published' ? 'notice.publish' : 'notice.draft', { id, title: n.title });
  res.status(201).json({ success: true, id });
}));

router.patch('/notices/:id', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const cur = await q(`SELECT status, published_at FROM portal_notices WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  if (!cur.rows[0]) return res.status(404).json({ success: false, message: 'Notice not found.' });
  const { n, error } = readNoticeBody(req.body);
  if (!n) return res.status(400).json({ success: false, message: error });
  const publishedAt = n.status === 'published' ? cur.rows[0].published_at || new Date().toISOString() : null;
  await q(`UPDATE portal_notices SET title=$3, body=$4, target_roles=$5, target_classes=$6, status=$7, expires_at=$8, published_at=$9 WHERE tenant_id=$1 AND id=$2`,
    [c.tenant.id, req.params.id, n.title, n.body, JSON.stringify(n.targetRoles), JSON.stringify(n.targetClasses), n.status, n.expiresAt, publishedAt]);
  await audit(c, 'notice.update', { id: req.params.id, status: n.status });
  res.json({ success: true });
}));

router.delete('/notices/:id', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  await q(`DELETE FROM portal_notices WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  await audit(c, 'notice.delete', { id: req.params.id });
  res.json({ success: true });
}));

router.post('/notices/:id/read', allow('any'), wrap(async (req, res) => {
  const c = ctx(req);
  const st = c.role === 'student' ? await studentRecord(c) : null;
  const visible = (await noticesFor(c, st?.class)).some((n) => n.id === req.params.id);
  if (!visible) return res.status(404).json({ success: false, message: 'Notice not found.' });
  await q(`INSERT INTO portal_notice_reads (notice_id, tenant_id, username) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [req.params.id, c.tenant.id, c.username]);
  res.json({ success: true });
}));

// ------------------------------------------------------------------ meetings (governance)
const mtOut = (m: any) => ({
  id: m.id, title: m.title, date: new Date(m.meeting_date).toISOString().slice(0, 10), time: m.meeting_time, location: m.location,
  agenda: m.agenda, minutes: m.minutes, decisions: m.decisions, status: m.status, actions: parseJson<any[]>(m.actions, []),
});

router.get('/meetings', allow([...ADMIN, 'committee']), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`SELECT * FROM portal_meetings WHERE tenant_id=$1 ORDER BY meeting_date DESC`, [c.tenant.id]);
  res.json({ success: true, meetings: r.rows.map(mtOut) });
}));

function readMeetingBody(b: any) {
  const m = {
    title: clean(b?.title, 200), date: clean(b?.date, 10), time: clean(b?.time, 5) || null, location: clean(b?.location, 200) || null,
    agenda: clean(b?.agenda, 8000), minutes: clean(b?.minutes, 20000), decisions: clean(b?.decisions, 8000),
    status: ['scheduled', 'completed', 'cancelled'].includes(b?.status) ? b.status : 'scheduled',
    actions: (Array.isArray(b?.actions) ? b.actions : []).slice(0, 50).map((a: any) => ({
      id: clean(a?.id, 40) || newId('act'), text: clean(a?.text, 400), owner: clean(a?.owner, 60).toLowerCase(), ownerName: clean(a?.ownerName, 120),
      due: /^\d{4}-\d{2}-\d{2}$/.test(String(a?.due || '')) ? a.due : null, done: Boolean(a?.done),
    })).filter((a: any) => a.text),
  };
  if (!m.title || !/^\d{4}-\d{2}-\d{2}$/.test(m.date)) return { error: 'Title and date are required.' };
  return { m };
}

router.post('/meetings', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const { m, error } = readMeetingBody(req.body);
  if (!m) return res.status(400).json({ success: false, message: error });
  const id = newId('mt');
  await q(`INSERT INTO portal_meetings (id, tenant_id, title, meeting_date, meeting_time, location, agenda, minutes, decisions, status, actions, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [id, c.tenant.id, m.title, m.date, m.time, m.location, m.agenda, m.minutes, m.decisions, m.status, JSON.stringify(m.actions), c.username]);
  await audit(c, 'meeting.create', { id, title: m.title });
  for (const a of m.actions) if (a.owner) await notify(c.tenant.id, [a.owner], 'action', `Action assigned to you: ${a.text}`, `${m.title}${a.due ? `, due ${a.due}` : ''}`, '/meetings', c.username);
  res.status(201).json({ success: true, id });
}));

router.patch('/meetings/:id', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const cur = await q(`SELECT actions FROM portal_meetings WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  if (!cur.rows[0]) return res.status(404).json({ success: false, message: 'Meeting not found.' });
  const { m, error } = readMeetingBody(req.body);
  if (!m) return res.status(400).json({ success: false, message: error });
  await q(`UPDATE portal_meetings SET title=$3, meeting_date=$4, meeting_time=$5, location=$6, agenda=$7, minutes=$8, decisions=$9, status=$10, actions=$11 WHERE tenant_id=$1 AND id=$2`,
    [c.tenant.id, req.params.id, m.title, m.date, m.time, m.location, m.agenda, m.minutes, m.decisions, m.status, JSON.stringify(m.actions)]);
  await audit(c, 'meeting.update', { id: req.params.id });
  {
    const before = new Map<string, string>(parseJson<any[]>(cur.rows[0].actions, []).map((a: any) => [a.id, a.owner]));
    for (const a of m.actions) if (a.owner && before.get(a.id) !== a.owner) await notify(c.tenant.id, [a.owner], 'action', `Action assigned to you: ${a.text}`, `${m.title}${a.due ? `, due ${a.due}` : ''}`, '/meetings', c.username);
  }
  res.json({ success: true });
}));

router.delete('/meetings/:id', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  await q(`DELETE FROM portal_meetings WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  await audit(c, 'meeting.delete', { id: req.params.id });
  res.json({ success: true });
}));

/** A committee member may mark only the actions assigned to them as done. */
router.post('/meetings/:id/actions/:actionId', allow(['committee']), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`SELECT actions FROM portal_meetings WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  if (!r.rows[0]) return res.status(404).json({ success: false, message: 'Meeting not found.' });
  const actions = parseJson<any[]>(r.rows[0].actions, []);
  const a = actions.find((x) => x.id === req.params.actionId);
  if (!a) return res.status(404).json({ success: false, message: 'Action not found.' });
  if (norm(a.owner) !== norm(c.username)) return res.status(403).json({ success: false, message: 'This action is assigned to someone else.' });
  a.done = Boolean(req.body?.done);
  a.doneAt = a.done ? new Date().toISOString() : null;
  await q(`UPDATE portal_meetings SET actions=$3 WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id, JSON.stringify(actions)]);
  await audit(c, 'meeting.action', { meetingId: req.params.id, actionId: a.id, done: a.done });
  res.json({ success: true });
}));

router.get('/committee-members', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  res.json({ success: true, members: await committeeUsernames(c.tenant.id) });
}));

router.get('/audit', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const type = clean(req.query.type, 20);
  const like = ['attendance', 'marks', 'access', 'account', 'staff', 'approval'].includes(type) ? `${type}.%` : '%';
  const r = await q(`SELECT actor, role, action, details, at FROM portal_audit WHERE tenant_id=$1 AND action LIKE $2 ORDER BY at DESC LIMIT 300`, [c.tenant.id, like]);
  const names = new Map<string, string>();
  if (r.rows.some((e: any) => /^(attendance|marks)\./.test(e.action))) {
    for (const st of await rows<any>(c.tenant.id, 'students')) names.set(st.id, st.name);
    for (const m of await rows<any>(c.tenant.id, 'masterSubjects')) names.set(m.id, m.name);
    for (const m of await rows<any>(c.tenant.id, 'curriculumMappings')) if (m?.id) names.set(m.id, m.name);
  }
  res.json({ success: true, events: r.rows.map((e: any) => {
    const d = parseJson<any>(e.details, {});
    return { ...e, details: { ...d, studentName: names.get(d.studentId) || undefined, subjectName: names.get(d.subjectId) || undefined } };
  }) });
}));

// ------------------------------------------------------------------ dashboards
function attendanceSummary(records: any[]) {
  const s = { present: 0, absent: 0, late: 0, leave: 0, total: 0, percent: null as number | null };
  for (const r of records) {
    if (r.status === 'present') s.present++; else if (r.status === 'absent') s.absent++; else if (r.status === 'late') s.late++; else if (r.status === 'leave') s.leave++; else continue;
    s.total++;
  }
  // Attended = present + late. Only days with a recorded mark count; future days and holidays are never counted.
  s.percent = s.total ? Math.round(((s.present + s.late) / s.total) * 1000) / 10 : null;
  return s;
}

async function publishedResults(tenantId: string, st: any) {
  const terms = await setting<any[]>(tenantId, 'examTerms', []);
  const published = new Map((Array.isArray(terms) ? terms : []).filter((t) => ['published', 'completed'].includes(t?.status)).map((t) => [t.id, t]));
  const allTerms = new Map<string, any>((Array.isArray(terms) ? terms : []).map((t) => [t.id, t]));
  // Marks reach students only when the administrator has published them: either the batch itself is published,
  // or the whole exam is published and the batch is not waiting in draft, submitted or returned state.
  const ms = await q(`SELECT exam_id, class_id, subject_id, status FROM portal_marks_status WHERE tenant_id=$1`, [tenantId]);
  const batch = new Map<string, string>(ms.rows.map((b: any) => [`${b.exam_id}|${b.class_id}|${b.subject_id}`, b.status]));
  const visible = (r: any) => {
    const s = batch.get(`${r.examId}|${r.classId}|${r.subjectId}`);
    return s === 'published' || (published.has(r.examId) && (!s || s === 'approved'));
  };
  const keys = studentKeys(st);
  const subjects = new Map<string, string>((await rows<any>(tenantId, 'masterSubjects')).map((s) => [s.id, s.name]));
  for (const m of await rows<any>(tenantId, 'curriculumMappings')) if (m?.id) subjects.set(m.id, m.name);
  return (await rows<any>(tenantId, 'examResults'))
    .filter((r) => r.examId && (keys.has(r.studentDbId) || keys.has(r.studentId)) && (r.subjectId || r.subjectCode) && visible(r))
    .map((r) => ({
      examId: r.examId, exam: (allTerms.get(r.examId) || {}).name || r.examId, year: (allTerms.get(r.examId) || {}).year,
      subject: subjects.get(r.subjectId) || r.subjectCode || 'Subject',
      marks: r.isAbsent ? null : (r.totalMarksObtained ?? r.total ?? null), outOf: r.totalMarks ?? null, grade: r.grade || r.letterGrade || null, absent: Boolean(r.isAbsent),
    }));
}

async function studentFees(tenantId: string, st: any) {
  const keys = studentKeys(st);
  const invoices = (await rows<any>(tenantId, 'invoices')).filter((i) => keys.has(i.studentId) && i.status === 'posted');
  const receipts = (await rows<any>(tenantId, 'receipts')).filter((r) => keys.has(r.studentId) && r.status === 'posted');
  const invoiced = invoices.reduce((a, i) => a + (Number(i.totalAmountMinor) || 0), 0);
  const paid = receipts.reduce((a, r) => a + (Number(r.amountMinor) || 0), 0);
  return {
    invoicedMinor: invoiced, paidMinor: paid, balanceMinor: invoiced - paid,
    invoices: invoices.sort((a, b) => String(b.date).localeCompare(String(a.date))).map((i) => ({ id: i.id, invoiceNo: i.invoiceNo, date: i.date, dueDate: i.dueDate, amountMinor: i.totalAmountMinor })),
    receipts: receipts.sort((a, b) => String(b.date).localeCompare(String(a.date))).map((r) => ({ id: r.id, receiptNo: r.receiptNo, date: r.date, amountMinor: r.amountMinor, method: r.paymentMethod })),
  };
}

router.get('/student/dashboard', allow(['student']), wrap(async (req, res) => {
  const c = ctx(req);
  const st = await studentRecord(c);
  if (!st) return res.status(403).json({ success: false, message: 'Your student record could not be found. Please contact the school office.' });
  const clock = schoolClock(c.tenant);
  const tt = await q(`SELECT * FROM portal_timetable WHERE tenant_id=$1 AND lower(class_name)=$2 AND (section='' OR lower(section)=$3) AND day=$4 ORDER BY start_time`,
    [c.tenant.id, norm(st.class), norm(st.section), clock.day]);
  const att = (await rows<any>(c.tenant.id, 'studentAttendance')).filter((a) => a.studentId === st.id);
  const routines = (await rows<any>(c.tenant.id, 'examRoutines')).filter((r) => norm(r.className) === norm(st.class) && String(r.examDate) >= clock.today)
    .sort((a, b) => String(a.examDate).localeCompare(String(b.examDate))).slice(0, 8)
    .map((r) => ({ subject: r.subjectName, date: r.examDate, startTime: r.startTime, endTime: r.endTime, room: r.roomName || r.roomNo || '' }));
  res.json({
    success: true,
    profile: { name: st.name, studentId: st.studentId, class: st.class, section: st.section || '', roll: st.roll || '', photo: st.photo || st.photoUrl || null, session: st.session || '' },
    now: { date: clock.today, time: clock.time, day: clock.day },
    todayClasses: tt.rows.map((r: any) => ({ ...ttOut(r), state: clock.time >= r.end_time ? 'completed' : clock.time >= r.start_time ? 'ongoing' : 'upcoming' })),
    attendance: { ...attendanceSummary(att), recent: att.sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 60).map((a) => ({ date: a.date, status: a.status, note: a.note || '' })) },
    upcomingExams: routines,
    results: await publishedResults(c.tenant.id, st),
    fees: await studentFees(c.tenant.id, st),
    currency: clock.profile.currency,
  });
}));

router.get('/staff/dashboard', allow(STAFF), wrap(async (req, res) => {
  const c = ctx(req);
  const clock = schoolClock(c.tenant);
  const scope = await teacherScope(c.tenant.id, c.linkedId);
  const students = (await rows<any>(c.tenant.id, 'students')).filter(isActiveStudent);
  const seen = new Set<string>();
  const classes = scope.assignments
    .filter((a) => { const k = `${norm(a.className)}|${norm(a.section)}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .map((a) => ({
      className: a.className, section: a.section,
      subjects: Array.from(new Set(scope.assignments.filter((x) => norm(x.className) === norm(a.className) && norm(x.section) === norm(a.section) && x.subject).map((x) => x.subject))),
      classTeacher: scope.assignments.some((x) => x.classTeacher && norm(x.className) === norm(a.className) && norm(x.section) === norm(a.section)),
      students: students.filter((s) => norm(s.class) === norm(a.className) && (!a.section || norm(s.section) === norm(a.section))).length,
    }));
  const staffIds = [c.linkedId, scope.staff?.id, scope.staff?.customStaffId].filter(Boolean);
  const tt = staffIds.length ? await q(`SELECT * FROM portal_timetable WHERE tenant_id=$1 AND teacher_staff_id = ANY($2) AND day=$3 ORDER BY start_time`, [c.tenant.id, staffIds, clock.day]) : { rows: [] as any[] };
  const hw = await q(
    `SELECT h.id, h.title, h.class_name, h.section, h.subject, h.due_date,
            (SELECT count(*)::int FROM portal_submissions s WHERE s.homework_id=h.id) AS submitted,
            (SELECT count(*)::int FROM portal_submissions s WHERE s.homework_id=h.id AND s.reviewed_at IS NULL) AS to_review
       FROM portal_homework h WHERE h.tenant_id=$1 AND lower(h.created_by)=$2 ORDER BY h.due_date DESC LIMIT 20`,
    [c.tenant.id, norm(c.username)]
  );
  const classNames = new Set(classes.map((k) => norm(k.className)));
  const exams = (await rows<any>(c.tenant.id, 'examRoutines')).filter((r) => String(r.examDate) >= clock.today && (!classNames.size || classNames.has(norm(r.className))))
    .sort((a, b) => String(a.examDate).localeCompare(String(b.examDate))).slice(0, 6)
    .map((r) => ({ className: r.className, subject: r.subjectName, date: r.examDate, startTime: r.startTime }));
  // Attendance tasks: assigned classes with no attendance recorded today
  const todays = (await rows<any>(c.tenant.id, 'studentAttendance')).filter((a) => a.date === clock.today);
  const markedStudents = new Set(todays.map((a) => a.studentId));
  const attendanceTasks = classes.filter((k) => k.students > 0).map((k) => {
    const roster = students.filter((s) => norm(s.class) === norm(k.className) && (!k.section || norm(s.section) === norm(k.section)));
    return { className: k.className, section: k.section, students: roster.length, marked: roster.filter((s) => markedStudents.has(s.id)).length };
  });
  res.json({
    success: true,
    linkedStaff: scope.staff ? { name: scope.staff.name, designation: scope.staff.designation, subject: scope.staff.subject || '', photo: scope.staff.photo || null } : null,
    now: { date: clock.today, time: clock.time, day: clock.day },
    classes,
    todayClasses: tt.rows.map((r: any) => ({ ...ttOut(r), state: clock.time >= r.end_time ? 'completed' : clock.time >= r.start_time ? 'ongoing' : 'upcoming' })),
    homework: hw.rows.map((h: any) => ({ id: h.id, title: h.title, className: h.class_name, section: h.section, subject: h.subject, dueDate: new Date(h.due_date).toISOString().slice(0, 10), submitted: h.submitted, toReview: h.to_review })),
    upcomingExams: exams,
    attendanceTasks,
  });
}));

router.get('/committee/dashboard', allow(['committee']), wrap(async (req, res) => {
  const c = ctx(req);
  const clock = schoolClock(c.tenant);
  const prof = await committeeProfile(c);
  const perms = prof.permissions;
  const students = (await rows<any>(c.tenant.id, 'students')).filter(isActiveStudent);
  const staff = (await rows<any>(c.tenant.id, 'staff')).filter((s) => !s.status || s.status === 'active');
  const byClass = new Map<string, number>();
  for (const s of students) byClass.set(s.class || 'Unassigned', (byClass.get(s.class || 'Unassigned') || 0) + 1);
  const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const att = (await rows<any>(c.tenant.id, 'studentAttendance')).filter((a) => String(a.date) >= since && String(a.date) <= clock.today);
  let finance: any = null;
  if (perms.finance) {
    const year = clock.today.slice(0, 4);
    const invoices = (await rows<any>(c.tenant.id, 'invoices')).filter((i) => i.status === 'posted');
    const receipts = (await rows<any>(c.tenant.id, 'receipts')).filter((r) => r.status === 'posted');
    const invoiced = invoices.reduce((a, i) => a + (Number(i.totalAmountMinor) || 0), 0);
    const paid = receipts.reduce((a, r) => a + (Number(r.amountMinor) || 0), 0);
    finance = {
      collectedThisYearMinor: receipts.filter((r) => String(r.date).startsWith(year)).reduce((a, r) => a + (Number(r.amountMinor) || 0), 0),
      collectedThisMonthMinor: receipts.filter((r) => String(r.date).startsWith(clock.today.slice(0, 7))).reduce((a, r) => a + (Number(r.amountMinor) || 0), 0),
      outstandingMinor: invoiced - paid,
    };
  }
  const mt = await q(`SELECT * FROM portal_meetings WHERE tenant_id=$1 ORDER BY meeting_date DESC`, [c.tenant.id]);
  const meetings = mt.rows.map(mtOut);
  const myActions = meetings.flatMap((m) => m.actions.filter((a: any) => norm(a.owner) === norm(c.username)).map((a: any) => ({ ...a, meetingId: m.id, meetingTitle: m.title })));
  res.json({
    success: true,
    title: prof.title,
    totals: { students: students.length, boys: students.filter((s) => /^(male|boy|m)$/i.test(String(s.gender || ''))).length, girls: students.filter((s) => /^(female|girl|f)$/i.test(String(s.gender || ''))).length, staff: staff.length, teachers: staff.filter((s) => s.staffType !== 'non_teaching').length },
    enrolmentByClass: Array.from(byClass, ([name, count]) => ({ name, count })),
    attendance30d: attendanceSummary(att),
    finance, financePermitted: Boolean(perms.finance), currency: clock.profile.currency,
    upcomingMeetings: meetings.filter((m) => m.date >= clock.today && m.status === 'scheduled').reverse(),
    myActions,
  });
}));

// ------------------------------------------------------------------ shared upload reader
const UPLOAD_TYPES: Record<string, string> = { ...FILE_TYPES, '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
function readUpload(file: any): { error: string } | { name: string; type: string; b64: string } {
  const name = clean(file?.name, 160).replace(/[^\w.\- ()]/g, '_');
  const ext = (name.match(/\.[A-Za-z0-9]+$/)?.[0] || '').toLowerCase();
  if (!UPLOAD_TYPES[ext]) return { error: 'Allowed file types: PDF, PNG, JPG, DOCX, PPTX, XLSX or TXT.' };
  const buf = Buffer.from(String(file?.data || ''), 'base64');
  if (!buf.length || buf.length > 5 * 1024 * 1024) return { error: 'The file must be smaller than 5 MB.' };
  const zip = ['.docx', '.pptx', '.xlsx'].includes(ext);
  const ok = ext === '.txt' ? !buf.includes(0) : zip ? buf[0] === 0x50 && buf[1] === 0x4b : validateMagicBytes(buf, ext);
  if (!ok) return { error: 'The file content does not match its type.' };
  return { name, type: UPLOAD_TYPES[ext], b64: buf.toString('base64') };
}
function sendFile(res: Response, name: string, type: string, b64: string) {
  res.setHeader('Content-Type', type || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${String(name).replace(/"/g, '')}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(Buffer.from(b64, 'base64'));
}
const safeLink = (v: unknown) => { const u = clean(v, 500); return /^https:\/\/[^\s<>"']+$/i.test(u) ? u : ''; };
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isoDay = (v: any) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));

// ------------------------------------------------------------------ learning materials
const matOut = (m: any) => ({ id: m.id, className: m.class_name, section: m.section, subject: m.subject, title: m.title, description: m.description, linkUrl: m.link_url || '', fileName: m.file_name || '', createdBy: m.created_by, createdAt: m.created_at });

async function materialVisible(c: Ctx, m: any): Promise<boolean> {
  if (ADMIN.includes(c.role)) return true;
  if (c.role === 'teacher') {
    if (norm(m.created_by) === norm(c.username)) return true;
    const { assignments } = await teacherScope(c.tenant.id, c.linkedId);
    return teacherCanUseClass(assignments, m.class_name, m.section);
  }
  if (c.role === 'student') {
    const st = await studentRecord(c);
    return Boolean(st && isActiveStudent(st) && norm(st.class) === norm(m.class_name) && (!m.section || norm(m.section) === norm(st.section)));
  }
  return false;
}

router.get('/materials', allow([...ADMIN, 'teacher', 'student']), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`SELECT id, class_name, section, subject, title, description, link_url, file_name, created_by, created_at FROM portal_materials WHERE tenant_id=$1 ORDER BY created_at DESC`, [c.tenant.id]);
  const out = [];
  for (const m of r.rows) if (await materialVisible(c, m)) out.push({ ...matOut(m), mine: norm(m.created_by) === norm(c.username) });
  res.json({ success: true, materials: out });
}));

router.post('/materials', allow([...ADMIN, 'teacher']), wrap(async (req, res) => {
  const c = ctx(req); const b = req.body || {};
  const className = clean(b.className, 80), section = clean(b.section, 40), subject = clean(b.subject, 120), title = clean(b.title, 160);
  if (!className || !subject || !title) return res.status(400).json({ success: false, message: 'Class, subject and title are required.' });
  if (c.role === 'teacher') {
    const { assignments } = await teacherScope(c.tenant.id, c.linkedId);
    if (!teacherCanUseClass(assignments, className, section, subject)) return res.status(403).json({ success: false, message: 'You can share materials only with classes and subjects assigned to you.' });
  }
  if (b.linkUrl && !safeLink(b.linkUrl)) return res.status(400).json({ success: false, message: 'The link must start with https://' });
  let f: { name: string; type: string; b64: string } | null = null;
  if (b.file?.data) { const u = readUpload(b.file); if ('error' in u) return res.status(400).json({ success: false, message: u.error }); f = u; }
  if (!f && !safeLink(b.linkUrl)) return res.status(400).json({ success: false, message: 'Attach a file or add a link.' });
  const id = newId('mat');
  await q(`INSERT INTO portal_materials (id, tenant_id, class_name, section, subject, title, description, link_url, file_name, file_type, file_b64, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [id, c.tenant.id, className, section, subject, title, clean(b.description, 2000), safeLink(b.linkUrl) || null, f?.name || null, f?.type || null, f?.b64 || null, c.username]);
  await audit(c, 'material.create', { id, title, className, subject });
  res.json({ success: true, id });
}));

router.delete('/materials/:id', allow([...ADMIN, 'teacher']), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`SELECT id, title, created_by FROM portal_materials WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  const m = r.rows[0];
  if (!m || (!ADMIN.includes(c.role) && norm(m.created_by) !== norm(c.username))) return res.status(404).json({ success: false, message: 'Material not found.' });
  await q(`DELETE FROM portal_materials WHERE id=$1`, [m.id]);
  await audit(c, 'material.delete', { id: m.id, title: m.title });
  res.json({ success: true });
}));

router.get('/materials/:id/file', allow([...ADMIN, 'teacher', 'student']), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`SELECT * FROM portal_materials WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  const m = r.rows[0];
  if (!m || !m.file_b64 || !(await materialVisible(c, m))) return res.status(404).json({ success: false, message: 'File not found.' });
  sendFile(res, m.file_name, m.file_type, m.file_b64);
}));

// ------------------------------------------------------------------ events
const evOut = (e: any) => ({ id: e.id, title: e.title, description: e.description, location: e.location, startsOn: isoDay(e.starts_on), endsOn: isoDay(e.ends_on), startTime: e.start_time, audience: parseJson<string[]>(e.audience, []) });
function readEventBody(b: any) {
  const title = clean(b?.title, 160), startsOn = clean(b?.startsOn, 10), endsOn = clean(b?.endsOn, 10) || startsOn, startTime = clean(b?.startTime, 5);
  const audience = (Array.isArray(b?.audience) ? b.audience : []).filter((a: string) => AUDIENCES.includes(a));
  if (!title) return { error: 'Enter a title.' };
  if (!DATE_RE.test(startsOn) || !DATE_RE.test(endsOn)) return { error: 'Choose a valid date.' };
  if (endsOn < startsOn) return { error: 'The end date cannot be before the start date.' };
  if (startTime && !TIME_RE.test(startTime)) return { error: 'Enter the time as HH:MM.' };
  if (!audience.length) return { error: 'Choose who the event is for.' };
  return { title, startsOn, endsOn, startTime, audience, description: clean(b?.description, 3000), location: clean(b?.location, 160) };
}
router.get('/events', allow('any'), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`SELECT * FROM portal_events WHERE tenant_id=$1 ORDER BY starts_on, start_time`, [c.tenant.id]);
  const mine = roleAudience(c.role);
  const { today } = schoolClock(c.tenant);
  const all = r.rows.map(evOut).filter((e: any) => ADMIN.includes(c.role) || e.audience.includes(mine));
  res.json({ success: true, today, upcoming: all.filter((e: any) => e.endsOn >= today), past: all.filter((e: any) => e.endsOn < today).reverse().slice(0, 30) });
}));
router.post('/events', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req); const v = readEventBody(req.body);
  if ('error' in v) return res.status(400).json({ success: false, message: v.error });
  const id = newId('ev');
  await q(`INSERT INTO portal_events (id, tenant_id, title, description, location, starts_on, ends_on, start_time, audience, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [id, c.tenant.id, v.title, v.description, v.location, v.startsOn, v.endsOn, v.startTime, JSON.stringify(v.audience), c.username]);
  await audit(c, 'event.create', { id, title: v.title });
  res.json({ success: true, id });
}));
router.patch('/events/:id', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req); const v = readEventBody(req.body);
  if ('error' in v) return res.status(400).json({ success: false, message: v.error });
  const r = await q(`UPDATE portal_events SET title=$3, description=$4, location=$5, starts_on=$6, ends_on=$7, start_time=$8, audience=$9 WHERE tenant_id=$1 AND id=$2`,
    [c.tenant.id, req.params.id, v.title, v.description, v.location, v.startsOn, v.endsOn, v.startTime, JSON.stringify(v.audience)]);
  if (!r.rowCount) return res.status(404).json({ success: false, message: 'Event not found.' });
  await audit(c, 'event.update', { id: req.params.id, title: v.title });
  res.json({ success: true });
}));
router.delete('/events/:id', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`DELETE FROM portal_events WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  if (!r.rowCount) return res.status(404).json({ success: false, message: 'Event not found.' });
  await audit(c, 'event.delete', { id: req.params.id });
  res.json({ success: true });
}));

// ------------------------------------------------------------------ governance documents (administrators and committee)
const DOC_CATEGORIES = ['constitution', 'policy', 'minutes', 'financial', 'report', 'other'];
router.get('/documents', allow([...ADMIN, 'committee']), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`SELECT id, title, category, description, file_name, created_by, created_at FROM portal_documents WHERE tenant_id=$1 ORDER BY created_at DESC`, [c.tenant.id]);
  res.json({ success: true, categories: DOC_CATEGORIES, documents: r.rows.map((d: any) => ({ id: d.id, title: d.title, category: d.category, description: d.description, fileName: d.file_name, createdBy: d.created_by, createdAt: d.created_at })) });
}));
router.post('/documents', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req); const b = req.body || {};
  const title = clean(b.title, 160);
  const category = DOC_CATEGORIES.includes(b.category) ? b.category : 'other';
  if (!title) return res.status(400).json({ success: false, message: 'Enter a title.' });
  if (!b.file?.data) return res.status(400).json({ success: false, message: 'Attach the document file.' });
  const u = readUpload(b.file);
  if ('error' in u) return res.status(400).json({ success: false, message: u.error });
  const id = newId('doc');
  await q(`INSERT INTO portal_documents (id, tenant_id, title, category, description, file_name, file_type, file_b64, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [id, c.tenant.id, title, category, clean(b.description, 2000), u.name, u.type, u.b64, c.username]);
  await audit(c, 'document.create', { id, title, category });
  res.json({ success: true, id });
}));
router.delete('/documents/:id', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`DELETE FROM portal_documents WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  if (!r.rowCount) return res.status(404).json({ success: false, message: 'Document not found.' });
  await audit(c, 'document.delete', { id: req.params.id });
  res.json({ success: true });
}));
router.get('/documents/:id/file', allow([...ADMIN, 'committee']), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`SELECT file_name, file_type, file_b64 FROM portal_documents WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  if (!r.rows[0]) return res.status(404).json({ success: false, message: 'File not found.' });
  await audit(c, 'document.download', { id: req.params.id });
  sendFile(res, r.rows[0].file_name, r.rows[0].file_type, r.rows[0].file_b64);
}));

// ------------------------------------------------------------------ marks approval (draft → submitted → approved → published)
async function marksBatches(c: Ctx) {
  const tid = c.tenant.id;
  const results = await rows<any>(tid, 'examResults');
  const classes = new Map<string, string>((await rows<any>(tid, 'classes')).map((k) => [k.id, k.name]));
  const subjects = new Map<string, string>((await rows<any>(tid, 'masterSubjects')).map((s) => [s.id, s.name]));
  for (const m of await rows<any>(tid, 'curriculumMappings')) if (m?.id) subjects.set(m.id, m.name);
  const terms = new Map<string, any>((await setting<any[]>(tid, 'examTerms', []) || []).map((t: any) => [t.id, t]));
  const st = await q(`SELECT * FROM portal_marks_status WHERE tenant_id=$1`, [tid]);
  const status = new Map<string, any>(st.rows.map((s: any) => [`${s.exam_id}|${s.class_id}|${s.subject_id}`, s]));
  const scope = c.role === 'teacher' ? await loadTeacherScope({ tenantId: tid, role: c.role, username: c.username, linkedId: c.linkedId }) : null;
  const map = new Map<string, any>();
  for (const r of results) {
    if (!r.examId || !r.classId || !r.subjectId) continue;
    const key = `${r.examId}|${r.classId}|${r.subjectId}`;
    let b = map.get(key);
    if (!b) {
      const className = classes.get(r.classId) || r.className || r.classId;
      const subject = subjects.get(r.subjectId) || r.subjectId;
      if (scope && !subjectAllowed(scope, className, '', r.subjectId, subject)) continue;
      const s = status.get(key);
      const term = terms.get(r.examId);
      b = { examId: r.examId, classId: r.classId, subjectId: r.subjectId, exam: term ? `${term.name}${term.year ? ` ${term.year}` : ''}` : r.examId, className, subject, entries: 0,
        status: s?.status || 'draft', submittedBy: s?.submitted_by || null, submittedAt: s?.submitted_at || null, decidedBy: s?.decided_by || null, decidedAt: s?.decided_at || null, note: s?.note || '' };
      map.set(key, b);
    }
    b.entries++;
  }
  return [...map.values()].sort((a, b) => `${a.exam}${a.className}${a.subject}`.localeCompare(`${b.exam}${b.className}${b.subject}`));
}

router.get('/marks/batches', allow([...ADMIN, 'teacher']), wrap(async (req, res) => {
  res.json({ success: true, batches: await marksBatches(ctx(req)) });
}));

router.post('/marks/batches', allow([...ADMIN, 'teacher']), wrap(async (req, res) => {
  const c = ctx(req); const b = req.body || {};
  const action = clean(b.action, 20);
  const batch = (await marksBatches(c)).find((x) => x.examId === b.examId && x.classId === b.classId && x.subjectId === b.subjectId);
  // A batch outside the teacher's assignments is not listed for them, so it cannot be acted on.
  if (!batch) return res.status(404).json({ success: false, message: 'No marks found for this exam, class and subject.' });
  const isAdmin = ADMIN.includes(c.role);
  const FLOW: Record<string, { from: string[]; to: string; admin: boolean }> = {
    submit: { from: ['draft', 'returned'], to: 'submitted', admin: false },
    approve: { from: ['submitted', 'draft', 'returned'], to: 'approved', admin: true },
    return: { from: ['submitted', 'approved'], to: 'returned', admin: true },
    publish: { from: ['approved'], to: 'published', admin: true },
    unpublish: { from: ['published'], to: 'approved', admin: true },
  };
  const step = FLOW[action];
  if (!step) return res.status(400).json({ success: false, message: 'Unknown action.' });
  if (step.admin && !isAdmin) return res.status(403).json({ success: false, message: 'Only an administrator can approve, return or publish marks.' });
  if (!step.from.includes(batch.status)) return res.status(409).json({ success: false, message: `These marks are ${batch.status}; they cannot be ${action === 'submit' ? 'submitted' : action + (action.endsWith('e') ? 'd' : 'ed')} now.` });
  const note = clean(b.note, 500);
  if (action === 'return' && !note) return res.status(400).json({ success: false, message: 'Say what needs to be corrected.' });
  const submit = action === 'submit';
  await q(`INSERT INTO portal_marks_status (tenant_id, exam_id, class_id, subject_id, status, submitted_by, submitted_at, decided_by, decided_at, note)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
           ON CONFLICT (tenant_id, exam_id, class_id, subject_id) DO UPDATE SET status=excluded.status,
             submitted_by=COALESCE(excluded.submitted_by, portal_marks_status.submitted_by), submitted_at=COALESCE(excluded.submitted_at, portal_marks_status.submitted_at),
             decided_by=excluded.decided_by, decided_at=excluded.decided_at, note=excluded.note`,
    [c.tenant.id, batch.examId, batch.classId, batch.subjectId, step.to, submit ? c.username : null, submit ? new Date() : null, submit ? null : c.username, submit ? null : new Date(), note]);
  await audit(c, `marks.${action}`, { exam: batch.exam, className: batch.className, subject: batch.subject, entries: batch.entries, from: batch.status, to: step.to, note: note || undefined });
  {
    const label = `${batch.className} ${batch.subject} (${batch.exam})`;
    if (action === 'submit') await notify(c.tenant.id, await adminUsernames(c.tenant.id), 'approval', `Marks waiting for approval: ${label}`, `Submitted by ${c.username}`, '/marks-approval', c.username);
    if (['approve', 'return'].includes(action) && batch.submittedBy) await notify(c.tenant.id, [batch.submittedBy], 'approval', `Marks ${action === 'approve' ? 'approved' : 'returned for correction'}: ${label}`, note, '/marks-approval', c.username);
    if (action === 'publish') await notify(c.tenant.id, await studentUsernames(c.tenant.id, batch.className), 'results', `Results published: ${batch.subject}`, batch.exam, '/results');
  }
  res.json({ success: true, status: step.to });
}));

// ------------------------------------------------------------------ student report card (PDF built on the server from published marks only)
router.get('/student/report-card', allow(['student']), wrap(async (req, res) => {
  const c = ctx(req);
  const st = await studentRecord(c);
  if (!st) return res.status(403).json({ success: false, message: 'Your student record could not be found.' });
  const examId = clean(req.query.examId, 120);
  const results = (await publishedResults(c.tenant.id, st)).filter((r) => r.examId === examId);
  if (!results.length) return res.status(404).json({ success: false, message: 'No published results for this exam yet.' });
  const school = await schoolInfo(c.tenant);
  const att = attendanceSummary((await rows<any>(c.tenant.id, 'studentAttendance')).filter((a) => a.studentId === st.id));
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.setTextColor(8, 60, 130);
  doc.text(String((school as any).name || c.tenant.name), 105, 20, { align: 'center' });
  doc.setFontSize(12); doc.setTextColor(40, 40, 40);
  doc.text(`Report Card: ${results[0].exam}${results[0].year ? ` ${results[0].year}` : ''}`, 105, 29, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5);
  doc.text(`Student: ${st.name}`, 14, 42); doc.text(`Student no.: ${st.studentId || '-'}`, 120, 42);
  doc.text(`Class: ${st.class}${st.section ? ` ${st.section}` : ''}`, 14, 48); doc.text(`Roll: ${st.roll || '-'}`, 120, 48);
  const scored = results.filter((r) => typeof r.marks === 'number');
  autoTable(doc, {
    startY: 55, head: [['Subject', 'Mark', 'Out of', 'Grade']],
    body: results.map((r) => [r.subject, r.absent ? 'Absent' : r.marks ?? '-', r.outOf ?? '-', r.grade ?? '-']),
    headStyles: { fillColor: [8, 124, 245] }, styles: { fontSize: 10 }, columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'center' } },
  });
  let y = ((doc as any).lastAutoTable?.finalY || 80) + 9;
  if (scored.length) { doc.text(`Subjects: ${results.length}     Total: ${scored.reduce((a, r) => a + Number(r.marks), 0)}     Average: ${(scored.reduce((a, r) => a + Number(r.marks), 0) / scored.length).toFixed(2)}`, 14, y); y += 6; }
  if (att.percent !== null) { doc.text(`Attendance: ${att.percent}% present (${att.present} of ${att.total} days recorded)`, 14, y); y += 6; }
  doc.setFontSize(8.5); doc.setTextColor(120, 120, 120);
  doc.text(`Generated ${schoolClock(c.tenant).today} from published marks. This copy is for information; the signed report card is issued by the school.`, 14, 286);
  await audit(c, 'reportcard.download', { examId });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="report-card-${String(st.studentId || 'student').replace(/[^\w-]/g, '')}.pdf"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(Buffer.from(doc.output('arraybuffer')));
}));


// ------------------------------------------------------------------ notifications API (own rows only)
router.get('/notifications', allow('any'), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`SELECT id, kind, title, body, link, read_at, created_at FROM portal_notifications WHERE tenant_id=$1 AND recipient=$2 ORDER BY created_at DESC LIMIT 60`, [c.tenant.id, norm(c.username)]);
  res.json({ success: true, unread: r.rows.filter((n: any) => !n.read_at).length, notifications: r.rows.map((n: any) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, link: n.link, read: Boolean(n.read_at), createdAt: n.created_at })) });
}));
router.post('/notifications/read', allow('any'), wrap(async (req, res) => {
  const c = ctx(req);
  const id = clean(req.body?.id, 60);
  if (id) await q(`UPDATE portal_notifications SET read_at=now() WHERE tenant_id=$1 AND recipient=$2 AND id=$3 AND read_at IS NULL`, [c.tenant.id, norm(c.username), id]);
  else await q(`UPDATE portal_notifications SET read_at=now() WHERE tenant_id=$1 AND recipient=$2 AND read_at IS NULL`, [c.tenant.id, norm(c.username)]);
  res.json({ success: true });
}));

// ------------------------------------------------------------------ committee approval requests
const APPROVAL_CATEGORIES = ['budget', 'expenditure', 'policy', 'staffing', 'project', 'other'];
function approvalOut(a: any, me: string, canSeeAmount: boolean) {
  const approvers: Array<{ username: string; name: string }> = parseJson(a.approvers, []);
  const decisions: Array<{ by: string; name: string; decision: string; comment: string; at: string }> = parseJson(a.decisions, []);
  return {
    id: a.id, title: a.title, category: a.category, description: a.description, amountMinor: canSeeAmount && a.amount_minor !== null ? Number(a.amount_minor) : null,
    status: a.status, createdBy: a.created_by, createdAt: a.created_at, closedAt: a.closed_at, approvers, decisions,
    approvals: decisions.filter((d) => d.decision === 'approve').length, rejections: decisions.filter((d) => d.decision === 'reject').length,
    needed: Math.floor(approvers.length / 2) + 1,
    canDecide: a.status === 'pending' && approvers.some((p) => p.username === me) && !decisions.some((d) => d.by === me),
    myDecision: decisions.find((d) => d.by === me)?.decision || null,
  };
}
router.get('/approvals', allow([...ADMIN, 'committee']), wrap(async (req, res) => {
  const c = ctx(req); const me = norm(c.username);
  const r = await q(`SELECT * FROM portal_approvals WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 200`, [c.tenant.id]);
  const isAdmin = ADMIN.includes(c.role);
  const finance = isAdmin || Boolean((await committeeProfile(c)).permissions?.finance);
  // Committee members see the requests they were asked to decide; administrators see all.
  const list = r.rows.filter((a: any) => isAdmin || parseJson<any[]>(a.approvers, []).some((p) => p.username === me));
  res.json({ success: true, categories: APPROVAL_CATEGORIES, approvals: list.map((a: any) => approvalOut(a, me, finance)), members: isAdmin ? await committeeUsernames(c.tenant.id) : undefined });
}));
router.post('/approvals', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req); const b = req.body || {};
  const title = clean(b.title, 160);
  if (!title) return res.status(400).json({ success: false, message: 'Enter a title.' });
  const members = await committeeUsernames(c.tenant.id);
  const chosen = [...new Set((Array.isArray(b.approvers) ? b.approvers : []).map(norm))];
  const approvers = members.filter((m) => chosen.includes(m.username)).map((m) => ({ username: m.username, name: m.name }));
  if (!approvers.length) return res.status(400).json({ success: false, message: 'Choose at least one committee member as approver.' });
  let amount: number | null = null;
  if (b.amount !== '' && b.amount !== null && b.amount !== undefined) {
    const n = Number(b.amount);
    if (!Number.isFinite(n) || n < 0 || n > 1e12) return res.status(400).json({ success: false, message: 'Enter a valid amount.' });
    amount = Math.round(n * 100);
  }
  const id = newId('apr');
  await q(`INSERT INTO portal_approvals (id, tenant_id, title, category, description, amount_minor, approvers, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [id, c.tenant.id, title, APPROVAL_CATEGORIES.includes(b.category) ? b.category : 'other', clean(b.description, 4000), amount, JSON.stringify(approvers), c.username]);
  await audit(c, 'approval.create', { id, title, approvers: approvers.map((a) => a.username) });
  await notify(c.tenant.id, approvers.map((a) => a.username), 'approval', `Approval requested: ${title}`, 'Your decision is needed.', '/approvals', c.username);
  res.status(201).json({ success: true, id });
}));
router.post('/approvals/:id/decide', allow(['committee']), wrap(async (req, res) => {
  const c = ctx(req); const me = norm(c.username);
  const decision = req.body?.decision === 'approve' ? 'approve' : req.body?.decision === 'reject' ? 'reject' : '';
  const comment = clean(req.body?.comment, 1000);
  if (!decision) return res.status(400).json({ success: false, message: 'Choose approve or reject.' });
  if (decision === 'reject' && !comment) return res.status(400).json({ success: false, message: 'Give a reason for rejecting.' });
  const r = await q(`SELECT * FROM portal_approvals WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id]);
  const a = r.rows[0];
  const approvers: Array<{ username: string; name: string }> = a ? parseJson(a.approvers, []) : [];
  const mine = approvers.find((p) => p.username === me);
  if (!a || !mine) return res.status(404).json({ success: false, message: 'Request not found.' });
  if (a.status !== 'pending') return res.status(409).json({ success: false, message: `This request is already ${a.status}.` });
  const decisions: any[] = parseJson(a.decisions, []);
  if (decisions.some((d) => d.by === me)) return res.status(409).json({ success: false, message: 'You have already decided on this request.' });
  decisions.push({ by: me, name: mine.name, decision, comment, at: new Date().toISOString() });
  const needed = Math.floor(approvers.length / 2) + 1;
  const yes = decisions.filter((d) => d.decision === 'approve').length, no = decisions.filter((d) => d.decision === 'reject').length;
  const status = yes >= needed ? 'approved' : no > approvers.length - needed ? 'rejected' : 'pending';
  await q(`UPDATE portal_approvals SET decisions=$3, status=$4, closed_at=$5 WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, a.id, JSON.stringify(decisions), status, status === 'pending' ? null : new Date()]);
  await audit(c, `approval.${decision}`, { id: a.id, title: a.title, comment: comment || undefined, result: status });
  await notify(c.tenant.id, [a.created_by, ...(await adminUsernames(c.tenant.id))], 'approval', status === 'pending' ? `${mine.name} voted on: ${a.title}` : `Request ${status}: ${a.title}`, `${yes} approve, ${no} reject`, '/approvals', c.username);
  res.json({ success: true, status });
}));
router.post('/approvals/:id/withdraw', allow(ADMIN), wrap(async (req, res) => {
  const c = ctx(req);
  const r = await q(`UPDATE portal_approvals SET status='withdrawn', closed_at=now() WHERE tenant_id=$1 AND id=$2 AND status='pending' RETURNING title, approvers`, [c.tenant.id, req.params.id]);
  if (!r.rows[0]) return res.status(409).json({ success: false, message: 'Only a pending request can be withdrawn.' });
  await audit(c, 'approval.withdraw', { id: req.params.id, title: r.rows[0].title });
  await notify(c.tenant.id, parseJson<any[]>(r.rows[0].approvers, []).map((p) => p.username), 'approval', `Request withdrawn: ${r.rows[0].title}`, '', '/approvals', c.username);
  res.json({ success: true });
}));
router.get('/approvals/:id/history', allow([...ADMIN, 'committee']), wrap(async (req, res) => {
  const c = ctx(req); const me = norm(c.username);
  const a = (await q(`SELECT approvers FROM portal_approvals WHERE tenant_id=$1 AND id=$2`, [c.tenant.id, req.params.id])).rows[0];
  if (!a || (!ADMIN.includes(c.role) && !parseJson<any[]>(a.approvers, []).some((p) => p.username === me))) return res.status(404).json({ success: false, message: 'Request not found.' });
  const r = await q(`SELECT actor, role, action, details, at FROM portal_audit WHERE tenant_id=$1 AND action LIKE 'approval.%' AND details->>'id'=$2 ORDER BY at`, [c.tenant.id, req.params.id]);
  res.json({ success: true, history: r.rows.map((e: any) => ({ actor: e.actor, action: e.action.replace('approval.', ''), comment: parseJson<any>(e.details, {}).comment || '', at: e.at })) });
}));

export default router;
