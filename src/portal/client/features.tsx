/**
 * Portal feature screens shared across roles. Each screen talks to /api/portal, where permissions are enforced.
 *  - NoticesBoard (everyone) and NoticesManage (administrators)
 *  - HomeworkTeacher (teachers, administrators) and HomeworkStudent (students)
 *  - TimetableBoard (view) and TimetableManage (administrators)
 *  - AccountsManage (administrators): student and committee accounts
 *  - MeetingsManage (administrators) and MeetingsBoard (committee)
 */
import React, { useMemo, useState } from 'react';
import {
  Megaphone, Plus, Pencil, Trash2, BookOpenCheck, CalendarDays, Download, Paperclip, Users, KeyRound, UserX, UserCheck,
  CheckCircle2, Clock, Send, FileText, Handshake, ArrowRight, Search,
} from 'lucide-react';
import { portalApi, DAYS, formatDate, downloadCsv, readFileAsBase64 } from './api';
import { Card, CardHeader, Button, Badge, SubjectPill, Loading, EmptyState, ErrorState, Modal, Field, FormError, useLoad } from './ui';

const AUDIENCE_LABEL: Record<string, string> = { admin: 'Administrators', teacher: 'Teachers', staff: 'Staff', student: 'Students', committee: 'Committee' };

function PageTitle({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
      <div>
        <h1 className="ewc-h1">{title}</h1>
        {text && <p className="text-sm ewc-muted mt-1">{text}</p>}
      </div>
      {action}
    </div>
  );
}

function confirmDelete(what: string) {
  return window.confirm(`Delete ${what}? This cannot be undone.`);
}

// =============================================================== Notices
export function NoticesBoard({ onChanged, compact }: { onChanged?: () => void; compact?: boolean }) {
  const { data, loading, error, status, reload } = useLoad(() => portalApi<{ notices: any[] }>('/notices'), []);
  const [open, setOpen] = useState<any | null>(null);
  const openNotice = async (n: any) => {
    setOpen(n);
    if (!n.read) { await portalApi(`/notices/${n.id}/read`, { body: {} }).catch(() => {}); reload(); onChanged?.(); }
  };
  const list = compact ? (data?.notices || []).slice(0, 4) : data?.notices || [];
  return (
    <>
      {loading ? <Loading /> : error ? <ErrorState message={error} forbidden={status === 403} onRetry={reload} /> : list.length === 0 ? (
        <EmptyState icon={<Megaphone className="w-5 h-5" />} title="No notices" text="Notices published for you will appear here." />
      ) : (
        <ul className="space-y-2">
          {list.map((n) => (
            <li key={n.id}>
              <button onClick={() => openNotice(n)} className="w-full text-left rounded-xl border border-[var(--line-soft)] dark:border-slate-800 bg-[var(--surface-soft)] dark:bg-slate-800/50 hover:bg-[var(--surface-blue)] p-3 transition-colors">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-[var(--text-primary)] dark:text-slate-100 truncate">{n.title}</span>
                  <span className="flex items-center gap-2 shrink-0">
                    {!n.read && <Badge tone="info">New</Badge>}
                    <span className="text-xs ewc-muted">{formatDate(n.publishedAt)}</span>
                  </span>
                </div>
                <p className="text-xs ewc-muted mt-1 line-clamp-2">{n.body}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <Modal title={open.title} onClose={() => setOpen(null)} footer={<Button variant="outline" onClick={() => setOpen(null)}>Close</Button>}>
          <div className="text-xs ewc-muted mb-3">Published {formatDate(open.publishedAt)}{open.expiresAt ? ` · until ${formatDate(String(open.expiresAt).slice(0, 10))}` : ''}</div>
          <p className="text-sm whitespace-pre-wrap text-[var(--text-primary)] dark:text-slate-100">{open.body}</p>
        </Modal>
      )}
    </>
  );
}

export function NoticesPage({ canManage }: { canManage: boolean }) {
  const [tab, setTab] = useState<'inbox' | 'manage'>('inbox');
  return (
    <div>
      <PageTitle title="Notices" text="School announcements for you." />
      {canManage && (
        <div className="inline-flex p-1 rounded-xl bg-white dark:bg-slate-900 border border-[var(--line)] dark:border-slate-800 mb-4" role="tablist">
          {(['inbox', 'manage'] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`h-9 px-4 rounded-[10px] text-sm font-semibold ${tab === t ? 'bg-[var(--brand-soft)] text-[var(--brand-active)]' : 'text-[var(--text-secondary)]'}`}>
              {t === 'inbox' ? 'My notices' : 'Manage notices'}
            </button>
          ))}
        </div>
      )}
      {tab === 'inbox' || !canManage ? <Card><NoticesBoard /></Card> : <NoticesManage />}
    </div>
  );
}

function NoticesManage() {
  const { data, loading, error, reload } = useLoad(() => portalApi<{ notices: any[] }>('/notices?manage=1'), []);
  const opts = useLoad(() => portalApi<{ classes: string[] }>('/options'), []);
  const [editing, setEditing] = useState<any | null>(null);
  const remove = async (n: any) => { if (!confirmDelete(`the notice "${n.title}"`)) return; await portalApi(`/notices/${n.id}`, { method: 'DELETE' }); reload(); };
  const tone = (s: string) => (s === 'published' ? 'success' : s === 'expired' ? 'neutral' : 'warning');
  return (
    <Card>
      <CardHeader icon={<Megaphone className="w-5 h-5 text-[var(--brand)]" />} title="All notices" action={<Button size="sm" onClick={() => setEditing({})}><Plus className="w-4 h-4" /> New notice</Button>} />
      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.notices.length ? (
        <EmptyState title="No notices yet" text="Write a notice and choose who should receive it." action={<Button onClick={() => setEditing({})}><Plus className="w-4 h-4" /> New notice</Button>} />
      ) : (
        <div className="ewc-table-wrap">
          <table className="ewc-table">
            <thead><tr><th>Title</th><th>Audience</th><th>Status</th><th>Published</th><th>Expires</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {data.notices.map((n) => (
                <tr key={n.id}>
                  <td className="font-semibold max-w-[260px] truncate">{n.title}</td>
                  <td className="text-xs">{n.targetRoles.length ? n.targetRoles.map((r: string) => AUDIENCE_LABEL[r]).join(', ') : 'Whole school'}{n.targetClasses.length ? ` · ${n.targetClasses.join(', ')}` : ''}</td>
                  <td><Badge tone={tone(n.status) as any}>{n.status[0].toUpperCase() + n.status.slice(1)}</Badge></td>
                  <td className="ewc-num">{formatDate(n.publishedAt)}</td>
                  <td className="ewc-num">{formatDate(n.expiresAt)}</td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(n)} aria-label={`Edit ${n.title}`}><Pencil className="w-4 h-4" /></Button>
                      <Button variant="ghost" size="sm" onClick={() => remove(n)} aria-label={`Delete ${n.title}`}><Trash2 className="w-4 h-4 text-[var(--danger)]" /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && <NoticeForm notice={editing} classes={opts.data?.classes || []} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </Card>
  );
}

function NoticeForm({ notice, classes, onClose, onSaved }: { notice: any; classes: string[]; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(notice.title || '');
  const [body, setBody] = useState(notice.body || '');
  const [roles, setRoles] = useState<string[]>(notice.targetRoles || []);
  const [cls, setCls] = useState<string[]>(notice.targetClasses || []);
  const [expiresAt, setExpiresAt] = useState(notice.expiresAt || '');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const toggle = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const save = async (status: 'draft' | 'published') => {
    setBusy(status); setError('');
    try {
      const payload = { title, body, targetRoles: roles, targetClasses: cls, status, expiresAt: expiresAt || null };
      if (notice.id) await portalApi(`/notices/${notice.id}`, { method: 'PATCH', body: payload });
      else await portalApi('/notices', { body: payload });
      onSaved();
    } catch (e: any) { setError(e.message); } finally { setBusy(null); }
  };
  return (
    <Modal title={notice.id ? 'Edit notice' : 'New notice'} onClose={onClose} wide
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant="secondary" loading={busy === 'draft'} onClick={() => save('draft')}>Save as draft</Button><Button loading={busy === 'published'} onClick={() => save('published')}><Send className="w-4 h-4" /> Publish</Button></>}>
      <div className="space-y-4">
        <Field label="Title" required><input className="ewc-input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} /></Field>
        <Field label="Message" required><textarea className="ewc-input" rows={6} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
        <div>
          <span className="ewc-label">Who should receive it?</span>
          <div className="flex flex-wrap gap-2">
            {Object.entries(AUDIENCE_LABEL).map(([k, v]) => (
              <button type="button" key={k} onClick={() => toggle(roles, setRoles, k)} aria-pressed={roles.includes(k)}
                className={`h-9 px-3 rounded-full text-sm font-semibold border ${roles.includes(k) ? 'bg-[var(--brand)] text-white border-[var(--brand)]' : 'bg-white dark:bg-slate-900 border-[var(--line)] text-[var(--text-secondary)]'}`}>{v}</button>
            ))}
          </div>
          <p className="text-xs ewc-muted mt-1.5">{roles.length ? 'Only the selected groups will see this notice.' : 'Nothing selected: the whole school will see it.'}</p>
        </div>
        {(roles.length === 0 || roles.includes('student')) && classes.length > 0 && (
          <div>
            <span className="ewc-label">Limit students to these classes (optional)</span>
            <div className="flex flex-wrap gap-2">
              {classes.map((k) => (
                <button type="button" key={k} onClick={() => toggle(cls, setCls, k)} aria-pressed={cls.includes(k)}
                  className={`h-8 px-3 rounded-full text-xs font-semibold border ${cls.includes(k) ? 'bg-[var(--accent-mint)] text-white border-[var(--accent-mint)]' : 'bg-white dark:bg-slate-900 border-[var(--line)] text-[var(--text-secondary)]'}`}>{k}</button>
              ))}
            </div>
          </div>
        )}
        <Field label="Expiry date (optional)" hint="After this date the notice is hidden from readers."><input type="date" className="ewc-input max-w-[200px]" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} /></Field>
        <FormError message={error} />
      </div>
    </Modal>
  );
}

// =============================================================== Homework (teacher / admin)
export function HomeworkTeacherPage() {
  const { data, loading, error, status, reload } = useLoad(() => portalApi<{ homework: any[] }>('/homework'), []);
  const opts = useLoad(() => portalApi<any>('/options'), []);
  const [editing, setEditing] = useState<any | null>(null);
  const [reviewing, setReviewing] = useState<any | null>(null);
  const remove = async (h: any) => { if (!confirmDelete(`"${h.title}" and its submissions`)) return; await portalApi(`/homework/${h.id}`, { method: 'DELETE' }); reload(); };
  const noAssignments = opts.data?.myAssignments && opts.data.myAssignments.length === 0;
  return (
    <div>
      <PageTitle title="Homework" text="Set homework for your classes and review what students hand in."
        action={<Button onClick={() => setEditing({})} disabled={Boolean(noAssignments)}><Plus className="w-4 h-4" /> New homework</Button>} />
      {noAssignments && (
        <Card className="mb-4"><p className="text-sm ewc-muted">You have no teaching assignments yet, so you cannot set homework. An administrator can assign your classes and subjects under <strong>Human Resources → Teacher allocation</strong>{opts.data?.linkedStaff === false ? ', and must link your user account to your staff record in User Management' : ''}.</p></Card>
      )}
      <Card>
        {loading ? <Loading /> : error ? <ErrorState message={error} forbidden={status === 403} onRetry={reload} /> : !data?.homework.length ? (
          <EmptyState icon={<BookOpenCheck className="w-5 h-5" />} title="No homework set yet" text="Homework you create appears here with its submissions." />
        ) : (
          <div className="ewc-table-wrap">
            <table className="ewc-table">
              <thead><tr><th>#</th><th>Subject</th><th>Homework</th><th>Class</th><th>Due</th><th>Submitted</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {data.homework.map((h, i) => (
                  <tr key={h.id}>
                    <td className="ewc-num">{i + 1}</td>
                    <td><SubjectPill name={h.subject} /></td>
                    <td className="font-semibold max-w-[240px] truncate">{h.title}</td>
                    <td>{h.className}{h.section ? ` ${h.section}` : ''}</td>
                    <td className="ewc-num">{formatDate(h.dueDate)}</td>
                    <td className="ewc-num">{h.submitted}{h.toReview > 0 && <span className="ml-2"><Badge tone="warning">{h.toReview} to review</Badge></span>}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <Button size="sm" pill onClick={() => setReviewing(h)}>Submissions <ArrowRight className="w-3.5 h-3.5" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => setEditing(h)} aria-label={`Edit ${h.title}`}><Pencil className="w-4 h-4" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => remove(h)} aria-label={`Delete ${h.title}`}><Trash2 className="w-4 h-4 text-[var(--danger)]" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {editing && <HomeworkForm hw={editing} opts={opts.data} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {reviewing && <SubmissionsModal hw={reviewing} onClose={() => { setReviewing(null); reload(); }} />}
    </div>
  );
}

function HomeworkForm({ hw, opts, onClose, onSaved }: { hw: any; opts: any; onClose: () => void; onSaved: () => void }) {
  const mine: any[] | null = opts?.myAssignments || null;
  const classOptions: string[] = mine ? Array.from(new Set(mine.map((a) => a.className))) : opts?.classes || [];
  const [className, setClassName] = useState(hw.className || classOptions[0] || '');
  const sectionOptions: string[] = mine ? Array.from(new Set(mine.filter((a) => a.className === className).map((a) => a.section).filter(Boolean))) : opts?.sections || [];
  const subjectOptions: string[] = mine ? Array.from(new Set(mine.filter((a) => a.className === className && a.subject).map((a) => a.subject))) : opts?.subjects || [];
  const [section, setSection] = useState(hw.section || '');
  const [subject, setSubject] = useState(hw.subject || '');
  const [title, setTitle] = useState(hw.title || '');
  const [instructions, setInstructions] = useState(hw.instructions || '');
  const [dueDate, setDueDate] = useState(hw.dueDate || '');
  const [maxMarks, setMaxMarks] = useState(hw.maxMarks ?? '');
  const [allowLate, setAllowLate] = useState(hw.allowLate !== false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    setBusy(true); setError('');
    try {
      const payload = { className, section, subject, title, instructions, dueDate, maxMarks, allowLate };
      if (hw.id) await portalApi(`/homework/${hw.id}`, { method: 'PATCH', body: payload });
      else await portalApi('/homework', { body: payload });
      onSaved();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={hw.id ? 'Edit homework' : 'New homework'} onClose={onClose} wide
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>{hw.id ? 'Save changes' : 'Assign homework'}</Button></>}>
      <div className="grid sm:grid-cols-3 gap-4">
        <Field label="Class" required>
          <select className="ewc-input" value={className} onChange={(e) => { setClassName(e.target.value); setSection(''); setSubject(''); }}>
            <option value="">Select</option>{classOptions.map((k) => <option key={k}>{k}</option>)}
          </select>
        </Field>
        <Field label="Section">
          <select className="ewc-input" value={section} onChange={(e) => setSection(e.target.value)}>
            <option value="">All sections</option>{sectionOptions.map((k) => <option key={k}>{k}</option>)}
          </select>
        </Field>
        <Field label="Subject" required>
          {subjectOptions.length ? (
            <select className="ewc-input" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">Select</option>{subjectOptions.map((k) => <option key={k}>{k}</option>)}</select>
          ) : <input className="ewc-input" value={subject} onChange={(e) => setSubject(e.target.value)} />}
        </Field>
        <div className="sm:col-span-3"><Field label="Title" required><input className="ewc-input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} /></Field></div>
        <div className="sm:col-span-3"><Field label="Instructions"><textarea className="ewc-input" rows={5} value={instructions} onChange={(e) => setInstructions(e.target.value)} /></Field></div>
        <Field label="Due date" required><input type="date" className="ewc-input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
        <Field label="Maximum marks" hint="Leave empty if not marked."><input type="number" min={1} max={1000} className="ewc-input ewc-num" value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} /></Field>
        <label className="flex items-center gap-2 text-sm font-semibold self-end h-[42px]"><input type="checkbox" className="w-4 h-4 accent-[var(--brand)]" checked={allowLate} onChange={(e) => setAllowLate(e.target.checked)} /> Accept late submissions</label>
        <div className="sm:col-span-3"><FormError message={error} /></div>
      </div>
    </Modal>
  );
}

function SubmissionsModal({ hw, onClose }: { hw: any; onClose: () => void }) {
  const { data, loading, error, reload } = useLoad(() => portalApi<any>(`/homework/${hw.id}/submissions`), [hw.id]);
  const [active, setActive] = useState<any | null>(null);
  const exportCsv = () => {
    if (!data) return;
    downloadCsv(`homework-${hw.title.replace(/[^\w]+/g, '-').toLowerCase()}.csv`, ['Student', 'Submitted', 'Late', 'Marks', 'Feedback'],
      [...data.submissions.map((s: any) => [s.studentName, formatDate(s.submittedAt), s.isLate ? 'Yes' : 'No', s.marks ?? '', s.feedback ?? '']), ...data.notSubmitted.map((s: any) => [s.name, 'Not submitted', '', '', ''])]);
  };
  return (
    <Modal title={`Submissions — ${hw.title}`} onClose={onClose} wide footer={<><Button variant="outline" onClick={exportCsv} disabled={!data}><Download className="w-4 h-4" /> Export CSV</Button><Button variant="secondary" onClick={onClose}>Done</Button></>}>
      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : (
        <div className="space-y-4">
          <p className="text-sm ewc-muted">{data.submissions.length} of {data.classSize} students have submitted. Due {formatDate(hw.dueDate)}.</p>
          {data.submissions.length === 0 ? <EmptyState title="No submissions yet" text="Submissions appear here as students hand in their work." /> : (
            <div className="ewc-table-wrap">
              <table className="ewc-table">
                <thead><tr><th>Student</th><th>Submitted</th><th>Status</th><th>Marks</th><th className="text-right">Action</th></tr></thead>
                <tbody>
                  {data.submissions.map((s: any) => (
                    <tr key={s.id}>
                      <td className="font-semibold">{s.studentName}</td>
                      <td className="ewc-num">{formatDate(s.submittedAt)} {s.isLate && <Badge tone="warning">Late</Badge>}</td>
                      <td>{s.reviewedAt ? <Badge tone="success">Reviewed</Badge> : <Badge tone="info">To review</Badge>}</td>
                      <td className="ewc-num">{s.marks ?? '—'}{hw.maxMarks ? ` / ${hw.maxMarks}` : ''}</td>
                      <td className="text-right"><Button size="sm" pill onClick={() => setActive(s)}>{s.reviewedAt ? 'Edit review' : 'Review'}</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.notSubmitted.length > 0 && (
            <div>
              <div className="ewc-label">Not submitted ({data.notSubmitted.length})</div>
              <p className="text-sm ewc-muted">{data.notSubmitted.map((s: any) => s.name).join(', ')}</p>
            </div>
          )}
        </div>
      )}
      {active && <ReviewModal sub={active} maxMarks={hw.maxMarks} onClose={() => setActive(null)} onSaved={() => { setActive(null); reload(); }} />}
    </Modal>
  );
}

function ReviewModal({ sub, maxMarks, onClose, onSaved }: { sub: any; maxMarks: number | null; onClose: () => void; onSaved: () => void }) {
  const [marks, setMarks] = useState(sub.marks ?? '');
  const [feedback, setFeedback] = useState(sub.feedback || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    setBusy(true); setError('');
    try { await portalApi(`/submissions/${sub.id}`, { method: 'PATCH', body: { marks, feedback } }); onSaved(); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={`Review — ${sub.studentName}`} onClose={onClose} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Save review</Button></>}>
      <div className="space-y-4">
        <div>
          <div className="ewc-label">Answer</div>
          <div className="rounded-[10px] bg-[var(--surface-soft)] dark:bg-slate-800 border border-[var(--line-soft)] dark:border-slate-700 p-3 text-sm whitespace-pre-wrap max-h-56 overflow-y-auto">{sub.body || <span className="ewc-muted">No written answer.</span>}</div>
          {sub.hasFile && <a className="inline-flex items-center gap-1.5 mt-2 text-sm font-semibold text-[var(--brand)] hover:underline" href={`/api/portal/submissions/${sub.id}/file`}><Paperclip className="w-4 h-4" /> {sub.fileName}</a>}
        </div>
        <Field label={`Marks${maxMarks ? ` (out of ${maxMarks})` : ''}`}><input type="number" min={0} max={maxMarks || 1000} step="0.5" className="ewc-input ewc-num max-w-[160px]" value={marks} onChange={(e) => setMarks(e.target.value)} /></Field>
        <Field label="Feedback for the student"><textarea className="ewc-input" rows={4} value={feedback} onChange={(e) => setFeedback(e.target.value)} /></Field>
        <FormError message={error} />
      </div>
    </Modal>
  );
}

// =============================================================== Homework (student)
const HW_STATUS: Record<string, { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }> = {
  pending: { label: 'Pending', tone: 'warning' }, overdue: { label: 'Overdue', tone: 'danger' }, closed: { label: 'Closed', tone: 'neutral' },
  submitted: { label: 'Submitted', tone: 'info' }, reviewed: { label: 'Reviewed', tone: 'success' },
};

export function HomeworkStudentTable({ limit, onChanged }: { limit?: number; onChanged?: () => void }) {
  const { data, loading, error, reload } = useLoad(() => portalApi<{ homework: any[] }>('/homework'), []);
  const [open, setOpen] = useState<any | null>(null);
  const list = limit ? (data?.homework || []).slice(0, limit) : data?.homework || [];
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!list.length) return <EmptyState icon={<BookOpenCheck className="w-5 h-5" />} title="No homework" text="Homework set for your class will appear here." />;
  return (
    <>
      <div className="ewc-table-wrap">
        <table className="ewc-table">
          <thead><tr><th>#</th><th>Subject</th><th>Homework title</th><th>Teacher</th><th>Due date</th><th>Status</th><th className="text-right">Action</th></tr></thead>
          <tbody>
            {list.map((h, i) => (
              <tr key={h.id}>
                <td className="ewc-num">{i + 1}</td>
                <td><SubjectPill name={h.subject} /></td>
                <td className="font-semibold max-w-[220px] truncate">{h.title}</td>
                <td>{h.teacherName || '—'}</td>
                <td className="ewc-num">{formatDate(h.dueDate)}</td>
                <td><Badge tone={HW_STATUS[h.status].tone}>{HW_STATUS[h.status].label}</Badge></td>
                <td className="text-right"><Button size="sm" pill onClick={() => setOpen(h)}>View homework <ArrowRight className="w-3.5 h-3.5" /></Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && <StudentHomeworkModal hw={open} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); reload(); onChanged?.(); }} />}
    </>
  );
}

function StudentHomeworkModal({ hw, onClose, onSaved }: { hw: any; onClose: () => void; onSaved: () => void }) {
  const sub = hw.submission;
  const locked = hw.status === 'reviewed' || hw.status === 'closed';
  const [body, setBody] = useState(sub?.body || '');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    setBusy(true); setError('');
    try {
      let filePayload: any;
      if (file) {
        if (file.size > 5 * 1024 * 1024) throw new Error('The file must be smaller than 5 MB.');
        filePayload = { name: file.name, data: await readFileAsBase64(file) };
      }
      await portalApi(`/homework/${hw.id}/submit`, { body: { body, file: filePayload } });
      onSaved();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={hw.title} onClose={onClose} wide
      footer={<><Button variant="outline" onClick={onClose}>Close</Button>{!locked && <Button loading={busy} onClick={submit}><Send className="w-4 h-4" /> {sub ? 'Update submission' : 'Submit homework'}</Button>}</>}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <SubjectPill name={hw.subject} /><Badge tone={HW_STATUS[hw.status].tone}>{HW_STATUS[hw.status].label}</Badge>
          <span className="ewc-muted">Due {formatDate(hw.dueDate)} · {hw.teacherName}{hw.maxMarks ? ` · ${hw.maxMarks} marks` : ''}</span>
        </div>
        <div>
          <div className="ewc-label">Instructions</div>
          <p className="text-sm whitespace-pre-wrap">{hw.instructions || <span className="ewc-muted">No extra instructions.</span>}</p>
        </div>
        {sub?.reviewedAt && (
          <div className="rounded-xl bg-[var(--surface-mint)] dark:bg-slate-800 p-3.5">
            <div className="font-semibold text-sm flex items-center gap-2 text-[var(--success)]"><CheckCircle2 className="w-4 h-4" /> Teacher's feedback</div>
            <div className="mt-1 text-sm">{sub.marks !== null && <strong className="ewc-num">{sub.marks}{hw.maxMarks ? ` / ${hw.maxMarks}` : ''} marks. </strong>}{sub.feedback || 'No written feedback.'}</div>
          </div>
        )}
        {hw.status === 'closed' && <p className="text-sm text-[var(--danger)]">The due date has passed and late submissions are not accepted.</p>}
        <Field label="Your answer">
          <textarea className="ewc-input" rows={6} value={body} onChange={(e) => setBody(e.target.value)} disabled={locked} />
        </Field>
        {sub && <p className="text-xs ewc-muted">Submitted {formatDate(sub.submittedAt)}{sub.isLate ? ' (late)' : ''}{sub.fileName ? <> · <a className="text-[var(--brand)] font-semibold" href={`/api/portal/submissions/${sub.id}/file`}>{sub.fileName}</a></> : null}</p>}
        {!locked && (
          <Field label="Attach a file (optional)" hint="PDF, PNG, JPG, DOCX or TXT, up to 5 MB.">
            <input type="file" accept=".pdf,.png,.jpg,.jpeg,.docx,.txt" className="block text-sm" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </Field>
        )}
        <FormError message={error} />
      </div>
    </Modal>
  );
}

// =============================================================== Timetable
export function TimetableGrid({ entries, showClass, onEdit }: { entries: any[]; showClass?: boolean; onEdit?: (e: any) => void }) {
  const days = [1, 2, 3, 4, 5, 6, 7].filter((d) => d <= 5 || entries.some((e) => e.day === d));
  if (!entries.length) return <EmptyState icon={<CalendarDays className="w-5 h-5" />} title="No timetable yet" text="Periods will appear here once the school adds them." />;
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {days.map((d) => (
        <div key={d} className="rounded-xl border border-[var(--line-soft)] dark:border-slate-800 bg-[var(--surface-soft)] dark:bg-slate-800/40 p-2.5 min-w-0">
          <div className="text-sm font-bold px-1 pb-2 text-[var(--text-primary)] dark:text-slate-100">{DAYS[d]}</div>
          <ul className="space-y-1.5">
            {entries.filter((e) => e.day === d).map((e) => (
              <li key={e.id} className="rounded-[10px] bg-white dark:bg-slate-900 border border-[var(--line-soft)] dark:border-slate-700 px-2.5 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs ewc-num font-semibold text-[var(--brand)]">{e.startTime} – {e.endTime}</span>
                  {onEdit && <button onClick={() => onEdit(e)} aria-label={`Edit ${e.subject} ${DAYS[d]} ${e.startTime}`} className="text-[var(--text-muted)] hover:text-[var(--brand)] p-1 -m-1"><Pencil className="w-3.5 h-3.5" /></button>}
                </div>
                <div className="text-sm font-semibold truncate">{e.subject}</div>
                <div className="text-xs ewc-muted truncate">{[showClass ? `${e.className}${e.section ? ` ${e.section}` : ''}` : null, e.teacherName, e.room ? `Room ${e.room}` : null].filter(Boolean).join(' · ') || '—'}</div>
              </li>
            ))}
            {!entries.some((e) => e.day === d) && <li className="text-xs ewc-muted px-1 py-2">No classes</li>}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function TimetablePage({ canManage, teacherView }: { canManage: boolean; teacherView?: boolean }) {
  const opts = useLoad(() => portalApi<any>('/options'), []);
  const [mode, setMode] = useState<'mine' | 'class'>(teacherView ? 'mine' : 'class');
  const [className, setClassName] = useState('');
  const [section, setSection] = useState('');
  const cls = className || opts.data?.classes?.[0] || '';
  const query = mode === 'mine' ? '?mine=1' : `?class=${encodeURIComponent(cls)}${section ? `&section=${encodeURIComponent(section)}` : ''}`;
  const tt = useLoad(() => (mode === 'class' && !cls ? Promise.resolve({ entries: [] }) : portalApi<{ entries: any[] }>(`/timetable${query}`)), [query]);
  const [editing, setEditing] = useState<any | null>(null);
  return (
    <div>
      <PageTitle title="Timetable" text={canManage ? 'Build the weekly timetable. Clashes for a class, teacher or room are blocked.' : 'Weekly teaching schedule.'}
        action={canManage ? <Button onClick={() => setEditing({ className: cls, section })}><Plus className="w-4 h-4" /> Add period</Button> : undefined} />
      <Card>
        <div className="flex flex-wrap items-end gap-3 mb-4">
          {teacherView && (
            <div className="inline-flex p-1 rounded-xl bg-[var(--surface-soft)] dark:bg-slate-800 border border-[var(--line)] dark:border-slate-700" role="tablist">
              <button role="tab" aria-selected={mode === 'mine'} onClick={() => setMode('mine')} className={`h-9 px-4 rounded-[10px] text-sm font-semibold ${mode === 'mine' ? 'bg-[var(--brand-soft)] text-[var(--brand-active)]' : 'text-[var(--text-secondary)]'}`}>My schedule</button>
              <button role="tab" aria-selected={mode === 'class'} onClick={() => setMode('class')} className={`h-9 px-4 rounded-[10px] text-sm font-semibold ${mode === 'class' ? 'bg-[var(--brand-soft)] text-[var(--brand-active)]' : 'text-[var(--text-secondary)]'}`}>By class</button>
            </div>
          )}
          {mode === 'class' && (
            <>
              <div className="w-44"><Field label="Class"><select className="ewc-input" value={cls} onChange={(e) => setClassName(e.target.value)}>{(opts.data?.classes || []).map((k: string) => <option key={k}>{k}</option>)}</select></Field></div>
              <div className="w-36"><Field label="Section"><select className="ewc-input" value={section} onChange={(e) => setSection(e.target.value)}><option value="">All</option>{(opts.data?.sections || []).map((k: string) => <option key={k}>{k}</option>)}</select></Field></div>
            </>
          )}
        </div>
        {tt.loading || opts.loading ? <Loading /> : tt.error ? <ErrorState message={tt.error} forbidden={tt.status === 403} onRetry={tt.reload} /> : (
          <TimetableGrid entries={tt.data?.entries || []} showClass={mode === 'mine'} onEdit={canManage ? setEditing : undefined} />
        )}
      </Card>
      {editing && <PeriodForm entry={editing} opts={opts.data} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); tt.reload(); }} />}
    </div>
  );
}

function PeriodForm({ entry, opts, onClose, onSaved }: { entry: any; opts: any; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ className: entry.className || '', section: entry.section || '', day: entry.day || 1, startTime: entry.startTime || '08:00', endTime: entry.endTime || '08:45', subject: entry.subject || '', teacherStaffId: entry.teacherStaffId || '', room: entry.room || '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k: string, v: any) => setF((p) => ({ ...p, [k]: v }));
  const save = async () => {
    setBusy(true); setError('');
    try {
      if (entry.id) await portalApi(`/timetable/${entry.id}`, { method: 'PATCH', body: f }); else await portalApi('/timetable', { body: f });
      onSaved();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const remove = async () => { if (!confirmDelete('this period')) return; await portalApi(`/timetable/${entry.id}`, { method: 'DELETE' }); onSaved(); };
  return (
    <Modal title={entry.id ? 'Edit period' : 'Add period'} onClose={onClose}
      footer={<>{entry.id && <Button variant="danger" onClick={remove} className="mr-auto"><Trash2 className="w-4 h-4" /> Delete</Button>}<Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Save</Button></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Class" required><select className="ewc-input" value={f.className} onChange={(e) => set('className', e.target.value)}><option value="">Select</option>{(opts?.classes || []).map((k: string) => <option key={k}>{k}</option>)}</select></Field>
        <Field label="Section"><select className="ewc-input" value={f.section} onChange={(e) => set('section', e.target.value)}><option value="">All sections</option>{(opts?.sections || []).map((k: string) => <option key={k}>{k}</option>)}</select></Field>
        <div className="col-span-2"><Field label="Day" required><select className="ewc-input" value={f.day} onChange={(e) => set('day', Number(e.target.value))}>{DAYS.slice(1).map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</select></Field></div>
        <Field label="Starts" required><input type="time" className="ewc-input" value={f.startTime} onChange={(e) => set('startTime', e.target.value)} /></Field>
        <Field label="Ends" required><input type="time" className="ewc-input" value={f.endTime} onChange={(e) => set('endTime', e.target.value)} /></Field>
        <div className="col-span-2"><Field label="Subject" required>
          <input className="ewc-input" list="ewc-subjects" value={f.subject} onChange={(e) => set('subject', e.target.value)} />
          <datalist id="ewc-subjects">{(opts?.subjects || []).map((k: string) => <option key={k} value={k} />)}</datalist>
        </Field></div>
        <Field label="Teacher"><select className="ewc-input" value={f.teacherStaffId} onChange={(e) => set('teacherStaffId', e.target.value)}><option value="">Not set</option>{(opts?.teachers || []).map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
        <Field label="Room"><input className="ewc-input" value={f.room} onChange={(e) => set('room', e.target.value)} /></Field>
        <div className="col-span-2"><FormError message={error} /></div>
      </div>
    </Modal>
  );
}

// =============================================================== Accounts (student / committee)
export function AccountsPage() {
  const { data, loading, error, status, reload } = useLoad(() => portalApi<{ accounts: any[] }>('/accounts'), []);
  const [creating, setCreating] = useState<'student' | 'committee' | null>(null);
  const [resetting, setResetting] = useState<any | null>(null);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');
  const ROLE: Record<string, string> = { super_admin: 'Administrator', admin: 'Administrator', student: 'Student', committee: 'Committee member' };
  const list = useMemo(() => (data?.accounts || []).filter((a) => (role === 'all' || a.role === role) && (!search || `${a.displayName} ${a.username} ${a.detail}`.toLowerCase().includes(search.toLowerCase()))), [data, search, role]);
  const toggle = async (a: any) => {
    if (a.active && !window.confirm(`Deactivate ${a.displayName}? They will be signed out immediately and cannot sign in until reactivated.`)) return;
    await portalApi(`/accounts/${a.id}`, { method: 'PATCH', body: { active: !a.active } }); reload();
  };
  const remove = async (a: any) => { if (!confirmDelete(`the account "${a.username}"`)) return; await portalApi(`/accounts/${a.id}`, { method: 'DELETE' }); reload(); };
  return (
    <div>
      <PageTitle title="Portal accounts" text="Sign-in accounts for students and committee members. Staff accounts are managed in System Admin → User Management."
        action={<div className="flex gap-2"><Button variant="secondary" onClick={() => setCreating('committee')}><Handshake className="w-4 h-4" /> Committee account</Button><Button onClick={() => setCreating('student')}><Plus className="w-4 h-4" /> Student account</Button></div>} />
      <Card>
        <div className="flex flex-wrap gap-3 mb-4">
          <div className="relative flex-1 min-w-[200px] max-w-sm"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" /><input className="ewc-input pl-9" placeholder="Search name, username or class" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search accounts" /></div>
          <select className="ewc-input w-48" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter by role"><option value="all">All roles</option><option value="student">Students</option><option value="committee">Committee members</option><option value="super_admin">Administrators</option></select>
        </div>
        {loading ? <Loading /> : error ? <ErrorState message={error} forbidden={status === 403} onRetry={reload} /> : !list.length ? (
          <EmptyState icon={<Users className="w-5 h-5" />} title="No accounts found" text="Create a student account so the student can sign in and see their own class, homework and results." action={<Button onClick={() => setCreating('student')}><Plus className="w-4 h-4" /> Student account</Button>} />
        ) : (
          <div className="ewc-table-wrap">
            <table className="ewc-table">
              <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Details</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {list.map((a) => {
                  const managed = ['student', 'committee'].includes(a.role);
                  return (
                    <tr key={a.id}>
                      <td className="font-semibold">{a.displayName}</td>
                      <td className="font-mono text-xs">{a.username}</td>
                      <td>{ROLE[a.role] || a.role}{a.isOwner ? ' (owner)' : ''}</td>
                      <td className="text-xs">{a.detail}{a.role === 'committee' && a.permissions?.finance ? ' · finance summaries' : ''}</td>
                      <td><Badge tone={a.active ? 'success' : 'neutral'}>{a.active ? 'Active' : 'Deactivated'}</Badge></td>
                      <td>
                        {managed ? (
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="sm" onClick={() => setResetting(a)} aria-label={`Reset password for ${a.username}`}><KeyRound className="w-4 h-4" /></Button>
                            <Button variant="ghost" size="sm" onClick={() => toggle(a)} aria-label={a.active ? `Deactivate ${a.username}` : `Activate ${a.username}`}>{a.active ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}</Button>
                            <Button variant="ghost" size="sm" onClick={() => remove(a)} aria-label={`Delete ${a.username}`}><Trash2 className="w-4 h-4 text-[var(--danger)]" /></Button>
                          </div>
                        ) : <div className="text-right text-xs ewc-muted">—</div>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <StaffUsersCard />
      {creating && <AccountForm role={creating} onClose={() => setCreating(null)} onSaved={() => { setCreating(null); reload(); }} />}
      {resetting && <ResetPasswordModal account={resetting} onClose={() => setResetting(null)} />}
    </div>
  );
}

const ROLE_TITLES: Record<string, string> = { super_admin: 'Administrator', admin: 'Administrator', teacher: 'Teacher', accountant: 'Accountant', staff: 'Staff', committee: 'Committee Member' };

/** Staff logins: extra roles (so one person can switch role) and administrator password resets. */
function StaffUsersCard() {
  const { data, loading, error, reload } = useLoad(() => portalApi<{ users: any[]; grantable: string[] }>('/staff-users'), []);
  const [roles, setRoles] = useState<any | null>(null);
  const [reset, setReset] = useState<any | null>(null);
  return (
    <Card className="mt-4">
      <CardHeader icon={<Users className="w-5 h-5 text-[var(--brand)]" />} title="Staff logins: roles and password resets" />
      <p className="text-sm ewc-muted mb-3">Staff logins are created in System Admin → User Management. Here you can give a person an extra role, which they can switch to from their profile menu, or reset their password.</p>
      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.users.length ? (
        <EmptyState title="No staff logins yet" text="Create staff logins in System Admin → User Management." />
      ) : (
        <div className="ewc-table-wrap">
          <table className="ewc-table">
            <thead><tr><th>Name</th><th>Username</th><th>Main role</th><th>Extra roles</th><th>Staff record</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {data.users.map((u) => (
                <tr key={u.username}>
                  <td className="font-semibold">{u.name}</td>
                  <td className="font-mono text-xs">{u.username}</td>
                  <td>{ROLE_TITLES[u.role] || u.role}</td>
                  <td>{u.extraRoles.length ? <span className="flex flex-wrap gap-1">{u.extraRoles.map((r: any) => <Badge key={r.role} tone="info">{ROLE_TITLES[r.role] || r.role}{r.title ? ` · ${r.title}` : ''}</Badge>)}</span> : <span className="ewc-muted">None</span>}</td>
                  <td>{u.staffName || <span className="ewc-muted">Not linked</span>}{u.mustChangePassword && <span className="ml-2"><Badge tone="warning">Must change password</Badge></span>}</td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="secondary" onClick={() => setRoles(u)}>Roles</Button>
                      <Button variant="ghost" size="sm" onClick={() => setReset(u)} aria-label={`Reset password for ${u.username}`}><KeyRound className="w-4 h-4" /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {roles && <StaffRolesModal user={roles} grantable={data?.grantable || []} onClose={() => setRoles(null)} onSaved={() => { setRoles(null); reload(); }} />}
      {reset && <StaffResetModal user={reset} onClose={() => { setReset(null); reload(); }} />}
    </Card>
  );
}

function StaffRolesModal({ user, grantable, onClose, onSaved }: { user: any; grantable: string[]; onClose: () => void; onSaved: () => void }) {
  const [sel, setSel] = useState<string[]>(user.extraRoles.map((r: any) => r.role));
  const existing = user.extraRoles.find((r: any) => r.role === 'committee');
  const [title, setTitle] = useState(existing?.title || 'Member');
  const [finance, setFinance] = useState(Boolean(existing?.permissions?.finance));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    setBusy(true); setError('');
    try { await portalApi(`/staff-users/${encodeURIComponent(user.username)}/roles`, { method: 'PUT', body: { roles: sel, committeeTitle: title, committeeFinance: finance } }); onSaved(); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={`Roles — ${user.name}`} onClose={onClose} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Save roles</Button></>}>
      <div className="space-y-4">
        <p className="text-sm ewc-muted">Main role: <strong>{ROLE_TITLES[user.role] || user.role}</strong>. Tick any extra roles this person should be able to switch to. They are signed out so the change applies at their next sign-in.</p>
        <div className="space-y-2">
          {grantable.filter((r) => r !== user.role).map((r) => (
            <label key={r} className="flex items-center gap-2.5 text-sm font-semibold">
              <input type="checkbox" className="w-4 h-4 accent-[var(--brand)]" checked={sel.includes(r)} onChange={(e) => setSel(e.target.checked ? [...sel, r] : sel.filter((x) => x !== r))} /> {ROLE_TITLES[r] || r}
            </label>
          ))}
        </div>
        {sel.includes('committee') && (
          <div className="rounded-xl bg-[var(--surface-soft)] dark:bg-slate-800 p-3 space-y-3">
            <Field label="Committee role"><input className="ewc-input" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
            <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="w-4 h-4 accent-[var(--brand)]" checked={finance} onChange={(e) => setFinance(e.target.checked)} /> May view financial summaries</label>
          </div>
        )}
        <p className="text-xs ewc-muted">Administrator access cannot be added here. Change the main role in User Management instead.</p>
        <FormError message={error} />
      </div>
    </Modal>
  );
}

function StaffResetModal({ user, onClose }: { user: any; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const save = async () => {
    setBusy(true); setError('');
    try { await portalApi(`/staff-users/${encodeURIComponent(user.username)}/reset-password`, { body: { password } }); setDone(true); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={`Reset password — ${user.name}`} onClose={onClose} footer={done ? <Button onClick={onClose}>Done</Button> : <><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Set temporary password</Button></>}>
      {done ? <p className="text-sm">{user.name} was signed out everywhere. They must choose their own password the next time they sign in with this temporary one.</p> : (
        <div className="space-y-4">
          <Field label="Temporary password" required hint="At least 10 characters. Share it privately."><input className="ewc-input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" /></Field>
          <FormError message={error} />
        </div>
      )}
    </Modal>
  );
}

function AccountForm({ role, onClose, onSaved }: { role: 'student' | 'committee'; onClose: () => void; onSaved: () => void }) {
  const cands = useLoad(() => (role === 'student' ? portalApi<{ students: any[] }>('/accounts/student-candidates') : Promise.resolve({ students: [] })), [role]);
  const [linkedId, setLinkedId] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [title, setTitle] = useState('Member');
  const [finance, setFinance] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const available = (cands.data?.students || []).filter((s) => !s.hasAccount);
  const pick = (id: string) => {
    setLinkedId(id);
    const s = available.find((x) => x.id === id);
    if (s && !username) setUsername(String(s.studentId || s.name).toLowerCase().replace(/[^a-z0-9._-]/g, ''));
  };
  const save = async () => {
    setBusy(true); setError('');
    try { await portalApi('/accounts', { body: { role, linkedId, displayName, title, permissions: { finance }, username, password, email } }); onSaved(); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={role === 'student' ? 'New student account' : 'New committee account'} onClose={onClose}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Create account</Button></>}>
      <div className="space-y-4">
        {role === 'student' ? (
          cands.loading ? <Loading /> : available.length === 0 ? (
            <p className="text-sm ewc-muted">{(cands.data?.students || []).length ? 'Every active student already has an account.' : 'There are no students yet. Admit students first under Students → Admission.'}</p>
          ) : (
            <Field label="Student" required>
              <select className="ewc-input" value={linkedId} onChange={(e) => pick(e.target.value)}>
                <option value="">Select a student</option>
                {available.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.class}{s.section ? ` ${s.section}` : ''}{s.roll ? `, roll ${s.roll}` : ''}</option>)}
              </select>
            </Field>
          )
        ) : (
          <>
            <Field label="Full name" required><input className="ewc-input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></Field>
            <Field label="Committee role" hint="For example Chairperson, Treasurer, Parent representative."><input className="ewc-input" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
            <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="w-4 h-4 accent-[var(--brand)]" checked={finance} onChange={(e) => setFinance(e.target.checked)} /> May view financial summaries</label>
          </>
        )}
        <Field label="Username" required><input className="ewc-input font-mono" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''))} autoComplete="off" /></Field>
        <Field label="Email" hint="Optional. Lets this person reset a forgotten password by email, once email is set up."><input className="ewc-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" /></Field>
        <Field label="Initial password" required hint="At least 10 characters. Share it privately. They must choose their own password at first sign-in.">
          <input className="ewc-input" type="text" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" />
        </Field>
        <FormError message={error} />
      </div>
    </Modal>
  );
}

function ResetPasswordModal({ account, onClose }: { account: any; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const save = async () => {
    setBusy(true); setError('');
    try { await portalApi(`/accounts/${account.id}`, { method: 'PATCH', body: { password } }); setDone(true); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={`Reset password — ${account.displayName}`} onClose={onClose} footer={done ? <Button onClick={onClose}>Done</Button> : <><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Set new password</Button></>}>
      {done ? <p className="text-sm">{account.displayName} was signed out everywhere. They must choose their own password the next time they sign in with this temporary one.</p> : (
        <div className="space-y-4">
          <Field label="New password" required hint="At least 10 characters."><input className="ewc-input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" /></Field>
          <FormError message={error} />
        </div>
      )}
    </Modal>
  );
}

// =============================================================== Meetings
export function MeetingsPage({ canManage, username, onChanged }: { canManage: boolean; username?: string; onChanged?: () => void }) {
  const { data, loading, error, status, reload } = useLoad(() => portalApi<{ meetings: any[] }>('/meetings'), []);
  const members = useLoad(() => (canManage ? portalApi<{ members: any[] }>('/committee-members') : Promise.resolve({ members: [] })), [canManage]);
  const [editing, setEditing] = useState<any | null>(null);
  const [viewing, setViewing] = useState<any | null>(null);
  const tone = (s: string) => (s === 'completed' ? 'success' : s === 'cancelled' ? 'neutral' : 'info');
  const toggleAction = async (m: any, a: any) => {
    await portalApi(`/meetings/${m.id}/actions/${a.id}`, { body: { done: !a.done } });
    reload(); onChanged?.(); setViewing(null);
  };
  return (
    <div>
      <PageTitle title="Meetings" text={canManage ? 'Committee meetings, agendas, minutes, decisions and action owners.' : 'Agendas, minutes, decisions and your assigned actions.'}
        action={canManage ? <Button onClick={() => setEditing({})}><Plus className="w-4 h-4" /> New meeting</Button> : undefined} />
      <Card>
        {loading ? <Loading /> : error ? <ErrorState message={error} forbidden={status === 403} onRetry={reload} /> : !data?.meetings.length ? (
          <EmptyState icon={<Handshake className="w-5 h-5" />} title="No meetings yet" text={canManage ? 'Schedule a meeting to share the agenda with committee members.' : 'Meetings scheduled by the school will appear here.'} />
        ) : (
          <div className="ewc-table-wrap">
            <table className="ewc-table">
              <thead><tr><th>Meeting</th><th>Date</th><th>Location</th><th>Status</th><th>Actions</th><th className="text-right">Open</th></tr></thead>
              <tbody>
                {data.meetings.map((m) => (
                  <tr key={m.id}>
                    <td className="font-semibold max-w-[260px] truncate">{m.title}</td>
                    <td className="ewc-num">{formatDate(m.date)}{m.time ? ` · ${m.time}` : ''}</td>
                    <td>{m.location || '—'}</td>
                    <td><Badge tone={tone(m.status) as any}>{m.status[0].toUpperCase() + m.status.slice(1)}</Badge></td>
                    <td className="ewc-num">{m.actions.filter((a: any) => a.done).length} / {m.actions.length} done</td>
                    <td className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" pill onClick={() => setViewing(m)}>View <ArrowRight className="w-3.5 h-3.5" /></Button>
                        {canManage && <Button variant="ghost" size="sm" onClick={() => setEditing(m)} aria-label={`Edit ${m.title}`}><Pencil className="w-4 h-4" /></Button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {viewing && (
        <Modal title={viewing.title} onClose={() => setViewing(null)} wide footer={<Button variant="outline" onClick={() => setViewing(null)}>Close</Button>}>
          <div className="space-y-4 text-sm">
            <p className="ewc-muted">{formatDate(viewing.date)}{viewing.time ? ` at ${viewing.time}` : ''}{viewing.location ? ` · ${viewing.location}` : ''}</p>
            {[['Agenda', viewing.agenda], ['Minutes', viewing.minutes], ['Decisions', viewing.decisions]].map(([label, text]) => (
              <div key={label}><div className="ewc-label flex items-center gap-1.5"><FileText className="w-4 h-4 text-[var(--brand)]" />{label}</div><p className="whitespace-pre-wrap">{text || <span className="ewc-muted">Not recorded yet.</span>}</p></div>
            ))}
            <div>
              <div className="ewc-label">Actions</div>
              {viewing.actions.length === 0 ? <p className="ewc-muted">No actions recorded.</p> : (
                <ul className="space-y-1.5">
                  {viewing.actions.map((a: any) => {
                    const mine = username && a.owner === username.toLowerCase();
                    return (
                      <li key={a.id} className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--line-soft)] dark:border-slate-700 px-3 py-2">
                        <div className="min-w-0">
                          <div className={`font-semibold ${a.done ? 'line-through ewc-muted' : ''}`}>{a.text}</div>
                          <div className="text-xs ewc-muted">{a.ownerName || a.owner || 'Unassigned'}{a.due ? ` · due ${formatDate(a.due)}` : ''}</div>
                        </div>
                        {mine && !canManage ? <Button size="sm" variant={a.done ? 'outline' : 'primary'} onClick={() => toggleAction(viewing, a)}>{a.done ? 'Reopen' : 'Mark done'}</Button> : <Badge tone={a.done ? 'success' : 'warning'}>{a.done ? 'Done' : 'Open'}</Badge>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </Modal>
      )}
      {editing && <MeetingForm meeting={editing} members={members.data?.members || []} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </div>
  );
}

function MeetingForm({ meeting, members, onClose, onSaved }: { meeting: any; members: any[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ title: meeting.title || '', date: meeting.date || '', time: meeting.time || '', location: meeting.location || '', agenda: meeting.agenda || '', minutes: meeting.minutes || '', decisions: meeting.decisions || '', status: meeting.status || 'scheduled' });
  const [actions, setActions] = useState<any[]>(meeting.actions || []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k: string, v: any) => setF((p) => ({ ...p, [k]: v }));
  const setAction = (i: number, patch: any) => setActions((list) => list.map((a, idx) => (idx === i ? { ...a, ...patch } : a)));
  const save = async () => {
    setBusy(true); setError('');
    try {
      const payload = { ...f, actions };
      if (meeting.id) await portalApi(`/meetings/${meeting.id}`, { method: 'PATCH', body: payload }); else await portalApi('/meetings', { body: payload });
      onSaved();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const remove = async () => { if (!confirmDelete(`the meeting "${meeting.title}"`)) return; await portalApi(`/meetings/${meeting.id}`, { method: 'DELETE' }); onSaved(); };
  return (
    <Modal title={meeting.id ? 'Edit meeting' : 'New meeting'} onClose={onClose} wide
      footer={<>{meeting.id && <Button variant="danger" className="mr-auto" onClick={remove}><Trash2 className="w-4 h-4" /> Delete</Button>}<Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Save meeting</Button></>}>
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2"><Field label="Title" required><input className="ewc-input" value={f.title} onChange={(e) => set('title', e.target.value)} /></Field></div>
        <Field label="Date" required><input type="date" className="ewc-input" value={f.date} onChange={(e) => set('date', e.target.value)} /></Field>
        <Field label="Time"><input type="time" className="ewc-input" value={f.time} onChange={(e) => set('time', e.target.value)} /></Field>
        <Field label="Location"><input className="ewc-input" value={f.location} onChange={(e) => set('location', e.target.value)} /></Field>
        <Field label="Status"><select className="ewc-input" value={f.status} onChange={(e) => set('status', e.target.value)}><option value="scheduled">Scheduled</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></Field>
        <div className="sm:col-span-2"><Field label="Agenda"><textarea className="ewc-input" rows={3} value={f.agenda} onChange={(e) => set('agenda', e.target.value)} /></Field></div>
        <div className="sm:col-span-2"><Field label="Minutes"><textarea className="ewc-input" rows={4} value={f.minutes} onChange={(e) => set('minutes', e.target.value)} /></Field></div>
        <div className="sm:col-span-2"><Field label="Decisions"><textarea className="ewc-input" rows={3} value={f.decisions} onChange={(e) => set('decisions', e.target.value)} /></Field></div>
        <div className="sm:col-span-2">
          <div className="flex items-center justify-between mb-2"><span className="ewc-label !mb-0">Actions</span><Button size="sm" variant="secondary" onClick={() => setActions((l) => [...l, { text: '', owner: '', ownerName: '', due: '', done: false }])}><Plus className="w-4 h-4" /> Add action</Button></div>
          {actions.length === 0 && <p className="text-sm ewc-muted">No actions. Add one and assign it to a committee member.</p>}
          <div className="space-y-2">
            {actions.map((a, i) => (
              <div key={a.id || i} className="grid grid-cols-[1fr_auto] sm:grid-cols-[1.6fr_1fr_auto_auto] gap-2 items-center">
                <input className="ewc-input" placeholder="What needs doing" aria-label="Action" value={a.text} onChange={(e) => setAction(i, { text: e.target.value })} />
                <select className="ewc-input" aria-label="Owner" value={a.owner} onChange={(e) => setAction(i, { owner: e.target.value, ownerName: members.find((m) => m.username === e.target.value)?.name || '' })}>
                  <option value="">Unassigned</option>{members.map((m) => <option key={m.username} value={m.username}>{m.name}</option>)}
                </select>
                <input type="date" className="ewc-input" aria-label="Due date" value={a.due || ''} onChange={(e) => setAction(i, { due: e.target.value })} />
                <Button variant="ghost" size="sm" aria-label="Remove action" onClick={() => setActions((l) => l.filter((_, idx) => idx !== i))}><Trash2 className="w-4 h-4 text-[var(--danger)]" /></Button>
              </div>
            ))}
          </div>
        </div>
        <div className="sm:col-span-2"><FormError message={error} /></div>
      </div>
    </Modal>
  );
}

export { PageTitle, Clock };
