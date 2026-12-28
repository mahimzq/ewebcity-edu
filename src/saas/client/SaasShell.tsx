/**
 * Small overlay shown inside the school app: save status, trial / subscription notices and the account panel.
 */
import React, { useEffect, useState } from 'react';
import { Cloud, CloudOff, Loader2, CheckCircle2, AlertTriangle, X, LogOut, Crown, Copy } from 'lucide-react';
import { saasContext, saasApi, schoolWorkspaceUrl } from './context';
import { subscribeSync, SyncState, flushNow } from './sync';
import { PLANS, STATUS_LABELS } from '../plans';

const WHATSAPP = '447716765922';

function daysLeft(iso: string | null | undefined): number | null {
  if (!iso) return null;
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
}

function formatDate(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function SaasShell() {
  const tenant = saasContext.tenant!;
  const user = saasContext.user!;
  const [sync, setSync] = useState<SyncState | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [noticeHidden, setNoticeHidden] = useState(() => sessionStorage.getItem('ewc-saas-notice-hidden') === '1');

  useEffect(() => subscribeSync(setSync), []);

  if (!tenant || !user) return null;
  const trialDays = tenant.status === 'trial' ? daysLeft(tenant.trialEndsAt) : null;
  const readOnly = !tenant.access.canWrite;
  const blocked = sync?.status === 'blocked';
  // The trial reminder appears only in its last week; plan details are always in the account panel.
  const showNotice = readOnly || blocked || (trialDays !== null && trialDays <= 7 && !noticeHidden);
  const workspaceUrl = new URL(schoolWorkspaceUrl(tenant.slug), window.location.origin).href;
  const contactUrl = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hello eWebCity, I would like to choose a plan for ${tenant.name} (school code: ${tenant.slug}).`)}`;

  const status = sync?.status || 'idle';
  const pill =
    status === 'saving' ? { icon: <Loader2 className="w-3.5 h-3.5 animate-spin" />, text: 'Saving…', cls: 'bg-white text-slate-600 border-slate-200' }
    : status === 'error' ? { icon: <CloudOff className="w-3.5 h-3.5" />, text: 'Not saved — retrying', cls: 'bg-amber-50 text-amber-800 border-amber-200' }
    : status === 'blocked' ? { icon: <AlertTriangle className="w-3.5 h-3.5" />, text: 'Changes not saved', cls: 'bg-rose-50 text-rose-700 border-rose-200' }
    : { icon: sync?.lastSavedAt ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Cloud className="w-3.5 h-3.5" />, text: sync?.lastSavedAt ? 'All changes saved' : 'Cloud workspace', cls: 'bg-white text-emerald-700 border-slate-200' };

  return (
    <>
      {/* Save status / account button */}
      <button
        type="button"
        onClick={() => setPanelOpen(true)}
        className={`fixed left-3 z-[9000] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border shadow-sm text-[11px] font-semibold print:hidden bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-4 lg:left-[268px] ${pill.cls}`}
        title={sync?.message || 'Your school workspace'}
      >
        {pill.icon}
        <span>{pill.text}</span>
      </button>

      {/* Trial / subscription notice */}
      {showNotice && (
        <div className="fixed inset-x-3 z-[9000] lg:hidden print:hidden bottom-[calc(7.25rem+env(safe-area-inset-bottom,0px))]">
          <div className={`flex items-center gap-2 rounded-xl border shadow-md px-3 py-2 text-[11px] ${readOnly || blocked ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-white border-amber-200 text-slate-800'}`}>
            {readOnly || blocked ? <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-600" /> : <Crown className="w-3.5 h-3.5 shrink-0 text-amber-500" />}
            <span className="flex-1 truncate font-semibold">
              {readOnly ? 'Read-only: subscription ended' : blocked ? (sync?.blockedCode === 'ACCESS_DENIED' ? 'Not saved: no permission' : 'Plan limit reached') : trialDays !== null && trialDays > 0 ? `Free trial: ${trialDays} day${trialDays === 1 ? '' : 's'} left` : 'Free trial'}
            </span>
            {sync?.blockedCode === 'ACCESS_DENIED' ? <button onClick={() => window.location.reload()} className="px-2 py-1 rounded-lg bg-slate-900 text-white font-semibold shrink-0">Reload</button> : <button onClick={() => setPlansOpen(true)} className="px-2 py-1 rounded-lg bg-emerald-600 text-white font-semibold shrink-0">Plans</button>}
            {!readOnly && !blocked && (
              <button className="p-0.5 text-slate-400" aria-label="Hide" onClick={() => { sessionStorage.setItem('ewc-saas-notice-hidden', '1'); setNoticeHidden(true); }}><X className="w-3.5 h-3.5" /></button>
            )}
          </div>
        </div>
      )}
      {showNotice && (
        <div className="hidden lg:block fixed bottom-14 left-[268px] z-[9000] max-w-xs bg-white border border-slate-200 rounded-2xl shadow-lg p-4 text-xs print:hidden">
          {!readOnly && !blocked && (
            <button className="absolute top-2 right-2 p-1 text-slate-400 hover:text-slate-600" aria-label="Hide" onClick={() => { sessionStorage.setItem('ewc-saas-notice-hidden', '1'); setNoticeHidden(true); }}>
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <div className="flex items-start gap-2.5 pr-4">
            {readOnly || blocked ? <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" /> : <Crown className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />}
            <div className="space-y-2">
              <p className="font-semibold text-slate-900">
                {readOnly ? 'Read-only mode' : blocked ? (sync?.blockedCode === 'ACCESS_DENIED' ? 'Not saved: no permission' : 'Plan limit reached') : trialDays !== null && trialDays > 0 ? `Free trial: ${trialDays} day${trialDays === 1 ? '' : 's'} left` : 'Free trial'}
              </p>
              <p className="text-slate-600 leading-relaxed">
                {readOnly ? tenant.access.reason : blocked ? sync?.message : 'Every module is unlocked during your trial. Choose a plan any time to keep going without interruption.'}
              </p>
              {sync?.blockedCode === 'ACCESS_DENIED' ? (
                <button onClick={() => window.location.reload()} className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800">Reload</button>
              ) : (
                <button onClick={() => setPlansOpen(true)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700">
                  See plans
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Account panel */}
      {panelOpen && (
        <div className="fixed inset-0 z-[9500] bg-slate-950/40 flex items-end sm:items-center justify-center p-4 print:hidden" onClick={() => setPanelOpen(false)}>
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 bg-gradient-to-r from-emerald-700 to-teal-700 text-white flex items-start justify-between">
              <div>
                <div className="text-xs text-emerald-100">School workspace</div>
                <div className="font-bold">{tenant.name}</div>
              </div>
              <button onClick={() => setPanelOpen(false)} className="p-1 rounded-lg hover:bg-white/15" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <Row label="Signed in as" value={`${user.displayName || user.username} (${user.username})`} />
              <Row label="School code" value={tenant.slug} />
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500 text-xs">Workspace address</span>
                <button
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline truncate max-w-[60%]"
                  onClick={() => navigator.clipboard?.writeText(workspaceUrl)}
                  title="Copy"
                >
                  <span className="truncate">{workspaceUrl}</span><Copy className="w-3 h-3 shrink-0" />
                </button>
              </div>
              <Row label="Plan" value={`${tenant.planName} · ${STATUS_LABELS[tenant.status as keyof typeof STATUS_LABELS] || tenant.status}`} />
              {tenant.status === 'trial' && <Row label="Trial ends" value={formatDate(tenant.trialEndsAt)} />}
              {tenant.paidUntil && <Row label="Paid until" value={formatDate(tenant.paidUntil)} />}
              <Row label="Students" value={`${tenant.studentCount}${tenant.maxStudents ? ` of ${tenant.maxStudents}` : ''}`} />
              <Row label="Saving" value={sync?.message || (sync?.lastSavedAt ? `Last saved ${sync.lastSavedAt.toLocaleTimeString()}` : 'Up to date')} />
              <div className="flex gap-2 pt-2">
                <button onClick={() => { setPanelOpen(false); setPlansOpen(true); }} className="flex-1 px-3 py-2 rounded-xl border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50 text-xs">
                  Plans & billing
                </button>
                <button
                  onClick={async () => { await flushNow().catch(() => {}); await saasApi('/logout', { body: {} }).catch(() => {}); window.location.href = '/'; }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 text-xs"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Plans */}
      {plansOpen && (
        <div className="fixed inset-0 z-[9600] bg-slate-950/50 flex items-end sm:items-center justify-center p-2 sm:p-4 print:hidden" onClick={() => setPlansOpen(false)}>
          <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-slate-900">Choose a plan for {tenant.name}</h2>
                <p className="text-xs text-slate-500">Pay by bank transfer, card or mobile money. Message us and we will activate your plan the same day.</p>
              </div>
              <button onClick={() => setPlansOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 sm:p-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {PLANS.filter((p) => p.id !== 'trial').map((p) => (
                <div key={p.id} className={`rounded-2xl border p-4 flex flex-col ${tenant.plan === p.id ? 'border-emerald-500 ring-2 ring-emerald-100' : 'border-slate-200'}`}>
                  <div className="font-bold text-slate-900">{p.name}</div>
                  <div className="text-xs text-slate-500 mb-3">{p.description}</div>
                  <div className="text-2xl font-extrabold text-slate-900 mb-3">
                    {p.priceMonthlyGbp ? <>£{p.priceMonthlyGbp}<span className="text-xs font-medium text-slate-500">/month</span></> : <span className="text-base">Contact us</span>}
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-600 flex-1">
                    {p.features.map((f) => <li key={f} className="flex gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-px" />{f}</li>)}
                  </ul>
                  {tenant.plan === p.id && tenant.status === 'active' ? (
                    <div className="mt-4 text-center text-xs font-semibold text-emerald-700">Current plan</div>
                  ) : (
                    <a
                      href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hello eWebCity, I would like the ${p.name} plan for ${tenant.name} (school code: ${tenant.slug}).`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-4 text-center px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                    >
                      Choose {p.name}
                    </a>
                  )}
                </div>
              ))}
            </div>
            <div className="px-6 pb-6 text-xs text-slate-500">
              Questions? <a className="text-emerald-700 font-semibold" href={contactUrl} target="_blank" rel="noreferrer">WhatsApp +44 7716 765922</a> or <a className="text-emerald-700 font-semibold" href="mailto:mahimzq@gmail.com">mahimzq@gmail.com</a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-slate-500 text-xs">{label}</span>
      <span className="text-slate-900 text-xs font-semibold text-right">{value}</span>
    </div>
  );
}
