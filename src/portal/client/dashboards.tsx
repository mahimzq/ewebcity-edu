/**
 * Role dashboards (student, teacher, committee). All figures come from the server for the signed-in user.
 */
import React from 'react';
import {
  CalendarDays, CalendarCheck, BookOpenCheck, Megaphone, GraduationCap, Wallet, ArrowRight, CheckCircle2, Clock, CircleDot,
  Users, UserCheck, ClipboardList, Handshake, TrendingUp, Hash, Presentation, FileText,
} from 'lucide-react';
import { portalApi, formatDate, formatMoney } from './api';
import { Card, CardHeader, Button, Badge, SubjectPill, Avatar, Loading, EmptyState, ErrorState, Donut, MetricTile, useLoad } from './ui';
import { HomeworkStudentTable, NoticesBoard } from './features';
import { Bootstrap } from './AccountMenu';

type Go = (page: string) => void;
const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

function ViewAll({ onClick, label = 'View all' }: { onClick: () => void; label?: string }) {
  return <button onClick={onClick} className="text-sm font-semibold text-[var(--brand)] hover:underline inline-flex items-center gap-1 shrink-0">{label} <ArrowRight className="w-3.5 h-3.5" /></button>;
}

function ClassState({ state }: { state: string }) {
  if (state === 'completed') return <Badge tone="success"><CheckCircle2 className="w-3.5 h-3.5" /> Completed</Badge>;
  if (state === 'ongoing') return <Badge tone="info"><CircleDot className="w-3.5 h-3.5" /> Ongoing</Badge>;
  return <Badge tone="neutral"><Clock className="w-3.5 h-3.5" /> Upcoming</Badge>;
}

function TodayClasses({ items, showClass, onAll }: { items: any[]; showClass?: boolean; onAll: () => void }) {
  return (
    <Card>
      <CardHeader icon={<CalendarDays className="w-5 h-5 text-[var(--brand)]" />} title="Today's Classes" action={<ViewAll onClick={onAll} />} />
      {items.length === 0 ? <EmptyState icon={<CalendarDays className="w-5 h-5" />} title="No classes today" text="Nothing is timetabled for today." /> : (
        <ul className="divide-y divide-[var(--line-soft)] dark:divide-slate-800 rounded-xl border border-[var(--line-soft)] dark:border-slate-800">
          {items.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className="flex-1 min-w-0">
                <span className="block font-semibold truncate">{c.subject}{showClass ? ` · ${c.className}${c.section ? ` ${c.section}` : ''}` : ''}</span>
                <span className="block text-xs ewc-muted ewc-num truncate">{c.startTime} – {c.endTime}{c.room ? ` · Room ${c.room}` : ''}{!showClass && c.teacherName ? ` · ${c.teacherName}` : ''}</span>
              </span>
              <ClassState state={c.state} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function QuickTile({ tone, icon, title, text, onClick }: { tone: string; icon: React.ReactNode; title: string; text: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className={`text-left rounded-xl p-3.5 ${tone} dark:bg-slate-800 hover:brightness-[0.97] transition flex items-center gap-3 min-w-0`}>
      <span className="w-10 h-10 rounded-[10px] bg-white/80 dark:bg-slate-900 flex items-center justify-center shrink-0 text-[var(--brand)]">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-sm text-[var(--text-primary)] dark:text-slate-100 truncate">{title}</span>
        <span className="block text-xs ewc-muted truncate">{text}</span>
      </span>
      <ArrowRight className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
    </button>
  );
}

// ================================================================= Student
export function StudentDashboard({ boot, go }: { boot: Bootstrap; go: Go }) {
  const { data, loading, error, status, reload } = useLoad(() => portalApi<any>('/student/dashboard'), []);
  const hw = useLoad(() => portalApi<{ homework: any[] }>('/homework'), []);
  if (loading) return <Loading label="Loading your dashboard…" />;
  if (error || !data) return <Card><ErrorState message={error || 'Could not load.'} forbidden={status === 403} onRetry={reload} /></Card>;
  const p = data.profile;
  const pending = (hw.data?.homework || []).filter((h) => h.status === 'pending' || h.status === 'overdue').length;
  const ongoing = data.todayClasses.filter((c: any) => c.state === 'ongoing').length;
  const results: any[] = data.results;
  return (
    <div className="grid gap-4 grid-cols-1 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_minmax(0,0.95fr)]">
      {/* Welcome */}
      <Card className="bg-gradient-to-br from-white to-[var(--surface-blue)] dark:from-slate-900 dark:to-slate-900">
        <div className="flex items-center gap-4">
          <Avatar name={p.name} photo={p.photo} size={96} />
          <div className="min-w-0">
            <h1 className="text-[28px] leading-tight font-bold text-[var(--text-primary)] dark:text-slate-100 truncate">Welcome, {firstName(p.name)}!</h1>
            <p className="text-sm ewc-muted">Keep learning, keep growing.</p>
            <div className="flex flex-wrap gap-2 mt-2">
              <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[var(--brand-soft)] text-[var(--text-primary)] text-sm font-semibold"><GraduationCap className="w-4 h-4" /> {p.class}{p.section ? ` · ${p.section}` : ''}</span>
              {p.roll && <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[var(--brand-soft)] text-[var(--text-primary)] text-sm font-semibold"><Hash className="w-4 h-4" /> Roll {p.roll}</span>}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 mt-4">
          <MetricTile tone="blue" icon={<CalendarCheck className="w-4 h-4" />} label="Attendance" value={data.attendance.percent === null ? '—' : `${data.attendance.percent}%`} sub={data.attendance.total ? `${data.attendance.total} ${data.attendance.total === 1 ? 'day' : 'days'} recorded` : 'No records yet'} />
          <MetricTile tone="pink" icon={<CalendarDays className="w-4 h-4" />} label="Today's classes" value={data.todayClasses.length} sub={ongoing ? `${ongoing} ongoing` : 'Scheduled today'} />
          <MetricTile tone="yellow" icon={<BookOpenCheck className="w-4 h-4" />} label="Homework due" value={hw.loading ? '…' : pending} sub="Waiting for you" />
        </div>
      </Card>

      <TodayClasses items={data.todayClasses} onAll={() => go('timetable')} />

      {/* Attendance */}
      <Card>
        <CardHeader icon={<CalendarCheck className="w-5 h-5 text-[var(--accent-mint)]" />} title="Attendance" action={<ViewAll onClick={() => go('attendance')} label="Details" />} />
        <div className="flex items-center gap-5">
          <Donut percent={data.attendance.percent} label="Present" />
          <dl className="text-sm space-y-2 flex-1">
            {[['Present', data.attendance.present, 'bg-[#0BC991]'], ['Late', data.attendance.late, 'bg-[#F4B323]'], ['Absent', data.attendance.absent, 'bg-[#F64B8B]'], ['Leave', data.attendance.leave, 'bg-[#7C5CFF]'], ['Total', data.attendance.total, 'bg-[#4DA5FB]']].map(([l, v, c]) => (
              <div key={l as string} className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2"><span className={`w-2.5 h-2.5 rounded-full ${c}`} aria-hidden="true" />{l}</dt>
                <dd className="font-bold ewc-num">{v as number}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Card>

      {/* Homework + quick access */}
      <Card className="xl:col-span-2">
        <CardHeader icon={<BookOpenCheck className="w-5 h-5 text-[var(--accent-yellow)]" />} title="Homework" action={<ViewAll onClick={() => go('homework')} />} />
        <HomeworkStudentTable limit={4} onChanged={hw.reload} />
      </Card>
      <Card>
        <CardHeader icon={<Presentation className="w-5 h-5 text-[var(--brand)]" />} title="Quick Access" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2 gap-3">
          <QuickTile tone="bg-[var(--surface-blue)]" icon={<BookOpenCheck className="w-5 h-5" />} title="Homework" text="Check & submit" onClick={() => go('homework')} />
          <QuickTile tone="bg-[var(--surface-pink)]" icon={<FileText className="w-5 h-5" />} title="Results" text="Published marks" onClick={() => go('results')} />
          <QuickTile tone="bg-[var(--surface-mint)]" icon={<CalendarDays className="w-5 h-5" />} title="Timetable" text="Weekly classes" onClick={() => go('timetable')} />
          <QuickTile tone="bg-[var(--surface-lavender)]" icon={<Wallet className="w-5 h-5" />} title="Fees" text="Balance & receipts" onClick={() => go('fees')} />
        </div>
      </Card>

      {/* Results */}
      <Card className="xl:col-span-2">
        <CardHeader icon={<TrendingUp className="w-5 h-5 text-[var(--accent-pink)]" />} title="Published Results" action={<ViewAll onClick={() => go('results')} />} />
        {results.length === 0 ? <EmptyState title="No published results" text="Your marks appear here after the school publishes an exam." /> : <ResultsTable results={results.slice(0, 5)} />}
      </Card>
      <div className="space-y-4">
        <Card>
          <CardHeader icon={<Wallet className="w-5 h-5 text-[var(--brand)]" />} title="Fees" action={<ViewAll onClick={() => go('fees')} label="Details" />} />
          <div className="text-xs ewc-muted">Outstanding balance</div>
          <div className={`text-[28px] font-bold ewc-num ${data.fees.balanceMinor > 0 ? 'text-[var(--danger)]' : 'text-[var(--success)]'}`}>{formatMoney(data.fees.balanceMinor, data.currency)}</div>
          <div className="text-xs ewc-muted mt-1">Invoiced {formatMoney(data.fees.invoicedMinor, data.currency)} · Paid {formatMoney(data.fees.paidMinor, data.currency)}</div>
        </Card>
        <Card>
          <CardHeader icon={<Megaphone className="w-5 h-5 text-[var(--accent-pink)]" />} title="Notices" action={<ViewAll onClick={() => go('notices')} />} />
          <NoticesBoard compact />
        </Card>
      </div>
    </div>
  );
}

export function ResultsTable({ results }: { results: any[] }) {
  const gradeTone = (g?: string | null) => (!g ? 'neutral' : /^(A|1)/i.test(g) ? 'success' : /^(F|U|9)/i.test(g) ? 'danger' : 'info');
  return (
    <div className="ewc-table-wrap">
      <table className="ewc-table">
        <thead><tr><th>#</th><th>Subject</th><th>Exam</th><th>Marks</th><th>Grade</th></tr></thead>
        <tbody>
          {results.map((r, i) => (
            <tr key={`${r.examId}-${r.subject}-${i}`}>
              <td className="ewc-num">{i + 1}</td>
              <td><SubjectPill name={r.subject} /></td>
              <td>{r.exam}{r.year ? ` ${r.year}` : ''}</td>
              <td className="font-bold ewc-num">{r.absent ? 'Absent' : r.marks === null ? '—' : `${r.marks}${r.outOf ? ` / ${r.outOf}` : ''}`}</td>
              <td>{r.grade ? <Badge tone={gradeTone(r.grade) as any}>{r.grade}</Badge> : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ================================================================= Teacher (and other staff)
export function TeacherDashboard({ boot, go }: { boot: Bootstrap; go: Go }) {
  const { data, loading, error, reload } = useLoad(() => portalApi<any>('/staff/dashboard'), []);
  if (loading) return <Loading label="Loading your dashboard…" />;
  if (error || !data) return <Card><ErrorState message={error || 'Could not load.'} onRetry={reload} /></Card>;
  const toReview = data.homework.reduce((a: number, h: any) => a + h.toReview, 0);
  const students = data.classes.reduce((a: number, c: any) => a + c.students, 0);
  return (
    <div className="grid gap-4 grid-cols-1 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_minmax(0,0.95fr)]">
      <Card className="bg-gradient-to-br from-white to-[var(--surface-blue)] dark:from-slate-900 dark:to-slate-900">
        <div className="flex items-center gap-4">
          <Avatar name={boot.user.name} photo={boot.user.photo} size={96} />
          <div className="min-w-0">
            <h1 className="text-[28px] leading-tight font-bold text-[var(--text-primary)] dark:text-slate-100 truncate">Welcome, {firstName(boot.user.name)}!</h1>
            <p className="text-sm ewc-muted">{[boot.user.roleLabel, boot.user.detail].filter(Boolean).join(' | ')}</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 mt-4">
          <MetricTile tone="blue" icon={<Users className="w-4 h-4" />} label="My classes" value={data.classes.length} sub={`${students} students`} />
          <MetricTile tone="pink" icon={<CalendarDays className="w-4 h-4" />} label="Classes today" value={data.todayClasses.length} />
          <MetricTile tone="yellow" icon={<BookOpenCheck className="w-4 h-4" />} label="To review" value={toReview} sub="Homework submissions" />
        </div>
        {!data.linkedStaff && <p className="text-xs ewc-muted mt-3">Your user account is not linked to a staff record yet, so assigned classes cannot be shown. An administrator can link it in System Admin → User Management.</p>}
      </Card>

      <TodayClasses items={data.todayClasses} showClass onAll={() => go('timetable')} />

      <Card>
        <CardHeader icon={<UserCheck className="w-5 h-5 text-[var(--accent-mint)]" />} title="Attendance" action={<ViewAll onClick={() => go('attendance')} label="Record" />} />
        {data.attendanceTasks.length === 0 ? <EmptyState title="No attendance tasks" text="Classes assigned to you will be listed here." /> : (
          <ul className="space-y-2">
            {data.attendanceTasks.map((t: any) => (
              <li key={`${t.className}-${t.section}`} className="flex items-center justify-between gap-3 text-sm rounded-[10px] border border-[var(--line-soft)] dark:border-slate-800 px-3 py-2">
                <span className="font-semibold truncate">{t.className}{t.section ? ` ${t.section}` : ''}</span>
                {t.marked >= t.students ? <Badge tone="success">Recorded</Badge> : t.marked > 0 ? <Badge tone="warning">{t.marked}/{t.students} marked</Badge> : <Badge tone="danger">Not taken</Badge>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="xl:col-span-2">
        <CardHeader icon={<BookOpenCheck className="w-5 h-5 text-[var(--accent-yellow)]" />} title="My Homework" action={<ViewAll onClick={() => go('homework')} />} />
        {data.homework.length === 0 ? <EmptyState title="No homework set yet" text="Set homework for your assigned classes." action={<Button onClick={() => go('homework')}>Go to homework</Button>} /> : (
          <div className="ewc-table-wrap">
            <table className="ewc-table">
              <thead><tr><th>#</th><th>Subject</th><th>Homework</th><th>Class</th><th>Due</th><th>Submitted</th><th>Status</th></tr></thead>
              <tbody>
                {data.homework.slice(0, 6).map((h: any, i: number) => (
                  <tr key={h.id}>
                    <td className="ewc-num">{i + 1}</td><td><SubjectPill name={h.subject} /></td>
                    <td className="font-semibold max-w-[220px] truncate">{h.title}</td>
                    <td>{h.className}{h.section ? ` ${h.section}` : ''}</td>
                    <td className="ewc-num">{formatDate(h.dueDate)}</td>
                    <td className="ewc-num">{h.submitted}</td>
                    <td>{h.toReview > 0 ? <Badge tone="warning">{h.toReview} to review</Badge> : <Badge tone="success">Up to date</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Card>
        <CardHeader icon={<Presentation className="w-5 h-5 text-[var(--brand)]" />} title="Quick Access" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2 gap-3">
          <QuickTile tone="bg-[var(--surface-blue)]" icon={<BookOpenCheck className="w-5 h-5" />} title="Homework" text="Set & review" onClick={() => go('homework')} />
          <QuickTile tone="bg-[var(--surface-pink)]" icon={<ClipboardList className="w-5 h-5" />} title="Marks entry" text="Exam results" onClick={() => go('marks')} />
          <QuickTile tone="bg-[var(--surface-mint)]" icon={<UserCheck className="w-5 h-5" />} title="Attendance" text="Record today" onClick={() => go('attendance')} />
          <QuickTile tone="bg-[var(--surface-lavender)]" icon={<CalendarDays className="w-5 h-5" />} title="Timetable" text="My schedule" onClick={() => go('timetable')} />
        </div>
      </Card>

      <Card className="xl:col-span-2">
        <CardHeader icon={<Users className="w-5 h-5 text-[var(--brand)]" />} title="My Classes" />
        {data.classes.length === 0 ? <EmptyState title="No classes assigned" text="An administrator assigns classes and subjects under Human Resources → Teacher allocation." /> : (
          <div className="ewc-table-wrap">
            <table className="ewc-table">
              <thead><tr><th>Class</th><th>Subjects</th><th>Role</th><th>Students</th></tr></thead>
              <tbody>
                {data.classes.map((c: any) => (
                  <tr key={`${c.className}-${c.section}`}>
                    <td className="font-semibold">{c.className}{c.section ? ` ${c.section}` : ''}</td>
                    <td><div className="flex flex-wrap gap-1.5">{c.subjects.length ? c.subjects.map((s: string) => <SubjectPill key={s} name={s} />) : '—'}</div></td>
                    <td>{c.classTeacher ? <Badge tone="info">Class teacher</Badge> : 'Subject teacher'}</td>
                    <td className="ewc-num font-bold">{c.students}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <div className="space-y-4">
        <Card>
          <CardHeader icon={<FileText className="w-5 h-5 text-[var(--accent-pink)]" />} title="Upcoming Exams" />
          {data.upcomingExams.length === 0 ? <p className="text-sm ewc-muted">No exams scheduled for your classes.</p> : (
            <ul className="space-y-2 text-sm">{data.upcomingExams.map((e: any, i: number) => <li key={i} className="flex justify-between gap-3"><span className="font-semibold truncate">{e.subject} · {e.className}</span><span className="ewc-num ewc-muted shrink-0">{formatDate(e.date)}</span></li>)}</ul>
          )}
        </Card>
        <Card>
          <CardHeader icon={<Megaphone className="w-5 h-5 text-[var(--accent-pink)]" />} title="Notices" action={<ViewAll onClick={() => go('notices')} />} />
          <NoticesBoard compact />
        </Card>
      </div>
    </div>
  );
}

// ================================================================= Committee
export function CommitteeDashboard({ boot, go }: { boot: Bootstrap; go: Go }) {
  const { data, loading, error, status, reload } = useLoad(() => portalApi<any>('/committee/dashboard'), []);
  if (loading) return <Loading label="Loading your dashboard…" />;
  if (error || !data) return <Card><ErrorState message={error || 'Could not load.'} forbidden={status === 403} onRetry={reload} /></Card>;
  const max = Math.max(1, ...data.enrolmentByClass.map((c: any) => c.count));
  const openActions = data.myActions.filter((a: any) => !a.done);
  return (
    <div className="grid gap-4 grid-cols-1 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_minmax(0,0.95fr)]">
      <Card className="bg-gradient-to-br from-white to-[var(--surface-blue)] dark:from-slate-900 dark:to-slate-900">
        <div className="flex items-center gap-4">
          <Avatar name={boot.user.name} photo={boot.user.photo} size={96} />
          <div className="min-w-0">
            <h1 className="text-[28px] leading-tight font-bold text-[var(--text-primary)] dark:text-slate-100 truncate">Welcome, {firstName(boot.user.name)}!</h1>
            <p className="text-sm ewc-muted">Committee Member | {data.title}</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 mt-4">
          <MetricTile tone="blue" icon={<Users className="w-4 h-4" />} label="Students" value={data.totals.students} sub={`Girls ${data.totals.girls} · Boys ${data.totals.boys}`} />
          <MetricTile tone="mint" icon={<GraduationCap className="w-4 h-4" />} label="Staff" value={data.totals.staff} sub={`${data.totals.teachers} teachers`} />
          <MetricTile tone="yellow" icon={<ClipboardList className="w-4 h-4" />} label="My open actions" value={openActions.length} />
        </div>
      </Card>

      <Card>
        <CardHeader icon={<Handshake className="w-5 h-5 text-[var(--brand)]" />} title="Upcoming Meetings" action={<ViewAll onClick={() => go('meetings')} />} />
        {data.upcomingMeetings.length === 0 ? <EmptyState icon={<Handshake className="w-5 h-5" />} title="No upcoming meetings" /> : (
          <ul className="space-y-2">
            {data.upcomingMeetings.slice(0, 4).map((m: any) => (
              <li key={m.id} className="rounded-[10px] border border-[var(--line-soft)] dark:border-slate-800 px-3 py-2 text-sm">
                <div className="font-semibold truncate">{m.title}</div>
                <div className="text-xs ewc-muted ewc-num">{formatDate(m.date)}{m.time ? ` · ${m.time}` : ''}{m.location ? ` · ${m.location}` : ''}</div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader icon={<CalendarCheck className="w-5 h-5 text-[var(--accent-mint)]" />} title="Attendance (30 days)" />
        <div className="flex items-center gap-5">
          <Donut percent={data.attendance30d.percent} label="Attended" />
          <dl className="text-sm space-y-2 flex-1">
            {[['Present', data.attendance30d.present], ['Late', data.attendance30d.late], ['Absent', data.attendance30d.absent], ['Records', data.attendance30d.total]].map(([l, v]) => (
              <div key={l as string} className="flex justify-between gap-3"><dt>{l}</dt><dd className="font-bold ewc-num">{v as number}</dd></div>
            ))}
          </dl>
        </div>
        <p className="text-xs ewc-muted mt-3">Whole-school totals. Individual student records are not shown to committee members.</p>
      </Card>

      <Card className="xl:col-span-2">
        <CardHeader icon={<TrendingUp className="w-5 h-5 text-[var(--brand)]" />} title="Enrolment by Class" />
        {data.enrolmentByClass.length === 0 ? <EmptyState title="No students enrolled yet" /> : (
          <ul className="space-y-2">
            {data.enrolmentByClass.map((c: any) => (
              <li key={c.name} className="grid grid-cols-[110px_1fr_44px] items-center gap-3 text-sm">
                <span className="truncate font-semibold">{c.name}</span>
                <span className="h-3 rounded-full bg-[var(--surface-blue)] dark:bg-slate-800 overflow-hidden" aria-hidden="true"><span className="block h-full rounded-full bg-[var(--brand)]" style={{ width: `${(c.count / max) * 100}%` }} /></span>
                <span className="ewc-num font-bold text-right">{c.count}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <CardHeader icon={<Wallet className="w-5 h-5 text-[var(--brand)]" />} title="Finance Summary" />
        {!data.financePermitted ? <EmptyState title="Not available" text="Financial summaries are shown only to committee members the school has authorised." /> : (
          <dl className="space-y-3 text-sm">
            <div><dt className="ewc-muted text-xs">Collected this month</dt><dd className="text-xl font-bold ewc-num">{formatMoney(data.finance.collectedThisMonthMinor, data.currency)}</dd></div>
            <div><dt className="ewc-muted text-xs">Collected this year</dt><dd className="text-xl font-bold ewc-num">{formatMoney(data.finance.collectedThisYearMinor, data.currency)}</dd></div>
            <div><dt className="ewc-muted text-xs">Outstanding fees</dt><dd className="text-xl font-bold ewc-num text-[var(--danger)]">{formatMoney(data.finance.outstandingMinor, data.currency)}</dd></div>
          </dl>
        )}
      </Card>

      <Card className="xl:col-span-2">
        <CardHeader icon={<ClipboardList className="w-5 h-5 text-[var(--accent-yellow)]" />} title="My Actions" action={<ViewAll onClick={() => go('meetings')} label="Open meetings" />} />
        {data.myActions.length === 0 ? <EmptyState title="No actions assigned to you" text="Actions from meetings that are assigned to you appear here." /> : (
          <div className="ewc-table-wrap">
            <table className="ewc-table">
              <thead><tr><th>Action</th><th>Meeting</th><th>Due</th><th>Status</th></tr></thead>
              <tbody>{data.myActions.map((a: any) => <tr key={a.id}><td className="font-semibold">{a.text}</td><td>{a.meetingTitle}</td><td className="ewc-num">{formatDate(a.due)}</td><td><Badge tone={a.done ? 'success' : 'warning'}>{a.done ? 'Done' : 'Open'}</Badge></td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Card>
      <Card>
        <CardHeader icon={<Megaphone className="w-5 h-5 text-[var(--accent-pink)]" />} title="Notices" action={<ViewAll onClick={() => go('notices')} />} />
        <NoticesBoard compact />
      </Card>
    </div>
  );
}
