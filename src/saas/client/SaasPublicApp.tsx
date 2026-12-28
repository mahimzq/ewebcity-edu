/**
 * eWebCity Edu — public SaaS site: product page, pricing, school sign-in and school registration.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  GraduationCap, FileText, IdCard, ScanLine, Wallet, Users, BarChart3, Globe2, ShieldCheck, CheckCircle2,
  ArrowRight, Eye, EyeOff, Loader2, MessageCircle, Mail, MapPin, Languages, Cloud,
} from 'lucide-react';
import { motion } from 'motion/react';
import { saasApi, saasContext, schoolWorkspaceUrl } from './context';
import SaasLanding, { BrandLogo } from './SaasLanding';
import HeroBubbles from './HeroBubbles';
import { PLANS, TRIAL_DAYS, normalizeSlug } from '../plans';
import { COUNTRY_PROFILE_LIST } from '../../constants/countryProfiles';
import { MIN_PASSWORD_LENGTH } from '../../security/passwordPolicy';

type View = 'home' | 'login' | 'signup' | 'forgot' | 'reset';

const WHATSAPP = '447716765922';

function viewFromHash(): View {
  const h = window.location.hash;
  if (h.startsWith('#/signup') || h.startsWith('#/register')) return 'signup';
  if (h.startsWith('#/login')) return 'login';
  if (h.startsWith('#/forgot-password')) return 'forgot';
  if (h.startsWith('#/reset-password')) return 'reset';
  return 'home';
}

function goToWorkspace(slug: string) {
  const url = schoolWorkspaceUrl(slug);
  // On localhost / a single domain the session cookie lives on this origin, so just reload here.
  window.location.href = url.startsWith('/?') ? '/' : url;
}

export default function SaasPublicApp({ schoolSlug }: { schoolSlug: string | null }) {
  const [view, setView] = useState<View>(() => (schoolSlug ? 'login' : viewFromHash()));
  useEffect(() => {
    const onHash = () => setView(viewFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const go = (v: View) => {
    window.location.hash = v === 'home' ? '' : `#/${v}`;
    setView(v);
    window.scrollTo({ top: 0 });
  };

  const hostTenant = saasContext.config?.tenant;
  if (view === 'forgot' || view === 'reset') {
    return (
      <AuthLayout onHome={() => { if (schoolSlug) window.location.href = '/'; else go('home'); }}>
        {view === 'forgot' ? <ForgotCard fixedSchool={schoolSlug || undefined} onLogin={() => go('login')} /> : <ResetCard onLogin={() => go('login')} />}
      </AuthLayout>
    );
  }
  if (schoolSlug) {
    return (
      <AuthLayout onHome={() => { window.location.href = '/'; }}>
        <LoginCard fixedSchool={schoolSlug} schoolName={hostTenant?.name} onSignup={() => go('signup')} />
      </AuthLayout>
    );
  }
  if (view === 'login') {
    return (
      <AuthLayout onHome={() => go('home')}>
        <LoginCard onSignup={() => go('signup')} />
      </AuthLayout>
    );
  }
  if (view === 'signup') {
    return (
      <AuthLayout onHome={() => go('home')} wide>
        <SignupCard onLogin={() => go('login')} />
      </AuthLayout>
    );
  }
  return <SaasLanding onLogin={() => go('login')} onSignup={() => go('signup')} />;
}

// ------------------------------------------------------------------ layout pieces
function AuthLayout({ children, onHome, wide = false }: { children: React.ReactNode; onHome: () => void; wide?: boolean }) {
  return (
    <div className="min-h-screen bg-[#EDF6FF] text-[#101C3D] lg:grid lg:grid-cols-[1fr_1.1fr]" style={{ ['--font-active' as any]: "'Barlow Semi Condensed', 'Inter', system-ui, sans-serif" }}>
      {/* Photo side */}
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0B4FD6] via-[#1273F2] to-[#5FB2FF] text-white p-10 isolate">
        <img src="/landing/hero-students.jpg" alt="" className="absolute inset-0 w-full h-full object-cover opacity-75 -z-10" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#062653]/90 via-[#0B4FD6]/15 to-[#0B4FD6]/45 -z-10" />
        <HeroBubbles className="absolute inset-0 -z-10 opacity-80" />
        <button onClick={onHome} aria-label="eWebCity Edu home" className="self-start"><BrandLogo light size="lg" /></button>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
          <h2 className="text-4xl font-bold leading-tight">Better school management for a <span className="text-[#BFE3FF]">brighter future</span></h2>
          <p className="mt-3 text-blue-50/90 max-w-md">One cloud workspace for admissions, attendance, fees, exams and report cards.</p>
          <div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold">
            {['🇨🇲 Cameroon', '🇳🇬 Nigeria', '🇬🇭 Ghana', '🇰🇪 Kenya'].map((c) => <span key={c} className="px-3 py-1.5 rounded-full bg-white/15 border border-white/25 backdrop-blur">{c}</span>)}
          </div>
        </motion.div>
      </aside>
      {/* Form side */}
      <div className="relative flex flex-col min-h-screen overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#F64B8B]/10 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#087CF5]/15 blur-3xl" aria-hidden="true" />
        <header className="relative px-5 sm:px-8 py-4 flex items-center justify-between">
          <button onClick={onHome} aria-label="eWebCity Edu home" className="lg:invisible"><BrandLogo /></button>
          <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[#53627B] hover:text-[#087CF5] inline-flex items-center gap-1.5">
            <MessageCircle className="w-3.5 h-3.5" /> Need help?
          </a>
        </header>
        <main className="relative flex-1 flex items-start sm:items-center justify-center px-4 pb-10">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className={`w-full ${wide ? 'max-w-2xl' : 'max-w-md'}`}>{children}</motion.div>
        </main>
        <footer className="relative text-center text-[11px] text-[#6B7890] pb-6">© {new Date().getFullYear()} eWebCity · Built by Mahim / eWebCity, United Kingdom</footer>
      </div>
    </div>
  );
}

const inputCls = 'w-full h-11 px-3.5 rounded-[10px] border border-[#DFE9F3] bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087CF5]/25 focus:border-[#087CF5]';
const labelCls = 'block text-xs font-semibold text-slate-700 mb-1.5';

function ErrorBox({ message }: { message: string }) {
  if (!message) return null;
  return <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700" role="alert">{message}</div>;
}

function PasswordInput(props: { id: string; value: string; onChange: (v: string) => void; autoComplete: string; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={props.id}
        type={show ? 'text' : 'password'}
        className={`${inputCls} pr-10`}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        autoComplete={props.autoComplete}
        placeholder={props.placeholder}
        required
      />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute inset-y-0 right-0 px-3 text-slate-400 hover:text-slate-600" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

// ------------------------------------------------------------------ sign-in
function LoginCard({ fixedSchool, schoolName, onSignup }: { fixedSchool?: string; schoolName?: string; onSignup: () => void }) {
  const [school, setSchool] = useState(fixedSchool || localStorage.getItem('ewc-saas-last-school') || '');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const slug = normalizeSlug(school);
      const r = await saasApi<{ slug: string }>('/login', { body: { school: slug, username: username.trim(), password } });
      localStorage.setItem('ewc-saas-last-school', r.slug);
      goToWorkspace(r.slug);
    } catch (err: any) {
      setError(err?.message || 'Sign-in failed.');
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-[20px] border border-white shadow-[0_10px_40px_rgba(46,100,160,0.12)] p-5 sm:p-8">
      <h1 className="text-xl font-bold text-slate-900">{schoolName ? schoolName : 'Sign in to your school'}</h1>
      <p className="text-sm text-slate-500 mt-1 mb-6">{schoolName ? 'Sign in to your school workspace.' : 'Use the school code you chose when you registered.'}</p>
      <form onSubmit={submit} className="space-y-4">
        {!fixedSchool && (
          <div>
            <label htmlFor="login-school" className={labelCls}>School code</label>
            <input id="login-school" className={inputCls} value={school} onChange={(e) => setSchool(e.target.value)} placeholder="e.g. mould-schools" autoComplete="organization" required />
          </div>
        )}
        <div>
          <label htmlFor="login-username" className={labelCls}>Username</label>
          <input id="login-username" className={inputCls} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
        </div>
        <div>
          <label htmlFor="login-password" className={labelCls}>Password</label>
          <PasswordInput id="login-password" value={password} onChange={setPassword} autoComplete="current-password" />
        </div>
        <ErrorBox message={error} />
        <button type="submit" disabled={busy} className="w-full h-11 rounded-[10px] bg-[#087CF5] hover:bg-[#0669D6] shadow-[0_3px_8px_rgba(8,124,245,0.16)] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Sign in
        </button>
      </form>
      <p className="text-xs text-slate-500 text-center mt-6">
        <a className="text-[#087CF5] font-semibold hover:underline" href="#/forgot-password">Forgot your password?</a>
      </p>
      {!fixedSchool && saasContext.config?.signupOpen !== false && (
        <p className="text-sm text-slate-600 text-center mt-3">
          New school? <button onClick={onSignup} className="text-[#087CF5] font-semibold hover:underline">Start a {TRIAL_DAYS}-day free trial</button>
        </p>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ registration
function ForgotCard({ fixedSchool, onLogin }: { fixedSchool?: string; onLogin: () => void }) {
  const [school, setSchool] = useState(fixedSchool || localStorage.getItem('ewc-saas-last-school') || '');
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setBusy(true);
    try { const r = await saasApi<{ message: string }>('/password-reset/request', { body: { school: normalizeSlug(school), username: username.trim() } }); setDone(r.message); }
    catch (err: any) { setError(err?.message || 'The request could not be sent.'); } finally { setBusy(false); }
  };
  return (
    <div className="bg-white rounded-[20px] border border-white shadow-[0_10px_40px_rgba(46,100,160,0.12)] p-5 sm:p-8">
      <h1 className="text-xl font-bold text-slate-900">Reset your password</h1>
      <p className="text-sm text-slate-500 mt-1 mb-6">Enter your username. If your account has an email address on file, we send a link to choose a new password.</p>
      {done ? <p role="status" className="text-sm font-semibold text-[#087A55] bg-[#D9F9E9] rounded-[10px] px-3.5 py-3">{done}</p> : (
        <form onSubmit={submit} className="space-y-4">
          {!fixedSchool && <div><label htmlFor="forgot-school" className={labelCls}>School code</label><input id="forgot-school" className={inputCls} value={school} onChange={(e) => setSchool(e.target.value)} required /></div>}
          <div><label htmlFor="forgot-username" className={labelCls}>Username</label><input id="forgot-username" className={inputCls} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required /></div>
          <ErrorBox message={error} />
          <button type="submit" disabled={busy} className="w-full h-11 rounded-[10px] bg-[#087CF5] hover:bg-[#0669D6] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Send reset link</button>
        </form>
      )}
      <p className="text-xs text-slate-500 text-center mt-6">No email on your account? Ask your school administrator to reset your password. <button onClick={onLogin} className="text-[#087CF5] font-semibold hover:underline">Back to sign in</button></p>
    </div>
  );
}

function ResetCard({ onLogin }: { onLogin: () => void }) {
  const token = new URLSearchParams(window.location.hash.split('?')[1] || '').get('token') || '';
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    if (pw !== pw2) { setError('The two passwords do not match.'); return; }
    setBusy(true);
    try { const r = await saasApi<{ message: string }>('/password-reset/confirm', { body: { token, newPassword: pw } }); setDone(r.message); }
    catch (err: any) { setError(err?.message || 'The password could not be changed.'); } finally { setBusy(false); }
  };
  return (
    <div className="bg-white rounded-[20px] border border-white shadow-[0_10px_40px_rgba(46,100,160,0.12)] p-5 sm:p-8">
      <h1 className="text-xl font-bold text-slate-900">Choose a new password</h1>
      <p className="text-sm text-slate-500 mt-1 mb-6">At least 10 characters. The link can be used once.</p>
      {done ? <><p role="status" className="text-sm font-semibold text-[#087A55] bg-[#D9F9E9] rounded-[10px] px-3.5 py-3">{done}</p><button onClick={onLogin} className="mt-4 w-full h-11 rounded-[10px] bg-[#087CF5] text-white text-sm font-semibold">Go to sign in</button></> : (
        <form onSubmit={submit} className="space-y-4">
          <div><label htmlFor="reset-new" className={labelCls}>New password</label><PasswordInput id="reset-new" value={pw} onChange={setPw} autoComplete="new-password" /></div>
          <div><label htmlFor="reset-confirm" className={labelCls}>Confirm new password</label><PasswordInput id="reset-confirm" value={pw2} onChange={setPw2} autoComplete="new-password" /></div>
          <ErrorBox message={error} />
          <button type="submit" disabled={busy || !token} className="w-full h-11 rounded-[10px] bg-[#087CF5] hover:bg-[#0669D6] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Save new password</button>
        </form>
      )}
    </div>
  );
}

function SignupCard({ onLogin }: { onLogin: () => void }) {
  const [schoolName, setSchoolName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugState, setSlugState] = useState<{ checking: boolean; available: boolean | null; message: string | null }>({ checking: false, available: null, message: null });
  const [countryProfileId, setCountryProfileId] = useState('CM_EN');
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const country = COUNTRY_PROFILE_LIST.find((c) => c.id === countryProfileId) || COUNTRY_PROFILE_LIST[0];

  useEffect(() => {
    if (!slugTouched) setSlug(normalizeSlug(schoolName));
  }, [schoolName, slugTouched]);

  useEffect(() => {
    const s = normalizeSlug(slug);
    if (s.length < 3) { setSlugState({ checking: false, available: null, message: null }); return; }
    setSlugState((p) => ({ ...p, checking: true }));
    const t = setTimeout(async () => {
      try {
        const r = await saasApi<{ available: boolean; message: string | null }>(`/slug-available?slug=${encodeURIComponent(s)}`);
        setSlugState({ checking: false, available: r.available, message: r.message });
      } catch {
        setSlugState({ checking: false, available: null, message: null });
      }
    }, 400);
    return () => clearTimeout(t);
  }, [slug]);

  const base = saasContext.config?.baseDomain;
  const addressPreview = useMemo(() => {
    const s = normalizeSlug(slug) || 'your-school';
    return base && base !== 'localhost' ? `${s}.${base}` : `School code: ${s}`;
  }, [slug, base]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) { setError('The two passwords do not match.'); return; }
    setBusy(true);
    try {
      const r = await saasApi<{ slug: string }>('/signup', {
        body: { schoolName, slug: normalizeSlug(slug), countryProfileId, ownerName, email, phone, username: username.trim().toLowerCase(), password, acceptTerms },
      });
      localStorage.setItem('ewc-saas-last-school', r.slug);
      goToWorkspace(r.slug);
    } catch (err: any) {
      setError(err?.message || 'Registration failed.');
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-[20px] border border-white shadow-[0_10px_40px_rgba(46,100,160,0.12)] p-5 sm:p-8">
      <h1 className="text-xl font-bold text-slate-900">Register your school</h1>
      <p className="text-sm text-slate-500 mt-1 mb-6">{TRIAL_DAYS}-day free trial with every module. No card needed.</p>
      <form onSubmit={submit} className="space-y-5">
        <fieldset className="space-y-4">
          <legend className="text-[11px] font-bold uppercase tracking-wide text-[#087CF5] mb-2">School</legend>
          <div>
            <label htmlFor="su-school" className={labelCls}>School name</label>
            <input id="su-school" className={inputCls} value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="e.g. The Mould Schools" required />
          </div>
          <div>
            <label htmlFor="su-slug" className={labelCls}>School code (your workspace address)</label>
            <input
              id="su-slug"
              className={inputCls}
              value={slug}
              onChange={(e) => { setSlugTouched(true); setSlug(e.target.value.toLowerCase()); }}
              placeholder="the-mould-schools"
              required
            />
            <div className="mt-1.5 text-[11px] flex items-center gap-1.5">
              {slugState.checking ? <Loader2 className="w-3 h-3 animate-spin text-slate-400" /> : slugState.available ? <CheckCircle2 className="w-3 h-3 text-[#087A55]" /> : null}
              <span className={slugState.available === false ? 'text-rose-600' : 'text-slate-500'}>{slugState.available === false ? slugState.message : addressPreview}</span>
            </div>
          </div>
          <div>
            <span className={labelCls}>Education system</span>
            <div className="grid sm:grid-cols-2 gap-2">
              {COUNTRY_PROFILE_LIST.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => setCountryProfileId(c.id)}
                  className={`text-left px-3 py-2.5 rounded-xl border text-xs transition-colors ${countryProfileId === c.id ? 'border-[#087CF5] bg-[#EAF5FF] ring-2 ring-[#DDF0FF]' : 'border-slate-200 hover:border-slate-300'}`}
                >
                  <span className="font-semibold text-slate-900">{c.flag} {c.countryName}</span>
                  <span className="block text-slate-500 mt-0.5">{c.systemName}</span>
                </button>
              ))}
            </div>
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="text-[11px] font-bold uppercase tracking-wide text-[#087CF5] mb-2">Your details</legend>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="su-owner" className={labelCls}>Full name</label>
              <input id="su-owner" className={inputCls} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} autoComplete="name" required />
            </div>
            <div>
              <label htmlFor="su-phone" className={labelCls}>Phone / WhatsApp</label>
              <input id="su-phone" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder={`${country.phone.dialCode} ${country.phone.placeholder}`} />
            </div>
          </div>
          <div>
            <label htmlFor="su-email" className={labelCls}>Email</label>
            <input id="su-email" type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="text-[11px] font-bold uppercase tracking-wide text-[#087CF5] mb-2">Administrator login</legend>
          <div>
            <label htmlFor="su-username" className={labelCls}>Username</label>
            <input id="su-username" className={inputCls} value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''))} autoComplete="username" required />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="su-password" className={labelCls}>Password</label>
              <PasswordInput id="su-password" value={password} onChange={setPassword} autoComplete="new-password" placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`} />
            </div>
            <div>
              <label htmlFor="su-confirm" className={labelCls}>Confirm password</label>
              <PasswordInput id="su-confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" />
            </div>
          </div>
        </fieldset>

        <label className="flex items-start gap-2.5 text-xs text-slate-600">
          <input type="checkbox" className="mt-0.5 accent-[#087CF5]" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} required />
          <span>I agree to the eWebCity terms of service and privacy policy, and confirm I am authorised to register this school.</span>
        </label>

        <ErrorBox message={error} />
        <button type="submit" disabled={busy || slugState.available === false} className="w-full h-11 rounded-[10px] bg-[#087CF5] hover:bg-[#0669D6] shadow-[0_3px_8px_rgba(8,124,245,0.16)] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Create school workspace <ArrowRight className="w-4 h-4" />
        </button>
      </form>
      <p className="text-sm text-slate-600 text-center mt-6">
        Already registered? <button onClick={onLogin} className="text-[#087CF5] font-semibold hover:underline">Sign in</button>
      </p>
    </div>
  );
}

