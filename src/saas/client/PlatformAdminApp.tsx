/**
 * eWebCity Edu — platform admin console (/platform).
 * For the SaaS owner: see every school, change plans and status, extend trials, record payments,
 * and reset a school owner's password.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, Users, PoundSterling, Clock, Search, LogOut, Loader2, X, KeyRound, Receipt, ExternalLink, RefreshCw } from 'lucide-react';
import { saasApi, schoolWorkspaceUrl } from './context';
import { PLANS, STATUS_LABELS, getPlan, TenantStatus } from '../plans';

interface TenantItem {
  id: string; slug: string; name: string; countryCode: string; plan: string; planName: string; maxStudents: number;
  status: TenantStatus; trialEndsAt: string | null; paidUntil: string | null; studentCount: number;
  ownerName: string | null; ownerEmail: string | null; ownerPhone: string | null; notes: string | null;
  createdAt: string; lastActiveAt: string | null; dataBytes: number;
  access: { canRead: boolean; canWrite: boolean; reason: string | null };
}

const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const toInputDate = (iso: string | null) => (iso ? new Date(iso).toISOString().slice(0, 10) : '');
const fmtBytes = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

const STATUS_STYLE: Record<string, string> = {
  trial: 'bg-amber-50 text-amber-700 border-amber-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  past_due: 'bg-orange-50 text-orange-700 border-orange-200',
  suspended: 'bg-rose-50 text-rose-700 border-rose-200',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function PlatformAdminApp() {
  const [state, setState] = useState<'checking' | 'login' | 'ready'>('checking');
  useEffect(() => {
    saasApi<any>('/me').then((r) => setState(r.kind === 'platform' ? 'ready' : 'login')).catch(() => setState('login'));
  }, []);
  if (state === 'checking') return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-emerald-600" /></div>;
  if (state === 'login') return <PlatformLogin onDone={() => setState('ready')} />;
  return <Console />;
}

function PlatformLogin({ onDone }: { onDone: () => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await saasApi('/platform/login', { body: { username, password } });
      onDone();
    } catch (err: any) {
      setError(err?.message || 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="min-h-screen bg-slate-950 flex items-start sm:items-center justify-center p-4 pt-16 sm:pt-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-2xl p-7 space-y-4 shadow-2xl">
        <div>
          <div className="text-xs font-bold uppercase tracking-wide text-emerald-700">eWebCity Edu</div>
          <h1 className="text-xl font-bold text-slate-900">Platform admin</h1>
        </div>
        <input className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
        <input className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        {error && <div className="text-xs text-rose-600">{error}</div>}
        <button disabled={busy} className="w-full h-11 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 disabled:opacity-60">Sign in</button>
      </form>
    </div>
  );
}

function Console() {
  const [overview, setOverview] = useState<any>(null);
  const [tenants, setTenants] = useState<TenantItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [editing, setEditing] = useState<TenantItem | null>(null);
  const [paying, setPaying] = useState<TenantItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [o, t] = await Promise.all([saasApi<any>('/platform/overview'), saasApi<{ tenants: TenantItem[] }>('/platform/tenants')]);
      setOverview(o);
      setTenants(t.tenants);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenants.filter((t) =>
      (statusFilter === 'all' || t.status === statusFilter) &&
      (!q || [t.name, t.slug, t.ownerName, t.ownerEmail, t.ownerPhone].some((v) => String(v || '').toLowerCase().includes(q)))
    );
  }, [tenants, search, statusFilter]);

  const resetOwner = async (t: TenantItem) => {
    if (!window.confirm(`Reset the owner password for ${t.name}? They will be signed out everywhere.`)) return;
    const r = await saasApi<any>(`/platform/tenants/${t.id}/reset-owner-password`, { body: {} });
    setNotice(`Temporary password for ${t.name} — username "${r.username}", password "${r.temporaryPassword}". Share it privately and ask them to change it after signing in.`);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-slate-950 text-white">
        <div className="max-w-7xl mx-auto px-5 h-14 flex items-center justify-between">
          <div className="font-bold">eWebCity Edu <span className="text-emerald-400 font-medium">· Platform</span></div>
          <div className="flex items-center gap-2">
            <button onClick={() => void load()} className="p-2 rounded-lg hover:bg-white/10" aria-label="Refresh"><RefreshCw className="w-4 h-4" /></button>
            <button
              onClick={async () => { await saasApi('/logout', { body: {} }).catch(() => {}); window.location.reload(); }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-white/10 text-sm"
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-5 py-6 space-y-6">
        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 flex items-start justify-between gap-3">
            <span>{notice}</span>
            <button onClick={() => setNotice(null)} aria-label="Dismiss"><X className="w-4 h-4" /></button>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Stat icon={<Building2 className="w-4 h-4" />} label="Schools" value={overview?.totalSchools ?? '—'} sub={overview ? `${overview.newThisMonth} new this month` : ''} />
          <Stat icon={<Users className="w-4 h-4" />} label="Students" value={overview?.students?.toLocaleString() ?? '—'} sub="across all schools" />
          <Stat icon={<PoundSterling className="w-4 h-4" />} label="Monthly revenue" value={overview ? `£${overview.mrrGbp.toLocaleString()}` : '—'} sub={overview ? `${overview.byStatus?.active || 0} paying schools` : ''} />
          <Stat icon={<Clock className="w-4 h-4" />} label="Trials" value={overview?.byStatus?.trial ?? 0} sub={overview ? `${overview.trialsEndingSoon} ending within 7 days` : ''} />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 flex flex-col sm:flex-row gap-3 sm:items-center justify-between border-b border-slate-100">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300 text-sm" placeholder="Search school, code, owner, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <select className="h-10 px-3 rounded-xl border border-slate-300 text-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All statuses</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 text-left">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">School</th>
                  <th className="px-4 py-2.5 font-semibold">Owner</th>
                  <th className="px-4 py-2.5 font-semibold">Plan</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold">Students</th>
                  <th className="px-4 py-2.5 font-semibold">Renews / trial ends</th>
                  <th className="px-4 py-2.5 font-semibold">Last active</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-400"><Loader2 className="w-5 h-5 animate-spin inline" /></td></tr>}
                {!loading && filtered.length === 0 && <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-400">No schools found.</td></tr>}
                {!loading && filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{t.name}</div>
                      <div className="text-xs text-slate-500">{t.slug} · {t.countryCode} · {fmtBytes(t.dataBytes)}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="text-slate-800">{t.ownerName || '—'}</div>
                      <div className="text-slate-500">{t.ownerEmail}</div>
                      <div className="text-slate-500">{t.ownerPhone}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">{t.planName}</td>
                    <td className="px-4 py-3">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_STYLE[t.status] || ''}`}>{STATUS_LABELS[t.status] || t.status}</span>
                      {!t.access.canWrite && t.access.canRead && <div className="text-[10px] text-rose-600 mt-1">Read-only</div>}
                    </td>
                    <td className="px-4 py-3 text-xs">{t.studentCount}{t.maxStudents ? ` / ${t.maxStudents}` : ''}</td>
                    <td className="px-4 py-3 text-xs">{t.status === 'trial' ? fmtDate(t.trialEndsAt) : fmtDate(t.paidUntil)}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{fmtDate(t.lastActiveAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-end">
                        <button onClick={() => setPaying(t)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600" title="Record payment"><Receipt className="w-4 h-4" /></button>
                        <button onClick={() => void resetOwner(t)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600" title="Reset owner password"><KeyRound className="w-4 h-4" /></button>
                        <a href={`${schoolWorkspaceUrl(t.slug)}#/site`} target="_blank" rel="noreferrer" className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600" title="Public website"><ExternalLink className="w-4 h-4" /></a>
                        <button onClick={() => setEditing(t)} className="ml-1 px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50">Manage</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {editing && <EditTenant tenant={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void load(); }} />}
      {paying && <RecordPayment tenant={paying} onClose={() => setPaying(null)} onSaved={() => { setPaying(null); void load(); }} />}
    </div>
  );
}

function Stat({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4">
      <div className="flex items-center gap-2 text-xs text-slate-500">{icon}{label}</div>
      <div className="text-2xl font-extrabold text-slate-900 mt-1">{value}</div>
      {sub && <div className="text-[11px] text-slate-400 mt-0.5">{sub}</div>}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-end sm:items-center justify-center p-2 sm:p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-bold text-slate-900">{title}</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100" aria-label="Close"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

const field = 'w-full h-10 px-3 rounded-xl border border-slate-300 text-sm';
const lbl = 'block text-xs font-semibold text-slate-600 mb-1';

function EditTenant({ tenant, onClose, onSaved }: { tenant: TenantItem; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(tenant.name);
  const [plan, setPlan] = useState(tenant.plan);
  const [status, setStatus] = useState<TenantStatus>(tenant.status);
  const [trialEndsAt, setTrialEndsAt] = useState(toInputDate(tenant.trialEndsAt));
  const [paidUntil, setPaidUntil] = useState(toInputDate(tenant.paidUntil));
  const [notes, setNotes] = useState(tenant.notes || '');
  const [events, setEvents] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    saasApi<any>(`/platform/tenants/${tenant.id}/events`).then((r) => setEvents(r.events || [])).catch(() => {});
  }, [tenant.id]);

  const save = async () => {
    if ((status === 'suspended' || status === 'cancelled') && status !== tenant.status) {
      if (!window.confirm(`${STATUS_LABELS[status]} ${tenant.name}? Everyone at the school will be signed out and blocked until you change it back.`)) return;
    }
    setBusy(true);
    setError('');
    try {
      await saasApi(`/platform/tenants/${tenant.id}`, { method: 'PATCH', body: { name, plan, status, trialEndsAt: trialEndsAt || null, paidUntil: paidUntil || null, notes } });
      onSaved();
    } catch (err: any) {
      setError(err?.message || 'Could not save.');
    } finally {
      setBusy(false);
    }
  };

  const extendTrial = (days: number) => {
    const base = trialEndsAt ? new Date(trialEndsAt) : new Date();
    const from = base < new Date() ? new Date() : base;
    from.setDate(from.getDate() + days);
    setTrialEndsAt(from.toISOString().slice(0, 10));
    if (status !== 'trial') setStatus('trial');
  };

  return (
    <Modal title={`Manage ${tenant.name}`} onClose={onClose}>
      <div className="space-y-4">
        <div><label className={lbl}>School name</label><input className={field} value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={lbl}>Plan</label>
            <select className={field} value={plan} onChange={(e) => setPlan(e.target.value)}>
              {PLANS.map((p) => <option key={p.id} value={p.id}>{p.name}{p.maxStudents ? ` (${p.maxStudents} students)` : ''}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl}>Status</label>
            <select className={field} value={status} onChange={(e) => setStatus(e.target.value as TenantStatus)}>
              {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={lbl}>Trial ends</label>
            <input type="date" className={field} value={trialEndsAt} onChange={(e) => setTrialEndsAt(e.target.value)} />
            <div className="flex gap-1 mt-1.5">
              {[7, 14, 30].map((d) => <button key={d} type="button" onClick={() => extendTrial(d)} className="text-[10px] px-2 py-0.5 rounded-md border border-slate-300 hover:bg-slate-50">+{d}d</button>)}
            </div>
          </div>
          <div><label className={lbl}>Paid until</label><input type="date" className={field} value={paidUntil} onChange={(e) => setPaidUntil(e.target.value)} /></div>
        </div>
        <div><label className={lbl}>Internal notes</label><textarea className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm min-h-[80px]" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
        <div className="text-xs text-slate-500">Plan limit: {getPlan(plan).maxStudents || 'unlimited'} students · currently {tenant.studentCount}</div>
        {error && <div className="text-xs text-rose-600">{error}</div>}
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold">Cancel</button>
          <button onClick={() => void save()} disabled={busy} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold disabled:opacity-60">Save changes</button>
        </div>
        {events.length > 0 && (
          <div className="pt-3 border-t border-slate-100">
            <div className="text-xs font-semibold text-slate-600 mb-2">History</div>
            <ul className="space-y-1.5 text-[11px] text-slate-500 max-h-40 overflow-y-auto">
              {events.map((e) => (
                <li key={e.id}>
                  {fmtDate(e.created_at)} · <span className="font-semibold text-slate-700">{e.kind}</span>
                  {e.amount ? ` · ${e.currency} ${Number(e.amount).toLocaleString()}` : ''}{e.reference ? ` · ref ${e.reference}` : ''} · {e.note} · by {e.created_by}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
}

function RecordPayment({ tenant, onClose, onSaved }: { tenant: TenantItem; onClose: () => void; onSaved: () => void }) {
  const [plan, setPlan] = useState(tenant.plan === 'trial' ? 'starter' : tenant.plan);
  const [months, setMonths] = useState(1);
  const [amount, setAmount] = useState(String(getPlan(tenant.plan === 'trial' ? 'starter' : tenant.plan).priceMonthlyGbp || ''));
  const [currency, setCurrency] = useState('GBP');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const p = getPlan(plan).priceMonthlyGbp;
    if (currency === 'GBP' && p) setAmount(String(p * months));
  }, [plan, months, currency]);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await saasApi(`/platform/tenants/${tenant.id}/payments`, { body: { plan, months, amount: Number(amount) || 0, currency, reference } });
      onSaved();
    } catch (err: any) {
      setError(err?.message || 'Could not record the payment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Record payment — ${tenant.name}`} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-xs text-slate-500">Recording a payment sets the school to Active and extends "paid until" by the number of months.</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={lbl}>Plan</label>
            <select className={field} value={plan} onChange={(e) => setPlan(e.target.value)}>
              {PLANS.filter((p) => p.id !== 'trial').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl}>Months</label>
            <select className={field} value={months} onChange={(e) => setMonths(Number(e.target.value))}>
              {[1, 3, 6, 12, 24].map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2"><label className={lbl}>Amount received</label><input className={field} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
          <div>
            <label className={lbl}>Currency</label>
            <select className={field} value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {['GBP', 'XAF', 'NGN', 'GHS', 'KES', 'USD', 'EUR'].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <div><label className={lbl}>Reference (bank / mobile money transaction ID)</label><input className={field} value={reference} onChange={(e) => setReference(e.target.value)} /></div>
        {error && <div className="text-xs text-rose-600">{error}</div>}
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold">Cancel</button>
          <button onClick={() => void save()} disabled={busy} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold disabled:opacity-60">Record payment</button>
        </div>
      </div>
    </Modal>
  );
}
