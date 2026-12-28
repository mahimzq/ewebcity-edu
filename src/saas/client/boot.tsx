/**
 * eWebCity Edu SaaS — application boot.
 *  /platform             → platform admin console (you, the SaaS owner)
 *  signed-in school      → download that school's workspace, then start the school app
 *  public school pages   → #/site, #/verify/..., #/public/... for a school address
 *  otherwise             → marketing site with school sign-in and registration
 */
import React, { StrictMode } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { saasApi, saasContext, installFetchPatch, SaasConfig, SaasTenantInfo, SaasUserInfo } from './context';
import { installLocalStorageMirror, drainOutbox, pullWorkspace, hydrateDexie, readSignupHint, hasUnsavedChanges, flushNow } from './sync';

function Splash({ text }: { text: string }) {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin" />
        <div className="text-slate-500 font-medium text-sm">{text}</div>
      </div>
    </div>
  );
}

function BootError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-sm text-center space-y-4">
        <h1 className="text-lg font-bold text-slate-900">We couldn't open your school workspace</h1>
        <p className="text-sm text-slate-600">{message}</p>
        <div className="flex gap-2 justify-center">
          <button onClick={onRetry} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700">Try again</button>
          <button
            onClick={async () => { await saasApi('/logout', { body: {} }).catch(() => {}); window.location.href = '/'; }}
            className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

function SubscriptionBlocked({ tenant }: { tenant: SaasTenantInfo }) {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-sm text-center space-y-4">
        <h1 className="text-lg font-bold text-slate-900">{tenant.name}</h1>
        <p className="text-sm text-slate-600">{tenant.access.reason}</p>
        <a
          className="inline-block px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
          href={`https://wa.me/447716765922?text=${encodeURIComponent(`Hello eWebCity, I need help with our school account (${tenant.slug}).`)}`}
          target="_blank"
          rel="noreferrer"
        >
          Contact eWebCity on WhatsApp
        </a>
      </div>
    </div>
  );
}

function ForcePasswordChange({ tenant, user }: { tenant: SaasTenantInfo; user: SaasUserInfo }) {
  const [currentPassword, setCurrent] = React.useState('');
  const [newPassword, setNew] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirm) { setError('The two new passwords do not match.'); return; }
    setBusy(true);
    try {
      await saasApi('/change-password', { body: { currentPassword, newPassword } });
      window.location.href = '/';
    } catch (err: any) { setError(err?.message || 'The password could not be changed.'); setBusy(false); }
  };
  const input = 'w-full h-11 px-3 rounded-[10px] border border-[#DFE9F3] text-sm focus:outline-none focus:border-[#087CF5] focus:ring-2 focus:ring-[#087CF5]/20';
  return (
    <div className="min-h-screen bg-[#EDF6FF] flex items-center justify-center p-4" style={{ ['--font-active' as any]: "'Barlow Semi Condensed', 'Inter', system-ui, sans-serif" }}>
      <form onSubmit={submit} className="w-full max-w-md bg-white rounded-[20px] shadow-[0_10px_40px_rgba(46,100,160,0.12)] p-6 sm:p-8 space-y-4">
        <div>
          <div className="text-xs font-bold text-[#087CF5]">{tenant.name}</div>
          <h1 className="text-2xl font-bold text-[#101C3D]">Choose your own password</h1>
          <p className="text-sm text-[#53627B] mt-1">Hello {user.displayName || user.username}. Your password was set by an administrator, so you need to choose a new one before you continue.</p>
        </div>
        <label className="block text-sm font-semibold text-[#101C3D]">Password you were given<input type="password" autoComplete="current-password" required className={`${input} mt-1.5 font-normal`} value={currentPassword} onChange={(e) => setCurrent(e.target.value)} /></label>
        <label className="block text-sm font-semibold text-[#101C3D]">New password<input type="password" autoComplete="new-password" required minLength={10} className={`${input} mt-1.5 font-normal`} value={newPassword} onChange={(e) => setNew(e.target.value)} /><span className="block text-xs font-normal text-[#6B7890] mt-1">At least 10 characters.</span></label>
        <label className="block text-sm font-semibold text-[#101C3D]">Confirm new password<input type="password" autoComplete="new-password" required className={`${input} mt-1.5 font-normal`} value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
        {error && <div role="alert" className="rounded-[10px] bg-[#FFE2E8] text-[#B42345] text-sm px-3 py-2">{error}</div>}
        <button disabled={busy} className="w-full h-11 rounded-[10px] bg-[#087CF5] hover:bg-[#0669D6] disabled:opacity-60 text-white text-sm font-semibold">{busy ? 'Saving…' : 'Save new password'}</button>
        <button type="button" onClick={async () => { await saasApi('/logout', { body: {} }).catch(() => {}); window.location.href = '/'; }} className="w-full text-sm font-semibold text-[#53627B] hover:text-[#101C3D]">Sign out</button>
      </form>
    </div>
  );
}

async function startSchoolApp(root: Root, tenant: SaasTenantInfo, user: SaasUserInfo, workspaceReady = true) {
  saasContext.setSession(tenant, user);
  if (user.mustChangePassword) {
    root.render(<StrictMode><ForcePasswordChange tenant={tenant} user={user} /></StrictMode>);
    return;
  }
  if (!tenant.access.canRead) {
    root.render(<SubscriptionBlocked tenant={tenant} />);
    return;
  }
  root.render(<Splash text={`Opening ${tenant.name}…`} />);
  // Students and committee members use the portal only. They never download the school workspace.
  if (user.role === 'student' || user.role === 'committee') {
    const { default: PortalApp } = await import('../../portal/client/PortalApp');
    root.render(<StrictMode><PortalApp /></StrictMode>);
    return;
  }
  const isAdmin = user.role === 'super_admin' || user.role === 'admin';
  if (!isAdmin && !workspaceReady) {
    root.render(<BootError message="This school has not finished its setup yet. Please ask your school administrator to complete it, then sign in again." onRetry={() => window.location.reload()} />);
    return;
  }
  installLocalStorageMirror();
  // Changes saved on this device but never sent (closed tab, lost connection) go up first.
  await drainOutbox().catch((e) => console.warn('[SaaS] outbox replay deferred:', e?.message));
  const workspace = await pullWorkspace();
  saasContext.setSignupHint(readSignupHint(workspace.kv));

  const { db } = await import('../../db/database');
  await hydrateDexie(db, workspace.rows);

  const { useAuthStore } = await import('../../store/useAuthStore');
  const adopt = () => {
    const users = useAuthStore.getState().users || [];
    const match = users.find((u: any) => u?.username?.toLowerCase() === user.username.toLowerCase());
    const currentUser: any = match || {
      id: `usr_saas_${user.username}`,
      username: user.username,
      name: user.displayName || user.username,
      role: user.role,
      passHash: '',
      salt: '',
      isActive: true,
      mustChangePassword: false,
    };
    useAuthStore.setState({ isAuthenticated: true, currentUser, activeRole: currentUser.role, sessionToken: null });
  };
  // Only administrators run the school setup. For other staff the server has confirmed setup is complete.
  const markReady = () => useAuthStore.setState({ isOnboarded: true, onboardingStatus: 'COMPLETED', onboardingStep: 4 } as any);
  if (!isAdmin) markReady();
  if (useAuthStore.getState().isOnboarded) adopt();
  useAuthStore.subscribe((s) => {
    if (!isAdmin && !s.isOnboarded) { markReady(); return; }
    if (s.isOnboarded && !s.isAuthenticated) adopt();
  });
  useAuthStore.setState({
    logout: async () => {
      await flushNow().catch(() => {});
      await saasApi('/logout', { body: {} }).catch(() => {});
      window.location.href = '/';
    },
  });

  window.addEventListener('beforeunload', (e) => {
    if (hasUnsavedChanges()) {
      void flushNow();
      e.preventDefault();
      e.returnValue = '';
    }
  });

  const [{ default: App }, { default: SaasShell }] = await Promise.all([import('../../App'), import('./SaasShell')]);
  root.render(
    <StrictMode>
      <SaasShell />
      <App />
    </StrictMode>
  );
}

export async function bootSaas(rootEl: HTMLElement): Promise<void> {
  installFetchPatch();
  const root = createRoot(rootEl);
  root.render(<Splash text="Loading eWebCity Edu…" />);

  const run = async () => {
    try {
      if (window.location.pathname.startsWith('/platform')) {
        const { default: PlatformAdminApp } = await import('./PlatformAdminApp');
        root.render(<StrictMode><PlatformAdminApp /></StrictMode>);
        return;
      }

      const config = await saasApi<SaasConfig>('/config').catch(() => null);
      if (config) saasContext.setConfig(config);
      const querySchool = new URLSearchParams(window.location.search).get('school');
      const me = await saasApi<any>('/me').catch(() => null);

      if (me?.kind === 'school' && me.tenant && me.user) {
        await startSchoolApp(root, me.tenant, me.user, me.workspaceReady !== false);
        return;
      }

      const slug = config?.hostSlug || (querySchool ? querySchool.toLowerCase() : null);
      const isPublicHash = /^#\/(site|verify|public)(\/|$)/.test(window.location.hash);
      if (slug && isPublicHash) {
        saasContext.setPublicSlug(slug);
        const { default: App } = await import('../../App');
        root.render(<StrictMode><App /></StrictMode>);
        return;
      }

      const { default: SaasPublicApp } = await import('./SaasPublicApp');
      root.render(<StrictMode><SaasPublicApp schoolSlug={slug} /></StrictMode>);
    } catch (err: any) {
      console.error('[SaaS] boot failed:', err);
      root.render(<BootError message={err?.message || 'Please check your internet connection.'} onRetry={() => { root.render(<Splash text="Retrying…" />); void run(); }} />);
    }
  };
  await run();
}
