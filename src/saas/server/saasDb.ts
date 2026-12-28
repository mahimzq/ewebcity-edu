/**
 * eWebCity Edu SaaS — database access.
 * Production: PostgreSQL via DATABASE_URL (or PG_* variables).
 * Local development: when no PostgreSQL is configured, an embedded PostgreSQL (PGlite)
 * stores data in ./data/pglite so `npm run dev` works without installing a database server.
 */
import path from 'path';
import fs from 'fs';

export interface QueryResult<T = any> {
  rows: T[];
  rowCount: number;
}

interface Driver {
  query<T = any>(text: string, params?: any[]): Promise<QueryResult<T>>;
  exec(sql: string): Promise<void>;
  kind: 'postgres' | 'pglite';
}

let driverPromise: Promise<Driver> | null = null;

function hasPostgresConfig(): boolean {
  return Boolean(process.env.DATABASE_URL || process.env.PG_PASSWORD || process.env.POSTGRES_PASSWORD);
}

async function createDriver(): Promise<Driver> {
  if (hasPostgresConfig()) {
    const { getPool } = await import('../../server/db');
    const pool = getPool();
    return {
      kind: 'postgres',
      async query(text, params) {
        const r = await pool.query(text, params);
        return { rows: r.rows, rowCount: r.rowCount || 0 };
      },
      async exec(sql) {
        await pool.query(sql);
      },
    };
  }

  if (process.env.NODE_ENV === 'production' && process.env.EWEBCITY_ALLOW_EMBEDDED_DB !== 'true') {
    throw new Error('DATABASE_URL is required in production. Set EWEBCITY_ALLOW_EMBEDDED_DB=true only for demos.');
  }

  const { PGlite } = await import('@electric-sql/pglite');
  const dir = process.env.EWEBCITY_EMBEDDED_DB_DIR || path.join(process.cwd(), 'data', 'pglite');
  fs.mkdirSync(dir, { recursive: true });
  const pg = new PGlite(dir);
  await pg.waitReady;
  console.log(`[SaaS] Using embedded PostgreSQL (PGlite) at ${dir}. Set DATABASE_URL for production.`);
  // PGlite runs one statement at a time; serialise to keep transactions safe.
  let chain: Promise<any> = Promise.resolve();
  const run = <T>(fn: () => Promise<T>): Promise<T> => {
    const next = chain.then(fn, fn);
    chain = next.catch(() => undefined);
    return next;
  };
  return {
    kind: 'pglite',
    query: (text, params) =>
      run(async () => {
        const r: any = await pg.query(text, params || []);
        return { rows: r.rows, rowCount: r.affectedRows ?? r.rows.length };
      }),
    exec: (sql) => run(async () => { await pg.exec(sql); }),
  };
}

export function getDriver(): Promise<Driver> {
  if (!driverPromise) {
    driverPromise = createDriver().then(async (d) => {
      await runSaasMigrations(d);
      return d;
    });
    driverPromise.catch(() => { driverPromise = null; });
  }
  return driverPromise;
}

export async function q<T = any>(text: string, params?: any[]): Promise<QueryResult<T>> {
  const d = await getDriver();
  return d.query<T>(text, params);
}

const MIGRATIONS: string[] = [
  `CREATE TABLE IF NOT EXISTS saas_tenants (
     id TEXT PRIMARY KEY,
     slug TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL,
     country_code TEXT NOT NULL DEFAULT 'CM',
     plan TEXT NOT NULL DEFAULT 'trial',
     status TEXT NOT NULL DEFAULT 'trial',
     trial_ends_at TIMESTAMPTZ,
     paid_until TIMESTAMPTZ,
     owner_name TEXT,
     owner_email TEXT,
     owner_phone TEXT,
     notes TEXT,
     student_count INTEGER NOT NULL DEFAULT 0,
     storage_bytes BIGINT NOT NULL DEFAULT 0,
     last_active_at TIMESTAMPTZ,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS saas_accounts (
     id TEXT PRIMARY KEY,
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     username TEXT NOT NULL,
     display_name TEXT,
     email TEXT,
     password_hash TEXT NOT NULL,
     role TEXT NOT NULL DEFAULT 'super_admin',
     is_owner BOOLEAN NOT NULL DEFAULT false,
     active BOOLEAN NOT NULL DEFAULT true,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     UNIQUE (tenant_id, username)
   )`,
  `CREATE TABLE IF NOT EXISTS saas_platform_admins (
     username TEXT PRIMARY KEY,
     password_hash TEXT NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS saas_sessions (
     token_hash TEXT PRIMARY KEY,
     kind TEXT NOT NULL,
     tenant_id TEXT REFERENCES saas_tenants(id) ON DELETE CASCADE,
     username TEXT NOT NULL,
     role TEXT NOT NULL,
     display_name TEXT,
     expires_at TIMESTAMPTZ NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS saas_tenant_kv (
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     key TEXT NOT NULL,
     value JSONB,
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (tenant_id, key)
   )`,
  `CREATE TABLE IF NOT EXISTS saas_tenant_rows (
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     tbl TEXT NOT NULL,
     row_key TEXT NOT NULL,
     data JSONB NOT NULL,
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (tenant_id, tbl, row_key)
   )`,
  `CREATE TABLE IF NOT EXISTS saas_billing_events (
     id TEXT PRIMARY KEY,
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     kind TEXT NOT NULL,
     amount NUMERIC(12,2),
     currency TEXT,
     reference TEXT,
     note TEXT,
     created_by TEXT,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS idx_saas_sessions_expiry ON saas_sessions (expires_at)`,
  // ---- v2: accounts for every role + portal modules ----
  `ALTER TABLE saas_accounts ADD COLUMN IF NOT EXISTS linked_id TEXT`,
  `ALTER TABLE saas_accounts ADD COLUMN IF NOT EXISTS title TEXT`,
  `ALTER TABLE saas_accounts ADD COLUMN IF NOT EXISTS permissions JSONB`,
  `ALTER TABLE saas_accounts ADD COLUMN IF NOT EXISTS extra_roles JSONB`,
  `ALTER TABLE saas_sessions ADD COLUMN IF NOT EXISTS linked_id TEXT`,
  `ALTER TABLE saas_sessions ADD COLUMN IF NOT EXISTS allowed_roles JSONB`,
  `ALTER TABLE saas_accounts ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE saas_sessions ADD COLUMN IF NOT EXISTS must_change BOOLEAN NOT NULL DEFAULT false`,
  `CREATE TABLE IF NOT EXISTS saas_role_grants (
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     username TEXT NOT NULL,
     role TEXT NOT NULL,
     title TEXT,
     permissions JSONB,
     granted_by TEXT,
     granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (tenant_id, username, role)
   )`,
  `CREATE TABLE IF NOT EXISTS portal_timetable (
     id TEXT PRIMARY KEY,
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     class_name TEXT NOT NULL,
     section TEXT NOT NULL DEFAULT '',
     day INTEGER NOT NULL,
     start_time TEXT NOT NULL,
     end_time TEXT NOT NULL,
     subject TEXT NOT NULL,
     teacher_staff_id TEXT,
     teacher_name TEXT,
     room TEXT,
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS idx_portal_tt ON portal_timetable (tenant_id, class_name, day)`,
  `CREATE TABLE IF NOT EXISTS portal_homework (
     id TEXT PRIMARY KEY,
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     class_name TEXT NOT NULL,
     section TEXT NOT NULL DEFAULT '',
     subject TEXT NOT NULL,
     title TEXT NOT NULL,
     instructions TEXT,
     due_date DATE NOT NULL,
     allow_late BOOLEAN NOT NULL DEFAULT true,
     max_marks NUMERIC(8,2),
     created_by TEXT NOT NULL,
     created_by_name TEXT,
     teacher_staff_id TEXT,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS idx_portal_hw ON portal_homework (tenant_id, class_name)`,
  `CREATE TABLE IF NOT EXISTS portal_submissions (
     id TEXT PRIMARY KEY,
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     homework_id TEXT NOT NULL REFERENCES portal_homework(id) ON DELETE CASCADE,
     student_row_id TEXT NOT NULL,
     student_name TEXT,
     body TEXT,
     file_name TEXT,
     file_type TEXT,
     file_b64 TEXT,
     submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     is_late BOOLEAN NOT NULL DEFAULT false,
     marks NUMERIC(8,2),
     feedback TEXT,
     reviewed_at TIMESTAMPTZ,
     reviewed_by TEXT,
     UNIQUE (homework_id, student_row_id)
   )`,
  `CREATE TABLE IF NOT EXISTS portal_notices (
     id TEXT PRIMARY KEY,
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     title TEXT NOT NULL,
     body TEXT NOT NULL,
     target_roles JSONB NOT NULL DEFAULT '[]',
     target_classes JSONB NOT NULL DEFAULT '[]',
     status TEXT NOT NULL DEFAULT 'draft',
     expires_at DATE,
     published_at TIMESTAMPTZ,
     created_by TEXT,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS portal_notice_reads (
     notice_id TEXT NOT NULL REFERENCES portal_notices(id) ON DELETE CASCADE,
     tenant_id TEXT NOT NULL,
     username TEXT NOT NULL,
     read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (notice_id, username)
   )`,
  `CREATE TABLE IF NOT EXISTS portal_meetings (
     id TEXT PRIMARY KEY,
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     title TEXT NOT NULL,
     meeting_date DATE NOT NULL,
     meeting_time TEXT,
     location TEXT,
     agenda TEXT,
     minutes TEXT,
     decisions TEXT,
     status TEXT NOT NULL DEFAULT 'scheduled',
     actions JSONB NOT NULL DEFAULT '[]',
     created_by TEXT,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS portal_audit (
     id TEXT PRIMARY KEY,
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     actor TEXT NOT NULL,
     role TEXT NOT NULL,
     action TEXT NOT NULL,
     details JSONB,
     at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS idx_portal_audit ON portal_audit (tenant_id, at)`,
  `CREATE TABLE IF NOT EXISTS portal_materials (
     id TEXT PRIMARY KEY,
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     class_name TEXT NOT NULL,
     section TEXT NOT NULL DEFAULT '',
     subject TEXT NOT NULL,
     title TEXT NOT NULL,
     description TEXT NOT NULL DEFAULT '',
     link_url TEXT,
     file_name TEXT,
     file_type TEXT,
     file_b64 TEXT,
     created_by TEXT NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS idx_portal_materials ON portal_materials (tenant_id, class_name)`,
  `CREATE TABLE IF NOT EXISTS portal_events (
     id TEXT PRIMARY KEY,
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     title TEXT NOT NULL,
     description TEXT NOT NULL DEFAULT '',
     location TEXT NOT NULL DEFAULT '',
     starts_on DATE NOT NULL,
     ends_on DATE NOT NULL,
     start_time TEXT NOT NULL DEFAULT '',
     audience JSONB NOT NULL DEFAULT '[]',
     created_by TEXT NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS idx_portal_events ON portal_events (tenant_id, starts_on)`,
  `CREATE TABLE IF NOT EXISTS portal_documents (
     id TEXT PRIMARY KEY,
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     title TEXT NOT NULL,
     category TEXT NOT NULL DEFAULT 'other',
     description TEXT NOT NULL DEFAULT '',
     file_name TEXT NOT NULL,
     file_type TEXT NOT NULL,
     file_b64 TEXT NOT NULL,
     created_by TEXT NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS portal_marks_status (
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     exam_id TEXT NOT NULL,
     class_id TEXT NOT NULL,
     subject_id TEXT NOT NULL,
     status TEXT NOT NULL DEFAULT 'draft',
     submitted_by TEXT,
     submitted_at TIMESTAMPTZ,
     decided_by TEXT,
     decided_at TIMESTAMPTZ,
     note TEXT NOT NULL DEFAULT '',
     PRIMARY KEY (tenant_id, exam_id, class_id, subject_id)
   )`,
  `CREATE TABLE IF NOT EXISTS portal_notifications (
     id TEXT PRIMARY KEY,
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     recipient TEXT NOT NULL,
     kind TEXT NOT NULL,
     title TEXT NOT NULL,
     body TEXT NOT NULL DEFAULT '',
     link TEXT NOT NULL DEFAULT '',
     read_at TIMESTAMPTZ,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS idx_portal_notifications ON portal_notifications (tenant_id, recipient, created_at)`,
  `CREATE TABLE IF NOT EXISTS portal_approvals (
     id TEXT PRIMARY KEY,
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     title TEXT NOT NULL,
     category TEXT NOT NULL DEFAULT 'other',
     description TEXT NOT NULL DEFAULT '',
     amount_minor BIGINT,
     status TEXT NOT NULL DEFAULT 'pending',
     approvers JSONB NOT NULL DEFAULT '[]',
     decisions JSONB NOT NULL DEFAULT '[]',
     created_by TEXT NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     closed_at TIMESTAMPTZ
   )`,
  `CREATE TABLE IF NOT EXISTS saas_integrations (
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     channel TEXT NOT NULL,
     provider TEXT NOT NULL,
     enabled BOOLEAN NOT NULL DEFAULT true,
     config JSONB NOT NULL DEFAULT '{}',
     secrets JSONB NOT NULL DEFAULT '{}',
     verified_at TIMESTAMPTZ,
     updated_by TEXT,
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (tenant_id, channel)
   )`,
  `CREATE TABLE IF NOT EXISTS portal_messages (
     id TEXT PRIMARY KEY,
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     channel TEXT NOT NULL,
     provider TEXT NOT NULL,
     to_addr TEXT NOT NULL,
     subject TEXT NOT NULL DEFAULT '',
     purpose TEXT NOT NULL DEFAULT '',
     status TEXT NOT NULL,
     error TEXT,
     provider_id TEXT,
     created_by TEXT,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     sent_at TIMESTAMPTZ
   )`,
  `CREATE TABLE IF NOT EXISTS portal_payments (
     id TEXT PRIMARY KEY,
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     student_row_id TEXT NOT NULL,
     amount_minor BIGINT NOT NULL,
     currency TEXT NOT NULL DEFAULT '',
     status TEXT NOT NULL,
     provider TEXT NOT NULL,
     provider_ref TEXT,
     posted_receipt TEXT,
     error TEXT,
     created_by TEXT,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     confirmed_at TIMESTAMPTZ
   )`,
  `CREATE TABLE IF NOT EXISTS saas_password_resets (
     token_hash TEXT PRIMARY KEY,
     tenant_id TEXT NOT NULL REFERENCES saas_tenants(id) ON DELETE CASCADE,
     username TEXT NOT NULL,
     kind TEXT NOT NULL,
     expires_at TIMESTAMPTZ NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS idx_saas_rows_tbl ON saas_tenant_rows (tenant_id, tbl)`,
];

async function runSaasMigrations(d: Driver): Promise<void> {
  for (const sql of MIGRATIONS) {
    await d.exec(sql);
  }
}
