/**
 * Portal feature screens, part 2. Permissions are enforced by /api/portal; these screens only show what the server returns.
 *  - MaterialsPage: learning materials (teachers and administrators share; students of the class download)
 *  - EventsPage: school calendar events by audience
 *  - DocumentsPage: governance documents for the school board / committee
 *  - MarksApprovalPage: draft → submitted → approved → published
 *  - AuditTrailPage: who recorded or changed attendance and marks
 */
import React, { useState } from 'react';
import { Plus, Trash2, Download, Link2, FolderOpen, CalendarDays, MapPin, Pencil, FileText, ShieldCheck, Send, CheckCircle2, Undo2, Globe, History, Paperclip } from 'lucide-react';
import { portalApi, formatDate, readFileAsBase64 } from './api';
import { Card, Button, Badge, SubjectPill, Loading, EmptyState, ErrorState, Modal, Field, FormError, useLoad } from './ui';
import { PageTitle } from './features';
import { formatMoney } from './api';

const AUDIENCE_LABEL: Record<string, string> = { admin: 'Administrators', teacher: 'Teachers', staff: 'Staff', student: 'Students', committee: 'Committee' };
const ACCEPT = '.pdf,.png,.jpg,.jpeg,.docx,.pptx,.xlsx,.txt';

function FilePicker({ file, onPick, required }: { file: File | null; onPick: (f: File | null) => void; required?: boolean }) {
  return (
    <Field label="File" required={required} hint="PDF, PNG, JPG, DOCX, PPTX, XLSX or TXT, up to 5 MB.">
      <label className="flex items-center gap-2 ewc-input cursor-pointer">
        <Paperclip className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" />
        <span className="truncate text-sm">{file ? file.name : 'Choose a file'}</span>
        <input type="file" className="sr-only" accept={ACCEPT} onChange={(e) => onPick(e.target.files?.[0] || null)} />
      </label>
    </Field>
  );
}
async function filePayload(file: File | null) {
  if (!file) return undefined;
  if (file.size > 5 * 1024 * 1024) throw new Error('The file must be smaller than 5 MB.');
  return { name: file.name, data: await readFileAsBase64(file) };
}

// =============================================================== Learning materials
export function MaterialsPage({ canManage }: { canManage: boolean }) {
  const { data, loading, error, status, reload } = useLoad(() => portalApi<{ materials: any[] }>('/materials'), []);
  const [adding, setAdding] = useState(false);
  const [subject, setSubject] = useState('');
  const all = data?.materials || [];
  const subjects = Array.from(new Set(all.map((m) => m.subject))).sort();
  const list = subject ? all.filter((m) => m.subject === subject) : all;
  const remove = async (m: any) => { if (!window.confirm(`Delete "${m.title}"? This cannot be undone.`)) return; await portalApi(`/materials/${m.id}`, { method: 'DELETE' }); reload(); };
  return (
    <div>
      <PageTitle title="Learning Materials" text={canManage ? 'Share notes, worksheets and links with your classes.' : 'Notes, worksheets and links shared by your teachers.'}
        action={canManage ? <Button onClick={() => setAdding(true)}><Plus className="w-4 h-4" /> Add material</Button> : undefined} />
      <Card>
        {subjects.length > 1 && (
          <div className="mb-4 max-w-[260px]"><Field label="Subject"><select className="ewc-input" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">All subjects</option>{subjects.map((s) => <option key={s}>{s}</option>)}</select></Field></div>
        )}
        {loading ? <Loading /> : error ? <ErrorState message={error} forbidden={status === 403} onRetry={reload} /> : !list.length ? (
          <EmptyState icon={<FolderOpen className="w-5 h-5" />} title="No materials yet" text={canManage ? 'Materials you add appear here and in the student portal for that class.' : 'Your teachers have not shared anything yet.'} />
        ) : (
          <div className="ewc-table-wrap">
            <table className="ewc-table">
              <thead><tr><th>Subject</th><th>Title</th><th>Class</th><th>Added</th><th className="text-right">Open</th></tr></thead>
              <tbody>
                {list.map((m) => (
                  <tr key={m.id}>
                    <td><SubjectPill name={m.subject} /></td>
                    <td><div className="font-semibold">{m.title}</div>{m.description && <div className="text-xs ewc-muted max-w-[420px] whitespace-pre-line">{m.description}</div>}</td>
                    <td>{m.className}{m.section ? ` ${m.section}` : ''}</td>
                    <td className="ewc-num">{formatDate(m.createdAt)}<div className="text-xs ewc-muted">{m.createdBy}</div></td>
                    <td>
                      <div className="flex justify-end items-center gap-1">
                        {m.fileName && <a className="ewc-btn ewc-btn-outline ewc-btn-sm" href={`/api/portal/materials/${m.id}/file`} aria-label={`Download ${m.fileName}`}><Download className="w-4 h-4" /> Download</a>}
                        {m.linkUrl && <a className="ewc-btn ewc-btn-outline ewc-btn-sm" href={m.linkUrl} target="_blank" rel="noopener noreferrer"><Link2 className="w-4 h-4" /> Link</a>}
                        {canManage && (m.mine || status !== 403) && <Button variant="ghost" size="sm" onClick={() => remove(m)} aria-label={`Delete ${m.title}`}><Trash2 className="w-4 h-4 text-[var(--danger)]" /></Button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {adding && <MaterialForm onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
    </div>
  );
}

function MaterialForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const opts = useLoad(() => portalApi<any>('/options'), []);
  const mine: any[] | null = opts.data?.myAssignments || null;
  const classOptions: string[] = mine ? Array.from(new Set(mine.map((a) => a.className))) : opts.data?.classes || [];
  const [className, setClassName] = useState('');
  const sectionOptions: string[] = mine ? Array.from(new Set(mine.filter((a) => a.className === className).map((a) => a.section).filter(Boolean))) : opts.data?.sections || [];
  const subjectOptions: string[] = mine ? Array.from(new Set(mine.filter((a) => a.className === className && a.subject).map((a) => a.subject))) : opts.data?.subjects || [];
  const [section, setSection] = useState('');
  const [subject, setSubject] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    setBusy(true); setError('');
    try { await portalApi('/materials', { body: { className, section, subject, title, description, linkUrl, file: await filePayload(file) } }); onSaved(); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Add learning material" onClose={onClose} wide footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Share material</Button></>}>
      {opts.loading ? <Loading /> : mine && mine.length === 0 ? <p className="text-sm ewc-muted">You have no teaching assignments yet, so there is no class to share with. An administrator assigns classes under Human Resources → Teacher allocation.</p> : (
        <div className="grid sm:grid-cols-3 gap-4">
          <Field label="Class" required><select className="ewc-input" value={className} onChange={(e) => { setClassName(e.target.value); setSection(''); setSubject(''); }}><option value="">Select</option>{classOptions.map((k) => <option key={k}>{k}</option>)}</select></Field>
          <Field label="Section"><select className="ewc-input" value={section} onChange={(e) => setSection(e.target.value)}><option value="">All sections</option>{sectionOptions.map((k) => <option key={k}>{k}</option>)}</select></Field>
          <Field label="Subject" required>
            {subjectOptions.length ? <select className="ewc-input" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">Select</option>{subjectOptions.map((k) => <option key={k}>{k}</option>)}</select>
              : <input className="ewc-input" value={subject} onChange={(e) => setSubject(e.target.value)} />}
          </Field>
          <div className="sm:col-span-3"><Field label="Title" required><input className="ewc-input" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} /></Field></div>
          <div className="sm:col-span-3"><Field label="Description"><textarea className="ewc-input" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} /></Field></div>
          <div className="sm:col-span-2"><FilePicker file={file} onPick={setFile} /></div>
          <Field label="Or a link" hint="Must start with https://"><input className="ewc-input" type="url" placeholder="https://" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} /></Field>
          <div className="sm:col-span-3"><FormError message={error} /></div>
        </div>
      )}
    </Modal>
  );
}

// =============================================================== Events
export function EventsList({ limit }: { limit?: number }) {
  const { data, loading, error, reload } = useLoad(() => portalApi<any>('/events'), []);
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const items: any[] = (data?.upcoming || []).slice(0, limit || 100);
  if (!items.length) return <EmptyState icon={<CalendarDays className="w-5 h-5" />} title="No upcoming events" text="Events the school schedules for you appear here." />;
  return <ul className="divide-y divide-[var(--line-soft)]">{items.map((e) => <EventRow key={e.id} e={e} />)}</ul>;
}
function EventRow({ e, actions }: { e: any; actions?: React.ReactNode; key?: React.Key }) {
  const d = new Date(`${e.startsOn}T00:00:00`);
  return (
    <li className="flex items-start gap-3.5 py-3">
      <div className="w-[52px] shrink-0 rounded-[12px] bg-[var(--brand-soft)] text-[var(--brand)] text-center py-1.5">
        <div className="text-[11px] font-bold uppercase">{d.toLocaleDateString(undefined, { month: 'short' })}</div>
        <div className="text-xl font-bold leading-none ewc-num">{d.getDate()}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-semibold">{e.title}</div>
        <div className="text-xs ewc-muted flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5">
          <span>{formatDate(e.startsOn)}{e.endsOn !== e.startsOn ? ` to ${formatDate(e.endsOn)}` : ''}{e.startTime ? `, ${e.startTime}` : ''}</span>
          {e.location && <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{e.location}</span>}
        </div>
        {e.description && <p className="text-sm mt-1 whitespace-pre-line">{e.description}</p>}
      </div>
      {actions}
    </li>
  );
}
export function EventsPage({ canManage }: { canManage: boolean }) {
  const { data, loading, error, reload } = useLoad(() => portalApi<any>('/events'), []);
  const [editing, setEditing] = useState<any | null>(null);
  const remove = async (e: any) => { if (!window.confirm(`Delete "${e.title}"? This cannot be undone.`)) return; await portalApi(`/events/${e.id}`, { method: 'DELETE' }); reload(); };
  const section = (title: string, items: any[], empty: string) => (
    <Card className="mb-4">
      <h2 className="ewc-h2 mb-1">{title}</h2>
      {!items.length ? <p className="text-sm ewc-muted py-3">{empty}</p> : (
        <ul className="divide-y divide-[var(--line-soft)]">
          {items.map((e) => <EventRow key={e.id} e={e} actions={canManage ? (
            <div className="flex items-center gap-1 shrink-0">
              <div className="hidden md:flex flex-wrap gap-1 justify-end max-w-[220px]">{e.audience.map((a: string) => <Badge key={a} tone="info">{AUDIENCE_LABEL[a] || a}</Badge>)}</div>
              <Button variant="ghost" size="sm" onClick={() => setEditing(e)} aria-label={`Edit ${e.title}`}><Pencil className="w-4 h-4" /></Button>
              <Button variant="ghost" size="sm" onClick={() => remove(e)} aria-label={`Delete ${e.title}`}><Trash2 className="w-4 h-4 text-[var(--danger)]" /></Button>
            </div>) : undefined} />)}
        </ul>
      )}
    </Card>
  );
  return (
    <div>
      <PageTitle title="Events" text={canManage ? 'School calendar events. Each event is shown only to the groups you choose.' : 'Upcoming school events for you.'}
        action={canManage ? <Button onClick={() => setEditing({})}><Plus className="w-4 h-4" /> New event</Button> : undefined} />
      {loading ? <Card><Loading /></Card> : error ? <Card><ErrorState message={error} onRetry={reload} /></Card> : (
        <>{section('Upcoming', data.upcoming, 'No upcoming events.')}{section('Past', data.past, 'No past events.')}</>
      )}
      {editing && <EventForm ev={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </div>
  );
}
function EventForm({ ev, onClose, onSaved }: { ev: any; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ title: ev.title || '', description: ev.description || '', location: ev.location || '', startsOn: ev.startsOn || '', endsOn: ev.endsOn || '', startTime: ev.startTime || '' });
  const [audience, setAudience] = useState<string[]>(ev.audience || ['teacher', 'staff', 'student']);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = async () => {
    setBusy(true); setError('');
    try {
      const body = { ...f, audience };
      if (ev.id) await portalApi(`/events/${ev.id}`, { method: 'PATCH', body }); else await portalApi('/events', { body });
      onSaved();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={ev.id ? 'Edit event' : 'New event'} onClose={onClose} wide footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>{ev.id ? 'Save changes' : 'Create event'}</Button></>}>
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="sm:col-span-3"><Field label="Title" required><input className="ewc-input" value={f.title} maxLength={160} onChange={set('title')} /></Field></div>
        <Field label="Start date" required><input type="date" className="ewc-input" value={f.startsOn} onChange={set('startsOn')} /></Field>
        <Field label="End date" hint="Leave empty for a one-day event."><input type="date" className="ewc-input" value={f.endsOn} onChange={set('endsOn')} /></Field>
        <Field label="Start time"><input type="time" className="ewc-input" value={f.startTime} onChange={set('startTime')} /></Field>
        <div className="sm:col-span-3"><Field label="Location"><input className="ewc-input" value={f.location} maxLength={160} onChange={set('location')} /></Field></div>
        <div className="sm:col-span-3"><Field label="Details"><textarea className="ewc-input" rows={3} value={f.description} onChange={set('description')} /></Field></div>
        <div className="sm:col-span-3">
          <Field label="Who is it for?" required>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {Object.entries(AUDIENCE_LABEL).map(([k, label]) => (
                <label key={k} className="flex items-center gap-2 text-sm font-semibold min-h-[32px]"><input type="checkbox" className="w-4 h-4 accent-[var(--brand)]" checked={audience.includes(k)} onChange={(e) => setAudience((p) => e.target.checked ? [...p, k] : p.filter((x) => x !== k))} />{label}</label>
              ))}
            </div>
          </Field>
        </div>
        <div className="sm:col-span-3"><FormError message={error} /></div>
      </div>
    </Modal>
  );
}

// =============================================================== Governance documents
const DOC_LABEL: Record<string, string> = { constitution: 'Constitution', policy: 'Policy', minutes: 'Minutes', financial: 'Financial report', report: 'Report', other: 'Other' };
export function DocumentsPage({ canManage }: { canManage: boolean }) {
  const { data, loading, error, status, reload } = useLoad(() => portalApi<any>('/documents'), []);
  const [adding, setAdding] = useState(false);
  const remove = async (d: any) => { if (!window.confirm(`Delete "${d.title}"? This cannot be undone.`)) return; await portalApi(`/documents/${d.id}`, { method: 'DELETE' }); reload(); };
  return (
    <div>
      <PageTitle title="Governance Documents" text={canManage ? 'Constitution, policies, minutes and reports for the school board. Only administrators and committee members can open them.' : 'Documents shared with the committee by the school.'}
        action={canManage ? <Button onClick={() => setAdding(true)}><Plus className="w-4 h-4" /> Upload document</Button> : undefined} />
      <Card>
        {loading ? <Loading /> : error ? <ErrorState message={error} forbidden={status === 403} onRetry={reload} /> : !data.documents.length ? (
          <EmptyState icon={<ShieldCheck className="w-5 h-5" />} title="No documents yet" text={canManage ? 'Upload the first document for the committee.' : 'The school has not shared any documents yet.'} />
        ) : (
          <div className="ewc-table-wrap">
            <table className="ewc-table">
              <thead><tr><th>Document</th><th>Type</th><th>Added</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {data.documents.map((d: any) => (
                  <tr key={d.id}>
                    <td><div className="font-semibold flex items-center gap-2"><FileText className="w-4 h-4 text-[var(--brand)] shrink-0" />{d.title}</div>{d.description && <div className="text-xs ewc-muted max-w-[420px]">{d.description}</div>}</td>
                    <td><Badge tone="info">{DOC_LABEL[d.category] || d.category}</Badge></td>
                    <td className="ewc-num">{formatDate(d.createdAt)}</td>
                    <td><div className="flex justify-end items-center gap-1">
                      <a className="ewc-btn ewc-btn-outline ewc-btn-sm" href={`/api/portal/documents/${d.id}/file`} aria-label={`Download ${d.title}`}><Download className="w-4 h-4" /> Download</a>
                      {canManage && <Button variant="ghost" size="sm" onClick={() => remove(d)} aria-label={`Delete ${d.title}`}><Trash2 className="w-4 h-4 text-[var(--danger)]" /></Button>}
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {adding && <DocumentForm onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
    </div>
  );
}
function DocumentForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('policy');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    setBusy(true); setError('');
    try { await portalApi('/documents', { body: { title, category, description, file: await filePayload(file) } }); onSaved(); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="Upload document" onClose={onClose} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Upload</Button></>}>
      <div className="space-y-4">
        <Field label="Title" required><input className="ewc-input" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Type"><select className="ewc-input" value={category} onChange={(e) => setCategory(e.target.value)}>{Object.entries(DOC_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Description"><textarea className="ewc-input" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <FilePicker file={file} onPick={setFile} required />
        <FormError message={error} />
      </div>
    </Modal>
  );
}

// =============================================================== Marks approval
const MARK_STATUS: Record<string, { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }> = {
  draft: { label: 'Draft', tone: 'neutral' }, submitted: { label: 'Waiting for approval', tone: 'warning' }, returned: { label: 'Returned for correction', tone: 'danger' },
  approved: { label: 'Approved', tone: 'info' }, published: { label: 'Published', tone: 'success' },
};
export function MarksApprovalPage({ isAdmin }: { isAdmin: boolean }) {
  const { data, loading, error, status, reload } = useLoad(() => portalApi<{ batches: any[] }>('/marks/batches'), []);
  const [busyKey, setBusyKey] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [returning, setReturning] = useState<any | null>(null);
  const act = async (b: any, action: string, note = '') => {
    setBusyKey(`${b.examId}|${b.classId}|${b.subjectId}|${action}`); setMessage(null);
    try { await portalApi('/marks/batches', { body: { examId: b.examId, classId: b.classId, subjectId: b.subjectId, action, note } }); setMessage({ ok: true, text: `${b.className} ${b.subject}: ${action === 'submit' ? 'submitted for approval' : action === 'return' ? 'returned to the teacher' : `${action}${action.endsWith('e') ? 'd' : 'ed'}`}.` }); reload(); }
    catch (e: any) { setMessage({ ok: false, text: e.message }); } finally { setBusyKey(''); }
  };
  const btn = (b: any, action: string, label: string, icon: React.ReactNode, variant: 'primary' | 'outline' = 'primary') =>
    <Button size="sm" pill variant={variant} loading={busyKey === `${b.examId}|${b.classId}|${b.subjectId}|${action}`} onClick={() => action === 'return' ? setReturning(b) : act(b, action)}>{icon} {label}</Button>;
  return (
    <div>
      <PageTitle title="Marks Approval" text={isAdmin
        ? 'Review marks submitted by teachers. Students see marks only after you publish them.'
        : 'Enter marks under Examination, then submit them here. Submitted marks are locked until an administrator returns them.'} />
      {message && <div role="status" className={`mb-4 rounded-[12px] px-4 py-3 text-sm font-semibold ${message.ok ? 'bg-[var(--success-bg)] text-[var(--success)]' : 'bg-[var(--danger-bg)] text-[var(--danger)]'}`}>{message.text}</div>}
      <Card>
        {loading ? <Loading /> : error ? <ErrorState message={error} forbidden={status === 403} onRetry={reload} /> : !data?.batches.length ? (
          <EmptyState icon={<CheckCircle2 className="w-5 h-5" />} title="No marks entered yet" text={isAdmin ? 'Marks appear here once they are entered under Examination.' : 'Marks you enter for your assigned subjects appear here.'} />
        ) : (
          <div className="ewc-table-wrap">
            <table className="ewc-table">
              <thead><tr><th>Exam</th><th>Class</th><th>Subject</th><th>Entries</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {data.batches.map((b) => {
                  const st = MARK_STATUS[b.status] || MARK_STATUS.draft;
                  return (
                    <tr key={`${b.examId}|${b.classId}|${b.subjectId}`}>
                      <td className="font-semibold">{b.exam}</td>
                      <td>{b.className}</td>
                      <td><SubjectPill name={b.subject} /></td>
                      <td className="ewc-num">{b.entries}</td>
                      <td><Badge tone={st.tone}>{st.label}</Badge>
                        {b.submittedBy && <div className="text-xs ewc-muted mt-1">Submitted by {b.submittedBy}{b.submittedAt ? `, ${formatDate(b.submittedAt)}` : ''}</div>}
                        {b.note && <div className="text-xs mt-1 text-[var(--danger)] max-w-[260px]">Note: {b.note}</div>}</td>
                      <td><div className="flex flex-wrap justify-end gap-1.5">
                        {!isAdmin && ['draft', 'returned'].includes(b.status) && btn(b, 'submit', 'Submit for approval', <Send className="w-3.5 h-3.5" />)}
                        {isAdmin && ['submitted', 'draft', 'returned'].includes(b.status) && btn(b, 'approve', 'Approve', <CheckCircle2 className="w-3.5 h-3.5" />)}
                        {isAdmin && ['submitted', 'approved'].includes(b.status) && btn(b, 'return', 'Return', <Undo2 className="w-3.5 h-3.5" />, 'outline')}
                        {isAdmin && b.status === 'approved' && btn(b, 'publish', 'Publish', <Globe className="w-3.5 h-3.5" />)}
                        {isAdmin && b.status === 'published' && btn(b, 'unpublish', 'Unpublish', <Undo2 className="w-3.5 h-3.5" />, 'outline')}
                        {!isAdmin && !['draft', 'returned'].includes(b.status) && <span className="text-xs ewc-muted">Locked</span>}
                      </div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {returning && <ReturnModal batch={returning} onClose={() => setReturning(null)} onSend={async (note) => { const b = returning; setReturning(null); await act(b, 'return', note); }} />}
    </div>
  );
}
function ReturnModal({ batch, onClose, onSend }: { batch: any; onClose: () => void; onSend: (note: string) => void }) {
  const [note, setNote] = useState('');
  return (
    <Modal title={`Return ${batch.className} ${batch.subject}`} onClose={onClose} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={!note.trim()} onClick={() => onSend(note.trim())}>Return to teacher</Button></>}>
      <Field label="What needs to be corrected?" required><textarea className="ewc-input" rows={3} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></Field>
    </Modal>
  );
}

// =============================================================== Audit trail
const TRAIL_LABEL: Record<string, string> = {
  'attendance.record': 'Attendance recorded', 'attendance.change': 'Attendance changed', 'attendance.delete': 'Attendance removed',
  'marks.record': 'Mark entered', 'marks.change': 'Mark changed', 'marks.delete': 'Mark removed',
  'marks.submit': 'Marks submitted', 'marks.approve': 'Marks approved', 'marks.return': 'Marks returned', 'marks.publish': 'Marks published', 'marks.unpublish': 'Marks unpublished',
  'access.denied_write': 'Refused change',
};
function trailText(e: any): string {
  const d = e.details || {};
  if (e.action.startsWith('attendance.')) return `${d.studentName || d.studentId || ''} on ${formatDate(d.date)}: ${d.previous ? `${d.previous.status} → ` : ''}${d.status || ''}`;
  if (/^marks\.(record|change|delete)$/.test(e.action)) return `${d.studentName || d.studentId || ''}, ${d.subjectName || d.subjectId || ''}: ${d.previous ? `${d.previous.total ?? '—'} → ` : ''}${d.total ?? '—'}`;
  if (e.action.startsWith('marks.')) return `${d.className || ''} ${d.subject || ''} (${d.exam || ''}), ${d.entries ?? 0} entries${d.note ? `. Note: ${d.note}` : ''}`;
  if (e.action === 'access.denied_write') return `${d.count} change(s) refused${d.sample?.[0] ? `: ${d.sample[0].tbl}, ${d.sample[0].reason}` : ''}`;
  return Object.entries(d).filter(([, v]) => v !== undefined && typeof v !== 'object').map(([k, v]) => `${k}: ${v}`).join(', ');
}
export function AuditTrailPage() {
  const [type, setType] = useState('attendance');
  const { data, loading, error, status, reload } = useLoad(() => portalApi<{ events: any[] }>(`/audit?type=${type}`), [type]);
  return (
    <div>
      <PageTitle title="Audit Trail" text="Who recorded or changed attendance and marks, and what was refused. Entries cannot be edited." />
      <Card>
        <div className="mb-4 max-w-[260px]"><Field label="Show"><select className="ewc-input" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="attendance">Attendance</option><option value="marks">Marks</option><option value="access">Refused changes</option><option value="account">Portal accounts</option><option value="staff">Staff roles and passwords</option><option value="approval">Approval requests</option><option value="">Everything</option>
        </select></Field></div>
        {loading ? <Loading /> : error ? <ErrorState message={error} forbidden={status === 403} onRetry={reload} /> : !data?.events.length ? (
          <EmptyState icon={<History className="w-5 h-5" />} title="Nothing recorded yet" text="Entries appear as soon as records are saved." />
        ) : (
          <div className="ewc-table-wrap">
            <table className="ewc-table">
              <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th></tr></thead>
              <tbody>{data.events.map((e, i) => (
                <tr key={i}><td className="ewc-num whitespace-nowrap">{new Date(e.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                  <td><span className="font-semibold">{e.actor}</span> <span className="text-xs ewc-muted">{e.role}</span></td>
                  <td>{TRAIL_LABEL[e.action] || e.action}</td><td className="text-sm">{trailText(e)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}


// =============================================================== Committee approval requests
const APPROVAL_STATUS: Record<string, { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }> = {
  pending: { label: 'Waiting for decisions', tone: 'warning' }, approved: { label: 'Approved', tone: 'success' }, rejected: { label: 'Rejected', tone: 'danger' }, withdrawn: { label: 'Withdrawn', tone: 'neutral' },
};
const CATEGORY_LABEL: Record<string, string> = { budget: 'Budget', expenditure: 'Expenditure', policy: 'Policy', staffing: 'Staffing', project: 'Project', other: 'Other' };
export function ApprovalsPage({ canManage, currency }: { canManage: boolean; currency?: { symbol: string; decimals: number; locale?: string } }) {
  const { data, loading, error, status, reload } = useLoad(() => portalApi<any>('/approvals'), []);
  const [creating, setCreating] = useState(false);
  const [viewing, setViewing] = useState<any | null>(null);
  return (
    <div>
      <PageTitle title="Approval Requests" text={canManage ? 'Ask named committee members to approve a budget, expenditure, policy or project. A request is approved when more than half of them approve.' : 'Requests the school has asked you to decide.'}
        action={canManage ? <Button onClick={() => setCreating(true)}><Plus className="w-4 h-4" /> New request</Button> : undefined} />
      <Card>
        {loading ? <Loading /> : error ? <ErrorState message={error} forbidden={status === 403} onRetry={reload} /> : !data.approvals.length ? (
          <EmptyState icon={<CheckCircle2 className="w-5 h-5" />} title="No approval requests" text={canManage ? 'Create a request and choose who must decide.' : 'Nothing is waiting for your decision.'} />
        ) : (
          <div className="ewc-table-wrap">
            <table className="ewc-table">
              <thead><tr><th>Request</th><th>Type</th><th>Votes</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
              <tbody>{data.approvals.map((a: any) => {
                const st = APPROVAL_STATUS[a.status] || APPROVAL_STATUS.pending;
                return (
                  <tr key={a.id}>
                    <td><div className="font-semibold">{a.title}</div><div className="text-xs ewc-muted">{formatDate(a.createdAt)}{a.amountMinor !== null && currency ? ` · ${formatMoney(a.amountMinor, currency)}` : ''}</div></td>
                    <td>{CATEGORY_LABEL[a.category] || a.category}</td>
                    <td className="ewc-num">{a.approvals} approve, {a.rejections} reject <span className="ewc-muted">of {a.approvers.length} (needs {a.needed})</span></td>
                    <td><Badge tone={st.tone}>{st.label}</Badge>{a.myDecision && <div className="text-xs ewc-muted mt-1">You chose to {a.myDecision}</div>}</td>
                    <td><div className="flex justify-end"><Button size="sm" pill variant={a.canDecide ? 'primary' : 'outline'} onClick={() => setViewing(a)}>{a.canDecide ? 'Decide' : 'Open'}</Button></div></td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        )}
      </Card>
      {creating && <ApprovalForm members={data?.members || []} categories={data?.categories || []} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); reload(); }} />}
      {viewing && <ApprovalModal a={viewing} canManage={canManage} currency={currency} onClose={() => setViewing(null)} onChanged={() => { setViewing(null); reload(); }} />}
    </div>
  );
}
function ApprovalForm({ members, categories, onClose, onSaved }: { members: any[]; categories: string[]; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('expenditure');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [approvers, setApprovers] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    setBusy(true); setError('');
    try { await portalApi('/approvals', { body: { title, category, description, amount, approvers } }); onSaved(); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="New approval request" onClose={onClose} wide footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Send for approval</Button></>}>
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2"><Field label="Title" required><input className="ewc-input" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} /></Field></div>
        <Field label="Type"><select className="ewc-input" value={category} onChange={(e) => setCategory(e.target.value)}>{categories.map((k) => <option key={k} value={k}>{CATEGORY_LABEL[k] || k}</option>)}</select></Field>
        <Field label="Amount" hint="Optional. Shown only to members allowed to see finance."><input className="ewc-input ewc-num" type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <div className="sm:col-span-2"><Field label="Details"><textarea className="ewc-input" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} /></Field></div>
        <div className="sm:col-span-2">
          <Field label="Approvers" required hint="Only these members can see and decide the request.">
            {members.length === 0 ? <p className="text-sm ewc-muted">There are no committee members yet. Create a committee account or give a staff login the Committee role under Portal Accounts.</p> : (
              <div className="grid sm:grid-cols-2 gap-x-5 gap-y-2">
                {members.map((m) => <label key={m.username} className="flex items-center gap-2 text-sm font-semibold min-h-[32px]"><input type="checkbox" className="w-4 h-4 accent-[var(--brand)]" checked={approvers.includes(m.username)} onChange={(e) => setApprovers((p) => e.target.checked ? [...p, m.username] : p.filter((x) => x !== m.username))} />{m.name} <span className="font-normal ewc-muted">{m.title}</span></label>)}
              </div>
            )}
          </Field>
        </div>
        <div className="sm:col-span-2"><FormError message={error} /></div>
      </div>
    </Modal>
  );
}
function ApprovalModal({ a, canManage, currency, onClose, onChanged }: { a: any; canManage: boolean; currency?: any; onClose: () => void; onChanged: () => void }) {
  const hist = useLoad(() => portalApi<{ history: any[] }>(`/approvals/${a.id}/history`), [a.id]);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const send = async (path: string, body: any, key: string) => {
    setBusy(key); setError('');
    try { await portalApi(`/approvals/${a.id}/${path}`, { body }); onChanged(); } catch (e: any) { setError(e.message); } finally { setBusy(''); }
  };
  const st = APPROVAL_STATUS[a.status] || APPROVAL_STATUS.pending;
  return (
    <Modal title={a.title} onClose={onClose} wide footer={
      a.canDecide ? <><Button variant="danger" loading={busy === 'reject'} onClick={() => send('decide', { decision: 'reject', comment }, 'reject')}>Reject</Button><Button loading={busy === 'approve'} onClick={() => send('decide', { decision: 'approve', comment }, 'approve')}>Approve</Button></>
        : canManage && a.status === 'pending' ? <><Button variant="outline" onClick={onClose}>Close</Button><Button variant="danger" loading={busy === 'withdraw'} onClick={() => send('withdraw', {}, 'withdraw')}>Withdraw request</Button></>
        : <Button variant="outline" onClick={onClose}>Close</Button>}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2"><Badge tone={st.tone}>{st.label}</Badge><Badge tone="info">{CATEGORY_LABEL[a.category] || a.category}</Badge>{a.amountMinor !== null && currency && <span className="text-sm font-bold ewc-num">{formatMoney(a.amountMinor, currency)}</span>}</div>
        {a.description && <p className="text-sm whitespace-pre-line">{a.description}</p>}
        <div>
          <h3 className="ewc-label">Approvers and decisions</h3>
          <ul className="text-sm space-y-1.5">{a.approvers.map((p: any) => { const d = a.decisions.find((x: any) => x.by === p.username); return (
            <li key={p.username} className="flex flex-wrap items-center gap-2"><span className="font-semibold">{p.name}</span>{d ? <Badge tone={d.decision === 'approve' ? 'success' : 'danger'}>{d.decision === 'approve' ? 'Approved' : 'Rejected'}</Badge> : <Badge tone="neutral">No decision yet</Badge>}{d?.comment && <span className="ewc-muted">“{d.comment}”</span>}</li>); })}</ul>
        </div>
        <div>
          <h3 className="ewc-label">History</h3>
          {hist.loading ? <Loading /> : <ul className="text-xs ewc-muted space-y-1">{(hist.data?.history || []).map((h, i) => <li key={i}>{new Date(h.at).toLocaleString()} · {h.actor} · {h.action}{h.comment ? `: ${h.comment}` : ''}</li>)}</ul>}
        </div>
        {a.canDecide && <Field label="Comment" hint="Required when rejecting."><textarea className="ewc-input" rows={2} value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} /></Field>}
        <FormError message={error} />
      </div>
    </Modal>
  );
}


// =============================================================== Integrations (email, SMS, online payments)
async function integrationsApi<T = any>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api/integrations${path}`, { method: init.method || (init.body !== undefined ? 'POST' : 'GET'), credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'EWebCityEduApp' }, body: init.body !== undefined ? JSON.stringify(init.body) : undefined });
  let data: any = null; try { data = await res.json(); } catch { /* no body */ }
  if (!res.ok) throw new Error(data?.message || `Request failed (${res.status})`);
  return data as T;
}
const CHANNEL_TITLE: Record<string, string> = { email: 'Email', sms: 'SMS', payments: 'Online payments' };
export function IntegrationsPage() {
  const { data, loading, error, status, reload } = useLoad(() => integrationsApi<any>('/settings'), []);
  return (
    <div>
      <PageTitle title="Integrations" text="Connect outside services. A service that is not set up stays switched off everywhere in the app; nothing is ever reported as sent or paid without the provider confirming it." />
      {loading ? <Card><Loading /></Card> : error ? <Card><ErrorState message={error} forbidden={status === 403} onRetry={reload} /></Card> : (
        <div className="space-y-4">
          {!data.encryptionReady && <Card><p className="text-sm font-semibold text-[var(--warning)]">Setup required on the server: add EWEBCITY_SECRET_KEY (32 or more random characters) to .env and restart. Passwords and keys cannot be stored until then.</p></Card>}
          {data.channels.map((ch: any) => ch.channel === 'email'
            ? <EmailCard key="email" ch={ch} canSave={data.encryptionReady} onChanged={reload} />
            : <Card key={ch.channel}><div className="flex flex-wrap items-center gap-2 mb-1"><h2 className="ewc-h2">{CHANNEL_TITLE[ch.channel]}</h2><Badge tone="neutral">Not set up</Badge></div>
                <p className="text-sm ewc-muted">{ch.connectorsAvailable.length ? ch.reason : `No provider connector is installed for ${CHANNEL_TITLE[ch.channel].toLowerCase()}. It stays unavailable in the app until a provider is chosen and its connector is added.`}</p></Card>)}
          <Card>
            <h2 className="ewc-h2 mb-3">Message log</h2>
            {!data.messages.length ? <p className="text-sm ewc-muted">No messages have been sent yet.</p> : (
              <div className="ewc-table-wrap"><table className="ewc-table"><thead><tr><th>When</th><th>Channel</th><th>To</th><th>Purpose</th><th>Result</th></tr></thead>
                <tbody>{data.messages.map((m: any, i: number) => <tr key={i}><td className="ewc-num whitespace-nowrap">{new Date(m.created_at).toLocaleString()}</td><td>{CHANNEL_TITLE[m.channel] || m.channel}</td><td>{m.to_addr}</td><td>{String(m.purpose).replace(/_/g, ' ')}</td>
                  <td>{m.status === 'sent' ? <Badge tone="success">Accepted by provider</Badge> : m.status === 'failed' ? <><Badge tone="danger">Failed</Badge><div className="text-xs ewc-muted mt-1 max-w-[280px]">{m.error}</div></> : <Badge tone="warning">Queued</Badge>}</td></tr>)}</tbody></table></div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
function EmailCard({ ch, canSave, onChanged }: { ch: any; canSave: boolean; onChanged: () => void; key?: React.Key }) {
  const [v, setV] = useState<Record<string, string>>({ host: '', port: '587', secure: 'false', username: '', fromAddress: '', fromName: '', ...ch.values });
  const [password, setPassword] = useState('');
  const [enabled, setEnabled] = useState(ch.source === 'school' ? ch.enabled : true);
  const [testTo, setTestTo] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((p) => ({ ...p, [k]: e.target.value }));
  const run = async (key: string, fn: () => Promise<any>, okText?: string) => {
    setBusy(key); setMsg(null);
    try { const r = await fn(); setMsg({ ok: true, text: okText || r?.message || 'Done.' }); if (key !== 'test') { setPassword(''); onChanged(); } }
    catch (e: any) { setMsg({ ok: false, text: e.message }); } finally { setBusy(''); }
  };
  const hasSaved = ch.source === 'school';
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2 mb-1"><h2 className="ewc-h2">Email (SMTP)</h2>
        {ch.ready ? <Badge tone={ch.verifiedAt ? 'success' : 'warning'}>{ch.verifiedAt ? 'Working: test accepted' : 'Saved, not tested yet'}</Badge> : <Badge tone="neutral">Not set up</Badge>}
        {ch.source === 'platform' && <Badge tone="info">Using the platform mail server</Badge>}</div>
      <p className="text-sm ewc-muted mb-4">Works with any email service that offers SMTP. Used for password reset links and test messages.</p>
      <div className="grid sm:grid-cols-3 gap-4">
        <Field label="SMTP server" required><input className="ewc-input" value={v.host} onChange={set('host')} placeholder="smtp.example.com" /></Field>
        <Field label="Port" required><input className="ewc-input ewc-num" value={v.port} onChange={set('port')} inputMode="numeric" /></Field>
        <Field label="Encryption"><select className="ewc-input" value={v.secure} onChange={set('secure')}><option value="false">STARTTLS (port 587)</option><option value="true">TLS (port 465)</option></select></Field>
        <Field label="Username"><input className="ewc-input" value={v.username} onChange={set('username')} autoComplete="off" /></Field>
        <Field label="Password" hint={ch.secretsSaved?.includes('password') ? 'A password is saved. Leave empty to keep it.' : undefined}><input className="ewc-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></Field>
        <Field label="From address" required><input className="ewc-input" type="email" value={v.fromAddress} onChange={set('fromAddress')} placeholder="no-reply@school.org" /></Field>
        <Field label="From name"><input className="ewc-input" value={v.fromName} onChange={set('fromName')} /></Field>
        <label className="flex items-center gap-2 text-sm font-semibold self-end h-[42px]"><input type="checkbox" className="w-4 h-4 accent-[var(--brand)]" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Switched on</label>
      </div>
      <div className="flex flex-wrap items-end gap-2 mt-4">
        <Button loading={busy === 'save'} disabled={!canSave} onClick={() => run('save', () => integrationsApi('/settings/email', { method: 'PUT', body: { values: v, secrets: { password }, enabled } }), 'Email settings saved. Send a test message to confirm they work.')}>Save email settings</Button>
        {hasSaved && <Button variant="outline" loading={busy === 'remove'} onClick={() => { if (window.confirm('Remove the email settings? Password reset by email stops working.')) void run('remove', () => integrationsApi('/settings/email', { method: 'DELETE' }), 'Email settings removed.'); }}>Remove</Button>}
        <div className="flex items-end gap-2 sm:ml-auto"><div className="w-[240px]"><Field label="Send a test to"><input className="ewc-input" type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="you@example.com" /></Field></div>
          <Button variant="secondary" loading={busy === 'test'} disabled={!ch.ready} onClick={() => run('test', () => integrationsApi('/test/email', { body: { to: testTo } }))}>Send test</Button></div>
      </div>
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`mt-3 rounded-[10px] px-3.5 py-2.5 text-sm font-semibold ${msg.ok ? 'bg-[var(--success-bg)] text-[var(--success)]' : 'bg-[var(--danger-bg)] text-[var(--danger)]'}`}>{msg.text}</p>}
    </Card>
  );
}
