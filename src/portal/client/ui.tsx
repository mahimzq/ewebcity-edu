/** Shared v2 UI pieces used by every role: cards, buttons, badges, dialogs, states, avatar, donut. */
import React, { useEffect, useRef } from 'react';
import { Loader2, X, Inbox, AlertTriangle, ShieldAlert } from 'lucide-react';

export function Card({ children, className = '', pad = true }: { children: React.ReactNode; className?: string; pad?: boolean }) {
  return <section className={`ewc-card ${pad ? 'ewc-card-pad' : ''} ${className}`}>{children}</section>;
}

export function CardHeader({ icon, title, action }: { icon?: React.ReactNode; title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-3.5">
      <h2 className="ewc-h2 flex items-center gap-2 min-w-0">{icon}<span className="truncate">{title}</span></h2>
      {action}
    </div>
  );
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'; size?: 'sm' | 'md' | 'lg'; loading?: boolean; pill?: boolean };
export function Button({ variant = 'primary', size = 'md', loading, pill, className = '', children, disabled, type = 'button', ...rest }: BtnProps) {
  return (
    <button type={type} disabled={disabled || loading} aria-busy={loading || undefined}
      className={`ewc-btn ewc-btn-${variant} ${size === 'sm' ? 'ewc-btn-sm' : size === 'lg' ? 'ewc-btn-lg' : ''} ${pill ? 'ewc-btn-pill' : ''} ${className}`} {...rest}>
      {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Badge({ tone = 'neutral', children }: { tone?: 'success' | 'warning' | 'danger' | 'info' | 'neutral'; children: React.ReactNode }) {
  return <span className={`ewc-badge ewc-badge-${tone}`}>{children}</span>;
}

const SUBJECT_TONES = ['bg-[#087CF5] text-white', 'bg-[#F64B8B] text-white', 'bg-[#0BC991] text-white', 'bg-[#7C5CFF] text-white', 'bg-[#F4B323] text-[#3d2c00]'];
export function SubjectPill({ name }: { name: string }) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return <span className={`inline-flex items-center h-6 px-3 rounded-full text-xs font-semibold whitespace-nowrap ${SUBJECT_TONES[h % SUBJECT_TONES.length]}`}>{name}</span>;
}

export function Avatar({ name, photo, size = 42 }: { name: string; photo?: string | null; size?: number }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';
  if (photo) return <img src={photo} alt="" width={size} height={size} className="rounded-full object-cover ring-2 ring-white shadow shrink-0" style={{ width: size, height: size }} />;
  return (
    <span aria-hidden="true" className="rounded-full bg-gradient-to-br from-[#087CF5] to-[#0A3973] text-white font-bold flex items-center justify-center ring-2 ring-white shadow shrink-0"
      style={{ width: size, height: size, fontSize: Math.max(12, size * 0.36) }}>{initials}</span>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return <div className="flex items-center justify-center gap-2 py-10 text-sm ewc-muted" role="status"><Loader2 className="w-4 h-4 animate-spin" /> {label}</div>;
}

export function EmptyState({ title, text, action, icon }: { title: string; text?: string; action?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="text-center py-8 px-4">
      <div className="mx-auto w-11 h-11 rounded-full bg-[var(--surface-blue)] text-[var(--brand)] flex items-center justify-center mb-3">{icon || <Inbox className="w-5 h-5" />}</div>
      <div className="font-semibold text-[var(--text-primary)] dark:text-slate-100">{title}</div>
      {text && <p className="text-sm ewc-muted mt-1 max-w-md mx-auto">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry, forbidden }: { message: string; onRetry?: () => void; forbidden?: boolean }) {
  return (
    <div className="text-center py-8 px-4" role="alert">
      <div className="mx-auto w-11 h-11 rounded-full bg-[var(--danger-bg)] text-[var(--danger)] flex items-center justify-center mb-3">{forbidden ? <ShieldAlert className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}</div>
      <div className="font-semibold text-[var(--text-primary)] dark:text-slate-100">{forbidden ? 'You do not have access to this' : 'Something went wrong'}</div>
      <p className="text-sm ewc-muted mt-1">{message}</p>
      {onRetry && !forbidden && <div className="mt-4"><Button variant="outline" size="sm" onClick={onRetry}>Try again</Button></div>}
    </div>
  );
}

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className="ewc-modal-overlay fixed inset-0 z-[9700] flex items-end sm:items-center justify-center p-2 sm:p-4 print:hidden" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        className={`ewc-modal w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[92vh] flex flex-col outline-none`}>
        <div className="flex items-center justify-between gap-3 px-6 pt-5 pb-3">
          <h2 className="ewc-h2">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="w-10 h-10 -mr-2 rounded-[10px] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-blue)]"><X className="w-5 h-5" /></button>
        </div>
        <div className="px-6 pb-5 overflow-y-auto">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-[var(--line-soft)] dark:border-slate-800 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, children, hint, required }: { label: string; children: React.ReactNode; hint?: string; required?: boolean }) {
  return (
    <label className="block">
      <span className="ewc-label">{label}{required && <span className="text-[var(--danger)]"> *</span>}</span>
      {children}
      {hint && <span className="block text-xs ewc-muted mt-1">{hint}</span>}
    </label>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return <div role="alert" className="rounded-[10px] bg-[var(--danger-bg)] text-[var(--danger)] text-sm px-3 py-2">{message}</div>;
}

/** Donut for a single percentage, with a text alternative for screen readers. */
export function Donut({ percent, label, size = 120 }: { percent: number | null; label: string; size?: number }) {
  const r = 46, c = 2 * Math.PI * r;
  const p = percent === null ? 0 : Math.max(0, Math.min(100, percent));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={percent === null ? `${label}: no records yet` : `${label}: ${p}%`}>
      <svg viewBox="0 0 120 120" width={size} height={size} className="-rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="#E7FBF2" strokeWidth="13" />
        {percent !== null && <circle cx="60" cy="60" r={r} fill="none" stroke="#0BC991" strokeWidth="13" strokeLinecap="round" strokeDasharray={`${(p / 100) * c} ${c}`} />}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold ewc-num text-[var(--text-primary)] dark:text-slate-100">{percent === null ? '—' : `${p}%`}</span>
        <span className="text-[11px] ewc-muted">{label}</span>
      </div>
    </div>
  );
}

export function MetricTile({ tone, icon, label, value, sub }: { tone: 'blue' | 'pink' | 'mint' | 'yellow' | 'lavender'; icon: React.ReactNode; label: string; value: React.ReactNode; sub?: string }) {
  const bg = { blue: 'bg-[var(--surface-blue)]', pink: 'bg-[var(--surface-pink)]', mint: 'bg-[var(--surface-mint)]', yellow: 'bg-[var(--surface-yellow)]', lavender: 'bg-[var(--surface-lavender)]' }[tone];
  return (
    <div className={`rounded-xl p-3 ${bg} dark:bg-slate-800 min-w-0`}>
      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)] dark:text-slate-300">{icon}<span className="truncate">{label}</span></div>
      <div className="mt-1 text-[26px] leading-tight font-bold ewc-num text-[var(--text-primary)] dark:text-slate-100 truncate">{value}</div>
      {sub && <div className="text-xs ewc-muted truncate">{sub}</div>}
    </div>
  );
}

export function useLoad<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = React.useState<{ data: T | null; error: string | null; status: number; loading: boolean }>({ data: null, error: null, status: 0, loading: true });
  const reload = React.useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    loader().then((data) => setState({ data, error: null, status: 200, loading: false }))
      .catch((e: any) => setState({ data: null, error: e?.message || 'Could not load.', status: e?.status || 0, loading: false }));

  }, deps);
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload };
}
