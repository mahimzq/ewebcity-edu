/**
 * Portal screens mounted inside the staff app (administrators, teachers, accountants, staff):
 * role dashboard, notices, homework, timetable, portal accounts and meetings.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, GraduationCap, CalendarCheck, Wallet, UserPlus, ClipboardList, Megaphone, KeyRound, BookOpenCheck, CalendarDays, TrendingUp, FileText,
  History, Presentation, ArrowRight,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { db } from '../../db/database';
import { useBootstrap, refreshBootstrap } from './AccountMenu';
import { TeacherDashboard } from './dashboards';
import { NoticesPage, HomeworkTeacherPage, TimetablePage, AccountsPage, MeetingsPage, NoticesBoard } from './features';
import { Card, CardHeader, Avatar, MetricTile, Donut, Loading, EmptyState, ErrorState, Badge, SubjectPill, useLoad } from './ui';
import { portalApi, formatDate, formatMoney } from './api';

import { MaterialsPage, EventsPage, DocumentsPage, MarksApprovalPage, AuditTrailPage, ApprovalsPage, IntegrationsPage } from './features2';

const ADMIN = ['super_admin', 'admin'];
const isActive = (s: any) => { const st = String(s?.status || '').trim().toLowerCase(); return !st || st === 'active'; };
const firstName = (n: string) => n.trim().split(/\s+/)[0] || n;

function Forbidden() {
  return <Card><ErrorState forbidden message="Your role does not include this page." /></Card>;
}

export function NoticesRoute() {
  const role = useAuthStore((s) => s.activeRole) || '';
  useEffect(() => () => { void refreshBootstrap(); }, []);
  return <NoticesPage canManage={ADMIN.includes(role)} />;
}
export function HomeworkRoute() {
  const role = useAuthStore((s) => s.activeRole) || '';
  return [...ADMIN, 'teacher'].includes(role) ? <HomeworkTeacherPage /> : <Forbidden />;
}
export function TimetableRoute() {
  const role = useAuthStore((s) => s.activeRole) || '';
  return <TimetablePage canManage={ADMIN.includes(role)} teacherView={role === 'teacher'} />;
}
export function AccountsRoute() {
  const role = useAuthStore((s) => s.activeRole) || '';
  return ADMIN.includes(role) ? <AccountsPage /> : <Forbidden />;
}
export function MeetingsRoute() {
  const role = useAuthStore((s) => s.activeRole) || '';
  return ADMIN.includes(role) ? <MeetingsPage canManage /> : <Forbidden />;
}

export function MaterialsRoute() {
  const role = useAuthStore((s) => s.activeRole) || '';
  return [...ADMIN, 'teacher'].includes(role) ? <MaterialsPage canManage /> : <Forbidden />;
}
export function EventsRoute() {
  const role = useAuthStore((s) => s.activeRole) || '';
  return <EventsPage canManage={ADMIN.includes(role)} />;
}
export function DocumentsRoute() {
  const role = useAuthStore((s) => s.activeRole) || '';
  return ADMIN.includes(role) ? <DocumentsPage canManage /> : <Forbidden />;
}
export function MarksApprovalRoute() {
  const role = useAuthStore((s) => s.activeRole) || '';
  return [...ADMIN, 'teacher'].includes(role) ? <MarksApprovalPage isAdmin={ADMIN.includes(role)} /> : <Forbidden />;
}
export function ApprovalsRoute() {
  const role = useAuthStore((s) => s.activeRole) || '';
  return ADMIN.includes(role) ? <ApprovalsPage canManage /> : <Forbidden />;
}
export function IntegrationsRoute() {
  const role = useAuthStore((s) => s.activeRole) || '';
  return ADMIN.includes(role) ? <IntegrationsPage /> : <Forbidden />;
}
export function AuditTrailRoute() {
  const role = useAuthStore((s) => s.activeRole) || '';
  return ADMIN.includes(role) ? <AuditTrailPage /> : <Forbidden />;
}

export function RoleDashboard() {
  const role = useAuthStore((s) => s.activeRole) || '';
  const boot = useBootstrap();
  const navigate = useNavigate();
  if (!boot) return <Loading label="Loading your dashboard…" />;
  if (role === 'teacher') {
    const map: Record<string, string> = { homework: '/homework', timetable: '/timetable', attendance: '/students/attendance', marks: '/exam?tab=results', notices: '/notices' };
    return <TeacherDashboard boot={boot} go={(p) => navigate(map[p] || '/')} />;
  }
  return <AdminDashboard />;
}

function QuickAction({ tone, icon, title, text, to }: { tone: string; icon: React.ReactNode; title: string; text: string; to: string }) {
  const navigate = useNavigate();
  return (
    <button onClick={() => navigate(to)} className={`text-left rounded-xl p-3.5 ${tone} dark:bg-slate-800 hover:brightness-[0.97] transition flex items-center gap-3 min-w-0`}>
      <span className="w-10 h-10 rounded-[10px] bg-white/80 dark:bg-slate-900 flex items-center justify-center shrink-0 text-[var(--brand)]">{icon}</span>
      <span className="min-w-0 flex-1"><span className="block font-semibold text-sm text-[var(--text-primary)] dark:text-slate-100 truncate">{title}</span><span className="block text-xs ewc-muted truncate">{text}</span></span>
      <ArrowRight className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
    </button>
  );
}

const AUDIT_LABEL: Record<string, string> = {
  'account.create': 'created an account', 'account.deactivate': 'deactivated an account', 'account.activate': 'reactivated an account', 'account.password_reset': 'reset a password',
  'account.delete': 'deleted an account', 'account.update': 'updated an account', 'timetable.create': 'added a timetable period', 'timetable.update': 'changed a timetable period',
  'timetable.delete': 'removed a timetable period', 'homework.create': 'set homework', 'homework.update': 'edited homework', 'homework.delete': 'deleted homework',
  'submission.review': 'reviewed a homework submission', 'notice.publish': 'published a notice', 'notice.draft': 'drafted a notice', 'notice.update': 'updated a notice',
  'notice.delete': 'deleted a notice', 'meeting.create': 'scheduled a meeting', 'meeting.update': 'updated a meeting', 'meeting.delete': 'deleted a meeting', 'meeting.action': 'updated a meeting action',
};

function AdminDashboard() {
  const boot = useBootstrap()!;
  const role = useAuthStore((s) => s.activeRole) || '';
  const navigate = useNavigate();
  const students = useAppStore((s) => s.students) || [];
  const staff = useAppStore((s) => s.staff) || [];
  const classes = useAppStore((s) => s.academicClasses) || [];
  const examRoutines = useAppStore((s) => s.examRoutines) || [];
  const isAdmin = ADMIN.includes(role);
  const canSeeFinance = isAdmin || role === 'accountant';
  const today = new Date().toLocaleDateString('en-CA');

  const [live, setLive] = useState<{ att: any[]; invoices: any[]; receipts: any[] } | null>(null);
  useEffect(() => {
    let on = true;
    Promise.all([
      db.table('studentAttendance').where('date').equals(today).toArray().catch(() => []),
      db.table('invoices').toArray().catch(() => []),
      db.table('receipts').toArray().catch(() => []),
    ]).then(([att, invoices, receipts]) => { if (on) setLive({ att, invoices, receipts }); });
    return () => { on = false; };
  }, [today]);
  const audit = useLoad(() => (isAdmin ? portalApi<{ events: any[] }>('/audit') : Promise.resolve({ events: [] })), [isAdmin]);

  const active = useMemo(() => students.filter(isActive), [students]);
  const activeStaff = useMemo(() => staff.filter((s: any) => !s.status || s.status === 'active'), [staff]);
  const byClass = useMemo(() => {
    const order = new Map(classes.map((c: any, i: number) => [c.name, c.orderIndex ?? i]));
    const m = new Map<string, number>();
    for (const s of active) m.set(s.class || 'Unassigned', (m.get(s.class || 'Unassigned') || 0) + 1);
    return Array.from(m, ([name, count]) => ({ name, count })).sort((a, b) => (order.get(a.name) ?? 999) - (order.get(b.name) ?? 999));
  }, [active, classes]);
  const max = Math.max(1, ...byClass.map((c) => c.count));

  const att = live?.att || [];
  const present = att.filter((a) => a.status === 'present' || a.status === 'late').length;
  const attPercent = att.length ? Math.round((present / att.length) * 1000) / 10 : null;
  const posted = (live?.receipts || []).filter((r) => r.status === 'posted');
  const month = today.slice(0, 7);
  const collectedMonth = posted.filter((r) => String(r.date).startsWith(month)).reduce((a, r) => a + (Number(r.amountMinor) || 0), 0);
  const invoiced = (live?.invoices || []).filter((i) => i.status === 'posted').reduce((a, i) => a + (Number(i.totalAmountMinor) || 0), 0);
  const outstanding = invoiced - posted.reduce((a, r) => a + (Number(r.amountMinor) || 0), 0);
  const upcoming = examRoutines.filter((r: any) => String(r.examDate) >= today).sort((a: any, b: any) => String(a.examDate).localeCompare(String(b.examDate))).slice(0, 5);

  return (
    <div className="grid gap-4 grid-cols-1 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_minmax(0,0.95fr)]">
      <Card className="bg-gradient-to-br from-white to-[var(--surface-blue)] dark:from-slate-900 dark:to-slate-900">
        <div className="flex items-center gap-4">
          <Avatar name={boot.user.name} photo={boot.user.photo} size={96} />
          <div className="min-w-0">
            <h1 className="text-[28px] leading-tight font-bold text-[var(--text-primary)] dark:text-slate-100 truncate">Welcome, {firstName(boot.user.name)}!</h1>
            <p className="text-sm ewc-muted">{[boot.user.roleLabel, boot.user.detail].filter(Boolean).join(' | ')} · {boot.school.name}</p>
            <p className="text-xs ewc-muted mt-0.5 ewc-num">{formatDate(today)}</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 mt-4">
          <MetricTile tone="blue" icon={<Users className="w-4 h-4" />} label="Active students" value={active.length} sub={`Girls ${active.filter((s: any) => /^(female|girl)/i.test(s.gender || '')).length} · Boys ${active.filter((s: any) => /^(male|boy)/i.test(s.gender || '')).length}`} />
          <MetricTile tone="mint" icon={<GraduationCap className="w-4 h-4" />} label="Teachers & staff" value={activeStaff.length} sub={`${activeStaff.filter((s: any) => s.staffType !== 'non_teaching').length} teaching`} />
          <MetricTile tone="pink" icon={<Presentation className="w-4 h-4" />} label="Classes" value={classes.length} />
        </div>
      </Card>

      <Card>
        <CardHeader icon={<CalendarCheck className="w-5 h-5 text-[var(--accent-mint)]" />} title="Today's Attendance" action={<button onClick={() => navigate('/students/attendance')} className="text-sm font-semibold text-[var(--brand)] hover:underline inline-flex items-center gap-1">Open <ArrowRight className="w-3.5 h-3.5" /></button>} />
        {!live ? <Loading /> : (
          <div className="flex items-center gap-5">
            <Donut percent={attPercent} label="Present" />
            <dl className="text-sm space-y-2 flex-1">
              {[['Present', att.filter((a) => a.status === 'present').length], ['Late', att.filter((a) => a.status === 'late').length], ['Absent', att.filter((a) => a.status === 'absent').length], ['Marked', att.length], ['Not marked', Math.max(0, active.length - att.length)]].map(([l, v]) => (
                <div key={l as string} className="flex justify-between gap-3"><dt>{l}</dt><dd className="font-bold ewc-num">{v as number}</dd></div>
              ))}
            </dl>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader icon={<Wallet className="w-5 h-5 text-[var(--brand)]" />} title="Fees" action={canSeeFinance ? <button onClick={() => navigate('/finance')} className="text-sm font-semibold text-[var(--brand)] hover:underline inline-flex items-center gap-1">Open <ArrowRight className="w-3.5 h-3.5" /></button> : undefined} />
        {!canSeeFinance ? <EmptyState title="Not available" text="Fee figures are shown to administrators and accountants." /> : !live ? <Loading /> : (
          <dl className="space-y-3">
            <div><dt className="text-xs ewc-muted">Collected this month</dt><dd className="text-[26px] font-bold ewc-num">{formatMoney(collectedMonth, boot.school.currency)}</dd></div>
            <div><dt className="text-xs ewc-muted">Outstanding balance</dt><dd className={`text-xl font-bold ewc-num ${outstanding > 0 ? 'text-[var(--danger)]' : ''}`}>{formatMoney(outstanding, boot.school.currency)}</dd></div>
          </dl>
        )}
      </Card>

      <Card className="xl:col-span-2">
        <CardHeader icon={<TrendingUp className="w-5 h-5 text-[var(--brand)]" />} title="Enrolment by Class" action={<Badge tone="info">{active.length} total</Badge>} />
        {byClass.length === 0 ? <EmptyState title="No students yet" text="Admit your first student to see enrolment here." action={<button className="ewc-btn ewc-btn-primary" onClick={() => navigate('/students/admission')}><UserPlus className="w-4 h-4" /> New admission</button>} /> : (
          <ul className="space-y-2">
            {byClass.map((c) => (
              <li key={c.name} className="grid grid-cols-[120px_1fr_44px] items-center gap-3 text-sm">
                <span className="truncate font-semibold">{c.name}</span>
                <span className="h-3 rounded-full bg-[var(--surface-blue)] dark:bg-slate-800 overflow-hidden" aria-hidden="true"><span className="block h-full rounded-full bg-[var(--brand)]" style={{ width: `${(c.count / max) * 100}%` }} /></span>
                <span className="ewc-num font-bold text-right">{c.count}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <CardHeader icon={<Presentation className="w-5 h-5 text-[var(--brand)]" />} title="Quick Actions" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2 gap-3">
          {isAdmin && <QuickAction tone="bg-[var(--surface-blue)]" icon={<UserPlus className="w-5 h-5" />} title="New admission" text="Enrol a student" to="/students/admission" />}
          <QuickAction tone="bg-[var(--surface-mint)]" icon={<CalendarCheck className="w-5 h-5" />} title="Attendance" text="Record today" to="/students/attendance" />
          {canSeeFinance && <QuickAction tone="bg-[var(--surface-yellow)]" icon={<Wallet className="w-5 h-5" />} title="Fees" text="Record a payment" to="/finance" />}
          <QuickAction tone="bg-[var(--surface-pink)]" icon={<ClipboardList className="w-5 h-5" />} title="Marks" text="Exam results" to="/exam?tab=results" />
          {isAdmin && <QuickAction tone="bg-[var(--surface-lavender)]" icon={<KeyRound className="w-5 h-5" />} title="Portal accounts" text="Students & committee" to="/accounts" />}
          <QuickAction tone="bg-[var(--surface-blue)]" icon={<CalendarDays className="w-5 h-5" />} title="Timetable" text="Weekly periods" to="/timetable" />
        </div>
      </Card>

      <Card className="xl:col-span-2">
        <CardHeader icon={<History className="w-5 h-5 text-[var(--accent-yellow)]" />} title="Recent Activity" />
        {!isAdmin ? <EmptyState title="Not available" text="The activity log is shown to administrators." /> : audit.loading ? <Loading /> : audit.error ? <ErrorState message={audit.error} onRetry={audit.reload} /> : !audit.data?.events.length ? (
          <EmptyState title="No activity yet" text="Account, timetable, homework, notice and meeting changes are logged here." />
        ) : (
          <div className="ewc-table-wrap">
            <table className="ewc-table">
              <thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead>
              <tbody>{audit.data.events.slice(0, 8).map((e, i) => <tr key={i}><td className="ewc-num whitespace-nowrap">{new Date(e.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td><td className="font-semibold">{e.actor}</td><td>{AUDIT_LABEL[e.action] || e.action}{e.details?.title ? `: ${e.details.title}` : e.details?.username ? `: ${e.details.username}` : ''}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Card>
      <div className="space-y-4">
        <Card>
          <CardHeader icon={<FileText className="w-5 h-5 text-[var(--accent-pink)]" />} title="Upcoming Exams" />
          {upcoming.length === 0 ? <p className="text-sm ewc-muted">No exams scheduled. Add an exam routine under Examination.</p> : (
            <ul className="space-y-2 text-sm">{upcoming.map((e: any) => <li key={e.id} className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 min-w-0"><SubjectPill name={e.subjectName} /><span className="truncate">{e.className}</span></span><span className="ewc-num ewc-muted shrink-0">{formatDate(e.examDate)}</span></li>)}</ul>
          )}
        </Card>
        <Card>
          <CardHeader icon={<Megaphone className="w-5 h-5 text-[var(--accent-pink)]" />} title="Notices" action={<button onClick={() => navigate('/notices')} className="text-sm font-semibold text-[var(--brand)] hover:underline inline-flex items-center gap-1">View all <ArrowRight className="w-3.5 h-3.5" /></button>} />
          <NoticesBoard compact />
        </Card>
      </div>
    </div>
  );
}

export { BookOpenCheck };
