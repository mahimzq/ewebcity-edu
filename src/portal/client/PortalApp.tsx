/**
 * Portal for students and committee members. These roles never receive the school workspace:
 * every screen here reads only what the server allows for the signed-in user.
 */
import React, { useEffect, useState } from 'react';
import { LayoutDashboard, BookOpenCheck, CalendarDays, CalendarCheck, FileText, Wallet, Megaphone, Handshake, LogOut, Menu, X, GraduationCap, Download, Printer } from 'lucide-react';
import AccountMenu, { useBootstrap, refreshBootstrap, Bootstrap } from './AccountMenu';
import { StudentDashboard, CommitteeDashboard, ResultsTable } from './dashboards';
import { MaterialsPage, EventsPage, DocumentsPage, ApprovalsPage } from './features2';
import { FolderOpen, CalendarHeart, ShieldCheck, ClipboardCheck } from 'lucide-react';
import { HomeworkStudentTable, NoticesBoard, TimetableGrid, MeetingsPage, PageTitle } from './features';
import { Card, CardHeader, Loading, ErrorState, EmptyState, Badge, Button, Donut, useLoad } from './ui';
import { portalApi, formatDate, formatMoney, downloadCsv } from './api';
import { saasApi } from '../../saas/client/context';

type Page = { id: string; label: string; icon: React.ComponentType<{ className?: string }> };
const STUDENT_PAGES: Page[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'homework', label: 'Homework', icon: BookOpenCheck },
  { id: 'materials', label: 'Materials', icon: FolderOpen },
  { id: 'timetable', label: 'Timetable', icon: CalendarDays },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
  { id: 'results', label: 'Results', icon: FileText },
  { id: 'fees', label: 'Fees', icon: Wallet },
  { id: 'events', label: 'Events', icon: CalendarHeart },
  { id: 'notices', label: 'Notices', icon: Megaphone },
];
const COMMITTEE_PAGES: Page[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'meetings', label: 'Meetings', icon: Handshake },
  { id: 'approvals', label: 'Approvals', icon: ClipboardCheck },
  { id: 'documents', label: 'Documents', icon: ShieldCheck },
  { id: 'events', label: 'Events', icon: CalendarHeart },
  { id: 'notices', label: 'Notices', icon: Megaphone },
];

const pageFromHash = () => (window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || 'dashboard');

export default function PortalApp() {
  const boot = useBootstrap();
  const [failed, setFailed] = useState<string | null>(null);
  const [page, setPage] = useState(pageFromHash());
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    refreshBootstrap().then((b) => { if (!b) setFailed('Your profile could not be loaded. Please contact the school office.'); });
    const onHash = () => { setPage(pageFromHash()); setDrawer(false); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => { if (boot) document.title = `${boot.school.name} — eWebCity Edu`; }, [boot]);

  const go = (id: string) => { window.location.hash = `#/${id}`; window.scrollTo({ top: 0 }); };
  const logout = async () => { await saasApi('/logout', { body: {} }).catch(() => {}); window.location.href = '/'; };

  if (failed && !boot) return <div className="min-h-screen bg-[var(--page-bg)] flex items-center justify-center p-6"><Card className="max-w-md w-full"><ErrorState message={failed} /><div className="text-center"><Button variant="outline" onClick={logout}>Sign out</Button></div></Card></div>;
  if (!boot) return <div className="min-h-screen bg-[var(--page-bg)] flex items-center justify-center"><Loading label="Opening your portal…" /></div>;

  const pages = boot.user.role === 'student' ? STUDENT_PAGES : COMMITTEE_PAGES;
  const known = pages.some((p) => p.id === page);

  const nav = (
    <nav aria-label="Primary" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1.5">
      {pages.map(({ id, label, icon: Icon }) => {
        const active = page === id;
        return (
          <a key={id} href={`#/${id}`} aria-current={active ? 'page' : undefined}
            className={`flex items-center gap-2.5 px-3 h-[43px] rounded-[10px] text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-white ${active ? 'bg-[var(--sidebar-active)] text-white shadow-[0_4px_12px_rgba(7,131,255,0.35)]' : 'text-[var(--sidebar-text)] hover:bg-white/10 hover:text-white'}`}>
            <Icon className="w-[19px] h-[19px] shrink-0" /><span className="truncate">{label}</span>
          </a>
        );
      })}
    </nav>
  );
  const brand = (
    <div className="flex items-center gap-2.5 px-3.5 h-[72px] border-b border-white/10 shrink-0">
      {boot.school.logoUrl ? <img src={boot.school.logoUrl} alt="" className="w-10 h-10 rounded-full bg-white object-cover ring-2 ring-white/40" /> : <span className="w-10 h-10 rounded-full bg-white flex items-center justify-center ring-2 ring-white/40"><GraduationCap className="w-5 h-5 text-[var(--brand)]" /></span>}
      <span className="text-white font-bold text-sm leading-tight line-clamp-2">{boot.school.name}</span>
    </div>
  );

  return (
    <div className="h-dvh flex bg-[var(--page-bg)] text-[var(--text-primary)] lg:p-4 lg:gap-4 overflow-hidden relative" style={{ ['--font-active' as any]: "'Barlow Semi Condensed', 'Inter', system-ui, sans-serif" }}>
      <div aria-hidden="true" className="pointer-events-none absolute -top-32 -right-24 w-96 h-96 rounded-full bg-[#F64B8B]/10 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 left-1/4 w-[28rem] h-[28rem] rounded-full bg-[#087CF5]/10 blur-3xl" />

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-[204px] shrink-0 flex-col rounded-2xl bg-gradient-to-b from-[var(--sidebar-top)] to-[var(--sidebar-bottom)] shadow-[0_8px_30px_rgba(6,38,83,0.25)] ring-1 ring-[#2a6fc0]/30 print:hidden">
        {brand}{nav}
        <div className="p-2.5 border-t border-white/10">
          <button onClick={logout} className="w-full flex items-center gap-2.5 px-3 h-[43px] rounded-[10px] text-sm font-semibold text-[var(--sidebar-text)] hover:bg-white/10 hover:text-white"><LogOut className="w-[19px] h-[19px]" /> Logout</button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="lg:hidden fixed inset-0 z-[9300] print:hidden">
          <div className="absolute inset-0 bg-[#062653]/50" onClick={() => setDrawer(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 w-[min(18rem,85vw)] flex flex-col bg-gradient-to-b from-[var(--sidebar-top)] to-[var(--sidebar-bottom)] shadow-2xl">
            <div className="flex items-center justify-between pr-2">{brand}<button onClick={() => setDrawer(false)} aria-label="Close menu" className="w-11 h-11 flex items-center justify-center text-white"><X className="w-5 h-5" /></button></div>
            {nav}
            <div className="p-2.5 border-t border-white/10"><button onClick={logout} className="w-full flex items-center gap-2.5 px-3 h-11 rounded-[10px] text-sm font-semibold text-[var(--sidebar-text)] hover:bg-white/10"><LogOut className="w-[19px] h-[19px]" /> Logout</button></div>
          </aside>
        </div>
      )}

      <div className="relative flex-1 min-w-0 flex flex-col">
        <header className="shrink-0 bg-white/90 backdrop-blur border-b lg:border border-[var(--line)] lg:rounded-2xl lg:shadow-[var(--shadow-header)] h-16 lg:h-[72px] flex items-center justify-between gap-3 px-3 sm:px-5 print:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <button onClick={() => setDrawer(true)} aria-label="Open menu" className="lg:hidden w-11 h-11 -ml-1.5 flex items-center justify-center rounded-[10px] hover:bg-[var(--surface-blue)]"><Menu className="w-5 h-5" /></button>
            <div className="min-w-0">
              <div className="font-bold text-[17px] leading-tight truncate">{boot.school.name}</div>
              {boot.school.motto && <div className="text-xs ewc-muted truncate hidden sm:block">{boot.school.motto}</div>}
            </div>
          </div>
          <nav aria-label="Shortcuts" className="hidden xl:flex items-center gap-1">
            {pages.slice(0, 5).map(({ id, label, icon: Icon }) => (
              <a key={id} href={`#/${id}`} className={`inline-flex items-center gap-2 h-10 px-4 rounded-full text-sm font-semibold ${page === id ? 'bg-[var(--brand-soft)] text-[var(--brand)]' : 'text-[var(--text-primary)] hover:bg-[var(--surface-blue)]'}`}><Icon className="w-[18px] h-[18px]" />{label}</a>
            ))}
          </nav>
          <AccountMenu onNotices={() => go('notices')} onSettings={undefined} />
        </header>

        <main className="flex-1 overflow-y-auto overflow-x-hidden px-3 sm:px-5 lg:px-1 py-4">
          <div className="max-w-[1440px] mx-auto">
            {!known ? (
              <Card><EmptyState title="Page not found" text="That page does not exist or is not available for your account." action={<Button onClick={() => go('dashboard')}>Back to dashboard</Button>} /></Card>
            ) : boot.user.role === 'student' ? <StudentPages page={page} boot={boot} go={go} /> : <CommitteePages page={page} boot={boot} go={go} />}
          </div>
        </main>
      </div>
    </div>
  );
}

function StudentPages({ page, boot, go }: { page: string; boot: Bootstrap; go: (p: string) => void }) {
  if (page === 'dashboard') return <StudentDashboard boot={boot} go={go} />;
  if (page === 'homework') return <div><PageTitle title="Homework" text="Homework set for your class. Open one to read the instructions and submit your work." /><Card><HomeworkStudentTable /></Card></div>;
  if (page === 'timetable') return <StudentTimetable />;
  if (page === 'attendance') return <StudentAttendance />;
  if (page === 'results') return <StudentResults />;
  if (page === 'fees') return <StudentFees />;
  if (page === 'materials') return <MaterialsPage canManage={false} />;
  if (page === 'events') return <EventsPage canManage={false} />;
  return <div><PageTitle title="Notices" text="Announcements from your school." /><Card><NoticesBoard onChanged={() => void refreshBootstrap()} /></Card></div>;
}

function CommitteePages({ page, boot, go }: { page: string; boot: Bootstrap; go: (p: string) => void }) {
  if (page === 'dashboard') return <CommitteeDashboard boot={boot} go={go} />;
  if (page === 'meetings') return <MeetingsPage canManage={false} username={boot.user.username} />;
  if (page === 'approvals') return <ApprovalsPage canManage={false} currency={boot.school.currency} />;
  if (page === 'documents') return <DocumentsPage canManage={false} />;
  if (page === 'events') return <EventsPage canManage={false} />;
  return <div><PageTitle title="Notices" text="Announcements for committee members." /><Card><NoticesBoard onChanged={() => void refreshBootstrap()} /></Card></div>;
}

function StudentTimetable() {
  const { data, loading, error, reload } = useLoad(() => portalApi<{ entries: any[] }>('/timetable'), []);
  return (
    <div>
      <PageTitle title="Timetable" text="Your class timetable for the week." action={<Button variant="outline" onClick={() => window.print()}><Printer className="w-4 h-4" /> Print</Button>} />
      <Card>{loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : <TimetableGrid entries={data?.entries || []} />}</Card>
    </div>
  );
}

function StudentAttendance() {
  const { data, loading, error, reload } = useLoad(() => portalApi<any>('/student/dashboard'), []);
  const tone: Record<string, 'success' | 'danger' | 'warning' | 'info'> = { present: 'success', absent: 'danger', late: 'warning', leave: 'info' };
  return (
    <div>
      <PageTitle title="Attendance" text="Your recorded attendance. The percentage counts days you were present or late out of days recorded." />
      {loading ? <Loading /> : error ? <Card><ErrorState message={error} onRetry={reload} /></Card> : (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <Card>
            <CardHeader title="Summary" />
            <div className="flex flex-col items-center gap-4"><Donut percent={data.attendance.percent} label="Present" size={150} />
              <dl className="w-full text-sm space-y-2">{[['Present', data.attendance.present], ['Late', data.attendance.late], ['Absent', data.attendance.absent], ['Leave', data.attendance.leave], ['Days recorded', data.attendance.total]].map(([l, v]) => <div key={l as string} className="flex justify-between"><dt>{l}</dt><dd className="font-bold ewc-num">{v as number}</dd></div>)}</dl>
            </div>
          </Card>
          <Card>
            <CardHeader title="History" />
            {data.attendance.recent.length === 0 ? <EmptyState title="No attendance recorded yet" text="Your attendance appears here once your teacher records it." /> : (
              <div className="ewc-table-wrap"><table className="ewc-table"><thead><tr><th>Date</th><th>Status</th><th>Note</th></tr></thead>
                <tbody>{data.attendance.recent.map((a: any) => <tr key={a.date}><td className="ewc-num">{formatDate(a.date)}</td><td><Badge tone={tone[a.status] || 'neutral'}>{a.status[0].toUpperCase() + a.status.slice(1)}</Badge></td><td className="ewc-muted">{a.note || '—'}</td></tr>)}</tbody></table></div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

function StudentResults() {
  const { data, loading, error, reload } = useLoad(() => portalApi<any>('/student/dashboard'), []);
  const results: any[] = data?.results || [];
  const exams = Array.from(new Set(results.map((r) => `${r.exam}${r.year ? ` ${r.year}` : ''}`)));
  return (
    <div>
      <PageTitle title="Results" text="Marks appear here only after the school publishes an exam."
        action={results.length ? <div className="flex gap-2"><Button variant="outline" onClick={() => downloadCsv('my-results.csv', ['Exam', 'Subject', 'Marks', 'Out of', 'Grade'], results.map((r) => [`${r.exam} ${r.year || ''}`.trim(), r.subject, r.absent ? 'Absent' : r.marks, r.outOf, r.grade]))}><Download className="w-4 h-4" /> Download CSV</Button><Button variant="outline" onClick={() => window.print()}><Printer className="w-4 h-4" /> Print</Button></div> : undefined} />
      {loading ? <Loading /> : error ? <Card><ErrorState message={error} onRetry={reload} /></Card> : results.length === 0 ? <Card><EmptyState title="No published results" text="Nothing has been published for you yet." /></Card> : (
        <div className="space-y-4">{exams.map((e) => <Card key={e}><CardHeader icon={<FileText className="w-5 h-5 text-[var(--brand)]" />} title={e}
          action={<a className="ewc-btn ewc-btn-outline ewc-btn-sm" href={`/api/portal/student/report-card?examId=${encodeURIComponent(results.find((r) => `${r.exam}${r.year ? ` ${r.year}` : ''}` === e)?.examId || '')}`}><Download className="w-4 h-4" /> Report card (PDF)</a>} /><ResultsTable results={results.filter((r) => `${r.exam}${r.year ? ` ${r.year}` : ''}` === e)} /></Card>)}</div>
      )}
    </div>
  );
}

function StudentFees() {
  const { data, loading, error, reload } = useLoad(() => portalApi<any>('/student/dashboard'), []);
  return (
    <div>
      <PageTitle title="Fees" text="Your invoices, payments and balance. Payments are recorded by the school office." />
      {loading ? <Loading /> : error ? <Card><ErrorState message={error} onRetry={reload} /></Card> : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            {[['Invoiced', data.fees.invoicedMinor, ''], ['Paid', data.fees.paidMinor, 'text-[var(--success)]'], ['Balance', data.fees.balanceMinor, data.fees.balanceMinor > 0 ? 'text-[var(--danger)]' : 'text-[var(--success)]']].map(([l, v, c]) => (
              <Card key={l as string}><div className="text-xs ewc-muted">{l}</div><div className={`text-[26px] font-bold ewc-num ${c}`}>{formatMoney(v as number, data.currency)}</div></Card>
            ))}
          </div>
          <Card>
            <CardHeader title="Invoices" />
            {data.fees.invoices.length === 0 ? <EmptyState title="No invoices" text="Fee invoices raised for you will appear here." /> : (
              <div className="ewc-table-wrap"><table className="ewc-table"><thead><tr><th>Invoice no.</th><th>Date</th><th>Due</th><th className="text-right">Amount</th></tr></thead>
                <tbody>{data.fees.invoices.map((i: any) => <tr key={i.id}><td className="font-mono text-xs">{i.invoiceNo}</td><td className="ewc-num">{formatDate(i.date)}</td><td className="ewc-num">{formatDate(i.dueDate)}</td><td className="ewc-num text-right font-bold">{formatMoney(i.amountMinor, data.currency)}</td></tr>)}</tbody></table></div>
            )}
          </Card>
          <Card>
            <CardHeader title="Payments & receipts" action={data.fees.receipts.length ? <Button variant="outline" size="sm" onClick={() => downloadCsv('my-payments.csv', ['Receipt no.', 'Date', 'Method', 'Amount'], data.fees.receipts.map((r: any) => [r.receiptNo, r.date, r.method, (r.amountMinor / 100).toFixed(data.currency.decimals)]))}><Download className="w-4 h-4" /> CSV</Button> : undefined} />
            {data.fees.receipts.length === 0 ? <EmptyState title="No payments recorded" text="Payments recorded by the school office will appear here." /> : (
              <div className="ewc-table-wrap"><table className="ewc-table"><thead><tr><th>Receipt no.</th><th>Date</th><th>Method</th><th className="text-right">Amount</th></tr></thead>
                <tbody>{data.fees.receipts.map((r: any) => <tr key={r.id}><td className="font-mono text-xs">{r.receiptNo}</td><td className="ewc-num">{formatDate(r.date)}</td><td>{String(r.method || '').replace(/_/g, ' ')}</td><td className="ewc-num text-right font-bold">{formatMoney(r.amountMinor, data.currency)}</td></tr>)}</tbody></table></div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
