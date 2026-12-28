import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import type { ViteDevServer } from 'vite';
import {
  validateOriginAndCsrf,
  applyRateLimit,
  securityHeaders,
} from './src/security/serverSecurity';
import {
  validateFilename,
  validateMimeType,
  validateMagicBytes,
  isPathContained,
  sanitizeEntityId,
  scanForMaliciousPayloads,
  MAX_UPLOAD_SIZE_BYTES,
} from './src/security/uploadGuard';
import { recordSecurityEvent } from './src/security/auditLog';
import saasRouter, { bootstrapPlatformAdmin, tlsAskHandler } from './src/saas/server/routes';
import { readSession, getTenantById, resolvePublicTenant, slugFromHost, tenantAccess, getTenantBySlug, TenantRow } from './src/saas/server/auth';
import { q } from './src/saas/server/saasDb';
import { APP_VERSION } from './src/version';
import integrationsRouter from './src/saas/server/integrations';
import portalRouter from './src/portal/server/portalRoutes';
import { hasRolePermission } from './src/security/permissions';
import { canAccessStudentMedia, ADMIN_ROLES } from './src/saas/server/access';

const isProd = process.env.NODE_ENV === 'production';
const projectRoot = process.cwd();

// Environment & Network Configuration
// Loopback (127.0.0.1) is enforced by default. LAN exposure (0.0.0.0) is only enabled if explicitly configured.
const isLanExplicitlyEnabled = process.env.EWEBCITY_EDU_ENABLE_LAN === 'true';
const isCloudContainer = Boolean(process.env.K_SERVICE || process.env.AIS_ENV);
const HOST = process.env.EWEBCITY_EDU_HOST || process.env.HOST || ((isProd || isLanExplicitlyEnabled || isCloudContainer) ? '0.0.0.0' : '127.0.0.1');
const PORT = parseInt(process.env.EWEBCITY_EDU_PORT || process.env.PORT || '3000');

if (isLanExplicitlyEnabled) {
  console.warn('[SECURITY NOTICE] LAN Access is ENABLED. Ensure firewall and strict password policy are configured.');
}

export const app = express();
// Behind the Caddy reverse proxy in production; direct connections in development.
app.set('trust proxy', isProd ? 1 : false);
let serverInstance: any = null;
let viteServer: ViteDevServer | null = null;

app.use(securityHeaders);

// Certificate check for Caddy on-demand TLS (school subdomains)
app.get('/internal/tls-ask', tlsAskHandler);

// SaaS API (school sign-up, sign-in, workspace sync, platform admin) — has its own body parser
app.use('/api/saas', applyRateLimit, validateOriginAndCsrf, saasRouter);

// Portal API: role dashboards, accounts, timetable, homework, notices, meetings
app.use('/api/portal', applyRateLimit, validateOriginAndCsrf, portalRouter);
// Provider webhooks carry no browser origin; they are authenticated by the provider's signature inside the router.
app.use('/api/integrations', applyRateLimit, (req, res, next) => (req.path.startsWith('/payments/webhook/') ? next() : validateOriginAndCsrf(req, res, next)), integrationsRouter);

// Basic body parser with reasonable limits
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Global Security Middleware
// Mount rate limiting specifically on /api routes (with /api/health exempted inside or via path)
app.use('/api', (req, res, next) => {
  if (req.path === '/health') {
    return next();
  }
  return applyRateLimit(req, res, next);
});
app.use('/api', validateOriginAndCsrf);
app.use('/Media', validateOriginAndCsrf);

// Media Storage — every school gets its own folder: Media/tenants/<tenantId>/...
const mediaRoot = path.join(projectRoot, 'Media', 'tenants');
fs.mkdirSync(mediaRoot, { recursive: true });

interface TenantDirs {
  mediaDir: string;
  studentsMediaDir: string;
  staffMediaDir: string;
  committeeMediaDir: string;
  instMediaDir: string;
}

function tenantDirs(tenantId: string): TenantDirs {
  const safe = tenantId.replace(/[^A-Za-z0-9_-]/g, '');
  const mediaDir = path.join(mediaRoot, safe);
  const dirs = {
    mediaDir,
    studentsMediaDir: path.join(mediaDir, 'Students'),
    staffMediaDir: path.join(mediaDir, 'Staff'),
    committeeMediaDir: path.join(mediaDir, 'Committee'),
    instMediaDir: path.join(mediaDir, 'Institution'),
  };
  for (const d of Object.values(dirs)) fs.mkdirSync(d, { recursive: true });
  return dirs;
}

/** School-session + role permission guard. Sets res.locals.tenantId / res.locals.dirs. */
function requireApiPermission(permission: string) {
  return async (req: Request, res: Response, next: (err?: any) => void) => {
    try {
      const s = await readSession(req);
      if (!s || s.kind !== 'school' || !s.tenantId) {
        return res.status(401).json({ success: false, message: 'Please sign in to your school workspace.' });
      }
      const tenant = await getTenantById(s.tenantId);
      const hostSlug = slugFromHost(req);
      if (!tenant || (hostSlug && hostSlug !== tenant.slug)) {
        return res.status(401).json({ success: false, message: 'Please sign in to this school workspace.' });
      }
      const access = tenantAccess(tenant);
      const isWrite = req.method !== 'GET' && req.method !== 'HEAD';
      if (!access.canRead || (isWrite && !access.canWrite)) {
        return res.status(402).json({ success: false, code: 'SUBSCRIPTION_INACTIVE', message: access.reason });
      }
      if (!hasRolePermission(s.role, permission as any)) {
        recordSecurityEvent({ eventType: 'API_PERMISSION_DENIED', severity: 'HIGH', role: s.role as any, details: { path: req.path, permission } });
        return res.status(403).json({ success: false, message: `Your role does not allow this action (${permission}).` });
      }
      if (s.mustChange) return res.status(403).json({ success: false, code: 'PASSWORD_CHANGE_REQUIRED', message: 'Set a new password before continuing.' });
      res.locals.tenantId = tenant.id;
      res.locals.dirs = tenantDirs(tenant.id);
      res.locals.accessUser = { tenantId: tenant.id, role: s.role, username: s.username, linkedId: s.linkedId };
      next();
    } catch (err: any) {
      console.error('[SaaS] permission check failed:', err?.message);
      res.status(500).json({ success: false, message: 'Permission check failed.' });
    }
  };
}

/** Tenant for public pages: subdomain, X-EWC-School header, ?school=, or the signed-in school. */
async function resolveTenantForRequest(req: Request): Promise<TenantRow | null> {
  const header = String(req.headers['x-ewc-school'] || '').toLowerCase().trim();
  if (!slugFromHost(req) && header && !req.query.school) {
    const t = await getTenantBySlug(header);
    if (t && t.status !== 'suspended' && t.status !== 'cancelled') return t;
  }
  const pub = await resolvePublicTenant(req);
  if (pub) return pub;
  const s = await readSession(req);
  if (s?.kind === 'school' && s.tenantId) return getTenantById(s.tenantId);
  return null;
}

async function kvGet<T>(tenantId: string, key: string, fallback: T): Promise<T> {
  const r = await q(`SELECT value FROM saas_tenant_kv WHERE tenant_id=$1 AND key=$2`, [tenantId, key]);
  return r.rows[0] ? (r.rows[0].value as T) : fallback;
}

async function kvSet(tenantId: string, key: string, value: unknown): Promise<void> {
  await q(
    `INSERT INTO saas_tenant_kv (tenant_id, key, value, updated_at) VALUES ($1,$2,$3,now())
     ON CONFLICT (tenant_id, key) DO UPDATE SET value=excluded.value, updated_at=now()`,
    [tenantId, key, JSON.stringify(value)]
  );
}

const KV_WEBSITE = 'saas:public:website';
const KV_TC_INDEX = 'saas:public:tcVerifyIndex';
const KV_TC_INTAKE = 'saas:public:tcIntake';

// Use in-memory buffer storage so files are thoroughly scanned before writing to disk
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_SIZE_BYTES, // 10MB
    files: 1,
  },
});

// 1. Health Status API
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    host: HOST,
    port: PORT,
    lanEnabled: isLanExplicitlyEnabled,
    version: APP_VERSION,
    mode: 'saas',
    timestamp: new Date().toISOString(),
  });
});

// 1b. Public school website snapshot (read-only, sanitised allowlist only)
app.get('/api/public/website', async (req: Request, res: Response) => {
  try {
    const tenant = await resolveTenantForRequest(req);
    if (!tenant) return res.status(404).json({ error: 'School not found.' });
    const bundle = await kvGet<any>(tenant.id, KV_WEBSITE, null);
    if (!bundle) return res.status(404).json({ error: 'Public website has not been published yet.' });
    res.setHeader('Cache-Control', 'public, max-age=60');
    return res.json(bundle);
  } catch (err) {
    console.error('Public Website Read Error:', err);
    return res.status(500).json({ error: 'Failed to load published website snapshot.' });
  }
});

app.put(
  '/api/website/public-snapshot',
  requireApiPermission('website:publish'),
  async (req: Request, res: Response) => {
    try {
      const bundle = req.body;
      if (!bundle || bundle.schemaVersion !== '1.0' || !bundle.institution) {
        return res.status(400).json({ success: false, message: 'Invalid public website bundle schema.' });
      }
      const { verifyNoPrivateDataLeakage } = await import('./src/services/websitePublicProjector');
      const scan = verifyNoPrivateDataLeakage(bundle);
      if (!scan.safe) {
        recordSecurityEvent({
          eventType: 'PERMISSION_DENIED_MUTATION',
          severity: 'CRITICAL',
          action: 'WEBSITE_PUBLIC_SNAPSHOT_PRIVACY_VIOLATION',
          details: { violationsCount: scan.violations.length },
        });
        return res.status(422).json({
          success: false,
          message: 'Public website publication rejected due to privacy boundary violation.',
          violations: scan.violations,
        });
      }
      await kvSet(res.locals.tenantId, KV_WEBSITE, bundle);
      return res.json({ success: true, contentHash: bundle.contentHash });
    } catch (err) {
      console.error('Public Website Publish Error:', err);
      return res.status(500).json({ success: false, message: 'Failed to persist public website snapshot.' });
    }
  }
);

// 1c. Student Withdrawal / Transfer Certificate Public Verification & Intake APIs
// Public read-only TC verification lookup (strictly minimal allowlisted fields, zero PII)
app.get('/api/public/verify/tc/:token', async (req: Request, res: Response) => {
  try {
    const rawToken = String(req.params.token || '').trim();
    if (!/^[A-Za-z0-9_-]{6,128}$/.test(rawToken)) {
      return res.status(400).json({ found: false, message: 'Invalid verification token format.' });
    }
    const tenant = await resolveTenantForRequest(req);
    if (!tenant) return res.status(404).json({ found: false, message: 'School not found.' });
    const indexMap = await kvGet<Record<string, any>>(tenant.id, KV_TC_INDEX, {});
    const record = indexMap[rawToken];
    if (!record) {
      return res.status(404).json({ found: false, message: 'Transfer certificate record not found.' });
    }
    res.setHeader('Cache-Control', 'public, max-age=30');
    return res.json({ found: true, record });
  } catch (err) {
    console.error('Public TC Verify Read Error:', err);
    return res.status(500).json({ found: false, message: 'Verification service error.' });
  }
});

// Internal index synchronization (guarded by withdrawal:issue RBAC + strict privacy allowlist)
app.put(
  '/api/withdrawal/public-verify-index',
  requireApiPermission('withdrawal:issue'),
  async (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      const token = String(body.verificationToken || '').trim();
      const tcNumber = String(body.tcNumber || '').trim();
      const status = body.status;
      if (!/^[A-Za-z0-9_-]{6,128}$/.test(token) || !tcNumber) {
        return res.status(400).json({ success: false, message: 'Invalid verification record payload.' });
      }
      if (!['valid', 'revoked', 'superseded'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid verification status.' });
      }
      // Strictly allowlist public fields ONLY (never store DOB, address, mobile, financials, or notes)
      const sanitized = {
        verificationToken: token,
        tcNumber,
        status,
        issueDate: String(body.issueDate || ''),
        institutionNameBn: String(body.institutionNameBn || ''),
        institutionRegistrationNo: String(body.institutionRegistrationNo || ''),
        studentNameBn: String(body.studentNameBn || ''),
        classNameBn: String(body.classNameBn || ''),
        sessionName: String(body.sessionName || ''),
        ...(body.revokedAt ? { revokedAt: String(body.revokedAt) } : {}),
      };
      const indexMap = await kvGet<Record<string, any>>(res.locals.tenantId, KV_TC_INDEX, {});
      indexMap[token] = sanitized;
      await kvSet(res.locals.tenantId, KV_TC_INDEX, indexMap);
      return res.json({ success: true, verificationToken: token });
    } catch (err) {
      console.error('TC Verify Index Write Error:', err);
      return res.status(500).json({ success: false, message: 'Failed to update verification index.' });
    }
  }
);

// Public Website Channel A: Submit transfer application intake (rate-limited, validated, duplicate-guarded)
app.post('/api/public/tc-intake', async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const studentNameInput = String(body.studentNameInput || '').trim().slice(0, 120);
    const studentIdInput = String(body.studentIdInput || '').trim().slice(0, 40);
    const classInput = String(body.classInput || '').trim().slice(0, 60);
    const rollInput = String(body.rollInput || '').trim().slice(0, 20);
    const applicantName = String(body.applicantName || '').trim().slice(0, 120);
    const applicantRelation = String(body.applicantRelation || 'guardian').trim();
    const applicantMobile = String(body.applicantMobile || '').replace(/[^\d+]/g, '').slice(0, 20);
    const reasonId = String(body.reasonId || '').trim().slice(0, 60);
    const reasonNote = String(body.reasonNote || '').trim().slice(0, 400);

    if (!studentNameInput || !classInput || !applicantName || !applicantMobile || !reasonId) {
      return res.status(400).json({
        success: false,
        message: 'Student name, class, applicant name, mobile number and reason are required.',
      });
    }
    if (applicantMobile.length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Enter a valid mobile number.',
      });
    }
    if (!['father', 'mother', 'guardian', 'self', 'authorized_representative'].includes(applicantRelation)) {
      return res.status(400).json({ success: false, message: 'Invalid applicant relation.' });
    }

    const tenant = await resolveTenantForRequest(req);
    if (!tenant) return res.status(404).json({ success: false, message: 'School not found.' });
    const items = await kvGet<any[]>(tenant.id, KV_TC_INTAKE, []);
    const duplicate = items.find(
      (i) =>
        i.status === 'pending_verification' &&
        i.applicantMobile === applicantMobile &&
        String(i.studentNameInput || '').toLowerCase() === studentNameInput.toLowerCase()
    );
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'An application for this student is already awaiting review.',
        trackingRef: duplicate.trackingRef,
      });
    }

    const year = new Date().getFullYear();
    const seq = items.length + 1;
    const trackingRef = `TC-PUB-${year}-${String(seq).padStart(4, '0')}`;
    const now = new Date().toISOString();
    const entry = {
      id: `tc_pub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      trackingRef,
      submittedAt: now,
      studentNameInput,
      ...(studentIdInput ? { studentIdInput } : {}),
      classInput,
      ...(rollInput ? { rollInput } : {}),
      applicantName,
      applicantRelation,
      applicantMobile,
      reasonId,
      ...(reasonNote ? { reasonNote } : {}),
      status: 'pending_verification',
      publicStatusMessageBn: 'Your application has been received and is awaiting review by the school.',
      updatedAt: now,
    };

    items.push(entry);
    await kvSet(tenant.id, KV_TC_INTAKE, items);

    return res.status(201).json({
      success: true,
      trackingRef: entry.trackingRef,
      submittedAt: entry.submittedAt,
      publicStatusMessageBn: entry.publicStatusMessageBn,
    });
  } catch (err) {
    console.error('Public TC Intake Submit Error:', err);
    return res.status(500).json({ success: false, message: 'The application could not be submitted.' });
  }
});

// Public status tracking by trackingRef + matching applicant mobile (zero sensitive data exposure)
app.get('/api/public/tc-intake/status/:trackingRef', async (req: Request, res: Response) => {
  try {
    const ref = String(req.params.trackingRef || '').trim();
    const mobile = String(req.query.mobile || '').replace(/[^\d+]/g, '');
    if (!ref || mobile.length < 10) {
      return res.status(400).json({ found: false, message: 'Enter the tracking number and the registered mobile number.' });
    }
    const tenant = await resolveTenantForRequest(req);
    if (!tenant) return res.status(404).json({ found: false, message: 'School not found.' });
    const items = await kvGet<any[]>(tenant.id, KV_TC_INTAKE, []);
    const match = items.find((i) => i.trackingRef === ref && i.applicantMobile === mobile);
    if (!match) {
      return res.status(404).json({ found: false, message: 'No match found.' });
    }
    return res.json({
      found: true,
      trackingRef: match.trackingRef,
      status: match.status,
      linkedApplicationNo: match.linkedApplicationNo || undefined,
      publicStatusMessageBn: match.publicStatusMessageBn,
      submittedAt: match.submittedAt,
      updatedAt: match.updatedAt,
    });
  } catch (err) {
    console.error('Public TC Intake Status Error:', err);
    return res.status(500).json({ found: false, message: 'Status check failed.' });
  }
});

// Internal review queue fetch for Channel A submissions
app.get(
  '/api/withdrawal/public-intake',
  requireApiPermission('withdrawal:view'),
  async (_req: Request, res: Response) => {
    try {
      const items = await kvGet<any[]>(res.locals.tenantId, KV_TC_INTAKE, []);
      return res.json({ success: true, items });
    } catch (err) {
      console.error('Withdrawal Public Intake Read Error:', err);
      return res.status(500).json({ success: false, items: [] });
    }
  }
);

// Internal acknowledgement after importing a public intake submission into unified tcApplications
app.patch(
  '/api/withdrawal/public-intake/:id',
  requireApiPermission('withdrawal:create'),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '').trim();
      const { status, linkedApplicationId, linkedApplicationNo, publicStatusMessageBn } = req.body || {};
      if (!['pending_verification', 'imported', 'rejected'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid intake status.' });
      }
      const items = await kvGet<any[]>(res.locals.tenantId, KV_TC_INTAKE, []);
      const idx = items.findIndex((i) => i.id === id);
      if (idx < 0) {
        return res.status(404).json({ success: false, message: 'Intake submission not found.' });
      }
      items[idx] = {
        ...items[idx],
        status,
        ...(linkedApplicationId ? { linkedApplicationId: String(linkedApplicationId) } : {}),
        ...(linkedApplicationNo ? { linkedApplicationNo: String(linkedApplicationNo) } : {}),
        ...(publicStatusMessageBn ? { publicStatusMessageBn: String(publicStatusMessageBn) } : {}),
        updatedAt: new Date().toISOString(),
      };
      await kvSet(res.locals.tenantId, KV_TC_INTAKE, items);
      return res.json({ success: true, item: items[idx] });
    } catch (err) {
      console.error('Withdrawal Public Intake Update Error:', err);
      return res.status(500).json({ success: false, message: 'Failed to update intake record.' });
    }
  }
);

// 2. Scan for orphaned files (Super Admin / Reset Permission)
app.post(
  '/api/scan-orphaned-files',
  requireApiPermission('database:reset'),
  (req: Request, res: Response) => {
    try {
    const { mediaDir, studentsMediaDir, staffMediaDir, committeeMediaDir, instMediaDir } = res.locals.dirs as TenantDirs;
      const { validStudentIds } = req.body;
      if (!Array.isArray(validStudentIds)) {
        return res.status(400).json({ success: false, message: 'validStudentIds array is required' });
      }

      if (!fs.existsSync(studentsMediaDir)) {
        return res.json({ success: true, orphanedFolders: [], totalSize: 0 });
      }

      const orphanedFolders: { id: string; size: number; count: number }[] = [];
      let totalSize = 0;

      const folders = fs.readdirSync(studentsMediaDir);
      for (const folder of folders) {
        const folderPath = path.join(studentsMediaDir, folder);
        if (!isPathContained(folderPath, studentsMediaDir)) continue;

        const stat = fs.statSync(folderPath);
        if (stat.isDirectory()) {
          if (!validStudentIds.includes(folder)) {
            let size = 0;
            let count = 0;
            const files = fs.readdirSync(folderPath);
            for (const file of files) {
              const filePath = path.join(folderPath, file);
              if (isPathContained(filePath, folderPath)) {
                const fileStat = fs.statSync(filePath);
                if (fileStat.isFile()) {
                  size += fileStat.size;
                  count++;
                }
              }
            }
            orphanedFolders.push({ id: folder, size, count });
            totalSize += size;
          }
        }
      }

      recordSecurityEvent({
        eventType: 'ORPHAN_SCAN',
        severity: 'LOW',
        details: { orphanedCount: orphanedFolders.length, totalSize },
      });

      res.json({ success: true, orphanedFolders, totalSize });
    } catch (error: any) {
      console.error('Scan Error:', error);
      res.status(500).json({ success: false, message: 'Server error during scan' });
    }
  }
);

// 3. Delete orphaned files (Super Admin / Reset Permission)
app.post(
  '/api/delete-orphaned-files',
  requireApiPermission('database:reset'),
  (req: Request, res: Response) => {
    try {
    const { mediaDir, studentsMediaDir, staffMediaDir, committeeMediaDir, instMediaDir } = res.locals.dirs as TenantDirs;
      const { orphanedIds } = req.body;
      if (!Array.isArray(orphanedIds)) {
        return res.status(400).json({ success: false, message: 'orphanedIds array is required' });
      }

      let deletedFoldersCount = 0;
      let deletedFilesCount = 0;

      for (const id of orphanedIds) {
        const safeId = sanitizeEntityId(id);
        if (!safeId) continue;

        const folderPath = path.join(studentsMediaDir, safeId);
        if (!isPathContained(folderPath, studentsMediaDir)) {
          recordSecurityEvent({
            eventType: 'PATH_TRAVERSAL_BLOCKED',
            severity: 'HIGH',
            details: { action: 'delete-orphaned-files', folderPath },
          });
          continue;
        }

        if (fs.existsSync(folderPath)) {
          const files = fs.readdirSync(folderPath);
          for (const file of files) {
            const filePath = path.join(folderPath, file);
            if (isPathContained(filePath, folderPath)) {
              fs.unlinkSync(filePath);
              deletedFilesCount++;
            }
          }
          fs.rmdirSync(folderPath);
          deletedFoldersCount++;
        }
      }

      recordSecurityEvent({
        eventType: 'ORPHAN_DELETE',
        severity: 'MEDIUM',
        details: { deletedFoldersCount, deletedFilesCount },
      });

      res.json({
        success: true,
        message: `Deleted ${deletedFoldersCount} folders and ${deletedFilesCount} files.`,
      });
    } catch (error: any) {
      console.error('Delete Error:', error);
      res.status(500).json({ success: false, message: 'Server error during deletion' });
    }
  }
);

// 4. File Upload API with Defense-in-Depth Validation (Requires media:upload permission)
app.post(
  '/api/upload-document',
  requireApiPermission('media:upload'),
  upload.single('file'),
  async (req: Request, res: Response) => {
  try {
    const { mediaDir, studentsMediaDir, staffMediaDir, committeeMediaDir, instMediaDir } = res.locals.dirs as TenantDirs;
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const type = (req.body.type || 'student').toLowerCase();
    const rawDocType = req.body.docType || 'Document';
    const rawEntityId = req.body.id || req.body.studentId || req.body.staffId || req.body.memberId || '';

    // Filename validation & extension check
    const filenameValidation = validateFilename(req.file.originalname);
    if (!filenameValidation.valid || !filenameValidation.sanitizedFilename) {
      recordSecurityEvent({
        eventType: 'MALICIOUS_UPLOAD_BLOCKED',
        severity: 'HIGH',
        details: { error: filenameValidation.error, originalname: req.file.originalname },
      });
      return res.status(400).json({ success: false, message: filenameValidation.error });
    }

    const ext = path.extname(filenameValidation.sanitizedFilename).toLowerCase();

    // MIME type allowlist check
    if (!validateMimeType(req.file.mimetype, ext)) {
      recordSecurityEvent({
        eventType: 'MALICIOUS_UPLOAD_BLOCKED',
        severity: 'HIGH',
        details: { error: 'MIME type mismatch or disallowed', mimetype: req.file.mimetype, ext },
      });
      return res.status(400).json({ success: false, message: 'MIME type does not match file extension or is not allowed.' });
    }

    // Magic bytes verification (file signature)
    if (!validateMagicBytes(req.file.buffer, ext)) {
      recordSecurityEvent({
        eventType: 'MALICIOUS_UPLOAD_BLOCKED',
        severity: 'HIGH',
        details: { error: 'Magic bytes mismatch (file spoofing detected)', ext },
      });
      return res.status(400).json({ success: false, message: 'File contents do not match the expected file signature.' });
    }

    // Malware heuristic scan
    const scanResult = scanForMaliciousPayloads(req.file.buffer);
    if (!scanResult.clean) {
      recordSecurityEvent({
        eventType: 'MALWARE_DETECTED',
        severity: 'CRITICAL',
        details: { reason: scanResult.reason },
      });
      return res.status(400).json({ success: false, message: 'Upload rejected: Security heuristic scan failed.' });
    }

    const safeDocType = sanitizeEntityId(rawDocType) || 'Doc';
    const safeEntityId = sanitizeEntityId(rawEntityId);

    let targetDir = studentsMediaDir;
    let folderCategory = 'Students';
    let safeFilename = '';

    if (type === 'institution') {
      if (!ADMIN_ROLES.includes(res.locals.accessUser.role)) return res.status(403).json({ success: false, message: 'Only an administrator can change school files.' });
      targetDir = instMediaDir;
      folderCategory = 'Institution';
      safeFilename = `${safeDocType}${ext}`;
    } else {
      if (type === 'staff' || type === 'teacher') {
        targetDir = staffMediaDir;
        folderCategory = 'Staff';
      } else if (type === 'committee' || type === 'managing_committee') {
        targetDir = committeeMediaDir;
        folderCategory = 'Committee';
      } else {
        targetDir = studentsMediaDir;
        folderCategory = 'Students';
      }

      if (!safeEntityId) {
        return res.status(400).json({ success: false, message: 'Valid entity ID is required for non-institution uploads.' });
      }
      // Students: administrators, or a teacher of that student. Staff and committee files: administrators only.
      const mayUpload = folderCategory === 'Students'
        ? await canAccessStudentMedia(res.locals.accessUser, safeEntityId)
        : ADMIN_ROLES.includes(res.locals.accessUser.role);
      if (!mayUpload) {
        recordSecurityEvent({ eventType: 'API_PERMISSION_DENIED', severity: 'HIGH', details: { action: 'upload', folderCategory, entityId: safeEntityId } });
        return res.status(403).json({ success: false, message: 'You do not have access to this record.' });
      }

      targetDir = path.join(targetDir, safeEntityId);
      safeFilename = `${safeEntityId}_${safeDocType}${ext}`;
    }

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const finalFilePath = path.join(targetDir, safeFilename);

    // Path containment assertion
    if (!isPathContained(finalFilePath, mediaDir)) {
      recordSecurityEvent({
        eventType: 'PATH_TRAVERSAL_BLOCKED',
        severity: 'CRITICAL',
        details: { finalFilePath, mediaDir },
      });
      return res.status(403).json({ success: false, message: 'Path traversal detected.' });
    }

    // Write file securely to disk
    fs.writeFileSync(finalFilePath, req.file.buffer);

    const relativeUrl = type === 'institution'
      ? `/Media/Institution/${safeFilename}`
      : `/Media/${folderCategory}/${safeEntityId}/${safeFilename}`;

    recordSecurityEvent({
      eventType: 'FILE_UPLOADED',
      severity: 'LOW',
      details: { relativeUrl, size: req.file.buffer.length },
    });

    res.json({
      success: true,
      message: 'File uploaded successfully',
      filepath: relativeUrl,
    });
  } catch (error: any) {
    console.error('Upload Error:', error);
    res.status(500).json({ success: false, message: 'Server error during upload' });
  }
});

// 5. Path-Contained Media Serving (Guarded against Traversal)
app.get('/Media/Institution/:filename', async (req: Request, res: Response) => {
  const tenant = await resolveTenantForRequest(req).catch(() => null);
  if (!tenant) return res.status(404).json({ success: false, message: 'Media file not found' });
  const { instMediaDir } = tenantDirs(tenant.id);
  const filename = req.params.filename;
  if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return res.status(403).json({ success: false, message: 'Invalid media path' });
  }

  const filePath = path.join(instMediaDir, filename);
  if (!isPathContained(filePath, instMediaDir) || !fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, message: 'Media file not found' });
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(filePath);
});

app.get('/Media/:category/:entityId/:filename', requireApiPermission('media:read'), async (req: Request, res: Response) => {
  const { mediaDir } = res.locals.dirs as TenantDirs;
  const { category, entityId, filename } = req.params;
  const u = res.locals.accessUser;
  const allowed = String(category).toLowerCase() === 'students'
    ? await canAccessStudentMedia(u, sanitizeEntityId(entityId))
    : ADMIN_ROLES.includes(u.role) || (String(category).toLowerCase() === 'staff' && hasRolePermission(u.role, 'hr:payroll'));
  if (!allowed) return res.status(404).json({ success: false, message: 'Media file not found' });

  if (
    !category || !entityId || !filename ||
    category.includes('..') || entityId.includes('..') || filename.includes('..')
  ) {
    return res.status(403).json({ success: false, message: 'Invalid media path' });
  }

  const safeCategory = sanitizeEntityId(category);
  const safeEntityId = sanitizeEntityId(entityId);
  const safeFilename = path.basename(filename);

  const filePath = path.join(mediaDir, safeCategory, safeEntityId, safeFilename);
  if (!isPathContained(filePath, mediaDir) || !fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, message: 'Media file not found' });
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(filePath);
});

// 6. Vite / Static Frontend Handling
export async function setupFrontendMiddleware() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    viteServer = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(viteServer.middlewares);
  } else {
    const distPath = path.join(projectRoot, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
}

// 7. Deterministic Server Lifecycle Management
export async function startServer(port = PORT, host = HOST): Promise<any> {
  bootstrapPlatformAdmin();
  await setupFrontendMiddleware();

  return new Promise((resolve, reject) => {
    serverInstance = app.listen(port, host, () => {
      const address = serverInstance.address();
      const listeningPort = address && typeof address === 'object' ? address.port : port;
      console.log(`[eWebCity Edu Server] Running on http://${host}:${listeningPort}`);
      resolve(serverInstance);
    });

    serverInstance.on('error', (err: any) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`[eWebCity Edu Server] Port ${port} is already in use by another process.`);
      } else {
        console.error('[eWebCity Edu Server] Startup error:', err);
      }
      reject(err);
    });
  });
}

export async function stopServer(): Promise<void> {
  if (viteServer) {
    await viteServer.close();
    viteServer = null;
  }
  if (serverInstance) {
    await new Promise<void>((resolve) => {
      serverInstance.close(() => resolve());
    });
    serverInstance = null;
  }
}

// Graceful process termination hooks
process.on('SIGTERM', async () => {
  await stopServer();
  process.exit(0);
});

process.on('SIGINT', async () => {
  await stopServer();
  process.exit(0);
});

// Self-start if invoked directly
if (process.env.NODE_ENV !== 'test') {
  startServer().catch((err) => {
    console.error('Server failed to start:', err);
  });
}
