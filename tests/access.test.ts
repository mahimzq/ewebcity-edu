/**
 * Integration tests for server-side access control (src/saas/server/access.ts).
 * They run the real policy code against an embedded PostgreSQL (PGlite) database created fresh for the test run.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ewc-test-db-'));
process.env.EWEBCITY_EMBEDDED_DB_DIR = dir;
delete process.env.DATABASE_URL;

let q: typeof import('../src/saas/server/saasDb').q;
let access: typeof import('../src/saas/server/access');
const T = 't_test';
const put = (tbl: string, key: string, data: any) =>
  q(`INSERT INTO saas_tenant_rows (tenant_id, tbl, row_key, data) VALUES ($1,$2,$3,$4)`, [T, tbl, key, JSON.stringify({ id: key, ...data })]);
const user = (role: string, linkedId?: string) => ({ tenantId: T, role, username: role, linkedId });

beforeAll(async () => {
  ({ q } = await import('../src/saas/server/saasDb'));
  access = await import('../src/saas/server/access');
  await q(`INSERT INTO saas_tenants (id, slug, name) VALUES ($1,'test','Test School')`, [T]);
  await put('students', 's1', { name: 'Amina', class: 'Form 1', section: 'A', studentId: '1001', fatherNidNo: '123', religion: 'x', monthlyIncome: 5 });
  await put('students', 's2', { name: 'Brian', class: 'Form 1', section: 'A', studentId: '1002' });
  await put('students', 's3', { name: 'Chidi', class: 'Form 2', section: 'A', studentId: '1001' }); // duplicate student number on purpose
  await put('staff', 'st1', { name: 'Grace', basicSalary: 900, mobile: '6', nidNo: '9' });
  await put('staff', 'st2', { name: 'Paul' });
  await put('subjectTeacherAssignments', 'a1', { teacherId: 'st1', className: 'Form 1', sectionName: '', subjectId: 'math1', subjectName: 'Mathematics', status: 'active' });
  await put('subjectTeacherAssignments', 'a2', { teacherId: 'st2', className: 'Form 2', sectionName: '', subjectId: 'eng2', subjectName: 'English', status: 'active' });
  await put('studentAttendance', 'at1', { studentId: 's1', date: '2026-01-05', status: 'present' });
  await put('studentAttendance', 'at3', { studentId: 's3', date: '2026-01-05', status: 'present' });
  await put('examResults', 'r1', { studentDbId: 's1', examId: 'e1', classId: 'c1', subjectId: 'math1', total: 15 });
  await put('examResults', 'r3', { studentDbId: 's3', examId: 'e1', classId: 'c2', subjectId: 'eng2', total: 11 });
  await put('invoices', 'i1', { studentId: 's1', totalAmountMinor: 1000 });
  await put('payrollRecords', 'p1', { staffId: 'st1', net: 900 });
  await q(`INSERT INTO saas_tenant_kv (tenant_id, key, value) VALUES ($1,'ls:ewebcity-edu_setting_authUsersBackup',$2)`, [T, JSON.stringify(JSON.stringify([{ username: 'grace', passHash: 'h', salt: 's' }]))]);
  await q(`INSERT INTO saas_tenant_kv (tenant_id, key, value) VALUES ($1,'saas:secret','"x"')`, [T]);
}, 120000);

describe('workspace download is scoped per role', () => {
  it('administrator receives everything', async () => {
    const w = await access.scopedWorkspace(user('admin'));
    expect(w.rows.students).toHaveLength(3);
    expect(w.rows.invoices).toHaveLength(1);
  });
  it('teacher receives only students of assigned classes, without sensitive fields', async () => {
    const w = await access.scopedWorkspace(user('teacher', 'st1'));
    expect((w.rows.students as any[]).map((s) => s.name).sort()).toEqual(['Amina', 'Brian']);
    const keys = Object.keys((w.rows.students as any[]).find((s) => s.name === 'Amina'));
    expect(keys).not.toContain('fatherNidNo');
    expect(keys).not.toContain('religion');
    expect(keys).not.toContain('monthlyIncome');
    expect(w.rows.studentAttendance).toHaveLength(1);
    expect(w.rows.examResults).toHaveLength(1);
    expect(w.rows.invoices || []).toHaveLength(0);
    expect(w.rows.payrollRecords || []).toHaveLength(0);
  });
  it('a duplicate student number does not leak a student from another class', async () => {
    const w = await access.scopedWorkspace(user('teacher', 'st1'));
    expect((w.rows.students as any[]).some((s) => s.name === 'Chidi')).toBe(false);
  });
  it('teacher without a linked staff record receives no student data (deny by default)', async () => {
    const w = await access.scopedWorkspace(user('teacher'));
    expect(w.rows.students || []).toHaveLength(0);
    expect(w.rows.examResults || []).toHaveLength(0);
    expect(w.rows.studentAttendance || []).toHaveLength(0);
  });
  it('teacher sees staff as a directory only (no salary, phone or ID numbers)', async () => {
    const w = await access.scopedWorkspace(user('teacher', 'st1'));
    const keys = Object.keys((w.rows.staff as any[])[0]);
    expect(keys).not.toContain('basicSalary');
    expect(keys).not.toContain('mobile');
    expect(keys).not.toContain('nidNo');
  });
  it('accountant receives finance and a student directory, but no marks or attendance', async () => {
    const w = await access.scopedWorkspace(user('accountant'));
    expect(w.rows.invoices).toHaveLength(1);
    expect(w.rows.students).toHaveLength(3);
    expect(Object.keys((w.rows.students as any[])[0])).not.toContain('fatherNidNo');
    expect(w.rows.examResults || []).toHaveLength(0);
    expect(w.rows.studentAttendance || []).toHaveLength(0);
  });
  it('office staff receive no finance, payroll, marks or attendance', async () => {
    const w = await access.scopedWorkspace(user('staff'));
    for (const t of ['invoices', 'payrollRecords', 'examResults', 'studentAttendance']) expect(w.rows[t] || []).toHaveLength(0);
  });
  it('an unknown role receives no records', async () => {
    const w = await access.scopedWorkspace(user('visitor'));
    expect(Object.values(w.rows).flat()).toHaveLength(0);
  });
  it('password hashes and server secrets are never downloaded by non-administrators', async () => {
    const w = await access.scopedWorkspace(user('teacher', 'st1'));
    const users = JSON.parse(String(w.kv['ls:ewebcity-edu_setting_authUsersBackup'] || '[]'));
    for (const u of users) { expect(u.passHash || '').toBe(''); expect(u.salt || '').toBe(''); }
    expect(Object.keys(w.kv).some((k) => k.startsWith('saas:'))).toBe(false);
  });
});

describe('writes are authorised on the server', () => {
  const guard = async (role: string, linked?: string) => { const g = new access.PushGuard(user(role, linked)); await g.init(); return g; };
  it('teacher may record attendance and marks for own class and subject', async () => {
    const g = await guard('teacher', 'st1');
    expect((await g.row('studentAttendance', 'n1', { id: 'n1', studentId: 's2', date: '2026-01-06', status: 'absent' })).allow).toBe(true);
    expect((await g.row('examResults', 'n2', { id: 'n2', studentDbId: 's2', examId: 'e1', classId: 'c1', subjectId: 'math1', total: 12 })).allow).toBe(true);
  });
  it('teacher is refused for another class, another subject, and a modified record id', async () => {
    const g = await guard('teacher', 'st1');
    expect((await g.row('studentAttendance', 'n3', { id: 'n3', studentId: 's3', status: 'absent' })).allow).toBe(false);
    expect((await g.row('examResults', 'n4', { id: 'n4', studentDbId: 's1', examId: 'e1', classId: 'c1', subjectId: 'eng1', subjectName: 'English', total: 12 })).allow).toBe(false);
    // existing record of another class, sent with a payload that claims an own student
    expect((await g.row('examResults', 'r3', { id: 'r3', studentDbId: 's1', examId: 'e1', classId: 'c1', subjectId: 'math1', total: 20 })).allow).toBe(false);
    expect((await g.row('studentAttendance', 'at3', null)).allow).toBe(false);
  });
  it('teacher cannot edit students, finance, assignments, or clear tables', async () => {
    const g = await guard('teacher', 'st1');
    expect((await g.row('students', 's1', { id: 's1', name: 'X' })).allow).toBe(false);
    expect((await g.row('invoices', 'i9', { id: 'i9' })).allow).toBe(false);
    expect((await g.row('subjectTeacherAssignments', 'a9', { id: 'a9', teacherId: 'st1', className: 'Form 2' })).allow).toBe(false);
    expect(g.clear('students').allow).toBe(false);
    expect(g.kv('ls:ewebcity-edu_setting_authUsersBackup').allow).toBe(false);
  });
  it('unlinked teacher, accountant and office staff cannot write attendance or marks', async () => {
    for (const role of ['teacher', 'accountant', 'staff']) {
      const g = await guard(role);
      expect((await g.row('studentAttendance', 'n5', { id: 'n5', studentId: 's1', status: 'absent' })).allow).toBe(false);
      expect((await g.row('examResults', 'n6', { id: 'n6', studentDbId: 's1', subjectId: 'math1' })).allow).toBe(false);
    }
  });
  it('accountant may post finance records; office staff may not', async () => {
    expect((await (await guard('accountant')).row('invoices', 'i2', { id: 'i2', studentId: 's1' })).allow).toBe(true);
    expect((await (await guard('staff')).row('invoices', 'i3', { id: 'i3', studentId: 's1' })).allow).toBe(false);
  });
  it('unknown tables are administrator-only', async () => {
    expect((await (await guard('teacher', 'st1')).row('someNewTable', 'x', { id: 'x' })).allow).toBe(false);
  });
  it('marks submitted for approval are locked for the teacher', async () => {
    await q(`INSERT INTO portal_marks_status (tenant_id, exam_id, class_id, subject_id, status) VALUES ($1,'e1','c1','math1','submitted')`, [T]);
    const g = await guard('teacher', 'st1');
    const d = await g.row('examResults', 'r1', { id: 'r1', studentDbId: 's1', examId: 'e1', classId: 'c1', subjectId: 'math1', total: 20 });
    expect(d.allow).toBe(false);
    expect(d.reason).toMatch(/locked/);
  });
  it('media access follows the same scope', async () => {
    expect(await access.canAccessStudentMedia(user('teacher', 'st1'), 's1')).toBe(true);
    expect(await access.canAccessStudentMedia(user('teacher', 'st1'), 's3')).toBe(false);
    expect(await access.canAccessStudentMedia(user('accountant'), 's1')).toBe(false);
    expect(await access.canAccessStudentMedia(user('admin'), 's3')).toBe(true);
  });
});
