/**
 * eWebCity Edu — external integrations (/api/integrations/*)
 *
 * Provider-independent workflows with honest states:
 *  - Email: standard SMTP (works with any email service). Per-school settings, or platform-wide settings from the environment.
 *  - SMS and online payments: settings, message / payment records and the webhook entry point exist; a provider connector
 *    must be registered in CONNECTORS before either can be switched on. Without one the service reports "not set up".
 *  - Every message is recorded with its real outcome (sent / failed). Nothing is ever reported as delivered or paid without
 *    the provider's confirmation.
 * Secrets are encrypted at rest (AES-256-GCM, key from EWEBCITY_SECRET_KEY) and are never sent back to the browser.
 */
import express, { Request, Response } from 'express';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { q } from './saasDb';
import { readSession, getTenantById, getTenantBySlug, slugFromHost, tenantAccess, hashSecret, validatePasswordStrength, destroyUserSessions, readAppUsers, updateAppUser, hashAppUserPassword, TenantRow, getBaseDomain } from './auth';

const newId = (p: string) => `${p}_${crypto.randomBytes(9).toString('base64url')}`;
const clean = (v: unknown, max = 300) => String(v ?? '').trim().slice(0, max);
const ADMIN = ['super_admin', 'admin'];
export type Channel = 'email' | 'sms' | 'payments';

// ---------------------------------------------------------------- secrets
function secretKey(): Buffer | null {
  const raw = process.env.EWEBCITY_SECRET_KEY || '';
  return raw.length >= 32 ? crypto.createHash('sha256').update(raw).digest() : null;
}
function seal(plain: string): string {
  const key = secretKey(); if (!key) throw new Error('EWEBCITY_SECRET_KEY is not set on the server.');
  const iv = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return `v1:${iv.toString('base64')}:${c.getAuthTag().toString('base64')}:${enc.toString('base64')}`;
}
function unseal(sealed: string): string | null {
  try {
    const key = secretKey(); const [v, iv, tag, enc] = String(sealed).split(':');
    if (!key || v !== 'v1') return null;
    const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64')); d.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(enc, 'base64')), d.final()]).toString('utf8');
  } catch { return null; }
}

// ---------------------------------------------------------------- connectors
export interface SmsConnector { id: string; name: string; fields: string[]; secretFields: string[]; send(cfg: Record<string, string>, to: string, text: string): Promise<{ providerId: string }> }
export interface PaymentConnector {
  id: string; name: string; fields: string[]; secretFields: string[];
  createCheckout(cfg: Record<string, string>, p: { reference: string; amountMinor: number; currency: string; email?: string; returnUrl: string }): Promise<{ checkoutUrl: string; providerRef: string }>;
  /** Must verify the provider's signature over the raw body and return the confirmed outcome. */
  verifyWebhook(cfg: Record<string, string>, rawBody: Buffer, headers: Record<string, unknown>): { reference: string; status: 'succeeded' | 'failed'; amountMinor: number; providerRef: string } | null;
}
/** Register provider connectors here once the providers are chosen. Empty means the service cannot be switched on. */
export const CONNECTORS: { sms: Record<string, SmsConnector>; payments: Record<string, PaymentConnector> } = { sms: {}, payments: {} };

const EMAIL_FIELDS = ['host', 'port', 'secure', 'username', 'fromAddress', 'fromName'];
const EMAIL_SECRETS = ['password'];
function schema(channel: Channel, provider: string): { fields: string[]; secretFields: string[] } | null {
  if (channel === 'email') return provider === 'smtp' ? { fields: EMAIL_FIELDS, secretFields: EMAIL_SECRETS } : null;
  const c = (CONNECTORS as any)[channel]?.[provider];
  return c ? { fields: c.fields, secretFields: c.secretFields } : null;
}

// ---------------------------------------------------------------- stored settings
async function loadConfig(tenantId: string, channel: Channel): Promise<{ provider: string; enabled: boolean; cfg: Record<string, string>; verifiedAt: string | null; source: 'school' | 'platform' } | null> {
  const r = await q(`SELECT provider, enabled, config, secrets, verified_at FROM saas_integrations WHERE tenant_id=$1 AND channel=$2`, [tenantId, channel]);
  const row = r.rows[0];
  if (row) {
    const cfg: Record<string, string> = typeof row.config === 'string' ? JSON.parse(row.config) : (row.config || {});
    const sec: Record<string, string> = typeof row.secrets === 'string' ? JSON.parse(row.secrets) : (row.secrets || {});
    for (const [k, v] of Object.entries(sec)) { const p = unseal(v); if (p !== null) cfg[k] = p; }
    return { provider: row.provider, enabled: Boolean(row.enabled), cfg, verifiedAt: row.verified_at, source: 'school' };
  }
  if (channel === 'email' && process.env.SMTP_HOST && process.env.SMTP_FROM) {
    return { provider: 'smtp', enabled: true, source: 'platform', verifiedAt: null, cfg: {
      host: process.env.SMTP_HOST, port: process.env.SMTP_PORT || '587', secure: process.env.SMTP_SECURE || 'false', username: process.env.SMTP_USER || '',
      password: process.env.SMTP_PASSWORD || '', fromAddress: process.env.SMTP_FROM, fromName: process.env.SMTP_FROM_NAME || 'eWebCity Edu' } };
  }
  return null;
}
export async function channelState(tenantId: string, channel: Channel) {
  const c = await loadConfig(tenantId, channel);
  const connectorsAvailable = channel === 'email' ? ['smtp'] : Object.keys((CONNECTORS as any)[channel]);
  const ready = Boolean(c && c.enabled && schema(channel, c.provider));
  return { channel, ready, provider: c?.provider || null, source: c?.source || null, verifiedAt: c?.verifiedAt || null, connectorsAvailable,
    reason: ready ? '' : !connectorsAvailable.length ? 'No provider connector is installed for this service yet.' : !c ? 'Not set up.' : !c.enabled ? 'Set up but switched off.' : 'The saved provider has no connector.' };
}

// ---------------------------------------------------------------- sending (recorded with the real outcome)
function transport(cfg: Record<string, string>) {
  return nodemailer.createTransport({ host: cfg.host, port: Number(cfg.port) || 587, secure: String(cfg.secure) === 'true',
    auth: cfg.username ? { user: cfg.username, pass: cfg.password || '' } : undefined, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
}
export async function sendMessage(tenantId: string, channel: 'email' | 'sms', to: string, subject: string, body: string, actor: string, purpose: string): Promise<{ ok: boolean; status: 'sent' | 'failed' | 'not_configured'; error?: string; id?: string }> {
  const c = await loadConfig(tenantId, channel);
  if (!c || !c.enabled || !schema(channel, c.provider)) return { ok: false, status: 'not_configured', error: (await channelState(tenantId, channel)).reason };
  const id = newId('msg');
  await q(`INSERT INTO portal_messages (id, tenant_id, channel, provider, to_addr, subject, purpose, status, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,'queued',$8)`, [id, tenantId, channel, c.provider, to, clean(subject, 200), purpose, actor]);
  try {
    let providerId = '';
    if (channel === 'email') {
      const info = await transport(c.cfg).sendMail({ from: c.cfg.fromName ? `"${c.cfg.fromName.replace(/"/g, '')}" <${c.cfg.fromAddress}>` : c.cfg.fromAddress, to, subject, text: body });
      providerId = String(info.messageId || '');
      if (!info.accepted || !info.accepted.length) throw new Error('The mail server did not accept the recipient.');
    } else {
      providerId = (await CONNECTORS.sms[c.provider].send(c.cfg, to, body)).providerId;
    }
    // "sent" means the provider accepted the message; delivery to the handset or inbox is not claimed.
    await q(`UPDATE portal_messages SET status='sent', provider_id=$2, sent_at=now() WHERE id=$1`, [id, providerId]);
    return { ok: true, status: 'sent', id };
  } catch (err: any) {
    const msg = clean(err?.message || 'Sending failed.', 300);
    await q(`UPDATE portal_messages SET status='failed', error=$2 WHERE id=$1`, [id, msg]);
    return { ok: false, status: 'failed', error: msg, id };
  }
}

// ---------------------------------------------------------------- router (school administrators)
const router = express.Router();

// Payment webhooks are verified against the provider's signature over the raw body, so they are mounted before the JSON parser.
router.post('/payments/webhook/:provider/:tenantId', express.raw({ type: '*/*', limit: '1mb' }), async (req: Request, res: Response) => {
  const conn = CONNECTORS.payments[String(req.params.provider)];
  if (!conn) return res.status(501).json({ success: false, message: 'No connector is installed for this payment provider.' });
  const c = await loadConfig(String(req.params.tenantId), 'payments');
  if (!c || !c.enabled || c.provider !== conn.id) return res.status(404).json({ success: false });
  const ev = conn.verifyWebhook(c.cfg, req.body as Buffer, req.headers as any);
  if (!ev) return res.status(400).json({ success: false, message: 'Signature check failed.' });
  // Idempotent: only a payment that is still open changes state, and the confirmed amount must match what was requested.
  const r = await q(`UPDATE portal_payments SET status=$3, provider_ref=$4, confirmed_at=now() WHERE tenant_id=$1 AND id=$2 AND status IN ('created','pending') AND amount_minor=$5 RETURNING id`,
    [req.params.tenantId, ev.reference, ev.status, ev.providerRef, ev.amountMinor]);
  res.json({ success: true, updated: r.rows.length });
});

router.use(express.json({ limit: '64kb' }));
async function adminCtx(req: Request, res: Response, anyRole = false): Promise<{ tenant: TenantRow; username: string; role: string; linkedId?: string | null } | null> {
  const s = await readSession(req);
  if (!s || s.kind !== 'school' || !s.tenantId) { res.status(401).json({ success: false, message: 'Please sign in.' }); return null; }
  const tenant = await getTenantById(s.tenantId);
  const host = slugFromHost(req);
  if (!tenant || (host && host !== tenant.slug)) { res.status(401).json({ success: false, message: 'Please sign in to this school.' }); return null; }
  if (s.mustChange) { res.status(403).json({ success: false, code: 'PASSWORD_CHANGE_REQUIRED', message: 'Set a new password before continuing.' }); return null; }
  if (!anyRole && !ADMIN.includes(s.role)) { res.status(403).json({ success: false, message: 'Only an administrator can manage integrations.' }); return null; }
  if (req.method !== 'GET' && !tenantAccess(tenant).canWrite) { res.status(402).json({ success: false, message: tenantAccess(tenant).reason }); return null; }
  return { tenant, username: s.username, role: s.role, linkedId: s.linkedId };
}
const wrap = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response) => { fn(req, res).catch((e) => { console.error('[integrations]', req.path, e?.message); if (!res.headersSent) res.status(500).json({ success: false, message: 'Something went wrong.' }); }); };

/** Availability only (no settings): lets every role's screens show an honest "not set up" state. */
router.get('/status', wrap(async (req, res) => {
  const c = await adminCtx(req, res, true); if (!c) return;
  const out: any = {};
  for (const ch of ['email', 'sms', 'payments'] as Channel[]) { const st = await channelState(c.tenant.id, ch); out[ch] = { ready: st.ready, reason: st.reason }; }
  res.json({ success: true, ...out });
}));

router.get('/settings', wrap(async (req, res) => {
  const c = await adminCtx(req, res); if (!c) return;
  const channels: any[] = [];
  for (const ch of ['email', 'sms', 'payments'] as Channel[]) {
    const st = await channelState(c.tenant.id, ch);
    const cfg = st.source === 'school' ? await loadConfig(c.tenant.id, ch) : null;
    const sc = cfg ? schema(ch, cfg.provider) : null;
    const visible: Record<string, string> = {};
    if (cfg && sc) for (const f of sc.fields) visible[f] = cfg.cfg[f] || '';
    channels.push({ ...st, enabled: Boolean(cfg?.enabled), fields: sc?.fields || (ch === 'email' ? EMAIL_FIELDS : []), secretFields: sc?.secretFields || (ch === 'email' ? EMAIL_SECRETS : []),
      values: visible, secretsSaved: cfg && sc ? sc.secretFields.filter((f) => Boolean(cfg.cfg[f])) : [] });
  }
  const msgs = await q(`SELECT channel, to_addr, subject, purpose, status, error, created_at FROM portal_messages WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 30`, [c.tenant.id]);
  res.json({ success: true, encryptionReady: Boolean(secretKey()), channels, messages: msgs.rows,
    webhookBase: `https://${c.tenant.slug}.${getBaseDomain() || 'your-domain'}/api/integrations/payments/webhook/<provider>/${c.tenant.id}` });
}));

router.put('/settings/:channel', wrap(async (req, res) => {
  const c = await adminCtx(req, res); if (!c) return;
  const channel = String(req.params.channel) as Channel;
  if (!['email', 'sms', 'payments'].includes(channel)) return res.status(404).json({ success: false });
  const provider = channel === 'email' ? 'smtp' : clean(req.body?.provider, 40);
  const sc = schema(channel, provider);
  if (!sc) return res.status(409).json({ success: false, code: 'NO_CONNECTOR', message: 'No provider connector is installed for this service yet, so it cannot be set up.' });
  if (!secretKey()) return res.status(409).json({ success: false, code: 'NO_SECRET_KEY', message: 'The server has no EWEBCITY_SECRET_KEY, so passwords and keys cannot be stored safely. Add it to .env and restart.' });
  const prev = await loadConfig(c.tenant.id, channel);
  const cfg: Record<string, string> = {}; const secrets: Record<string, string> = {};
  for (const f of sc.fields) cfg[f] = clean(req.body?.values?.[f], 300);
  for (const f of sc.secretFields) {
    const v = String(req.body?.secrets?.[f] ?? '');
    const keep = v === '' && prev?.source === 'school' ? prev.cfg[f] || '' : v; // an empty box keeps the saved secret
    if (keep) secrets[f] = seal(keep.slice(0, 500));
  }
  if (channel === 'email') {
    if (!cfg.host || !/^[\w.-]+$/.test(cfg.host)) return res.status(400).json({ success: false, message: 'Enter the SMTP server name.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cfg.fromAddress)) return res.status(400).json({ success: false, message: 'Enter a valid From address.' });
    const port = Number(cfg.port); if (!Number.isInteger(port) || port < 1 || port > 65535) return res.status(400).json({ success: false, message: 'Enter a valid port (for example 587).' });
    cfg.secure = String(cfg.secure) === 'true' ? 'true' : 'false';
  }
  await q(`INSERT INTO saas_integrations (tenant_id, channel, provider, enabled, config, secrets, updated_by) VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (tenant_id, channel) DO UPDATE SET provider=excluded.provider, enabled=excluded.enabled, config=excluded.config, secrets=excluded.secrets, updated_by=excluded.updated_by, updated_at=now(), verified_at=NULL`,
    [c.tenant.id, channel, provider, req.body?.enabled !== false, JSON.stringify(cfg), JSON.stringify(secrets), c.username]);
  await q(`INSERT INTO portal_audit (id, tenant_id, actor, role, action, details) VALUES ($1,$2,$3,$4,'integration.update',$5)`, [newId('au'), c.tenant.id, c.username, c.role, JSON.stringify({ channel, provider })]);
  res.json({ success: true });
}));

router.delete('/settings/:channel', wrap(async (req, res) => {
  const c = await adminCtx(req, res); if (!c) return;
  await q(`DELETE FROM saas_integrations WHERE tenant_id=$1 AND channel=$2`, [c.tenant.id, String(req.params.channel)]);
  res.json({ success: true });
}));

router.post('/test/:channel', wrap(async (req, res) => {
  const c = await adminCtx(req, res); if (!c) return;
  const channel = String(req.params.channel);
  if (channel !== 'email' && channel !== 'sms') return res.status(400).json({ success: false, message: 'Only email and SMS can send a test message.' });
  const to = clean(req.body?.to, 200);
  if (channel === 'email' ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) : !/^\+?\d{8,15}$/.test(to)) return res.status(400).json({ success: false, message: channel === 'email' ? 'Enter a valid email address.' : 'Enter the phone number with country code.' });
  const r = await sendMessage(c.tenant.id, channel, to, `Test message from ${c.tenant.name}`, `This is a test message from ${c.tenant.name} on eWebCity Edu. If you received it, ${channel} sending works.`, c.username, 'test');
  if (r.ok) await q(`UPDATE saas_integrations SET verified_at=now() WHERE tenant_id=$1 AND channel=$2`, [c.tenant.id, channel]);
  res.status(r.ok ? 200 : r.status === 'not_configured' ? 409 : 502).json({ success: r.ok, status: r.status, message: r.ok ? `The provider accepted the message for ${to}. Check that inbox to confirm delivery.` : r.error });
}));

// ---------------------------------------------------------------- online payments (provider-independent part)
router.post('/payments/start', wrap(async (req, res) => {
  const c = await adminCtx(req, res, true); if (!c) return;
  const st = await channelState(c.tenant.id, 'payments');
  if (!st.ready) return res.status(409).json({ success: false, code: 'NOT_CONFIGURED', message: 'Online payment is not set up for this school. Please pay at the school office.' });
  if (c.role !== 'student' || !c.linkedId) return res.status(403).json({ success: false, message: 'Online payment is available from the student portal.' });
  const amountMinor = Math.round(Number(req.body?.amountMinor));
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) return res.status(400).json({ success: false, message: 'Enter the amount to pay.' });
  const cfg = (await loadConfig(c.tenant.id, 'payments'))!;
  const id = newId('pay');
  await q(`INSERT INTO portal_payments (id, tenant_id, student_row_id, amount_minor, currency, status, provider, created_by) VALUES ($1,$2,$3,$4,$5,'created',$6,$7)`, [id, c.tenant.id, c.linkedId, amountMinor, clean(req.body?.currency, 3).toUpperCase(), cfg.provider, c.username]);
  try {
    const out = await CONNECTORS.payments[cfg.provider].createCheckout(cfg.cfg, { reference: id, amountMinor, currency: clean(req.body?.currency, 3).toUpperCase(), returnUrl: `${req.protocol}://${req.get('host')}/#/fees` });
    await q(`UPDATE portal_payments SET status='pending', provider_ref=$2 WHERE id=$1`, [id, out.providerRef]);
    res.json({ success: true, checkoutUrl: out.checkoutUrl });
  } catch (err: any) {
    await q(`UPDATE portal_payments SET status='failed', error=$2 WHERE id=$1`, [id, clean(err?.message, 300)]);
    res.status(502).json({ success: false, message: 'The payment provider could not start the payment. You have not been charged.' });
  }
}));
router.get('/payments', wrap(async (req, res) => {
  const c = await adminCtx(req, res, true); if (!c) return;
  if (![...ADMIN, 'accountant', 'student'].includes(c.role)) return res.status(403).json({ success: false, message: 'You do not have permission to do this.' });
  const r = c.role === 'student'
    ? await q(`SELECT id, amount_minor, currency, status, created_at, confirmed_at FROM portal_payments WHERE tenant_id=$1 AND student_row_id=$2 ORDER BY created_at DESC LIMIT 50`, [c.tenant.id, c.linkedId])
    : await q(`SELECT id, student_row_id, amount_minor, currency, status, provider, provider_ref, posted_receipt, created_at, confirmed_at FROM portal_payments WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 200`, [c.tenant.id]);
  res.json({ success: true, payments: r.rows });
}));

export default router;

// ---------------------------------------------------------------- password reset by email link
const RESET_MINUTES = 30;
const tokenHash = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

async function accountEmail(tenant: TenantRow, username: string): Promise<{ kind: 'account' | 'app'; username: string; email: string } | null> {
  const a = await q(`SELECT username, email, active FROM saas_accounts WHERE tenant_id=$1 AND lower(username)=lower($2)`, [tenant.id, username]);
  if (a.rows[0]) return a.rows[0].active && a.rows[0].email ? { kind: 'account', username: a.rows[0].username, email: a.rows[0].email } : null;
  const u = (await readAppUsers(tenant.id)).find((x: any) => String(x.username).toLowerCase() === username.toLowerCase());
  if (!u || u.active === false || u.isActive === false) return null;
  let email = String(u.email || '');
  if (!email && u.staffId) {
    const s = await q(`SELECT data FROM saas_tenant_rows WHERE tenant_id=$1 AND tbl='staff' AND row_key=$2`, [tenant.id, String(u.staffId)]);
    const d = s.rows[0] ? (typeof s.rows[0].data === 'string' ? JSON.parse(s.rows[0].data) : s.rows[0].data) : null;
    email = String(d?.email || '');
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? { kind: 'app', username: u.username, email } : null;
}

/** POST /api/saas/password-reset/request — always answers the same way, so it cannot be used to discover usernames. */
export async function passwordResetRequest(req: Request, res: Response) {
  const slug = slugFromHost(req) || clean(req.body?.school, 60).toLowerCase();
  const username = clean(req.body?.username, 80);
  const tenant = slug ? await getTenantBySlug(slug) : null;
  const generic = { success: true, message: 'If this account has an email address on file, a reset link has been sent. The link works for 30 minutes.' };
  if (!tenant || !username) return res.json(generic);
  const st = await channelState(tenant.id, 'email');
  if (!st.ready) return res.status(409).json({ success: false, code: 'NOT_CONFIGURED', message: 'Password reset by email is not set up for this school. Ask your school administrator to reset your password.' });
  const acc = await accountEmail(tenant, username);
  if (acc) {
    const token = crypto.randomBytes(32).toString('base64url');
    await q(`DELETE FROM saas_password_resets WHERE tenant_id=$1 AND lower(username)=lower($2)`, [tenant.id, acc.username]);
    await q(`INSERT INTO saas_password_resets (token_hash, tenant_id, username, kind, expires_at) VALUES ($1,$2,$3,$4, now() + interval '${RESET_MINUTES} minutes')`, [tokenHash(token), tenant.id, acc.username, acc.kind]);
    const origin = `${req.headers['x-forwarded-proto'] === 'https' || req.secure ? 'https' : req.protocol}://${req.get('host')}`;
    await sendMessage(tenant.id, 'email', acc.email, `Reset your ${tenant.name} password`,
      `Hello,\n\nA password reset was requested for the account "${acc.username}" at ${tenant.name}.\n\nOpen this link within ${RESET_MINUTES} minutes to choose a new password:\n${origin}/#/reset-password?token=${token}\n\nIf you did not ask for this, ignore this email; your password stays the same.`, acc.username, 'password_reset');
  }
  res.json(generic);
}

/** POST /api/saas/password-reset/confirm — single use; ends every existing session of the account. */
export async function passwordResetConfirm(req: Request, res: Response) {
  const token = clean(req.body?.token, 200); const pw = String(req.body?.newPassword || '');
  const weak = validatePasswordStrength(pw);
  if (weak) return res.status(400).json({ success: false, message: weak });
  const r = await q(`DELETE FROM saas_password_resets WHERE token_hash=$1 AND expires_at > now() RETURNING tenant_id, username, kind`, [tokenHash(token)]);
  const row = r.rows[0];
  if (!row) return res.status(400).json({ success: false, message: 'This reset link is invalid or has expired. Request a new one.' });
  if (row.kind === 'account') await q(`UPDATE saas_accounts SET password_hash=$3, must_change_password=false WHERE tenant_id=$1 AND username=$2`, [row.tenant_id, row.username, hashSecret(pw)]);
  else { const h = hashAppUserPassword(pw); await updateAppUser(row.tenant_id, row.username, (u) => ({ ...u, ...h, mustChangePassword: false })); }
  await destroyUserSessions(row.tenant_id, row.username);
  await q(`INSERT INTO portal_audit (id, tenant_id, actor, role, action, details) VALUES ($1,$2,$3,'self','account.password_reset_email','{}')`, [newId('au'), row.tenant_id, row.username]);
  res.json({ success: true, message: 'Your password has been changed. Sign in with the new password.' });
}
