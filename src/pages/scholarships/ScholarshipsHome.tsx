import React, { useMemo, useState } from 'react';
import { Award, Download, Edit3, Plus, Printer, Search, Trash2, X } from 'lucide-react';
import { ModulePageHeader } from '../../components/common/ModulePageHeader';
import { useAppStore } from '../../store/useAppStore';
import { BursaryKind, OtherScholarshipRecord } from '../../types';
import { formatCurrency, getActiveCountryProfile } from '../../constants/countryProfiles';
import { toast } from '../../utils/toast';
import { generateId } from '../../utils/generateId';

const KIND_LABELS: Record<BursaryKind, string> = {
  bursary: 'Bursary',
  scholarship: 'Scholarship',
  fee_waiver: 'Fee waiver',
  sibling_discount: 'Sibling discount',
  staff_child: 'Staff child discount',
  sponsorship: 'Sponsorship',
};

const PROVIDERS: OtherScholarshipRecord['provider'][] = ['Institution', 'Government', 'Church / Mission', 'NGO', 'Company', 'Private sponsor'];
const FREQUENCIES: NonNullable<OtherScholarshipRecord['frequency']>[] = ['Termly', 'Yearly', 'Monthly', 'OneTime'];
const FREQUENCY_LABEL: Record<string, string> = { Termly: 'Per term', Yearly: 'Per year', Monthly: 'Per month', Quarterly: 'Per quarter', OneTime: 'One-off' };
const STATUSES: OtherScholarshipRecord['status'][] = ['Active', 'Completed', 'Suspended'];

const yearlyMultiplier = (f?: string) => (f === 'Monthly' ? 10 : f === 'Termly' ? 3 : f === 'Quarterly' ? 4 : 1);

type Draft = Omit<OtherScholarshipRecord, 'id'> & { id?: string };

const emptyDraft = (year: string): Draft => ({
  studentId: '',
  title: '',
  kind: 'bursary',
  provider: 'Institution',
  sponsorName: '',
  amount: undefined,
  coveragePercent: undefined,
  frequency: 'Termly',
  year,
  term: '',
  status: 'Active',
  notes: '',
});

export default function ScholarshipsHome() {
  const { students, academicClasses, otherScholarships, addOtherScholarship, updateOtherScholarship, deleteOtherScholarship, institution } = useAppStore();
  const country = getActiveCountryProfile();
  const thisYear = String(new Date().getFullYear());

  const [query, setQuery] = useState('');
  const [yearFilter, setYearFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | OtherScholarshipRecord['status']>('Active');
  const [kindFilter, setKindFilter] = useState<'all' | BursaryKind>('all');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [studentSearch, setStudentSearch] = useState('');

  const studentById = useMemo(() => new Map((students || []).map((s) => [s.id, s])), [students]);
  const className = (classId?: string, fallback?: string) =>
    (academicClasses || []).find((c) => c.id === classId)?.name || fallback || '—';

  const records = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (otherScholarships || [])
      .filter((r) => yearFilter === 'all' || r.year === yearFilter)
      .filter((r) => statusFilter === 'all' || r.status === statusFilter)
      .filter((r) => kindFilter === 'all' || (r.kind || 'bursary') === kindFilter)
      .filter((r) => {
        if (!q) return true;
        const st = studentById.get(r.studentId);
        return [r.title, r.sponsorName, st?.name, st?.studentId].some((v) => String(v || '').toLowerCase().includes(q));
      })
      .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  }, [otherScholarships, yearFilter, statusFilter, kindFilter, query, studentById]);

  const years = useMemo(
    () => Array.from(new Set([thisYear, ...(otherScholarships || []).map((r) => r.year)])).filter(Boolean).sort().reverse(),
    [otherScholarships, thisYear]
  );

  const active = (otherScholarships || []).filter((r) => r.status === 'Active');
  const supportedStudents = new Set(active.map((r) => r.studentId)).size;
  const yearlyValue = active.reduce((sum, r) => sum + (r.amount || 0) * yearlyMultiplier(r.frequency), 0);

  const valueLabel = (r: OtherScholarshipRecord) => {
    if (r.coveragePercent && !r.amount) return `${r.coveragePercent}% of fees`;
    if (r.amount) return `${formatCurrency(r.amount)} ${FREQUENCY_LABEL[r.frequency || 'OneTime']?.toLowerCase() || ''}`.trim();
    return '—';
  };

  const studentOptions = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return (students || [])
      .filter((s) => !q || [s.name, s.studentId, s.class].some((v) => String(v || '').toLowerCase().includes(q)))
      .slice(0, 40);
  }, [students, studentSearch]);

  const saveDraft = () => {
    if (!draft) return;
    if (!draft.studentId) return toast.error('Choose a student.');
    if (!draft.title.trim()) return toast.error('Enter a name for the award, e.g. "Principal\u2019s bursary".');
    if (!draft.amount && !draft.coveragePercent) return toast.error('Enter an amount or the share of fees covered.');
    const now = new Date().toISOString();
    if (draft.id) {
      updateOtherScholarship(draft.id, { ...draft, title: draft.title.trim(), updatedAt: now });
      toast.success('Award updated.');
    } else {
      addOtherScholarship({ ...draft, id: generateId('bursary'), title: draft.title.trim(), createdAt: now, updatedAt: now } as OtherScholarshipRecord);
      toast.success('Award added.');
    }
    setDraft(null);
    setStudentSearch('');
  };

  const removeRecord = (r: OtherScholarshipRecord) => {
    const st = studentById.get(r.studentId);
    if (window.confirm(`Delete "${r.title}" for ${st?.name || 'this student'}?`)) {
      deleteOtherScholarship(r.id);
      toast.success('Award deleted.');
    }
  };

  const rowsForExport = () =>
    records.map((r) => {
      const st = studentById.get(r.studentId);
      return {
        Student: st?.name || '',
        'Student ID': st?.studentId || '',
        Class: className(st?.classId, st?.class),
        Award: r.title,
        Type: KIND_LABELS[r.kind || 'bursary'],
        Provider: r.provider,
        Sponsor: r.sponsorName || '',
        Amount: r.amount ?? '',
        'Fees covered (%)': r.coveragePercent ?? '',
        Frequency: FREQUENCY_LABEL[r.frequency || 'OneTime'] || '',
        Year: r.year,
        Term: r.term || '',
        Status: r.status,
        Notes: r.notes || '',
      };
    });

  const exportCsv = () => {
    const rows = rowsForExport();
    if (!rows.length) return toast.error('No awards to export.');
    const headers = Object.keys(rows[0]);
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => esc((r as Record<string, unknown>)[h])).join(','))].join('\n');
    const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bursaries-${yearFilter === 'all' ? 'all-years' : yearFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printRegister = () => {
    const rows = rowsForExport();
    if (!rows.length) return toast.error('No awards to print.');
    const win = window.open('', '_blank', 'width=1000,height=800');
    if (!win) return;
    const esc = (v: unknown) => String(v ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string));
    win.document.write(`<!doctype html><html><head><title>Bursaries & Scholarships</title>
      <style>body{font-family:Inter,Arial,sans-serif;margin:24px;color:#0f172a}h1{font-size:18px;margin:0}p{margin:2px 0;font-size:12px;color:#475569}
      table{width:100%;border-collapse:collapse;margin-top:14px;font-size:11px}th,td{border:1px solid #cbd5e1;padding:5px 6px;text-align:left}th{background:#f1f5f9}
      .sig{display:flex;justify-content:space-between;margin-top:48px;font-size:12px}.sig div{border-top:1px solid #334155;padding-top:4px;width:200px;text-align:center}</style></head><body>
      <h1>${esc(institution?.name || 'School')}</h1><p>${esc(institution?.address || '')}</p>
      <p><strong>Register of bursaries & scholarships</strong> — ${yearFilter === 'all' ? 'all years' : esc(yearFilter)} · printed ${new Date().toLocaleDateString()}</p>
      <table><thead><tr><th>#</th><th>Student</th><th>ID</th><th>Class</th><th>Award</th><th>Type</th><th>Provider / sponsor</th><th>Value</th><th>Status</th></tr></thead><tbody>
      ${records
        .map((r, i) => {
          const st = studentById.get(r.studentId);
          return `<tr><td>${i + 1}</td><td>${esc(st?.name)}</td><td>${esc(st?.studentId)}</td><td>${esc(className(st?.classId, st?.class))}</td><td>${esc(r.title)}</td><td>${esc(KIND_LABELS[r.kind || 'bursary'])}</td><td>${esc(r.sponsorName ? `${r.provider} — ${r.sponsorName}` : r.provider)}</td><td>${esc(valueLabel(r))}</td><td>${esc(r.status)}</td></tr>`;
        })
        .join('')}
      </tbody></table><div class="sig"><div>Bursar</div><div>${esc(institution?.headmasterTitle || 'Principal')}</div></div>
      <script>window.onload=()=>window.print()</script></body></html>`);
    win.document.close();
  };

  const input = 'w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm focus:outline-none focus:border-indigo-500';
  const label = 'block text-xs font-semibold text-slate-600 mb-1';
  const selectedStudent = draft?.studentId ? studentById.get(draft.studentId) : undefined;

  return (
    <div className="space-y-5">
      <ModulePageHeader
        icon={<Award className="w-5 h-5 text-amber-600" />}
        breadcrumbs={[{ label: 'Students', to: '/students' }, { label: 'Bursaries & Scholarships' }]}
        title="Bursaries & Scholarships"
        subtitle="Record bursaries, scholarships, fee waivers and sponsorships for your students."
        actions={
          <div className="flex items-center gap-2">
            <button type="button" onClick={exportCsv} className="ewc-btn ewc-btn-outline ewc-btn-sm">
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button type="button" onClick={printRegister} className="ewc-btn ewc-btn-outline ewc-btn-sm">
              <Printer className="w-3.5 h-3.5" /> Print register
            </button>
            <button type="button" onClick={() => setDraft(emptyDraft(thisYear))} className="ewc-btn ewc-btn-primary ewc-btn-sm">
              <Plus className="w-3.5 h-3.5" /> New award
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { label: 'Active awards', value: String(active.length) },
          { label: 'Students supported', value: String(supportedStudents) },
          { label: 'Estimated value per year', value: formatCurrency(yearlyValue) },
        ].map((card) => (
          <div key={card.label} className="ewc-card px-4 py-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{card.label}</span>
            <div className="text-xl font-black text-slate-900 mt-0.5">{card.value}</div>
          </div>
        ))}
      </div>

      <div className="ewc-card overflow-hidden">
        <div className="p-3 border-b border-slate-100 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search student, ID, award or sponsor..." className={`${input} pl-9`} />
          </div>
          <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className={`${input} sm:w-auto!`}>
            <option value="all">All years</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select value={kindFilter} onChange={(e) => setKindFilter(e.target.value as BursaryKind | 'all')} className={`${input} sm:w-auto!`}>
            <option value="all">All types</option>
            {(Object.keys(KIND_LABELS) as BursaryKind[]).map((k) => <option key={k} value={k}>{KIND_LABELS[k]}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as OtherScholarshipRecord['status'] | 'all')} className={`${input} sm:w-auto!`}>
            <option value="all">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        {records.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">
            <Award className="w-8 h-8 mx-auto text-slate-300 mb-2" />
            No awards match these filters. Use <strong>New award</strong> to record a bursary or scholarship.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="ewc-table w-full">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="text-left px-4 py-2">Student</th>
                  <th className="text-left px-4 py-2">Award</th>
                  <th className="text-left px-4 py-2">Provider / sponsor</th>
                  <th className="text-left px-4 py-2">Value</th>
                  <th className="text-left px-4 py-2">Year</th>
                  <th className="text-left px-4 py-2">Status</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((r) => {
                  const st = studentById.get(r.studentId);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-slate-800">{st?.name || 'Unknown student'}</div>
                        <div className="text-[11px] text-slate-500">{`${st?.studentId || ''} · ${className(st?.classId, st?.class)}`}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-800">{r.title}</div>
                        <div className="text-[11px] text-slate-500">{KIND_LABELS[r.kind || 'bursary']}</div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{r.sponsorName ? `${r.provider} — ${r.sponsorName}` : r.provider}</td>
                      <td className="px-4 py-2.5 text-slate-700">{valueLabel(r)}</td>
                      <td className="px-4 py-2.5 text-slate-700">{r.term ? `${r.year} · ${r.term}` : r.year}</td>
                      <td className="px-4 py-2.5">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${r.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : r.status === 'Suspended' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>{r.status}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button type="button" onClick={() => { setDraft({ ...r }); setStudentSearch(''); }} className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon" aria-label="Edit award">
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button type="button" onClick={() => removeRecord(r)} className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon" aria-label="Delete award">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {draft && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setDraft(null)}>
          <div className="ewc-modal w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">{draft.id ? 'Edit award' : 'New award'}</h2>
              <button type="button" onClick={() => setDraft(null)} className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className={label}>Student *</label>
                {selectedStudent ? (
                  <div className="flex items-center justify-between rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm">
                    <span><strong>{selectedStudent.name}</strong> <span className="text-slate-500">{`· ${selectedStudent.studentId} · ${className(selectedStudent.classId, selectedStudent.class)}`}</span></span>
                    <button type="button" onClick={() => setDraft({ ...draft, studentId: '' })} className="text-xs font-semibold text-indigo-700 hover:underline">Change</button>
                  </div>
                ) : (
                  <>
                    <input value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} placeholder="Type a name, student ID or class..." className={input} autoFocus />
                    <div className="mt-1 max-h-44 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
                      {studentOptions.length === 0 && <div className="px-3 py-2 text-xs text-slate-500">No students found.</div>}
                      {studentOptions.map((s) => (
                        <button key={s.id} type="button" onClick={() => setDraft({ ...draft, studentId: s.id })} className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50">
                          <strong>{s.name}</strong> <span className="text-slate-500">{`· ${s.studentId} · ${className(s.classId, s.class)}`}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <div className="sm:col-span-2">
                <label className={label}>Award name *</label>
                <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="e.g. Principal's merit bursary" className={input} />
              </div>
              <div>
                <label className={label}>Type</label>
                <select value={draft.kind || 'bursary'} onChange={(e) => setDraft({ ...draft, kind: e.target.value as BursaryKind })} className={input}>
                  {(Object.keys(KIND_LABELS) as BursaryKind[]).map((k) => <option key={k} value={k}>{KIND_LABELS[k]}</option>)}
                </select>
              </div>
              <div>
                <label className={label}>Provider</label>
                <select value={draft.provider} onChange={(e) => setDraft({ ...draft, provider: e.target.value as OtherScholarshipRecord['provider'] })} className={input}>
                  {PROVIDERS.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={label}>Sponsor name (optional)</label>
                <input value={draft.sponsorName || ''} onChange={(e) => setDraft({ ...draft, sponsorName: e.target.value })} placeholder="e.g. Catholic Education Secretariat" className={input} />
              </div>
              <div>
                <label className={label}>{`Amount (${country.currency.symbol})`}</label>
                <input type="number" min={0} value={draft.amount ?? ''} onChange={(e) => setDraft({ ...draft, amount: e.target.value === '' ? undefined : Number(e.target.value) })} className={input} />
              </div>
              <div>
                <label className={label}>…or share of fees covered (%)</label>
                <input type="number" min={0} max={100} value={draft.coveragePercent ?? ''} onChange={(e) => setDraft({ ...draft, coveragePercent: e.target.value === '' ? undefined : Math.min(100, Number(e.target.value)) })} className={input} />
              </div>
              <div>
                <label className={label}>Paid</label>
                <select value={draft.frequency || 'Termly'} onChange={(e) => setDraft({ ...draft, frequency: e.target.value as OtherScholarshipRecord['frequency'] })} className={input}>
                  {FREQUENCIES.map((f) => <option key={f} value={f}>{FREQUENCY_LABEL[f]}</option>)}
                </select>
              </div>
              <div>
                <label className={label}>Status</label>
                <select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as OtherScholarshipRecord['status'] })} className={input}>
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className={label}>Academic year</label>
                <input value={draft.year} onChange={(e) => setDraft({ ...draft, year: e.target.value })} className={input} />
              </div>
              <div>
                <label className={label}>Term (optional)</label>
                <select value={draft.term || ''} onChange={(e) => setDraft({ ...draft, term: e.target.value })} className={input}>
                  <option value="">Whole year</option>
                  {country.termNames.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={label}>Notes</label>
                <textarea value={draft.notes || ''} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} rows={3} className="ewc-input w-full" />
              </div>
            </div>
            <div className="px-5 py-4 border-t border-slate-100 flex justify-end gap-2">
              <button type="button" onClick={() => setDraft(null)} className="ewc-btn ewc-btn-outline">Cancel</button>
              <button type="button" onClick={saveDraft} className="ewc-btn ewc-btn-primary">Save award</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
