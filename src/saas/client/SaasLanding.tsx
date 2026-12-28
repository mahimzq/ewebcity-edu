/**
 * eWebCity Edu — public landing page.
 * Blue glass style with a three.js bubble background, motion reveals and photos of African schoolchildren.
 */
import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  GraduationCap, ArrowRight, BookOpen, Users, Trophy, Landmark, CalendarDays, Smile, TrendingUp, MapPin, Menu, X,
  FileText, Wallet, ScanLine, IdCard, BarChart3, Globe2, CheckCircle2, MessageCircle, Mail, Languages, ShieldCheck, LogIn,
} from 'lucide-react';
import HeroBubbles from './HeroBubbles';
import { PLANS, TRIAL_DAYS } from '../plans';
import { COUNTRY_PROFILE_LIST } from '../../constants/countryProfiles';

const WHATSAPP = '447716765922';
const FONT = "'Barlow Semi Condensed', 'Inter', system-ui, sans-serif";

export function BrandLogo({ light = false, size = 'md' }: { light?: boolean; size?: 'md' | 'lg' }) {
  const box = size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  return (
    <div className="flex items-center gap-2.5">
      <div className={`${box} rounded-full bg-white flex items-center justify-center shadow-md ring-2 ring-white/60`}>
        <GraduationCap className="w-5 h-5 text-[#087CF5]" />
      </div>
      <div className="leading-tight text-left">
        <div className={`font-bold tracking-tight whitespace-nowrap ${size === 'lg' ? 'text-xl' : 'text-lg'} ${light ? 'text-white' : 'text-[#101C3D]'}`}>eWebCity Edu</div>
        <div className={`text-[11px] whitespace-nowrap ${light ? 'text-blue-100' : 'text-[#53627B]'}`}>Learn • Grow • Succeed</div>
      </div>
    </div>
  );
}

function Reveal({ children, delay = 0, className = '', y = 28 }: { children: React.ReactNode; delay?: number; className?: string; y?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function Photo({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className={`bg-gradient-to-br from-[#0A3973] via-[#087CF5] to-[#7cc4ff] ${className}`} role="img" aria-label={alt} />;
  return <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} className={`object-cover ${className}`} />;
}

const HERO_CARDS = [
  { icon: BookOpen, tint: 'bg-[#087CF5]', title: 'Your national curriculum', text: 'Classes, subjects, grading and exams set up for your country.' },
  { icon: Users, tint: 'bg-[#0BC991]', title: 'Everyone connected', text: 'Admins, teachers and staff work in one shared workspace.' },
  { icon: Trophy, tint: 'bg-[#F4B323]', title: 'Results & report cards', text: 'Marks, rankings and report cards in English or French.' },
  { icon: Landmark, tint: 'bg-[#7C5CFF]', title: 'Fees & finance', text: 'Fee collection, receipts and ledgers with mobile money.' },
];

const MODULES = [
  { icon: Users, tint: 'bg-[#EAF5FF] text-[#087CF5]', title: 'Students & admissions', text: 'Enrolment, profiles, promotion' },
  { icon: CalendarDays, tint: 'bg-[#E7FBF2] text-[#087A55]', title: 'Attendance', text: 'Daily registers and summaries' },
  { icon: FileText, tint: 'bg-[#F1EDFF] text-[#5B3FD6]', title: 'Exams & report cards', text: 'Marks, ranks, EN / FR reports' },
  { icon: Wallet, tint: 'bg-[#FFF5DA] text-[#8A5800]', title: 'Fees & accounts', text: 'Invoices, receipts, ledgers' },
  { icon: IdCard, tint: 'bg-[#FFEAF2] text-[#B42345]', title: 'ID cards', text: 'Student and staff cards with QR' },
  { icon: ScanLine, tint: 'bg-[#EAF5FF] text-[#087CF5]', title: 'Gate check-in', text: 'Scan cards on arrival and exit' },
  { icon: BarChart3, tint: 'bg-[#E7FBF2] text-[#087A55]', title: 'HR & payroll', text: 'Staff records and payslips' },
  { icon: Globe2, tint: 'bg-[#F1EDFF] text-[#5B3FD6]', title: 'School website', text: 'Publish your public site' },
];

const STATS = [
  { icon: MapPin, tint: 'bg-[#EAF5FF] text-[#087CF5]', value: '4', label: 'Countries supported' },
  { icon: BookOpen, tint: 'bg-[#E7FBF2] text-[#087A55]', value: '5', label: 'Education systems' },
  { icon: Languages, tint: 'bg-[#F1EDFF] text-[#5B3FD6]', value: 'EN / FR', label: 'Report card languages' },
  { icon: TrendingUp, tint: 'bg-[#FFEAF2] text-[#B42345]', value: `${TRIAL_DAYS} days`, label: 'Free trial, every module' },
];

const STEPS = [
  { n: '1', title: 'Register your school', text: 'Pick your country and school code. It takes two minutes.' },
  { n: '2', title: 'Finish the setup', text: 'Classes, subjects and grading are created for you.' },
  { n: '3', title: 'Invite your staff', text: 'Give each person only the access they need.' },
];

export default function SaasLanding({ onLogin, onSignup }: { onLogin: () => void; onSignup: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const reduce = useReducedMotion();
  const nav = [['Home', '#top'], ['About', '#about'], ['Modules', '#modules'], ['Countries', '#countries'], ['Pricing', '#pricing'], ['Contact', '#contact']];

  return (
    <div id="top" className="min-h-screen bg-[#EDF6FF] text-[#101C3D] overflow-x-hidden" style={{ ['--font-active' as any]: FONT }}>
      {/* ───────────── Hero ───────────── */}
      <section className="relative isolate overflow-hidden bg-gradient-to-br from-[#0B4FD6] via-[#1273F2] to-[#5FB2FF] text-white">
        {/* Photo, right side: fades into the blue on the left */}
        <div
          className="absolute inset-y-0 right-0 w-full lg:w-[62%] -z-10 opacity-30 lg:opacity-100"
          style={{ WebkitMaskImage: 'linear-gradient(to right, transparent 0%, #000 42%)', maskImage: 'linear-gradient(to right, transparent 0%, #000 42%)' }}
        >
          <Photo src="/landing/hero-students.jpg" alt="Smiling schoolchildren in uniform at their classroom door" className="w-full h-full object-[50%_30%]" />
          <div className="absolute inset-0 bg-[#0E5BE0]/15" />
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#2D8CFF]/80 to-transparent" />
        </div>
        <HeroBubbles className="absolute inset-0 -z-10 opacity-70" />

        {/* Nav */}
        <header className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 pt-4">
          <div className="flex items-center justify-between gap-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/25 px-4 sm:px-5 h-16 shadow-[0_4px_18px_rgba(8,60,140,0.18)]">
            <a href="#top" aria-label="eWebCity Edu home"><BrandLogo light /></a>
            <nav className="hidden lg:flex items-center gap-1 rounded-xl bg-[#0A3973]/35 p-1 text-sm font-semibold" aria-label="Main">
              {nav.map(([label, href], i) => (
                <a key={label} href={href} className={`px-3.5 h-9 inline-flex items-center rounded-lg transition-colors ${i === 0 ? 'bg-[#087CF5] text-white shadow-[0_3px_8px_rgba(8,124,245,0.35)]' : 'text-blue-50 hover:bg-white/15'}`}>{label}</a>
              ))}
            </nav>
            <div className="flex items-center gap-2">
              <button onClick={onLogin} className="hidden sm:inline-flex items-center gap-2 h-10 px-4 rounded-[10px] text-sm font-semibold text-white hover:bg-white/15 transition-colors">
                <LogIn className="w-4 h-4" /> Sign in
              </button>
              <button onClick={onSignup} className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] bg-white text-[#087CF5] text-sm font-semibold shadow-md hover:bg-blue-50 transition-colors whitespace-nowrap">
                Free trial <ArrowRight className="w-4 h-4" />
              </button>
              <button onClick={() => setMenuOpen((o) => !o)} className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-[10px] text-white hover:bg-white/15" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen}>
                {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
          {menuOpen && (
            <motion.nav initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="lg:hidden mt-2 rounded-2xl bg-white text-[#101C3D] shadow-xl p-2 text-sm font-semibold" aria-label="Mobile">
              {nav.map(([label, href]) => (
                <a key={label} href={href} onClick={() => setMenuOpen(false)} className="block px-4 py-3 rounded-xl hover:bg-[#EAF5FF]">{label}</a>
              ))}
              <button onClick={onLogin} className="w-full text-left px-4 py-3 rounded-xl hover:bg-[#EAF5FF] text-[#087CF5]">Sign in to your school</button>
            </motion.nav>
          )}
        </header>

        {/* Hero copy */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-40 sm:pb-44">
          <motion.div initial={reduce ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} className="max-w-xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 border border-white/25 backdrop-blur text-xs font-semibold">
              <GraduationCap className="w-3.5 h-3.5" /> Welcome to eWebCity Edu
            </div>
            <h1 className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.05] tracking-tight">
              Better school management for a <span className="text-[#BFE3FF]">brighter future</span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-blue-50/95 leading-relaxed max-w-lg">
              Admissions, attendance, fees, exams, report cards and HR in one cloud workspace, built for the education systems of Cameroon, Nigeria, Ghana and Kenya.
            </p>
            <div className="mt-7 flex flex-col sm:flex-row gap-3">
              <motion.button whileHover={reduce ? undefined : { y: -2 }} whileTap={{ scale: 0.98 }} onClick={onSignup} className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-[#087CF5] hover:bg-[#0669D6] text-white font-semibold shadow-[0_8px_24px_rgba(4,40,110,0.35)] ring-1 ring-white/30">
                Start {TRIAL_DAYS}-day free trial <ArrowRight className="w-4 h-4" />
              </motion.button>
              <motion.button whileHover={reduce ? undefined : { y: -2 }} whileTap={{ scale: 0.98 }} onClick={onLogin} className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full border border-white/60 bg-white/10 backdrop-blur hover:bg-white/20 text-white font-semibold">
                <LogIn className="w-4 h-4" /> Sign in to your school
              </motion.button>
            </div>
            <p className="mt-4 text-xs text-blue-100/85">No card needed · Works on phone, tablet and computer</p>
          </motion.div>
        </div>
      </section>

      {/* ───────────── Feature cards overlapping the hero ───────────── */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 -mt-28 sm:-mt-32" aria-label="Highlights">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {HERO_CARDS.map(({ icon: Icon, tint, title, text }, i) => (
            <Reveal key={title} delay={i * 0.08}>
              <motion.div whileHover={reduce ? undefined : { y: -4 }} className="h-full rounded-2xl bg-white/90 backdrop-blur border border-white shadow-[0_5px_20px_rgba(46,100,160,0.12)] p-4 flex gap-3.5">
                <div className={`shrink-0 w-12 h-12 rounded-full ${tint} text-white flex items-center justify-center shadow-md`}><Icon className="w-5 h-5" /></div>
                <div>
                  <h3 className="font-bold text-[15px] text-[#101C3D]">{title}</h3>
                  <p className="text-sm text-[#53627B] mt-0.5 leading-snug">{text}</p>
                </div>
              </motion.div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ───────────── About ───────────── */}
      <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20 scroll-mt-6">
        <div className="grid lg:grid-cols-[1.05fr_1.15fr_0.8fr] gap-8 lg:gap-10 items-center">
          <Reveal>
            <div className="relative rounded-[20px] overflow-hidden shadow-[0_10px_40px_rgba(46,100,160,0.18)] border-4 border-white">
              <Photo src="/landing/classroom.jpg" alt="Pupils at their desks in a classroom in Lagos, Nigeria" className="w-full h-64 sm:h-80" />
              <div className="absolute left-3 bottom-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#062653]/85 text-white text-xs font-semibold backdrop-blur">
                <MapPin className="w-3.5 h-3.5" /> Lagos, Nigeria
              </div>
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="text-xs font-bold uppercase tracking-wide text-[#087CF5]">About eWebCity Edu</div>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold leading-tight">Built for African schools, <span className="text-[#087CF5]">from nursery to sixth form</span></h2>
            <p className="mt-4 text-[#53627B] leading-relaxed">
              Choose your education system and eWebCity Edu creates your classes, subjects, grading scale, national exams, currency and address format. Your office spends less time on paperwork and more time with pupils.
            </p>
            <ul className="mt-5 space-y-2.5 text-sm text-[#101C3D]">
              <li className="flex gap-2.5"><CheckCircle2 className="w-4 h-4 text-[#0BC991] shrink-0 mt-0.5" /> GCE, BEPC/BAC, WAEC, NECO, BECE/WASSCE and KCSE/CBC</li>
              <li className="flex gap-2.5"><CheckCircle2 className="w-4 h-4 text-[#0BC991] shrink-0 mt-0.5" /> FCFA, Naira, Cedi and Shilling with mobile money records</li>
              <li className="flex gap-2.5"><ShieldCheck className="w-4 h-4 text-[#0BC991] shrink-0 mt-0.5" /> Each school's data is kept separate and private</li>
            </ul>
            <button onClick={onSignup} className="mt-6 inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#087CF5] hover:bg-[#0669D6] text-white text-sm font-semibold shadow-[0_3px_8px_rgba(8,124,245,0.25)]">
              Get started <ArrowRight className="w-4 h-4" />
            </button>
          </Reveal>
          <Reveal delay={0.2}>
            <dl className="space-y-4 lg:border-l lg:border-[#DFE9F3] lg:pl-8 grid grid-cols-2 lg:grid-cols-1 gap-x-4">
              {STATS.map(({ icon: Icon, tint, value, label }) => (
                <div key={label} className="flex items-center gap-3">
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${tint}`}><Icon className="w-5 h-5" /></div>
                  <div>
                    <dd className="text-xl font-bold tabular-nums leading-tight">{value}</dd>
                    <dt className="text-xs text-[#53627B]">{label}</dt>
                  </div>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </section>

      {/* ───────────── Modules + how it works ───────────── */}
      <section id="modules" className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 sm:pb-20 scroll-mt-6">
        <div className="grid lg:grid-cols-[1.6fr_1fr] gap-6">
          <Reveal className="rounded-[20px] bg-white/80 border border-white shadow-[0_5px_20px_rgba(46,100,160,0.07)] p-5 sm:p-6">
            <div className="text-xs font-bold uppercase tracking-wide text-[#087CF5]">Everything in one place</div>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold">Explore our <span className="text-[#087CF5]">modules</span></h2>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MODULES.map(({ icon: Icon, tint, title, text }, i) => (
                <motion.div key={title} initial={reduce ? false : { opacity: 0, scale: 0.96 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.04, duration: 0.35 }} className="flex items-center gap-3 rounded-xl bg-[#F7FBFF] border border-[#EAF0F7] p-3">
                  <div className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${tint}`}><Icon className="w-5 h-5" /></div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm">{title}</div>
                    <div className="text-xs text-[#53627B] truncate">{text}</div>
                  </div>
                </motion.div>
              ))}
            </div>
          </Reveal>
          <Reveal delay={0.1} className="rounded-[20px] bg-white border border-white shadow-[0_5px_20px_rgba(46,100,160,0.07)] p-5 sm:p-6 flex flex-col">
            <h2 className="text-xl font-bold flex items-center gap-2"><Smile className="w-5 h-5 text-[#087CF5]" /> Up and running today</h2>
            <ol className="mt-4 space-y-3 flex-1">
              {STEPS.map((s) => (
                <li key={s.n} className="flex gap-3 rounded-xl border border-[#EAF0F7] p-3">
                  <span className="w-8 h-8 rounded-full bg-[#DDF0FF] text-[#087CF5] font-bold text-sm flex items-center justify-center shrink-0 tabular-nums">{s.n}</span>
                  <div>
                    <div className="font-semibold text-sm">{s.title}</div>
                    <div className="text-xs text-[#53627B] mt-0.5">{s.text}</div>
                  </div>
                </li>
              ))}
            </ol>
            <button onClick={onSignup} className="mt-4 inline-flex items-center justify-center gap-2 h-11 rounded-[10px] bg-[#087CF5] hover:bg-[#0669D6] text-white text-sm font-semibold">
              Register your school <ArrowRight className="w-4 h-4" />
            </button>
          </Reveal>
        </div>
      </section>

      {/* ───────────── Countries ───────────── */}
      <section id="countries" className="bg-white/70 border-y border-white scroll-mt-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20 grid lg:grid-cols-2 gap-10 items-center">
          <Reveal>
            <div className="text-xs font-bold uppercase tracking-wide text-[#087CF5]">Your country, your system</div>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold leading-tight">Set up for your country in minutes</h2>
            <p className="mt-4 text-[#53627B] leading-relaxed">The app is in English. Francophone schools print report cards and certificates in French.</p>
            <div className="mt-6 grid sm:grid-cols-2 gap-3">
              {COUNTRY_PROFILE_LIST.map((c) => (
                <div key={c.id} className="rounded-xl bg-white border border-[#DFE9F3] p-3.5 shadow-[0_5px_20px_rgba(46,100,160,0.05)]">
                  <div className="font-bold text-sm">{c.flag} {c.countryName}</div>
                  <div className="text-xs text-[#53627B] mt-0.5">{c.systemName}</div>
                </div>
              ))}
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="relative">
              <div className="rounded-[20px] overflow-hidden border-4 border-white shadow-[0_10px_40px_rgba(46,100,160,0.18)]">
                <Photo src="/landing/happy-kids.jpg" alt="A group of happy children smiling at the camera in Kenya" className="w-full h-80 sm:h-[26rem]" />
              </div>
              <motion.div animate={reduce ? undefined : { y: [0, -8, 0] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }} className="absolute -left-3 sm:-left-6 bottom-8 rounded-2xl bg-white shadow-xl border border-[#EAF0F7] px-4 py-3 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#D9F9E9] text-[#087A55] flex items-center justify-center"><Smile className="w-5 h-5" /></div>
                <div>
                  <div className="text-sm font-bold">Small steps, big dreams</div>
                  <div className="text-xs text-[#53627B]">Every pupil counted, every day</div>
                </div>
              </motion.div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────────── Pricing ───────────── */}
      <section id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20 scroll-mt-6">
        <Reveal className="text-center">
          <div className="text-xs font-bold uppercase tracking-wide text-[#087CF5]">Pricing</div>
          <h2 className="mt-2 text-3xl sm:text-4xl font-bold">Simple pricing per school</h2>
          <p className="mt-3 text-[#53627B]">Start free for {TRIAL_DAYS} days. Pay by bank transfer, card or mobile money.</p>
        </Reveal>
        <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PLANS.filter((p) => p.id !== 'trial').map((p, i) => {
            const featured = p.id === 'standard';
            return (
              <Reveal key={p.id} delay={i * 0.07}>
                <div className={`relative h-full rounded-[20px] p-6 flex flex-col border ${featured ? 'bg-gradient-to-b from-[#0A3973] to-[#062653] text-white border-[#0A3973] shadow-[0_12px_40px_rgba(6,38,83,0.35)]' : 'bg-white border-white shadow-[0_5px_20px_rgba(46,100,160,0.07)]'}`}>
                  {featured && <span className="absolute -top-3 left-6 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#087CF5] text-white shadow">Most popular</span>}
                  <div className="font-bold text-lg">{p.name}</div>
                  <div className={`text-sm mt-1 ${featured ? 'text-[#DCEAFF]' : 'text-[#53627B]'}`}>{p.description}</div>
                  <div className="mt-5 mb-5 text-4xl font-bold tabular-nums">
                    {p.priceMonthlyGbp ? <>£{p.priceMonthlyGbp}<span className={`text-sm font-medium ${featured ? 'text-[#DCEAFF]' : 'text-[#6B7890]'}`}> /month</span></> : <span className="text-2xl">Custom</span>}
                  </div>
                  <ul className={`space-y-2 text-sm flex-1 ${featured ? 'text-[#DCEAFF]' : 'text-[#53627B]'}`}>
                    {p.features.map((f) => <li key={f} className="flex gap-2"><CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${featured ? 'text-[#5FE0B5]' : 'text-[#0BC991]'}`} />{f}</li>)}
                  </ul>
                  {p.priceMonthlyGbp ? (
                    <button onClick={onSignup} className={`mt-6 h-11 rounded-[10px] text-sm font-semibold transition-colors ${featured ? 'bg-[#087CF5] hover:bg-[#0669D6] text-white' : 'bg-[#DDF0FF] hover:bg-[#cfe8ff] text-[#075BB7]'}`}>Start free trial</button>
                  ) : (
                    <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer" className="mt-6 h-11 rounded-[10px] text-sm font-semibold border border-[#DFE9F3] hover:bg-[#F7FBFF] inline-flex items-center justify-center">Talk to us</a>
                  )}
                </div>
              </Reveal>
            );
          })}
        </div>
        <p className="text-center text-xs text-[#6B7890] mt-6">Prices shown in GBP. Local currency invoices available.</p>
      </section>

      {/* ───────────── CTA ───────────── */}
      <section id="contact" className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 scroll-mt-6">
        <Reveal>
          <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-[#0B4FD6] to-[#2D8CFF] text-white p-7 sm:p-10 grid md:grid-cols-[1.4fr_1fr] gap-6 items-center shadow-[0_12px_40px_rgba(11,79,214,0.3)]">
            <div className="absolute -right-10 -top-10 w-56 h-56 rounded-full bg-white/10" aria-hidden="true" />
            <div className="absolute right-24 -bottom-16 w-40 h-40 rounded-full bg-white/10" aria-hidden="true" />
            <div className="relative">
              <h2 className="text-2xl sm:text-3xl font-bold">Ready to move your school online?</h2>
              <p className="mt-2 text-blue-50/90">Register in two minutes, or talk to us about bringing your existing records across.</p>
              <div className="mt-5 flex flex-col sm:flex-row gap-3">
                <button onClick={onSignup} className="h-11 px-6 rounded-full bg-white text-[#087CF5] font-semibold hover:bg-blue-50">Start free trial</button>
                <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer" className="h-11 px-6 rounded-full border border-white/50 font-semibold inline-flex items-center justify-center gap-2 hover:bg-white/10"><MessageCircle className="w-4 h-4" /> WhatsApp us</a>
              </div>
            </div>
            <div className="relative hidden md:block rounded-2xl overflow-hidden border-4 border-white/30 h-44">
              <Photo src="/landing/nursery.jpg" alt="Young children playing and learning in a bright nursery classroom in Kampala, Uganda" className="w-full h-full" />
            </div>
          </div>
        </Reveal>
      </section>

      {/* ───────────── Footer ───────────── */}
      <footer className="bg-gradient-to-b from-[#0A3973] to-[#062653] text-[#DCEAFF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid md:grid-cols-3 gap-8 text-sm">
          <div>
            <BrandLogo light />
            <p className="mt-3 text-xs leading-relaxed text-[#DCEAFF]/80">School management software for Africa. Based on eWebCity by Mahim / eWebCity, United Kingdom.</p>
          </div>
          <div className="space-y-2 text-xs">
            <div className="font-semibold text-white text-sm">Contact</div>
            <a className="flex items-center gap-2 hover:text-white" href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer"><MessageCircle className="w-3.5 h-3.5" /> +44 7716 765922</a>
            <a className="flex items-center gap-2 hover:text-white" href="mailto:mahimzq@gmail.com"><Mail className="w-3.5 h-3.5" /> mahimzq@gmail.com</a>
            <div className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5" /> United Kingdom</div>
          </div>
          <div className="space-y-2 text-xs">
            <div className="font-semibold text-white text-sm">Product</div>
            <button onClick={onSignup} className="block hover:text-white">Register a school</button>
            <button onClick={onLogin} className="block hover:text-white">Sign in</button>
            <a href="#pricing" className="block hover:text-white">Pricing</a>
          </div>
        </div>
        <div className="border-t border-white/10 text-center text-[11px] py-4 px-4 text-[#DCEAFF]/70">
          © {new Date().getFullYear()} eWebCity. All rights reserved. Photos: Annie Spratt, Doug Linstedt, Bennett Tobias and Rewired Digital on Unsplash.
        </div>
      </footer>
    </div>
  );
}
