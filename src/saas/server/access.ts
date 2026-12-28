/**
 * eWebCity Edu — server-side data access policy for the school workspace.
 *
 * Every record a browser downloads (sync pull) or saves (sync push) passes through here.
 * The model is deny-by-default:
 *   - administrators read and write everything;
 *   - every other staff role gets only the tables its permissions allow, and where a table is
 *     student-scoped, only the students in the teacher's assigned classes;
 *   - a table or key that is not listed is treated as administrator-only.
 * Role permissions come from src/security/permissions.ts (the same map the screens use).
 */
import { q } from './saasDb';
import { hasRolePermission, Permission } from '../../security/permissions';

export const ADMIN_ROLES = ['super_admin', 'admin'];
const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();
const can = (role: string, p: Permission) => hasRolePermission(role, p);
const parse = <T,>(v: unknown, fb: T): T => { if (v === null || v === undefined) return fb; if (typeof v === 'string') { try { return JSON.parse(v) as T; } catch { return fb; } } return v as T; };

export interface AccessUser { tenantId: string; role: string; username: string; linkedId?: string | null }

export interface TeacherScope {
  staffIds: Set<string>;
  /** Assigned class/section pairs with the subjects taught there (null subject = class teacher: all subjects). */
  assignments: Array<{ className: string; section: string; subjectId: string | null; subjectName: string | null; classTeacher: boolean }>;
  studentIds: Set<string>; // student row ids and student codes
  guardianIds: Set<string>;
}

async function tableRows(tenantId: string, tbl: string): Promise<any[]> {
  const r = await q(`SELECT data FROM saas_tenant_rows WHERE tenant_id=$1 AND tbl=$2`, [tenantId, tbl]);
  return r.rows.map((x: any) => parse<any>(x.data, {}));
}

export function assignmentCovers(scope: TeacherScope, className: unknown, section: unknown): boolean {
  return scope.assignments.some((a) => norm(a.className) === norm(className) && (!a.section || !section || norm(a.section) === norm(section)));
}

/** True when the teacher may enter marks for this subject in this class (class teachers: any subject). */
export function subjectAllowed(scope: TeacherScope, className: unknown, section: unknown, subjectId: unknown, subjectName?: unknown): boolean {
  return scope.assignments.some((a) =>
    norm(a.className) === norm(className) && (!a.section || !section || norm(a.section) === norm(section)) &&
    (a.classTeacher || (a.subjectId && a.subjectId === subjectId) || (a.subjectName && subjectName && norm(a.subjectName) === norm(subjectName)))
  );
}

export async function loadTeacherScope(u: AccessUser): Promise<TeacherScope> {
  const scope: TeacherScope = { staffIds: new Set(), assignments: [], studentIds: new Set(), guardianIds: new Set() };
  if (!u.linkedId) return scope; // no linked staff record: no access to student records
  const staff = (await tableRows(u.tenantId, 'staff')).find((s) => s.id === u.linkedId || s.customStaffId === u.linkedId || s.pdsId === u.linkedId);
  if (!staff) return scope;
  [staff.id, staff.customStaffId, staff.pdsId].filter(Boolean).forEach((id) => scope.staffIds.add(id));
  const mine = (a: any) => (scope.staffIds.has(a.teacherId) || scope.staffIds.has(a.teacherCustomId)) && norm(a.status) !== 'inactive';
  for (const a of await tableRows(u.tenantId, 'subjectTeacherAssignments')) if (mine(a)) scope.assignments.push({ className: a.className, section: a.sectionName || '', subjectId: a.subjectId || null, subjectName: a.subjectName || null, classTeacher: false });
  for (const a of await tableRows(u.tenantId, 'classTeacherAssignments')) if (mine(a)) scope.assignments.push({ className: a.className, section: a.sectionName || '', subjectId: null, subjectName: null, classTeacher: true });
  if (!scope.assignments.length) return scope;
  const students = await tableRows(u.tenantId, 'students');
  // Student numbers are matched only when they are unique in the school; the record id is always authoritative.
  const codeCount = new Map<string, number>();
  for (const s of students) if (s.studentId) codeCount.set(String(s.studentId), (codeCount.get(String(s.studentId)) || 0) + 1);
  for (const s of students) {
    if (!assignmentCovers(scope, s.class, s.section)) continue;
    scope.studentIds.add(String(s.id));
    if (s.studentId && codeCount.get(String(s.studentId)) === 1) scope.studentIds.add(String(s.studentId));
  }
  for (const g of await tableRows(u.tenantId, 'student_guardians')) if (scope.studentIds.has(g.studentId) && g.guardianId) scope.guardianIds.add(g.guardianId);
  return scope;
}

// ------------------------------------------------------------------ table policy
type Rule = {
  read: (role: string) => boolean;
  write: (role: string) => boolean;
  /** Field holding the student key, when a teacher's access is limited to their own classes. */
  studentKey?: (row: any) => unknown[];
  /** Reduce what a non-admin role receives. */
  project?: (role: string, row: any) => any;
  /** Non-admin writes are dropped quietly (seed / bookkeeping tables the app maintains itself). */
  quiet?: boolean;
};

const anyStaff = (role: string) => ['teacher', 'accountant', 'staff'].includes(role);
const never = () => false;
const SENSITIVE_STUDENT_KEY = { test: (k: string) => /(^nid|Nid|NID)/.test(k) || /(nationalid|birthreg|income|bank|passport|stipend|scholarship|salary|medical|disab|religion)/i.test(k) };
const DIRECTORY_STUDENT_KEYS = ['id', 'studentId', 'name', 'class', 'section', 'group', 'roll', 'session', 'year', 'status', 'gender', 'photo', 'photoUrl', 'fatherName', 'motherName', 'fatherMobile', 'guardianName', 'guardianMobile', 'registrationNo'];
const DIRECTORY_STAFF_KEYS = ['id', 'customStaffId', 'staffType', 'name', 'designation', 'designationId', 'department', 'subject', 'status', 'photo', 'photoUrl', 'role'];
const pick = (row: any, keys: string[]) => Object.fromEntries(keys.filter((k) => row?.[k] !== undefined).map((k) => [k, row[k]]));

const config: Rule = { read: anyStaff, write: never, quiet: true };
const finance: Rule = { read: (r) => can(r, 'view:finance'), write: (r) => can(r, 'finance:create') };
const payroll: Rule = { read: (r) => can(r, 'hr:payroll'), write: (r) => can(r, 'hr:payroll') };
const cca = (writePerm: Permission): Rule => ({ read: (r) => can(r, 'view:activities'), write: (r) => can(r, writePerm) });
/** Prefer the record id of the student; fall back to the student number only when no id is stored on the row. */
const byStudent = (row: any) => (row?.studentDbId ? [row.studentDbId] : [row?.studentId]);

export const TABLE_RULES: Record<string, Rule> = {
  // ---- school configuration: readable by staff, maintained by administrators
  classes: config, groups: config, sections: config, sessions: config, admissionYears: config, curriculums: config, curriculumMappings: config,
  masterSubjects: config, examRoutines: config, classTeacherAssignments: config, subjectTeacherAssignments: config, schemaMigrations: config,
  policyRegulations: config, institutionProfileMaster: config, designationMaster: config, designationSubjectMappings: config,
  institutionDesignationActivations: config, institutionSubjectActivations: config, holidays: config, hostelBuildings: config, hostelRooms: config,
  ccaItemsMaster: { ...config, read: (r) => can(r, 'view:activities') }, ccaCompetitionGroups: { ...config, read: (r) => can(r, 'view:activities') },
  documentSequences: { read: anyStaff, write: anyStaff },

  // ---- student records
  students: {
    read: (r) => can(r, 'view:students'), write: never, studentKey: (row) => [row?.id],
    project: (role, row) => role === 'teacher'
      ? Object.fromEntries(Object.entries(row).filter(([k]) => !SENSITIVE_STUDENT_KEY.test(k)))
      : pick(row, DIRECTORY_STUDENT_KEYS),
  },
  studentAttendance: { read: (r) => r === 'teacher', write: (r) => r === 'teacher', studentKey: byStudent },
  examResults: { read: (r) => r === 'teacher', write: (r) => can(r, 'examination:marks_entry'), studentKey: byStudent },
  // The app re-derives these from student records on start-up; copies from non-administrators are ignored.
  enrollments: { read: (r) => r === 'teacher', write: never, studentKey: byStudent, quiet: true },
  student_guardians: { read: (r) => r === 'teacher', write: never, studentKey: byStudent, quiet: true },
  guardians: { read: (r) => r === 'teacher', write: never, quiet: true },
  disciplineRecords: { read: (r) => r === 'teacher', write: (r) => can(r, 'students:discipline'), studentKey: byStudent },
  alumniRecords: { read: (r) => can(r, 'students:alumni'), write: (r) => can(r, 'students:alumni') },
  followupCampaigns: { read: (r) => r === 'teacher', write: never }, followupTeams: { read: (r) => r === 'teacher', write: never },
  followupAssignments: { read: (r) => r === 'teacher', write: (r) => r === 'teacher', studentKey: byStudent },
  followupVisits: { read: (r) => r === 'teacher', write: (r) => r === 'teacher', studentKey: byStudent },
  tcApplications: { read: (r) => can(r, 'withdrawal:view'), write: (r) => can(r, 'withdrawal:create') || can(r, 'withdrawal:review') },
  transferCertificates: { read: (r) => can(r, 'withdrawal:view'), write: never },
  transferDeliveries: { read: (r) => can(r, 'withdrawal:view'), write: (r) => can(r, 'withdrawal:deliver') },
  examOperationRecords: { read: (r) => can(r, 'view:examination'), write: never },

  // ---- co-curricular
  ccaClubs: cca('cca:manage_clubs'), ccaClubMembers: cca('cca:manage_clubs'), ccaEventsCalendar: cca('cca:manage_events'), ccaEventItems: cca('cca:manage_events'),
  ccaTeamEntries: cca('cca:register_participants'), ccaEventParticipants: cca('cca:register_participants'), ccaJudgeScores: cca('cca:enter_scores'),
  ccaDailyAssemblyLogs: cca('cca:manage_assembly'), ccaJerseyAssignments: cca('cca:register_participants'),

  // ---- finance
  accounts: { ...finance, quiet: true }, feeHeads: { ...finance, quiet: true }, fiscalPeriods: { ...finance, quiet: true },
  invoices: finance, invoiceLines: finance, receipts: finance, receiptAllocations: finance, journals: finance, journalLines: finance,
  concessions: finance, refunds: finance, financialTransactions: finance,

  // ---- staff and payroll
  staff: {
    read: anyStaff, write: never,
    project: (role, row) => (can(role, 'hr:payroll') ? row : pick(row, DIRECTORY_STAFF_KEYS)),
  },
  staffAttendance: { read: (r) => can(r, 'hr:attendance') || can(r, 'view:hr'), write: (r) => can(r, 'hr:attendance') },
  employmentTerms: { read: (r) => can(r, 'hr:payroll'), write: never }, leaveEntitlements: { read: (r) => can(r, 'view:hr'), write: never },
  leaveRequests: { read: (r) => can(r, 'view:hr'), write: never }, payPolicies: payroll, payrollRuns: payroll, payrollSlips: payroll,
  payrollDisbursements: payroll, payrollMonthlySheets: payroll,

  // ---- communication
  communicationDrafts: { read: (r) => can(r, 'view:communication'), write: (r) => can(r, 'communication:notice') },
};

// ------------------------------------------------------------------ key-value policy
const STATE_MARK = '::state.';
const STATE_FIELD_READ: Record<string, Permission> = {
  payrollMonthlySheets: 'hr:payroll', managingCommittee: 'view:committee', managingCommitteesList: 'view:committee', subCommittees: 'view:committee',
  issuedTestimonials: 'view:testimonial', otherScholarships: 'scholarships:view_sensitive', examineeSelections: 'view:examination',
  examDailyAttendances: 'view:examination', examMarksDeletionSnapshots: 'examination:tabulation', websiteConfig: 'view:website', designationPermissions: 'users:manage',
};
const STATE_FIELD_WRITE: Record<string, Permission> = { payrollMonthlySheets: 'hr:payroll' };
const SECRET_KEYS = /(localAdminAuth|auth_vault|recovery|backup_key|secret)/i;
const USER_LIST_KEYS = /(authUsersBackup|auth_users_v1)$/;
const RESTRICTED_SETTING = /(payroll|committee|scholarship|testimonial|website)/i;

const stripUser = (u: any) => (u && typeof u === 'object' ? { ...u, passHash: '', salt: '' } : u);

/** Returns the value a non-admin role may receive for a key, or undefined to withhold it. */
function filterKv(role: string, key: string, value: unknown): unknown {
  if (key.startsWith('saas:')) return undefined;
  if (key.startsWith('doc_meta_') || key.startsWith('doc_blob_')) return undefined; // stored documents: administrators only
  if (USER_LIST_KEYS.test(key)) {
    // Staff need the user list for names and roles, never the password hashes.
    const list = parse<any[]>(value, []);
    const clean = Array.isArray(list) ? list.map(stripUser) : [];
    return typeof value === 'string' ? JSON.stringify(clean) : clean;
  }
  if (SECRET_KEYS.test(key)) return undefined;
  const i = key.indexOf(STATE_MARK);
  if (i > 0) {
    const perm = STATE_FIELD_READ[key.slice(i + STATE_MARK.length)];
    return perm && !can(role, perm) ? undefined : value;
  }
  if (key.startsWith('ls:') && RESTRICTED_SETTING.test(key)) return undefined;
  return value;
}

// ------------------------------------------------------------------ pull
export async function scopedWorkspace(u: AccessUser): Promise<{ kv: Record<string, unknown>; rows: Record<string, unknown[]> }> {
  const kvRes = await q(`SELECT key, value FROM saas_tenant_kv WHERE tenant_id=$1`, [u.tenantId]);
  const rowRes = await q(`SELECT tbl, data FROM saas_tenant_rows WHERE tenant_id=$1`, [u.tenantId]);
  const kv: Record<string, unknown> = {};
  const rows: Record<string, unknown[]> = {};
  if (ADMIN_ROLES.includes(u.role)) {
    for (const r of kvRes.rows) kv[r.key] = r.value;
    for (const r of rowRes.rows) (rows[r.tbl] ||= []).push(r.data);
    return { kv, rows };
  }
  if (!anyStaff(u.role)) return { kv, rows }; // unknown roles receive nothing
  const scope = u.role === 'teacher' ? await loadTeacherScope(u) : null;
  for (const r of kvRes.rows) {
    const v = filterKv(u.role, r.key, r.value);
    if (v !== undefined) kv[r.key] = v;
  }
  // A field list that names withheld fields would make the browser expect them; trim it.
  for (const [k, v] of Object.entries(kv)) {
    if (k.endsWith('::meta') && v && typeof v === 'object' && Array.isArray((v as any).fields)) {
      const base = k.slice(0, -'::meta'.length);
      kv[k] = { ...(v as any), fields: (v as any).fields.filter((f: string) => `${base}${STATE_MARK}${f}` in kv) };
    }
  }
  for (const r of rowRes.rows) {
    const rule = TABLE_RULES[r.tbl];
    if (!rule || !rule.read(u.role)) continue;
    const row = parse<any>(r.data, null);
    if (!row) continue;
    if (scope) {
      if (rule.studentKey && !rule.studentKey(row).some((k) => k && scope.studentIds.has(String(k)))) continue;
      if (r.tbl === 'guardians' && !scope.guardianIds.has(row.id)) continue;
    }
    (rows[r.tbl] ||= []).push(rule.project ? rule.project(u.role, row) : row);
  }
  return { kv, rows };
}

// ------------------------------------------------------------------ push
export interface PushDecision { allow: boolean; quiet?: boolean; reason?: string }

export class PushGuard {
  private scope: TeacherScope | null = null;
  private studentCache = new Map<string, any>();
  private subjectNames: Map<string, string> | null = null;

  /** Subject name for a marks row: marks reference the class's curriculum subject by id. */
  private async subjectName(row: any): Promise<string | null> {
    if (row?.subjectName) return row.subjectName;
    if (!this.subjectNames) {
      this.subjectNames = new Map();
      for (const m of await tableRows(this.u.tenantId, 'curriculumMappings')) if (m?.id) this.subjectNames.set(m.id, m.name);
      for (const m of await tableRows(this.u.tenantId, 'masterSubjects')) if (m?.id && !this.subjectNames.has(m.id)) this.subjectNames.set(m.id, m.name);
    }
    return this.subjectNames.get(row?.subjectId) || null;
  }
  constructor(private u: AccessUser) {}
  get isAdmin() { return ADMIN_ROLES.includes(this.u.role); }

  private locked = new Set<string>();
  async init() {
    if (this.u.role !== 'teacher') return;
    this.scope = await loadTeacherScope(this.u);
    // Marks that were submitted for approval (or approved / published) can no longer be changed by the teacher.
    const r = await q(`SELECT exam_id, class_id, subject_id FROM portal_marks_status WHERE tenant_id=$1 AND status IN ('submitted','approved','published')`, [this.u.tenantId]);
    for (const b of r.rows as any[]) this.locked.add(`${b.exam_id}|${b.class_id}|${b.subject_id}`);
  }

  kv(key: string): PushDecision {
    if (this.isAdmin) return { allow: true };
    const i = key.indexOf(STATE_MARK);
    if (i > 0) {
      const perm = STATE_FIELD_WRITE[key.slice(i + STATE_MARK.length)];
      if (perm && can(this.u.role, perm)) return { allow: true };
    }
    // Settings and app state are maintained by administrators; other roles' copies are ignored.
    return { allow: false, quiet: true };
  }

  clear(tbl: string): PushDecision {
    return this.isAdmin ? { allow: true } : { allow: false, quiet: Boolean(TABLE_RULES[tbl]?.quiet), reason: 'Only an administrator can clear a table.' };
  }

  private async existing(tbl: string, key: string): Promise<any | null> {
    const r = await q(`SELECT data FROM saas_tenant_rows WHERE tenant_id=$1 AND tbl=$2 AND row_key=$3`, [this.u.tenantId, tbl, key]);
    return r.rows[0] ? parse<any>(r.rows[0].data, null) : null;
  }

  private async student(id: unknown): Promise<any | null> {
    const k = String(id || '');
    if (!k) return null;
    if (!this.studentCache.has(k)) this.studentCache.set(k, await this.existing('students', k));
    return this.studentCache.get(k);
  }

  async row(tbl: string, key: string, data: any): Promise<PushDecision> {
    if (this.isAdmin) return { allow: true };
    const rule = TABLE_RULES[tbl];
    if (!rule) return { allow: false, reason: 'Your role cannot change these records.' };
    if (!rule.write(this.u.role)) return { allow: false, quiet: rule.quiet, reason: 'Your role cannot change these records.' };
    if (this.u.role !== 'teacher') return { allow: true };

    // Teachers: the record (and, for edits and deletes, the stored record) must belong to one of their students.
    const scope = this.scope!;
    const stored = await this.existing(tbl, key);
    const candidates = [data, stored].filter(Boolean);
    if (rule.studentKey) {
      for (const c of candidates) {
        if (!rule.studentKey(c).some((k) => k && scope.studentIds.has(String(k)))) {
          return { allow: false, reason: 'This student is not in a class assigned to you.' };
        }
      }
    }
    if (tbl === 'examResults') {
      for (const c of candidates) {
        if (this.locked.has(`${c.examId}|${c.classId}|${c.subjectId}`)) {
          return { allow: false, reason: 'These marks were submitted for approval and are locked. Ask an administrator to return them for correction.' };
        }
        const st = (await this.student(c.studentDbId)) || null;
        const className = st?.class || c.className;
        if (!subjectAllowed(scope, className, st?.section, c.subjectId, await this.subjectName(c))) {
          return { allow: false, reason: 'You can enter marks only for subjects assigned to you.' };
        }
      }
    }
    return { allow: true };
  }
}

/** Students a role may reach through media and file endpoints. */
export async function canAccessStudentMedia(u: AccessUser, studentId: string): Promise<boolean> {
  if (ADMIN_ROLES.includes(u.role)) return true;
  if (u.role !== 'teacher') return false;
  const scope = await loadTeacherScope(u);
  return scope.studentIds.has(studentId);
}
