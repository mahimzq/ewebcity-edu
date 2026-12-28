/**
 * Header account area for every signed-in role: notifications bell, the user's real name, role and details,
 * and a profile menu (My Profile, Account Settings, Change Password, role switcher, Logout).
 */
import React, { useEffect, useRef, useState } from 'react';
import { Bell, ChevronDown, User, Settings, KeyRound, LogOut, Repeat } from 'lucide-react';
import { portalApi } from './api';
import { Avatar, Modal, Field, FormError, Button, Badge } from './ui';
import { saasApi, saasContext } from '../../saas/client/context';
import { flushNow } from '../../saas/client/sync';

export interface Bootstrap {
  user: { username: string; name: string; role: string; roleLabel: string; detail: string; photo: string | null; allowedRoles: string[] };
  school: { name: string; logoUrl: string | null; motto: string | null; currency: { symbol: string; decimals: number; locale: string; code: string }; country: string };
  unreadNotices: number;
  unreadNotifications?: number;
}

let cached: Bootstrap | null = null;
const listeners = new Set<(b: Bootstrap | null) => void>();
export async function refreshBootstrap(): Promise<Bootstrap | null> {
  try { cached = await portalApi<Bootstrap>('/bootstrap'); } catch { /* keep previous */ }
  listeners.forEach((l) => l(cached));
  return cached;
}
export function useBootstrap(): Bootstrap | null {
  const [b, setB] = useState<Bootstrap | null>(cached);
  useEffect(() => {
    listeners.add(setB);
    if (!cached) void refreshBootstrap();
    return () => { listeners.delete(setB); };
  }, []);
  return b;
}

const ROLE_NAMES: Record<string, string> = { super_admin: 'Administrator', admin: 'Administrator', teacher: 'Teacher', accountant: 'Accountant', staff: 'Staff', student: 'Student', committee: 'Committee Member' };

async function signOut() {
  await flushNow().catch(() => {});
  await saasApi('/logout', { body: {} }).catch(() => {});
  window.location.href = '/';
}

export default function AccountMenu({ onNotices, onSettings }: { onNotices?: () => void; onSettings?: () => void }) {
  const boot = useBootstrap();
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<'profile' | 'password' | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); window.removeEventListener('keydown', esc); };
  }, [open]);

  const fallback = saasContext.user;
  const name = boot?.user.name || fallback?.displayName || fallback?.username || '';
  const roleLabel = boot?.user.roleLabel || ROLE_NAMES[fallback?.role || ''] || '';
  const detail = boot?.user.detail || '';
  const roles = (boot?.user.allowedRoles || []).filter((r, i, a) => a.indexOf(r) === i);
  const goNotices = onNotices || (() => { window.location.hash = '#/notices'; });
  const goSettings = onSettings || (['super_admin', 'admin'].includes(boot?.user.role || fallback?.role || '') ? () => { window.location.hash = '#/system'; } : undefined);
  const switchRole = async (role: string) => {
    await saasApi('/switch-role', { body: { role } });
    await flushNow().catch(() => {});
    window.location.href = '/';
  };
  const item = 'w-full flex items-center gap-2.5 px-3 h-10 rounded-[10px] text-sm font-semibold text-[var(--text-primary)] dark:text-slate-100 hover:bg-[var(--surface-blue)] dark:hover:bg-slate-800 text-left';

  return (
    <div className="flex items-center gap-1.5 sm:gap-3">
      <NotificationBell boot={boot} goNotices={goNotices} />
      <span className="hidden md:block w-px h-9 bg-[var(--line)] dark:bg-slate-700" aria-hidden="true" />
      <div className="relative" ref={ref}>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}
          className="flex items-center gap-2.5 rounded-xl pl-1 pr-1.5 py-1 hover:bg-[var(--surface-blue)] dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-[var(--brand)]">
          <Avatar name={name || '?'} photo={boot?.user.photo} size={40} />
          <span className="hidden md:block text-left leading-tight max-w-[190px]">
            <span className="block text-sm font-semibold text-[var(--text-primary)] dark:text-slate-100 truncate">{name}</span>
            <span className="block text-xs text-[var(--text-secondary)] dark:text-slate-400 truncate">{[roleLabel, detail].filter(Boolean).join(' | ')}</span>
          </span>
          <ChevronDown className="hidden md:block w-4 h-4 text-[var(--text-muted)]" />
        </button>
        {open && (
          <div role="menu" className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-[var(--line)] dark:border-slate-700 shadow-xl p-2 z-[9100]">
            <div className="px-3 py-2 border-b border-[var(--line-soft)] dark:border-slate-800 mb-1">
              <div className="text-sm font-bold truncate">{name}</div>
              <div className="text-xs ewc-muted truncate">{[roleLabel, detail].filter(Boolean).join(' | ')}</div>
              {boot?.school.name && <div className="text-xs ewc-muted truncate">{boot.school.name}</div>}
            </div>
            <button role="menuitem" className={item} onClick={() => { setOpen(false); setDialog('profile'); }}><User className="w-4 h-4 text-[var(--brand)]" /> My Profile</button>
            {goSettings && <button role="menuitem" className={item} onClick={() => { setOpen(false); goSettings(); }}><Settings className="w-4 h-4 text-[var(--brand)]" /> Account Settings</button>}
            <button role="menuitem" className={item} onClick={() => { setOpen(false); setDialog('password'); }}><KeyRound className="w-4 h-4 text-[var(--brand)]" /> Change Password</button>
            {roles.length > 1 && (
              <div className="border-t border-[var(--line-soft)] dark:border-slate-800 mt-1 pt-1">
                <div className="px-3 py-1 text-xs ewc-muted flex items-center gap-1.5"><Repeat className="w-3.5 h-3.5" /> Switch role</div>
                {roles.map((r) => (
                  <button key={r} role="menuitem" className={item} disabled={r === boot?.user.role} onClick={() => switchRole(r)}>
                    {ROLE_NAMES[r] || r} {r === boot?.user.role && <Badge tone="info">Active</Badge>}
                  </button>
                ))}
              </div>
            )}
            <div className="border-t border-[var(--line-soft)] dark:border-slate-800 mt-1 pt-1">
              <button role="menuitem" className={`${item} !text-[var(--danger)]`} onClick={signOut}><LogOut className="w-4 h-4" /> Logout</button>
            </div>
          </div>
        )}
      </div>
      {dialog === 'profile' && boot && (
        <Modal title="My Profile" onClose={() => setDialog(null)} footer={<Button variant="outline" onClick={() => setDialog(null)}>Close</Button>}>
          <div className="flex items-center gap-4">
            <Avatar name={boot.user.name} photo={boot.user.photo} size={72} />
            <div className="min-w-0">
              <div className="text-xl font-bold truncate">{boot.user.name}</div>
              <div className="text-sm ewc-muted">{[boot.user.roleLabel, boot.user.detail].filter(Boolean).join(' | ')}</div>
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <dt className="ewc-muted">Username</dt><dd className="font-mono">{boot.user.username}</dd>
            <dt className="ewc-muted">Role</dt><dd>{boot.user.roleLabel}</dd>
            <dt className="ewc-muted">School</dt><dd>{boot.school.name}</dd>
            <dt className="ewc-muted">Country</dt><dd>{boot.school.country}</dd>
          </dl>
          <p className="text-xs ewc-muted mt-4">To correct your name, photo or class details, contact the school office. These come from your school record.</p>
        </Modal>
      )}
      {dialog === 'password' && <ChangePasswordModal onClose={() => setDialog(null)} />}
    </div>
  );
}

function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const save = async () => {
    setError('');
    if (newPassword !== confirm) { setError('The two new passwords do not match.'); return; }
    setBusy(true);
    try {
      await saasApi('/change-password', { body: { currentPassword, newPassword } });
      setDone(true);
    } catch (e: any) { setError(e.message || 'The password could not be changed.'); } finally { setBusy(false); }
  };
  return (
    <Modal title="Change Password" onClose={onClose} footer={done ? <Button onClick={onClose}>Done</Button> : <><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Change password</Button></>}>
      {done ? <p className="text-sm">Your password was changed. Other devices signed in with your account have been signed out.</p> : (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <Field label="Current password" required><input type="password" className="ewc-input" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} /></Field>
          <Field label="New password" required hint="At least 10 characters."><input type="password" className="ewc-input" autoComplete="new-password" value={newPassword} onChange={(e) => setNew(e.target.value)} /></Field>
          <Field label="Confirm new password" required><input type="password" className="ewc-input" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
          <FormError message={error} />
        </form>
      )}
    </Modal>
  );
}


/** Bell with a panel of the signed-in user's own notifications. Read state is stored per user on the server. */
function NotificationBell({ boot, goNotices }: { boot: Bootstrap | null; goNotices: () => void }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<any[] | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const total = (boot?.unreadNotices || 0) + (boot?.unreadNotifications || 0);
  useEffect(() => { const t = window.setInterval(() => void refreshBootstrap(), 60000); return () => window.clearInterval(t); }, []);
  const load = () => portalApi<{ notifications: any[] }>('/notifications').then((r) => setItems(r.notifications)).catch(() => setItems([]));
  useEffect(() => {
    if (!open) return;
    void load();
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); window.removeEventListener('keydown', esc); };
  }, [open]);
  const openItem = async (n: any) => {
    if (!n.read) await portalApi('/notifications/read', { body: { id: n.id } }).catch(() => {});
    setOpen(false);
    if (n.link) window.location.hash = `#${n.link}`;
    void refreshBootstrap();
  };
  const readAll = async () => { await portalApi('/notifications/read', { body: {} }).catch(() => {}); await load(); void refreshBootstrap(); };
  const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="dialog" aria-expanded={open} aria-label={total ? `Notifications, ${total} unread` : 'Notifications'}
        className="relative w-10 h-10 rounded-[10px] flex items-center justify-center text-[var(--text-primary)] dark:text-slate-200 hover:bg-[var(--surface-blue)] dark:hover:bg-slate-800">
        <Bell className="w-5 h-5" />
        {total > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--accent-pink)] text-white text-[10px] font-bold flex items-center justify-center ewc-num">{total > 9 ? '9+' : total}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="Notifications" className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[68px] sm:top-full sm:mt-2 sm:w-[360px] z-50 ewc-card p-2 max-h-[70vh] overflow-y-auto">
          <div className="flex items-center justify-between px-2 py-1.5">
            <span className="text-sm font-bold text-[var(--text-primary)] dark:text-slate-100">Notifications</span>
            {Boolean(items?.some((n) => !n.read)) && <button type="button" className="text-xs font-semibold text-[var(--brand)] hover:underline" onClick={readAll}>Mark all as read</button>}
          </div>
          {items === null ? <p className="px-2 py-4 text-sm ewc-muted">Loading…</p> : items.length === 0 ? <p className="px-2 py-4 text-sm ewc-muted">Nothing new for you.</p> : (
            <ul>
              {items.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => openItem(n)} className="w-full text-left flex gap-2.5 px-2 py-2.5 rounded-[10px] hover:bg-[var(--surface-blue)] dark:hover:bg-slate-800">
                    <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.read ? 'bg-transparent' : 'bg-[var(--brand)]'}`} aria-hidden="true" />
                    <span className="min-w-0">
                      <span className={`block text-sm ${n.read ? 'font-medium' : 'font-bold'} text-[var(--text-primary)] dark:text-slate-100`}>{n.title}{!n.read && <span className="sr-only"> (unread)</span>}</span>
                      {n.body && <span className="block text-xs ewc-muted truncate">{n.body}</span>}
                      <span className="block text-[11px] ewc-muted mt-0.5">{when(n.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" onClick={() => { setOpen(false); goNotices(); }} className="w-full mt-1 h-10 rounded-[10px] text-sm font-semibold text-[var(--brand)] hover:bg-[var(--surface-blue)] dark:hover:bg-slate-800">
            School notices{boot?.unreadNotices ? ` (${boot.unreadNotices} unread)` : ''}
          </button>
        </div>
      )}
    </div>
  );
}
