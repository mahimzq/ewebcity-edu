import React, { useState, useMemo } from 'react';
import {
  Phone,
  Mail,
  MapPin,
  Menu,
  X,
  Calendar,
  FileText,
  Users,
  Award,
  BookOpen,
  Shield,
  ExternalLink,
  Search,
  Lock,
  ChevronRight,
  Clock,
  GraduationCap,
  Heart,
  CheckCircle2,
  ArrowRight,
  CreditCard,
  Bell,
  BarChart3,
  Palette,
  Globe,
} from 'lucide-react';
import { PublicWebsiteBundle, WebsitePageKey } from '../../types/website';
import { WEBSITE_PAGE_LABELS } from '../../services/websitePublicProjector';

interface PublicWebsiteRendererProps {
  bundle: PublicWebsiteBundle;
  initialPage?: WebsitePageKey;
  mode?: 'preview' | 'public';
  onRequestAdminLogin?: () => void;
}

export const PublicWebsiteRenderer: React.FC<PublicWebsiteRendererProps> = ({
  bundle,
  initialPage = 'home',

  mode = 'preview',

  onRequestAdminLogin,
}) => {
  const [activePage, setActivePage] = useState<WebsitePageKey>(initialPage);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [noticeQuery, setNoticeQuery] = useState('');
  const [selectedNoticeId, setSelectedNoticeId] = useState<string | null>(null);

  const primary = bundle.appearance.primaryColor || '#0f4c5c';
  const accent = bundle.appearance.accentColor || '#047857';

  const visibleNav = useMemo(
    () =>
      (bundle.navigation || [])
        .filter((n) => n.visible && bundle.enabledPages[n.pageKey])
        .sort((a, b) => a.order - b.order),
    [bundle.navigation, bundle.enabledPages]
  );

  const filteredNotices = useMemo(() => {
    const q = noticeQuery.trim().toLowerCase();
    if (!q) return bundle.notices;
    return bundle.notices.filter(
      (n) =>
        (n.titleBn || '').toLowerCase().includes(q) ||
        (n.summaryBn || '').toLowerCase().includes(q)
    );
  }, [bundle.notices, noticeQuery]);

  const navigatePage = (page: WebsitePageKey) => {
    setActivePage(page);
    setMobileNavOpen(false);
    setSelectedNoticeId(null);
  };

  const inst = bundle.institution;
  const nar = bundle.narratives;

  // ═══════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════
  return (
    <div className="min-h-screen bg-white" style={{ fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif" }}>
      {/* ── TOP BAR ── */}
      <div style={{ backgroundColor: primary }} className="text-white text-xs">
        <div className="max-w-7xl mx-auto px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-6">
            {inst.officialEmail && (
              <span className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                {inst.officialEmail}
              </span>
            )}
            {inst.officialPhone && (
              <span className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5" />
                {inst.officialPhone}
              </span>
            )}
          </div>
          {onRequestAdminLogin && (
            <button onClick={onRequestAdminLogin} className="flex items-center gap-1.5 hover:underline">
              <Lock className="w-3.5 h-3.5" /> Admin Login
            </button>
          )}
        </div>
      </div>

      {/* ── HEADER / NAV ── */}
      <header className="bg-white shadow-sm sticky top-0 z-30 border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigatePage('home')}>
            {inst.logoUrl ? (
              <img src={inst.logoUrl} alt="" className="w-12 h-12 object-contain" />
            ) : (
              <div className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg" style={{ backgroundColor: primary }}>
                {(inst.name || '?')[0]}
              </div>
            )}
            <span className="text-lg font-bold hidden sm:block" style={{ color: primary }}>
              {inst.name || inst.nameBn}
            </span>
          </div>

          {/* Desktop nav */}
          <nav className="hidden lg:flex items-center gap-1">
            {visibleNav.map((n) => (
              <button
                key={n.id}
                onClick={() => navigatePage(n.pageKey)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activePage === n.pageKey
                    ? 'text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
                style={activePage === n.pageKey ? { backgroundColor: primary } : undefined}
              >
                {n.labelEn || n.labelBn || WEBSITE_PAGE_LABELS[n.pageKey] || n.pageKey}
              </button>
            ))}
          </nav>

          {/* Mobile menu button */}
          <button onClick={() => setMobileNavOpen(!mobileNavOpen)} className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon lg:hidden">
            {mobileNavOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile nav */}
        {mobileNavOpen && (
          <div className="lg:hidden border-t border-slate-100 bg-white px-4 py-3 space-y-1">
            {visibleNav.map((n) => (
              <button
                key={n.id}
                onClick={() => navigatePage(n.pageKey)}
                className={`block w-full text-left px-3 py-2 rounded-lg text-sm font-medium ${
                  activePage === n.pageKey ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700'

                }`}
              >
                {n.labelEn || n.labelBn}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* ── PAGE CONTENT ── */}
      <main>
        {activePage === 'home' && renderHome()}
        {activePage === 'about' && renderAbout()}
        {activePage === 'teachers' && renderTeachers()}
        {activePage === 'notices' && renderNotices()}
        {activePage === 'admission' && renderAdmission()}
        {activePage === 'contact' && renderContact()}
        {activePage === 'academics' && renderAcademics()}
        {activePage === 'results' && renderResults()}
        {activePage === 'activities' && renderActivities()}
        {activePage === 'gallery' && renderGallery()}
        {activePage === 'committee' && renderCommittee()}
        {activePage === 'calendar' && renderCalendar()}
      </main>

      {/* ── FOOTER ── */}
      <footer style={{ backgroundColor: primary }} className="text-white">
        <div className="max-w-7xl mx-auto px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {/* Newsletter */}
            <div className="md:col-span-1">
              <h4 className="font-semibold text-lg mb-3">Newsletter</h4>
              <p className="text-sm opacity-80 mb-3">Sign up for school news, events and important dates.</p>
              <div className="flex gap-2">
                <input
                  type="email"
                  placeholder="Enter your email"
                  className="flex-1 px-3 py-2 rounded-lg text-sm text-slate-900 bg-white"
                />
                <button className="ewc-btn ewc-btn-secondary">
                  Sign Up
                </button>
              </div>
            </div>

            {/* School links */}
            <div>
              <h5 className="font-semibold mb-3">School</h5>
              <ul className="space-y-2 text-sm opacity-80">
                <li><button onClick={() => navigatePage('about')} className="hover:underline">About Us</button></li>
                <li><button onClick={() => navigatePage('teachers')} className="hover:underline">Our Staff</button></li>
                <li><button onClick={() => navigatePage('academics')} className="hover:underline">Academics</button></li>
                <li><button onClick={() => navigatePage('notices')} className="hover:underline">News</button></li>
              </ul>
            </div>

            {/* Support links */}
            <div>
              <h5 className="font-semibold mb-3">Support</h5>
              <ul className="space-y-2 text-sm opacity-80">
                <li><button onClick={() => navigatePage('admission')} className="hover:underline">Admissions</button></li>
                <li><button onClick={() => navigatePage('results')} className="hover:underline">Results</button></li>
                <li><button onClick={() => navigatePage('contact')} className="hover:underline">Contact</button></li>
              </ul>
            </div>

            {/* Contact */}
            <div>
              <h5 className="font-semibold mb-3">Get in touch</h5>
              <div className="space-y-3 text-sm opacity-80">
                {inst.officialEmail && (
                  <div>
                    <div className="text-xs font-medium opacity-60">Email Us</div>
                    <div>{inst.officialEmail}</div>
                  </div>
                )}
                {inst.officialPhone && (
                  <div>
                    <div className="text-xs font-medium opacity-60">Call Us</div>
                    <div>{inst.officialPhone}</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="border-t border-white/20 py-4 text-center text-xs opacity-60">
          Copyright © {new Date().getFullYear()} {inst.name || inst.nameBn}. All rights reserved. Powered by eWebCity Edu.
        </div>
      </footer>
    </div>
  );

  // ════════════════════════════════════════
  // HOME PAGE
  // ════════════════════════════════════════
  function renderHome() {
    return (
      <>
        {/* Hero Section */}
        <section className="relative overflow-hidden" style={{ background: `linear-gradient(135deg, #FFF9E6 0%, #FFF3CC 50%, #E8F4FD 100%)` }}>
          <div className="max-w-7xl mx-auto px-6 py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <div className="inline-block px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide mb-6" style={{ backgroundColor: primary, color: 'white' }}>
                {inst.addressEn || inst.addressBn || 'School'}
              </div>
              <h1 className="text-4xl lg:text-5xl font-bold leading-tight mb-6" style={{ color: '#1a1a2e' }}>
                {nar?.taglineBn || `Where every child learns, grows and shines.`}
              </h1>
              <p className="text-lg text-slate-600 mb-8 leading-relaxed">
                {nar?.aboutSummaryBn || `${inst.name || inst.nameBn} provides students with a caring, joyful start, following the national curriculum with dedicated teachers.`}
              </p>
              <div className="flex flex-wrap gap-3 mb-8">
                {bundle.enabledPages.admission && (
                  <button onClick={() => navigatePage('admission')} className="px-6 py-3 rounded-xl text-white font-semibold flex items-center gap-2 shadow-lg hover:shadow-xl transition-shadow" style={{ backgroundColor: '#e74c3c' }}>
                    <GraduationCap className="w-5 h-5" /> Register Your Child
                  </button>
                )}
                <button onClick={() => navigatePage('results')} className="px-6 py-3 rounded-xl font-semibold flex items-center gap-2 border-2 hover:bg-slate-50" style={{ borderColor: primary, color: primary }}>
                  <Lock className="w-5 h-5" /> Student Portal
                </button>
              </div>
              <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> National curriculum</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> Caring, qualified teachers</span>
              </div>
            </div>
            <div className="relative">
              {bundle.heroSlides?.[0]?.imageUrl ? (
                <img src={bundle.heroSlides[0].imageUrl} alt="School" className="rounded-2xl shadow-2xl w-full" />
              ) : (
                <div className="bg-gradient-to-br from-indigo-100 to-sky-100 rounded-2xl h-80 flex items-center justify-center text-slate-400 text-lg">
                  School Photo
                </div>
              )}
              <div className="absolute -bottom-4 left-6 bg-white rounded-xl shadow-lg px-5 py-3 flex items-center gap-3">
                <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                <div>
                  <div className="font-semibold text-sm">Enrolment open</div>
                  <div className="text-xs text-slate-500">{new Date().getFullYear()}-{new Date().getFullYear() + 1} school year</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Access Cards */}
        <section className="max-w-7xl mx-auto px-6 -mt-2 relative z-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { icon: GraduationCap, label: 'Admissions', desc: 'Register your child online', page: 'admission' as WebsitePageKey, color: '#e74c3c' },
              { icon: CreditCard, label: 'Pay School Fees', desc: 'Invoices and payment', page: 'contact' as WebsitePageKey, color: '#f39c12' },
              { icon: BarChart3, label: 'Student Portal', desc: 'Results, timetable and attendance', page: 'results' as WebsitePageKey, color: '#3498db' },
              { icon: Bell, label: 'School Notices', desc: 'News and calendar', page: 'notices' as WebsitePageKey, color: '#2ecc71' },
            ].map((card) => (
              <button
                key={card.label}
                onClick={() => navigatePage(card.page)}
                className="bg-white rounded-xl border border-slate-200 p-4 text-left hover:shadow-md transition-shadow group"
              >
                <div className="w-10 h-10 rounded-lg flex items-center justify-center mb-3" style={{ backgroundColor: card.color + '15', color: card.color }}>
                  <card.icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-sm mb-0.5">{card.label}</h3>
                <p className="text-xs text-slate-500">{card.desc}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Why This School Section */}
        <section className="max-w-7xl mx-auto px-6 py-16">
          <div className="text-center mb-10">
            <p className="text-xs font-semibold tracking-widest uppercase mb-2" style={{ color: accent }}>Why {inst.name || 'Our School'}</p>
            <h2 className="text-3xl font-bold text-slate-800">A school families trust to care, teach and inspire.</h2>
            <p className="text-slate-500 mt-3 max-w-2xl mx-auto">
              Small classes, dedicated teachers and close partnership with parents. Every child is known by name and supported to do their best.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { icon: Globe, title: 'National Curriculum', desc: 'Following the approved national curriculum from nursery through primary.' },
              { icon: Heart, title: 'Caring Teachers', desc: 'Qualified class teachers who know every pupil by name.' },
              { icon: Shield, title: 'Safe and Happy', desc: 'A respectful, secure environment for young children to thrive.' },
              { icon: Users, title: 'Parents as Partners', desc: 'Regular meetings, reports and an online parent portal.' },
              { icon: Palette, title: 'Arts, Sport and ICT', desc: 'Music, crafts, games and computers every week.' },
              { icon: Award, title: 'Strong Results', desc: `${bundle.studentStats?.totalStudents || 'Many'} students achieving their full potential.` },
            ].map((f) => (
              <div key={f.title} className="flex gap-4 p-4 rounded-xl hover:bg-slate-50 transition-colors">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: primary + '15', color: primary }}>
                  <f.icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800 mb-1">{f.title}</h3>
                  <p className="text-sm text-slate-500">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Notices Section */}
        {bundle.notices.length > 0 && (
          <section className="bg-slate-50 py-16">
            <div className="max-w-7xl mx-auto px-6">
              <div className="text-center mb-8">
                <p className="text-xs font-semibold tracking-widest uppercase mb-2" style={{ color: accent }}>Stay Informed</p>
                <h2 className="text-3xl font-bold text-slate-800">Notices and School News</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Noticeboard */}
                <div className="bg-white rounded-xl p-6 shadow-sm">
                  <div className="text-sm font-semibold mb-4 flex items-center gap-2">
                    <Bell className="w-4 h-4" /> Noticeboard
                  </div>
                  <ul className="space-y-3">
                    {bundle.notices.slice(0, 5).map((n) => (
                      <li key={n.id}>
                        <button
                          onClick={() => { setSelectedNoticeId(n.id); navigatePage('notices'); }}
                          className="text-left w-full hover:bg-slate-50 rounded-lg p-2 -mx-2 transition-colors"
                        >
                          <div className="text-sm font-medium text-slate-800">{n.titleBn}</div>
                          <div className="text-xs text-slate-400 mt-0.5">{n.publishDate}</div>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Latest news cards */}
                <div className="space-y-4">
                  {bundle.notices.slice(0, 2).map((n) => (
                    <div key={n.id} className="bg-white rounded-xl p-4 shadow-sm flex gap-4">
                      <div className="w-20 h-20 bg-slate-100 rounded-lg shrink-0 flex items-center justify-center text-slate-300">
                        <FileText className="w-8 h-8" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-sm text-slate-800 mb-1">{n.titleBn}</h3>
                        <p className="text-xs text-slate-500 line-clamp-2">{n.summaryBn || n.bodyBn}</p>
                        <button
                          onClick={() => { setSelectedNoticeId(n.id); navigatePage('notices'); }}
                          className="text-xs font-medium mt-2 flex items-center gap-1" style={{ color: primary }}
                        >
                          Read more <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* CTA Section */}
        {bundle.enabledPages.admission && (
          <section className="relative py-16" style={{ background: `linear-gradient(135deg, ${primary} 0%, ${primary}dd 100%)` }}>
            <div className="max-w-7xl mx-auto px-6 text-center text-white">
              <p className="text-xs font-semibold tracking-widest uppercase opacity-80 mb-3">
                Admissions {new Date().getFullYear()}-{new Date().getFullYear() + 1}
              </p>
              <h2 className="text-3xl font-bold mb-4">Give your child the best start.</h2>
              <p className="text-sm opacity-80 mb-8 max-w-lg mx-auto">
                Places are available. Register online in a few minutes or send us an inquiry.
              </p>
              <div className="flex justify-center gap-4">
                <button onClick={() => navigatePage('admission')} className="px-6 py-3 bg-white rounded-xl font-semibold flex items-center gap-2 shadow-lg" style={{ color: primary }}>
                  <GraduationCap className="w-5 h-5" /> Register Your Child
                </button>
                <button onClick={() => navigatePage('contact')} className="px-6 py-3 border-2 border-white/40 rounded-xl font-semibold text-white hover:bg-white/10">
                  Send an Inquiry
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Contact cards */}
        <section className="max-w-7xl mx-auto px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { icon: Phone, label: 'Call us', value: inst.officialPhone || '—' },
              { icon: Mail, label: 'Email us', value: inst.officialEmail || '—' },
              { icon: MapPin, label: 'Visit us', value: inst.addressEn || inst.addressBn || '—' },
            ].map((c) => (
              <div key={c.label} className="flex items-center gap-4 p-4 rounded-xl border border-slate-200">
                <div className="w-12 h-12 rounded-lg flex items-center justify-center" style={{ backgroundColor: primary + '15', color: primary }}>
                  <c.icon className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm">{c.label}</h3>
                  <p className="text-sm text-slate-500">{c.value}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </>
    );
  }

  // ════════════════════════════════════════
  // ABOUT PAGE
  // ════════════════════════════════════════
  function renderAbout() {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold mb-6">About {inst.name || inst.nameBn}</h1>
        {nar?.aboutSummaryBn && <div className="prose max-w-none text-slate-700 leading-relaxed whitespace-pre-line">{nar.aboutSummaryBn}</div>}
        {nar?.historyBn && <div className="mt-8 prose max-w-none text-slate-700 leading-relaxed whitespace-pre-line">{nar.historyBn}</div>}
        {!nar?.aboutSummaryBn && !nar?.historyBn && <p className="text-slate-500">About page content will appear here once configured.</p>}
      </div>
    );
  }

  // ════════════════════════════════════════
  // TEACHERS PAGE
  // ════════════════════════════════════════
  function renderTeachers() {
    return (
      <div className="max-w-7xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold mb-8">Our Staff</h1>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {bundle.teachers.map((t) => (
            <div key={t.id} className="ewc-card p-5 text-center">
              <div className="w-20 h-20 rounded-full mx-auto mb-3 overflow-hidden bg-slate-100 flex items-center justify-center">
                {t.photoUrl ? <img src={t.photoUrl} alt="" className="w-full h-full object-cover" /> : <Users className="w-8 h-8 text-slate-300" />}
              </div>
              <h3 className="font-semibold">{t.nameEn || t.nameBn}</h3>
              <p className="text-xs text-slate-500">{t.designationBn || t.staffType}</p>
            </div>
          ))}
          {bundle.teachers.length === 0 && <p className="text-slate-500 col-span-3">Staff profiles will appear here once published.</p>}
        </div>
      </div>
    );
  }

  // ════════════════════════════════════════
  // NOTICES PAGE
  // ════════════════════════════════════════
  function renderNotices() {
    const notice = selectedNoticeId ? bundle.notices.find(n => n.id === selectedNoticeId) : null;
    if (notice) {
      return (
        <div className="max-w-4xl mx-auto px-6 py-12">
          <button onClick={() => setSelectedNoticeId(null)} className="text-sm mb-4 flex items-center gap-1" style={{ color: primary }}>
            ← Back to notices
          </button>
          <h1 className="text-2xl font-bold mb-2">{notice.titleBn}</h1>
          <p className="text-sm text-slate-500 mb-6">{notice.publishDate} · {notice.category}</p>
          <div className="prose max-w-none text-slate-700 whitespace-pre-line">{notice.bodyBn}</div>
        </div>
      );
    }
    return (
      <div className="max-w-4xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold mb-6">Notice Board</h1>
        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input type="text" value={noticeQuery} onChange={e => setNoticeQuery(e.target.value)} placeholder="Search notices..." className="ewc-input w-full pl-10" />
        </div>
        <div className="space-y-3">
          {filteredNotices.map((n) => (
            <button key={n.id} onClick={() => setSelectedNoticeId(n.id)} className="w-full text-left bg-white rounded-xl border border-slate-200 p-4 hover:shadow-sm transition-shadow">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-sm">{n.titleBn}</h3>
                  {n.summaryBn && <p className="text-xs text-slate-500 mt-1">{n.summaryBn}</p>}
                </div>
                <span className="text-xs text-slate-400 shrink-0 ml-4">{n.publishDate}</span>
              </div>
            </button>
          ))}
          {filteredNotices.length === 0 && <p className="text-slate-500 text-center py-8">No notices found.</p>}
        </div>
      </div>
    );
  }

  // ════════════════════════════════════════
  // REMAINING PAGES (simplified stubs)
  // ════════════════════════════════════════
  function renderAdmission() {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold mb-6">Admissions</h1>
        <div className="ewc-card p-8">
          <p className="text-slate-700 mb-4">{nar?.admissionCircularBn || 'Admission information will appear here once configured.'}</p>
          {inst.officialPhone && <p className="text-sm text-slate-500">Contact: {inst.officialPhone}</p>}
          {inst.officialEmail && <p className="text-sm text-slate-500">Email: {inst.officialEmail}</p>}
        </div>
      </div>
    );
  }

  function renderContact() {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold mb-6">Contact Us</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            {inst.officialPhone && <div className="flex gap-3"><Phone className="w-5 h-5" style={{ color: primary }} /><div><p className="font-medium">Phone</p><p className="text-sm text-slate-500">{inst.officialPhone}</p></div></div>}
            {inst.officialEmail && <div className="flex gap-3"><Mail className="w-5 h-5" style={{ color: primary }} /><div><p className="font-medium">Email</p><p className="text-sm text-slate-500">{inst.officialEmail}</p></div></div>}
            <div className="flex gap-3"><MapPin className="w-5 h-5" style={{ color: primary }} /><div><p className="font-medium">Address</p><p className="text-sm text-slate-500">{inst.addressEn || inst.addressBn}</p></div></div>
          </div>
        </div>
      </div>
    );
  }

  function renderAcademics() {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold mb-6">Academics</h1>
        {bundle.academics.classes.length > 0 ? (
          <div className="space-y-3">
            {bundle.academics.classes.map((c) => (
              <div key={c.id} className="ewc-card p-4">
                <h3 className="font-semibold">{c.nameBn}</h3>
                {c.sectionsBn?.length > 0 && <p className="text-xs text-slate-500 mt-1">Sections: {c.sectionsBn.join(', ')}</p>}
              </div>
            ))}
          </div>
        ) : <p className="text-slate-500">Academic information will appear here once configured.</p>}
      </div>
    );
  }

  function renderResults() {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold mb-6">Published Results</h1>
        {bundle.publishedResults.length > 0 ? (
          <div className="space-y-3">
            {bundle.publishedResults.map((r, i) => (
              <div key={i} className="ewc-card p-4">
                <h3 className="font-semibold">{r.examNameBn || 'Exam'}</h3>
                <p className="text-xs text-slate-500 mt-1">{r.year} · {r.passRatePercent}% pass rate</p>
              </div>
            ))}
          </div>
        ) : <p className="text-slate-500">Published results will appear here once available.</p>}
      </div>
    );
  }

  function renderActivities() {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold mb-6">Co-Curricular Activities</h1>
        {bundle.coCurricular.clubs.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bundle.coCurricular.clubs.map((c) => (
              <div key={c.id} className="ewc-card p-4">
                <h3 className="font-semibold">{c.nameBn}</h3>
                <p className="text-xs text-slate-500 mt-1">{c.motto || c.moderatorNameBn || ''}</p>
              </div>
            ))}
          </div>
        ) : <p className="text-slate-500">Activities will appear here once configured.</p>}
      </div>
    );
  }

  function renderGallery() {
    return (
      <div className="max-w-7xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold mb-6">Gallery</h1>
        {bundle.gallery && bundle.gallery.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {bundle.gallery.map((g: any) => (
              <div key={g.id} className="rounded-xl overflow-hidden bg-slate-100 aspect-square">
                <img src={g.imageUrl} alt={g.titleBn || ''} className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        ) : <p className="text-slate-500">Gallery images will appear here once published.</p>}
      </div>
    );
  }

  function renderCommittee() {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold mb-6">School Board</h1>
        {bundle.activeCommittee ? (
          <div className="space-y-3">
            {bundle.activeCommittee.members.map((m: any, i: number) => (
              <div key={i} className="ewc-card p-4 flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center"><Users className="w-5 h-5 text-slate-300" /></div>
                <div>
                  <h3 className="font-semibold text-sm">{m.nameEn || m.nameBn}</h3>
                  <p className="text-xs text-slate-500">{m.roleLabelEn || m.roleLabelBn}</p>
                </div>
              </div>
            ))}
          </div>
        ) : <p className="text-slate-500">Committee information will appear here once configured.</p>}
      </div>
    );
  }

  function renderCalendar() {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold mb-6">Academic Calendar</h1>
        {bundle.calendar.length > 0 ? (
          <div className="space-y-3">
            {bundle.calendar.map((e, i) => (
              <div key={i} className="ewc-card p-4 flex items-center gap-4">
                <div className="w-12 h-12 rounded-lg flex items-center justify-center" style={{ backgroundColor: primary + '15', color: primary }}>
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm">{e.titleBn}</h3>
                  <p className="text-xs text-slate-500">{e.date}{e.endDate && e.endDate !== e.date ? ` – ${e.endDate}` : ''}</p>
                </div>
              </div>
            ))}
          </div>
        ) : <p className="text-slate-500">Calendar events will appear here once configured.</p>}
      </div>
    );
  }
};

export default PublicWebsiteRenderer;
