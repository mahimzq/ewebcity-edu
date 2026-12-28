import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Globe,
  FileText,
  Palette,
  Search,
  Eye,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  RotateCcw,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Download,
  ExternalLink,
  Monitor,
  Tablet,
  Smartphone,
  Loader2,
  Lock,
  Image as ImageIcon,
  Award,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import { hasRolePermission } from '../security/permissions';
import { recordAuditEvent } from '../security/auditLog';
import { db } from '../db/database';
import { CcaClub, CcaEventCalendar } from '../types/cca';
import { FeeHead } from '../types/finance';
import { Holiday } from '../types/staffHr';
import {
  WebsiteAchievementItem,
  WebsiteGalleryItem,
  WebsiteNotice,
  WebsitePageKey,
} from '../types/website';
import {
  createDefaultWebsiteConfig,
  projectPublicWebsiteBundle,
  verifyNoPrivateDataLeakage,
  WEBSITE_PAGE_LABELS,
} from '../services/websitePublicProjector';
import {
  buildStaticWebsiteArtifacts,
  createStaticSiteZipBlob,
} from '../services/websiteStaticBuilder';
import {
  deployStaticFilesToGithub,
  verifyGithubRepositoryAccess,
} from '../services/websiteGithubDeployer';
import { PublicWebsiteRenderer } from '../components/website/PublicWebsiteRenderer';
import { ModulePageHeader } from '../components/common/ModulePageHeader';
import { compressImageBase64 } from '../utils/imageUtils';
import { toast } from 'react-hot-toast';

type WebsiteTab = 'overview' | 'content' | 'appearance' | 'seo' | 'preview' | 'deploy';
type ContentSubTab = 'narratives' | 'notices' | 'gallery' | 'achievements' | 'visibility';

const HOME_SECTION_LABELS_BN: Record<string, string> = {
  notice_ticker: 'Notice Ticker',

  hero: 'Head BannerNos (Hero)',

  stats: 'Institutional Statistics',

  messages: 'Head of School and Chairmans Messages',

  notices_preview: 'Recent Notice',

  teachers_preview: 'Teacher Team',

  activities_preview: 'Co-curricular Clubs',

  achievements_preview: 'Notable Achievements',

  gallery_preview: 'Photo Gallery',

  contact_banner: 'Communication Information',

};

const COLOR_PRESETS = [
  { name: 'Institution Teal', primary: '#0f4c5c', accent: '#047857' },
  { name: 'Academic Navy', primary: '#1e3a5f', accent: '#0f766e' },
  { name: 'Classic Emerald', primary: '#065f46', accent: '#b45309' },
  { name: 'Slate Graphite', primary: '#1e293b', accent: '#2563eb' },
];

export const Website: React.FC = () => {
  const {
    institution,
    staff,
    managingCommittee,
    managingCommitteesList,
    students,
    academicClasses,
    academicSections,
    curriculumMappings,
    masterSubjects,
    examTerms,
    examRoutines,
    examResults,
    gradingRules,
    websiteConfig: rawWebsiteConfig,
    updateWebsiteConfig,
    publishWebsiteSnapshot,
    unpublishWebsite,
    rollbackWebsiteSnapshot,
  } = useAppStore();

  const { currentUser, activeRole } = useAuthStore();
  const websiteConfig = rawWebsiteConfig || createDefaultWebsiteConfig();

  const canPublish = useMemo(
    () => hasRolePermission(activeRole, 'website:publish', currentUser?.allowedModules),
    [activeRole, currentUser?.allowedModules]
  );
  const canDeploy = useMemo(
    () => hasRolePermission(activeRole, 'website:deploy', currentUser?.allowedModules),
    [activeRole, currentUser?.allowedModules]
  );

  const [activeTab, setActiveTab] = useState<WebsiteTab>('overview');
  const [contentSubTab, setContentSubTab] = useState<ContentSubTab>('narratives');
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');

  // Authoritative Dexie collections (Holidays, CCA Clubs/Events, Fee Heads)
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [ccaClubs, setCcaClubs] = useState<CcaClub[]>([]);
  const [ccaEvents, setCcaEvents] = useState<CcaEventCalendar[]>([]);
  const [feeHeads, setFeeHeads] = useState<FeeHead[]>([]);

  useEffect(() => {
    db.holidays.toArray().then(setHolidays).catch(() => setHolidays([]));
    db.ccaClubs.toArray().then(setCcaClubs).catch(() => setCcaClubs([]));
    db.ccaEventsCalendar.toArray().then(setCcaEvents).catch(() => setCcaEvents([]));
    db.feeHeads.toArray().then(setFeeHeads).catch(() => setFeeHeads([]));
  }, []);

  // Notice composer state
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeCategory, setNoticeCategory] = useState<WebsiteNotice['category']>('general');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticeDate, setNoticeDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [noticePinned, setNoticePinned] = useState(false);

  // Gallery composer state
  const [galleryTitle, setGalleryTitle] = useState('');
  const [galleryCategory, setGalleryCategory] = useState<WebsiteGalleryItem['category']>('campus');
  const [galleryCaption, setGalleryCaption] = useState('');
  const [galleryImageUrl, setGalleryImageUrl] = useState('');
  const [galleryConsent, setGalleryConsent] = useState(false);

  // Achievement composer state
  const [achTitle, setAchTitle] = useState('');
  const [achYear, setAchYear] = useState(() => String(new Date().getFullYear()));
  const [achCategory, setAchCategory] = useState<WebsiteAchievementItem['category']>('academic');
  const [achDesc, setAchDesc] = useState('');

  // Mode A GitHub session-only PAT (NEVER persisted in store or DB!)
  const [githubToken, setGithubToken] = useState('');
  const [isVerifyingGithub, setIsVerifyingGithub] = useState(false);
  const [isDeployingGithub, setIsDeployingGithub] = useState(false);
  const [githubVerifyMsg, setGithubVerifyMsg] = useState<string | null>(null);

  // Live strictly-allowlisted Public Website Bundle projected from authoritative ERP sources
  const liveBundle = useMemo(
    () =>
      projectPublicWebsiteBundle({
        institution,
        websiteConfig,
        staff,
        managingCommittee,
        managingCommitteesList,
        students,
        academicClasses,
        academicSections,
        curriculumMappings,
        masterSubjects,
        examTerms,
        examRoutines,
        examResults,
        gradingRules,
        holidays,
        ccaClubs,
        ccaEventsCalendar: ccaEvents,
        feeHeads,
      }),
    [
      institution,
      websiteConfig,
      staff,
      managingCommittee,
      managingCommitteesList,
      students,
      academicClasses,
      academicSections,
      curriculumMappings,
      masterSubjects,
      examTerms,
      examRoutines,
      examResults,
      gradingRules,
      holidays,
      ccaClubs,
      ccaEvents,
      feeHeads,
    ]
  );

  const privacyScan = useMemo(() => verifyNoPrivateDataLeakage(liveBundle), [liveBundle]);

  const isOutdated =
    websiteConfig.publicationStatus === 'published' &&
    Boolean(websiteConfig.lastPublishedHash) &&
    websiteConfig.lastPublishedHash !== liveBundle.contentHash;

  const staticPreviewArtifact = useMemo(() => {
    if (!privacyScan.safe) return null;
    try {
      return buildStaticWebsiteArtifacts(liveBundle);
    } catch {
      return null;
    }
  }, [liveBundle, privacyScan.safe]);

  // Publish approved public bundle
  const handlePublish = async () => {
    if (!canPublish) {
      toast.error('Your account does not have permission to publish the website (website:publish).');
      return;
    }
    if (!privacyScan.safe) {
      toast.error(`Privacy Verification Failed: ${privacyScan.violations[0]}`);
      return;
    }
    const snap = publishWebsiteSnapshot(liveBundle, currentUser?.name || 'Admin');

    // Best-effort sync of sanitized public snapshot to Mode B server if online
    try {
      await fetch('/api/website/public-snapshot', {
        method: 'PUT',

        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'EWebCityEduApp',
        },
        body: JSON.stringify(liveBundle),
      });
    } catch {
      // Offline or standalone browser mode — local snapshot is already saved
    }

    recordAuditEvent({
      eventType: 'WEBSITE_PUBLISHED',
      userId: currentUser?.id,
      username: currentUser?.username,
      role: activeRole || undefined,
      action: 'PUBLISH_PUBLIC_WEBSITE',

      status: 'SUCCESS',

      details: {
        snapshotId: snap.id,
        version: snap.version,
        contentHash: snap.contentHash,
      },
    });
    toast.success(`and Version v${snap.version} successfully Published .`);
  };

  const handleUnpublish = () => {
    if (!canPublish) return;
    unpublishWebsite();
    recordAuditEvent({
      eventType: 'WEBSITE_PUBLISHED',
      userId: currentUser?.id,
      username: currentUser?.username,
      role: activeRole || undefined,
      action: 'UNPUBLISH_PUBLIC_WEBSITE',

      status: 'SUCCESS',

    });
    toast.success('and Unpublished Done .');
  };

  const handleAddNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) {
      toast.error('Notice titleName and Description Required.');
      return;
    }
    const now = new Date().toISOString();
    const item: WebsiteNotice = {
      id: `wnot_${Date.now()}`,
      titleBn: noticeTitle.trim(),
      category: noticeCategory,
      bodyBn: noticeBody.trim(),
      publishDate: noticeDate || now.slice(0, 10),
      pinned: noticePinned,
      status: 'published',

      createdAt: now,
      updatedAt: now,
    };
    updateWebsiteConfig((prev) => ({
      ...prev,
      notices: [item, ...(prev.notices || [])],
    }));
    setNoticeTitle('');
    setNoticeBody('');
    setNoticePinned(false);
    toast.success('Notice Attached .');
  };

  const handleGalleryFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageBase64(file, 960, 0.78);
      setGalleryImageUrl(compressed);
    } catch {
      toast.error('Photo  processing which .');
    }
  };

  const handleAddGalleryItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!galleryTitle.trim() || !galleryImageUrl) {
      toast.error('Photos RowName and File Required.');
      return;
    }
    if (!galleryConsent) {
      toast.error('Public Gallery Publications Before Consent confirmation tick Day.');
      return;
    }
    const item: WebsiteGalleryItem = {
      id: `wgal_${Date.now()}`,
      titleBn: galleryTitle.trim(),
      category: galleryCategory,
      captionBn: galleryCaption.trim() || undefined,
      date: new Date().toISOString().slice(0, 10),
      imageUrl: galleryImageUrl,
      consentConfirmed: true,
      status: 'published',

      createdAt: new Date().toISOString(),
    };
    updateWebsiteConfig((prev) => ({
      ...prev,
      gallery: [item, ...(prev.gallery || [])],
    }));
    setGalleryTitle('');
    setGalleryCaption('');
    setGalleryImageUrl('');
    setGalleryConsent(false);
    toast.success('Gallery Photo Attached .');
  };

  const handleAddAchievement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!achTitle.trim() || !achDesc.trim()) {
      toast.error('Achievement titleName and Description Required.');
      return;
    }
    const item: WebsiteAchievementItem = {
      id: `wach_${Date.now()}`,
      titleBn: achTitle.trim(),
      year: achYear.trim() || String(new Date().getFullYear()),
      category: achCategory,
      descriptionBn: achDesc.trim(),
      status: 'published',

      createdAt: new Date().toISOString(),
    };
    updateWebsiteConfig((prev) => ({
      ...prev,
      achievements: [item, ...(prev.achievements || [])],
    }));
    setAchTitle('');
    setAchDesc('');
    toast.success('Achievement Attached .');
  };

  const handleDownloadStaticZip = () => {
    try {
      const artifact = buildStaticWebsiteArtifacts(liveBundle);
      const blob = createStaticSiteZipBlob(artifact.files);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const slug = (institution.registrationNo || 'ewebcity-edu-site').replace(/[^a-zA-Z0-9_-]/g, '');
      a.download = `ewebcity-edu-static-website-${slug}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Static Site ZIP create  (${Object.keys(artifact.files).length} File).`);
    } catch (err: any) {
      toast.error(err?.message || 'Static Site create failed.');
    }
  };

  const handleVerifyGithub = async () => {
    setIsVerifyingGithub(true);
    setGithubVerifyMsg(null);
    try {
      const info = await verifyGithubRepositoryAccess({
        owner: websiteConfig.githubDeploy.repoOwner,
        repo: websiteConfig.githubDeploy.repoName,
        branch: websiteConfig.githubDeploy.branch || 'main',

        token: githubToken,
      });
      setGithubVerifyMsg(
        ` Success: ${info.fullName} (default branch: ${info.defaultBranch}, Push Permission: ${
          info.pushPermission ? 'exists' : 'none'

        })`
      );
      toast.success('GitHub repository  Verification .');
    } catch (err: any) {
      setGithubVerifyMsg(err?.message || 'Verification failed.');
      toast.error(err?.message || 'GitHub Verification failed.');
    } finally {
      setIsVerifyingGithub(false);
    }
  };

  const handleDeployToGithub = async () => {
    if (!canDeploy) {
      toast.error('Your account does not have permission to deploy the website (website:deploy).');
      return;
    }
    setIsDeployingGithub(true);
    try {
      const artifact = buildStaticWebsiteArtifacts(liveBundle, githubToken ? [githubToken] : []);
      const res = await deployStaticFilesToGithub({
        owner: websiteConfig.githubDeploy.repoOwner,
        repo: websiteConfig.githubDeploy.repoName,
        branch: websiteConfig.githubDeploy.branch || 'main',

        token: githubToken,
        files: artifact.files,
        commitMessage: `chore(website): publish verified static bundle (${artifact.contentHash})`,
      });
      const now = new Date().toISOString();
      updateWebsiteConfig((prev) => ({
        ...prev,
        githubDeploy: {
          ...prev.githubDeploy,
          lastDeployedAt: now,
          lastCommitSha: res.commitSha,
          lastCommitUrl: res.commitUrl,
          lastDeployedHash: artifact.contentHash,
        },
      }));
      recordAuditEvent({
        eventType: 'WEBSITE_DEPLOYED',
        userId: currentUser?.id,
        username: currentUser?.username,
        role: activeRole || undefined,
        action: 'DEPLOY_STATIC_GITHUB',

        status: 'SUCCESS',

        details: {
          commitSha: res.commitSha,
          changedFilesCount: res.changedFilesCount,
          skippedFilesCount: res.skippedFilesCount,
        },
      });
      toast.success(
        res.changedFilesCount === 0
          ? 'No changes found; everything is already saved.'
          : `Base successfully   (${res.changedFilesCount} File Update).`
      );
    } catch (err: any) {
      toast.error(err?.message || 'GitHub deployment failed.');
    } finally {
      setIsDeployingGithub(false);
    }
  };

  const moveItemOrder = <T extends { order: number }>(list: T[], idx: number, dir: -1 | 1): T[] => {
    const target = idx + dir;
    if (target < 0 || target >= list.length) return list;
    const copy = [...list];
    const tmp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = tmp;
    return copy.map((item, i) => ({ ...item, order: i + 1 }));
  };

  const tabs: Array<{ id: WebsiteTab; label: string; icon: React.ElementType }> = [
    { id: 'overview', label: 'Overview & publishing', icon: Globe },
    { id: 'content', label: 'Pages & content', icon: FileText },
    { id: 'appearance', label: 'Appearance & navigation', icon: Palette },
    { id: 'seo', label: 'Domain & SEO metadata', icon: Search },
    { id: 'preview', label: 'Live preview', icon: Eye },
    { id: 'deploy', label: 'Deployment', icon: UploadCloud },
  ];

  const statusBadge =
    websiteConfig.publicationStatus === 'published' ? (
      isOutdated ? (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
          <AlertTriangle className="w-3 h-3" />
          Published (changes pending)
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold">
          <CheckCircle2 className="w-3 h-3" />
          Published
        </span>
      )
    ) : (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-semibold">
        {websiteConfig.publicationStatus === 'unpublished' ? 'Unpublished' : ''}
      </span>
    );

  return (
    <div className="space-y-5">
      <ModulePageHeader
        icon={<Globe className="w-5 h-5 text-emerald-700" />}
        title="School Website"
        subtitle="Publish approved school information from the eWebCity Edu database — manage, preview and deploy."
        badge={statusBadge}
        actions={
          <div className="flex items-center gap-2">
            <a
              href="#/site"
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Public site</span>
            </a>
            {canPublish && (
              <button
                type="button"
                onClick={handlePublish}
                disabled={!privacyScan.safe}
                className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isOutdated ? 'Publish changes' : 'Publish'}</span>
              </button>
            )}
          </div>
        }
        tabs={
          <div className="flex items-center gap-1.5">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        }
      />

      {/* TAB 1: OVERVIEW & PUBLICATION */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Privacy Boundary Verification */}
          <div
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              privacyScan.safe
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                : 'bg-rose-50 border-rose-200 text-rose-950'
            }`}
          >
            <div className="flex items-start gap-2.5 text-xs">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
              <div>
                <div className="font-bold">
                  {privacyScan.safe
                    ? 'Public data check passed (deny-by-default allow-list)'
                    : 'Privacy risk found — publishing blocked'}
                </div>
                <p className="text-[11px] opacity-80 mt-0.5">
                  ID numbers, birth certificates, bank and mobile money accounts, bursary records, salaries and logs are always excluded from the public website.
                </p>
              </div>
            </div>
            {websiteConfig.publicationStatus === 'published' && canPublish && (
              <button
                type="button"
                onClick={handleUnpublish}
                className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer shrink-0"
              >
                Unpublish
              </button>
            )}
          </div>

          {/* Authoritative ERP Data Sources Readiness */}
          <div className="ewc-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Data sources (single source of truth)
              </h2>
              <span className="text-[11px] text-slate-500 font-mono">
                Hash: {liveBundle.contentHash}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {[
                {
                  label: 'School information',

                  value: liveBundle.institution.nameBn || 'Incomplete',

                  ok: Boolean(liveBundle.institution.nameBn),
                  to: '/institution/settings',

                },
                {
                  label: 'Teacher and Staff (HR)',

                  value: `${liveBundle.teachers.length} staff`,
                  ok: liveBundle.teachers.length > 0,
                  to: '/hr',

                },
                {
                  label: 'School Board (Committee)',

                  value: liveBundle.activeCommittee
                    ? `${liveBundle.activeCommittee.members.length} members`
                    : 'No committee',
                  ok: Boolean(liveBundle.activeCommittee),
                  to: '/committee',

                },
                {
                  label: 'Academic Class',

                  value: `${liveBundle.academics.classes.length} Class`,
                  ok: liveBundle.academics.classes.length > 0,
                  to: '/academic/class-section',

                },
                {
                  label: 'Published Results',

                  value: `${liveBundle.publishedResults.length} Exam`,
                  ok: liveBundle.publishedResults.length > 0,
                  to: '/exam',

                },
                {
                  label: 'Co-curricular (CCA)',

                  value: `${liveBundle.coCurricular.clubs.length} Club`,
                  ok: liveBundle.coCurricular.clubs.length > 0,
                  to: '/activities',

                },
                {
                  label: 'Published Notice',

                  value: `${liveBundle.notices.length} Notice`,
                  ok: liveBundle.notices.length > 0,
                },
                {
                  label: 'Gallery photos',

                  value: `${liveBundle.gallery.length} Photo`,
                  ok: liveBundle.gallery.length > 0,
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="text-[11px] text-slate-500">{row.label}</div>
                    <div className="font-bold text-slate-900 mt-0.5 truncate">{row.value}</div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[10px] font-semibold ${
                        row.ok ? 'text-emerald-700' : 'text-amber-700'

                      }`}
                    >
                      {row.ok ? 'Linked' : 'No data (optional)'}
                    </span>
                    {row.to && (
                      <Link
                        to={row.to}
                        className="text-[11px] font-semibold text-indigo-700 hover:underline"
                      >
                        Edit →
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Publication Snapshots & Rollback */}
          <div className="ewc-card p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              Publishing history (snapshots & rollback)
            </h2>
            {(websiteConfig.snapshots || []).length === 0 ? (
              <p className="text-xs text-slate-500">
                No version published yet. Click “Publish” to publish the approved version.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs">
                {websiteConfig.snapshots.map((snap, idx) => (
                  <div
                    key={snap.id}
                    className="p-3 flex flex-wrap items-center justify-between gap-2 bg-white"
                  >
                    <div>
                      <span className="font-bold text-slate-900">Version v{snap.version}</span>
                      {idx === 0 && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                          Total
                        </span>
                      )}
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {new Date(snap.publishedAt).toLocaleString('en-GB')} • {snap.publishedByName} •{' '}
                        <span className="font-mono">{snap.contentHash}</span>
                      </div>
                    </div>
                    {idx > 0 && canPublish && (
                      <button
                        type="button"
                        onClick={() => {
                          if (rollbackWebsiteSnapshot(snap.id)) {
                            toast.success(`Version v${snap.version} restored.`);
                          }
                        }}
                        className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span></span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PAGES & CONTENT */}
      {activeTab === 'content' && (
        <div className="space-y-4">
          <div className="ewc-card flex flex-wrap gap-1.5 p-2">
            {(
              [
                { id: 'narratives', label: 'About, messages & policies' },
                { id: 'notices', label: `Notice Board (${websiteConfig.notices.length})` },
                { id: 'gallery', label: `Gallery (${websiteConfig.gallery.length})` },
                { id: 'achievements', label: `Achievement (${websiteConfig.achievements.length})` },
                { id: 'visibility', label: 'Data & public permissions' },
              ] as const
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setContentSubTab(sub.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  contentSubTab === sub.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          {contentSubTab === 'narratives' && (
            <div className="ewc-card p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {(
                [
                  { key: 'taglineBn', label: 'Short motto / tagline', rows: 2 },
                  { key: 'aboutSummaryBn', label: 'About the school (short)', rows: 3 },
                  { key: 'historyBn', label: 'School history', rows: 4 },
                  { key: 'missionBn', label: 'Mission', rows: 3 },
                  { key: 'visionBn', label: 'Vision', rows: 3 },
                  { key: 'headMessageBn', label: "Head of school's message", rows: 4 },
                  { key: 'chairmanMessageBn', label: "Board chair's message", rows: 4 },
                  { key: 'admissionCircularBn', label: 'Admissions notice & guidelines', rows: 4 },
                  { key: 'admissionSeatInfoBn', label: 'Places & eligibility', rows: 3 },
                  { key: 'contactHoursBn', label: 'Office hours', rows: 2 },
                  { key: 'privacyPolicyBn', label: 'Privacy policy', rows: 3 },
                  { key: 'accessibilityStatementBn', label: 'Accessibility Declaration', rows: 3 },
                ] as const
              ).map((field) => (
                <div key={field.key} className="space-y-1">
                  <label className="block font-bold text-slate-700">{field.label}</label>
                  <textarea
                    rows={field.rows}
                    value={websiteConfig.narratives[field.key]}
                    onChange={(e) =>
                      updateWebsiteConfig((prev) => ({
                        ...prev,
                        narratives: { ...prev.narratives, [field.key]: e.target.value },
                      }))
                    }
                    className="ewc-input w-full"
                  />
                </div>
              ))}
            </div>
          )}

          {contentSubTab === 'notices' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
              <form
                onSubmit={handleAddNotice}
                className="ewc-card p-4 space-y-3 h-fit"
              >
                <div className="font-bold text-slate-900">New notice</div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Title *</label>
                  <input
                    type="text"
                    value={noticeTitle}
                    onChange={(e) => setNoticeTitle(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">type</label>
                    <select
                      value={noticeCategory}
                      onChange={(e) => setNoticeCategory(e.target.value as any)}
                      className="ewc-input ewc-input-sm w-full"
                    >
                      <option value="general">General</option>
                      <option value="exam">Exam</option>
                      <option value="admission">Admission</option>
                      <option value="holiday">Leave</option>
                      <option value="scholarship">Bursaries & scholarships</option>
                      <option value="administrative">Administration</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Date</label>
                    <input
                      type="date"
                      value={noticeDate}
                      onChange={(e) => setNoticeDate(e.target.value)}
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Description *</label>
                  <textarea
                    rows={4}
                    value={noticeBody}
                    onChange={(e) => setNoticeBody(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={noticePinned}
                    onChange={(e) => setNoticePinned(e.target.checked)}
                  />
                  <span>Pin to top (urgent notice)</span>
                </label>
                <button
                  type="submit"
                  className="ewc-btn ewc-btn-primary w-full cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add notice</span>
                </button>
              </form>

              <div className="ewc-card lg:col-span-2 p-4 space-y-2">
                <div className="font-bold text-slate-900">Saved notices</div>
                {websiteConfig.notices.length === 0 ? (
                  <p className="text-slate-500 py-6 text-center">No notices added.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {websiteConfig.notices.map((n) => (
                      <div key={n.id} className="py-3 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900">{n.titleBn}</div>
                          <div className="text-[11px] text-slate-500">
                            {n.publishDate} • {n.status === 'published' ? 'Published' : ''}
                          </div>
                          <p className="text-slate-600 mt-1 line-clamp-2">{n.bodyBn}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              updateWebsiteConfig((prev) => ({
                                ...prev,
                                notices: prev.notices.map((x) =>
                                  x.id === n.id
                                    ? {
                                        ...x,
                                        status: x.status === 'published' ? 'draft' : 'published',

                                      }
                                    : x
                                ),
                              }))
                            }
                            className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
                          >
                            {n.status === 'published' ? 'Unpublish' : 'Publish'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateWebsiteConfig((prev) => ({
                                ...prev,
                                notices: prev.notices.filter((x) => x.id !== n.id),
                              }))
                            }
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon ewc-btn-ghost-danger cursor-pointer"
                            aria-label="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {contentSubTab === 'gallery' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
              <form
                onSubmit={handleAddGalleryItem}
                className="ewc-card p-4 space-y-3 h-fit"
              >
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-slate-600" />
                  <span>Add gallery photo</span>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Photo title *</label>
                  <input
                    type="text"
                    value={galleryTitle}
                    onChange={(e) => setGalleryTitle(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={galleryCategory}
                    onChange={(e) => setGalleryCategory(e.target.value as any)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="campus">Campus</option>
                    <option value="academic">Academic</option>
                    <option value="sports"></option>
                    <option value="cultural">Cultural</option>
                    <option value="national_days">National days</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Photo Upload *</label>
                  <input type="file" accept="image/*" onChange={handleGalleryFileChange} className="text-[11px]" />
                  {galleryImageUrl && (
                    <img
                      src={galleryImageUrl}
                      alt="Preview"
                      className="mt-2 h-28 w-full object-cover rounded-lg border border-slate-200"
                    />
                  )}
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Short caption</label>
                  <input
                    type="text"
                    value={galleryCaption}
                    onChange={(e) => setGalleryCaption(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <label className="flex items-start gap-2 text-[11px] text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={galleryConsent}
                    onChange={(e) => setGalleryConsent(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I confirm the school has approved this photo for public use.
                  </span>
                </label>
                <button
                  type="submit"
                  className="ewc-btn ewc-btn-primary w-full cursor-pointer"
                >
                  Save to gallery
                </button>
              </form>

              <div className="ewc-card lg:col-span-2 p-4">
                <div className="font-bold text-slate-900 mb-3">Saved gallery</div>
                {websiteConfig.gallery.length === 0 ? (
                  <p className="text-slate-500 py-6 text-center">No photos added.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {websiteConfig.gallery.map((g) => (
                      <div
                        key={g.id}
                        className="border border-slate-200 rounded-xl p-2.5 flex flex-col gap-2"
                      >
                        <img
                          src={g.imageUrl}
                          alt={g.titleBn}
                          className="w-full h-32 object-cover rounded-lg"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-bold text-slate-900 truncate">{g.titleBn}</div>
                          <button
                            type="button"
                            onClick={() =>
                              updateWebsiteConfig((prev) => ({
                                ...prev,
                                gallery: prev.gallery.filter((x) => x.id !== g.id),
                              }))
                            }
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon ewc-btn-ghost-danger cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {contentSubTab === 'achievements' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
              <form
                onSubmit={handleAddAchievement}
                className="ewc-card p-4 space-y-3 h-fit"
              >
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-slate-600" />
                  <span>Add achievement</span>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Title *</label>
                  <input
                    type="text"
                    value={achTitle}
                    onChange={(e) => setAchTitle(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1"></label>
                    <input
                      type="text"
                      value={achYear}
                      onChange={(e) => setAchYear(e.target.value)}
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">type</label>
                    <select
                      value={achCategory}
                      onChange={(e) => setAchCategory(e.target.value as any)}
                      className="ewc-input ewc-input-sm w-full"
                    >
                      <option value="academic">Academic</option>
                      <option value="sports"></option>
                      <option value="cultural">Cultural</option>
                      <option value="institutional">Institutional</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Description *</label>
                  <textarea
                    rows={3}
                    value={achDesc}
                    onChange={(e) => setAchDesc(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <button
                  type="submit"
                  className="ewc-btn ewc-btn-primary w-full cursor-pointer"
                >
                  Save achievement
                </button>
              </form>

              <div className="ewc-card lg:col-span-2 p-4 space-y-2">
                <div className="font-bold text-slate-900">Saved achievements</div>
                {websiteConfig.achievements.length === 0 ? (
                  <p className="text-slate-500 py-6 text-center">No achievements added.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {websiteConfig.achievements.map((a) => (
                      <div key={a.id} className="py-2.5 flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900">
                            {a.titleBn} ({a.year})
                          </div>
                          <p className="text-slate-600 mt-0.5">{a.descriptionBn}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateWebsiteConfig((prev) => ({
                              ...prev,
                              achievements: prev.achievements.filter((x) => x.id !== a.id),
                            }))
                          }
                          className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon ewc-btn-ghost-danger cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {contentSubTab === 'visibility' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div className="ewc-card p-5 space-y-3">
                <div className="font-bold text-slate-900">Public visibility</div>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(WEBSITE_PAGE_LABELS) as WebsitePageKey[]).map((key) => (
                    <label
                      key={key}
                      className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        disabled={key === 'home'}
                        checked={Boolean(websiteConfig.enabledPages[key])}
                        onChange={(e) =>
                          updateWebsiteConfig((prev) => ({
                            ...prev,
                            enabledPages: { ...prev.enabledPages, [key]: e.target.checked },
                          }))
                        }
                      />
                      <span>{WEBSITE_PAGE_LABELS[key]}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="ewc-card p-5 space-y-4">
                <div className="font-bold text-slate-900">
                  Data publishing & staff contact permissions (deny by default)
                </div>
                <div className="space-y-2">
                  {(
                    [
                      { key: 'showStudentStatistics', label: 'Student totals by class (no personal data)' },
                      { key: 'showPublishedExamResults', label: 'Published exam results summary' },
                      { key: 'showCcaClubsAndEvents', label: 'Co-curricular Clubs and Programs' },
                      { key: 'showFormerTeachers', label: 'Former teachers list' },
                      { key: 'showFormerCommittees', label: 'Previous School Boards' },
                      { key: 'showFeeStructure', label: 'Public fee schedule' },
                    ] as const
                  ).map((opt) => (
                    <label key={opt.key} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(websiteConfig.entityVisibility[opt.key])}
                        onChange={(e) =>
                          updateWebsiteConfig((prev) => ({
                            ...prev,
                            entityVisibility: {
                              ...prev.entityVisibility,
                              [opt.key]: e.target.checked,
                            },
                          }))
                        }
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="font-semibold text-slate-800">
                    Teachers whose work phone / email may be shown publicly:
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                    {(staff || [])
                      .filter((s) => (s.status || 'active') === 'active')
                      .map((s) => {
                        const allowed = websiteConfig.entityVisibility.publishStaffContactIds.includes(
                          s.id
                        );
                        return (
                          <label key={s.id} className="flex items-center gap-2 text-[11px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={allowed}
                              onChange={(e) =>
                                updateWebsiteConfig((prev) => {
                                  const set = new Set(prev.entityVisibility.publishStaffContactIds);
                                  if (e.target.checked) set.add(s.id);
                                  else set.delete(s.id);
                                  return {
                                    ...prev,
                                    entityVisibility: {
                                      ...prev.entityVisibility,
                                      publishStaffContactIds: Array.from(set),
                                    },
                                  };
                                })
                              }
                            />
                            <span>
                              {s.nameBn || s.name} ({s.designationBn || s.designation})
                            </span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: APPEARANCE & NAVIGATION */}
      {activeTab === 'appearance' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="ewc-card p-5 space-y-4">
            <div className="font-bold text-slate-900">Brand, colours & font</div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {liveBundle.institution.logoUrl && (
                  <img
                    src={liveBundle.institution.logoUrl}
                    alt="Logo"
                    className="w-10 h-10 object-contain rounded border border-slate-200 bg-white p-0.5"
                  />
                )}
                <div>
                  <div className="font-semibold text-slate-800">Institution's Logo</div>
                  <div className="text-[11px] text-slate-500">
                    Comes from School Settings
                  </div>
                </div>
              </div>
              <Link
                to="/institution/settings"
                className="text-indigo-700 font-semibold hover:underline"
              >
                Change →
              </Link>
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-slate-700">School colours</div>
              <div className="grid grid-cols-2 gap-2">
                {COLOR_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() =>
                      updateWebsiteConfig((prev) => ({
                        ...prev,
                        appearance: {
                          ...prev.appearance,
                          primaryColor: p.primary,
                          accentColor: p.accent,
                        },
                      }))
                    }
                    className="p-2.5 rounded-lg border border-slate-200 hover:border-slate-400 flex items-center gap-2 cursor-pointer text-left"
                  >
                    <span className="w-4 h-4 rounded-full shrink-0" style={{ background: p.primary }} />
                    <span className="w-4 h-4 rounded-full shrink-0" style={{ background: p.accent }} />
                    <span className="font-semibold text-slate-800">{p.name}</span>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="space-y-1">
                  <span className="block font-semibold text-slate-700"> </span>
                  <input
                    type="color"
                    value={websiteConfig.appearance.primaryColor}
                    onChange={(e) =>
                      updateWebsiteConfig((prev) => ({
                        ...prev,
                        appearance: { ...prev.appearance, primaryColor: e.target.value },
                      }))
                    }
                    className="w-full h-9 rounded border border-slate-300 cursor-pointer"
                  />
                </label>
                <label className="space-y-1">
                  <span className="block font-semibold text-slate-700">Accent colour</span>
                  <input
                    type="color"
                    value={websiteConfig.appearance.accentColor}
                    onChange={(e) =>
                      updateWebsiteConfig((prev) => ({
                        ...prev,
                        appearance: { ...prev.appearance, accentColor: e.target.value },
                      }))
                    }
                    className="w-full h-9 rounded border border-slate-300 cursor-pointer"
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Website font</label>
              <select
                value={websiteConfig.appearance.primaryFont}
                onChange={(e) =>
                  updateWebsiteConfig((prev) => ({
                    ...prev,
                    appearance: { ...prev.appearance, primaryFont: e.target.value as any },
                  }))
                }
                className="ewc-input w-full"
              >
                <option value="Inter">Inter</option>
                <option value="Roboto">Roboto</option>
                <option value="Merriweather">Merriweather</option>
                <option value="Playfair Display">Playfair Display</option>
              </select>
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={websiteConfig.appearance.showRegistrationNoInHeader}
                  onChange={(e) =>
                    updateWebsiteConfig((prev) => ({
                      ...prev,
                      appearance: { ...prev.appearance, showRegistrationNoInHeader: e.target.checked },
                    }))
                  }
                />
                <span>Show the registration number</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={websiteConfig.appearance.showAddressInHeader}
                  onChange={(e) =>
                    updateWebsiteConfig((prev) => ({
                      ...prev,
                      appearance: { ...prev.appearance, showAddressInHeader: e.target.checked },
                    }))
                  }
                />
                <span>Show the address</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={websiteConfig.appearance.showNoticeTicker}
                  onChange={(e) =>
                    updateWebsiteConfig((prev) => ({
                      ...prev,
                      appearance: { ...prev.appearance, showNoticeTicker: e.target.checked },
                    }))
                  }
                />
                <span>Notice ticker (published notices)</span>
              </label>
            </div>
          </div>

          <div className="space-y-4">
            <div className="ewc-card p-5 space-y-3">
              <div className="font-bold text-slate-900">Section order & visibility</div>
              <div className="space-y-1.5">
                {[...websiteConfig.homeSections]
                  .sort((a, b) => a.order - b.order)
                  .map((sec, idx, arr) => (
                    <div
                      key={sec.key}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/70"
                    >
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sec.visible}
                          onChange={(e) =>
                            updateWebsiteConfig((prev) => ({
                              ...prev,
                              homeSections: prev.homeSections.map((s) =>
                                s.key === sec.key ? { ...s, visible: e.target.checked } : s
                              ),
                            }))
                          }
                        />
                        <span className="font-semibold text-slate-800">
                          {HOME_SECTION_LABELS_BN[sec.key] || sec.key}
                        </span>
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            updateWebsiteConfig((prev) => ({
                              ...prev,
                              homeSections: moveItemOrder(arr, idx, -1),
                            }))
                          }
                          className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === arr.length - 1}
                          onClick={() =>
                            updateWebsiteConfig((prev) => ({
                              ...prev,
                              homeSections: moveItemOrder(arr, idx, 1),
                            }))
                          }
                          className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SEO & METADATA */}
      {activeTab === 'seo' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="ewc-card p-5 space-y-3">
            <div className="font-bold text-slate-900">Domain, metadata & search</div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Public URL (for canonical links and sitemaps)
              </label>
              <input
                type="url"
                placeholder="https://www.yourschool.edu"
                value={websiteConfig.seo.siteUrl}
                onChange={(e) =>
                  updateWebsiteConfig((prev) => ({
                    ...prev,
                    seo: { ...prev.seo, siteUrl: e.target.value },
                  }))
                }
                className="ewc-input w-full"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Page title (meta title)</label>
              <input
                type="text"
                placeholder={liveBundle.institution.nameBn}
                value={websiteConfig.seo.metaTitleBn}
                onChange={(e) =>
                  updateWebsiteConfig((prev) => ({
                    ...prev,
                    seo: { ...prev.seo, metaTitleBn: e.target.value },
                  }))
                }
                className="ewc-input w-full"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Page description (meta description)
              </label>
              <textarea
                rows={3}
                value={websiteConfig.seo.metaDescriptionBn}
                onChange={(e) =>
                  updateWebsiteConfig((prev) => ({
                    ...prev,
                    seo: { ...prev.seo, metaDescriptionBn: e.target.value },
                  }))
                }
                className="ewc-input w-full"
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={websiteConfig.seo.robotsAllowIndex}
                onChange={(e) =>
                  updateWebsiteConfig((prev) => ({
                    ...prev,
                    seo: { ...prev.seo, robotsAllowIndex: e.target.checked },
                  }))
                }
              />
              <span>Allow search engines (Google/Bing/AI) to index the site (robots: index,follow)</span>
            </label>
          </div>

          <div className="ewc-card p-5 space-y-3">
            <div className="font-bold text-slate-900">robots.txt and sitemap.xml preview</div>
            <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] overflow-x-auto">
              {staticPreviewArtifact?.files['robots.txt'] || '—'}
            </pre>
            <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] max-h-56 overflow-auto">
              {staticPreviewArtifact?.files['sitemap.xml'] || '—'}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 5: LIVE PREVIEW */}
      {activeTab === 'preview' && (
        <div className="space-y-3">
          <div className="ewc-card flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewViewport('desktop')}
                className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 font-semibold cursor-pointer ${
                  previewViewport === 'desktop' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'

                }`}
              >
                <Monitor className="w-3.5 h-3.5" /> Desktop
              </button>
              <button
                type="button"
                onClick={() => setPreviewViewport('tablet')}
                className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 font-semibold cursor-pointer ${
                  previewViewport === 'tablet' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'

                }`}
              >
                <Tablet className="w-3.5 h-3.5" /> Tablet
              </button>
              <button
                type="button"
                onClick={() => setPreviewViewport('mobile')}
                className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 font-semibold cursor-pointer ${
                  previewViewport === 'mobile' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'

                }`}
              >
                <Smartphone className="w-3.5 h-3.5" /> Mobile
              </button>
            </div>
            <div className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Public view (no personal data)</span>
            </div>
          </div>

          <div className="bg-slate-200/70 rounded-2xl p-3 flex justify-center overflow-x-auto">
            <div
              className="ewc-card overflow-hidden transition-all"
              style={{
                width:
                  previewViewport === 'mobile'

                    ? '390px'
                    : previewViewport === 'tablet'
                    ? '768px'
                    : '100%',
                minHeight: '640px',

              }}
            >
              <PublicWebsiteRenderer bundle={liveBundle} mode="preview" />
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: DEPLOYMENT (MODE A & MODE B) */}
      {activeTab === 'deploy' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          {/* Deployment Mode A: GitHub -> Cloudflare Pages Static Site */}
          <div className="ewc-card p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Mode 1: Static site (GitHub → Cloudflare Pages)
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Builds a fast, secure static site (HTML/CSS/JSON/sitemap) from the approved data.
                </p>
              </div>
              {staticPreviewArtifact && (
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px] shrink-0">
                  {staticPreviewArtifact.pageCount}  •{' '}
                  {Math.max(1, Math.round(staticPreviewArtifact.totalBytes / 1024))} KB
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadStaticZip}
                className="ewc-btn ewc-btn-primary cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Static Site ZIP Download (Offline)</span>
              </button>
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-3">
              <div className="font-bold text-slate-800">GitHub repository config</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Owner / Org</label>
                  <input
                    type="text"
                    placeholder="my-school-org"
                    value={websiteConfig.githubDeploy.repoOwner}
                    onChange={(e) =>
                      updateWebsiteConfig((prev) => ({
                        ...prev,
                        githubDeploy: { ...prev.githubDeploy, repoOwner: e.target.value },
                      }))
                    }
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Repository</label>
                  <input
                    type="text"
                    placeholder="school-website"
                    value={websiteConfig.githubDeploy.repoName}
                    onChange={(e) =>
                      updateWebsiteConfig((prev) => ({
                        ...prev,
                        githubDeploy: { ...prev.githubDeploy, repoName: e.target.value },
                      }))
                    }
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Branch</label>
                  <input
                    type="text"
                    placeholder="main"
                    value={websiteConfig.githubDeploy.branch}
                    onChange={(e) =>
                      updateWebsiteConfig((prev) => ({
                        ...prev,
                        githubDeploy: { ...prev.githubDeploy, branch: e.target.value },
                      }))
                    }
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  GitHub fine-grained token (current session only — not saved in the database)
                </label>
                <input
                  type="password"
                  autoComplete="off"
                  placeholder="github_pat_..."
                  value={githubToken}
                  onChange={(e) => setGithubToken(e.target.value)}
                  className="ewc-input ewc-input-sm w-full font-mono"
                />
              </div>

              {githubVerifyMsg && (
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-700">
                  {githubVerifyMsg}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isVerifyingGithub}
                  onClick={handleVerifyGithub}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
                >
                  {isVerifyingGithub && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Verify</span>
                </button>
                {canDeploy && (
                  <button
                    type="button"
                    disabled={isDeployingGithub}
                    onClick={handleDeployToGithub}
                    className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                  >
                    {isDeployingGithub ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <UploadCloud className="w-3.5 h-3.5" />
                    )}
                    <span>Push to GitHub</span>
                  </button>
                )}
              </div>

              {websiteConfig.githubDeploy.lastCommitSha && (
                <div className="text-[11px] text-slate-600 pt-1">
                  OverallEnd : {new Date(websiteConfig.githubDeploy.lastDeployedAt || '').toLocaleString('en-GB')}{' '}
                  •{' '}
                  <a
                    href={websiteConfig.githubDeploy.lastCommitUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-700 font-mono hover:underline"
                  >
                    {websiteConfig.githubDeploy.lastCommitSha.slice(0, 8)}
                  </a>
                </div>
              )}

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 space-y-1">
                <div className="font-bold text-slate-900">Cloudflare Pages setup:</div>
                <div>1. Cloudflare Dashboard → Workers & Pages → Create → Connect to Git.</div>
                <div>2. Choose the GitHub repository and branch.</div>
                <div>3. Framework preset: <code>None</code>, Build command: empty, Build output directory: <code>/</code>.</div>
                <div>4. Every push then updates the live site on Cloudflare automatically.</div>
              </div>
            </div>
          </div>

          {/* Deployment Mode B: Full eWebCity Edu Hosting */}
          <div className="ewc-card p-5 space-y-4 h-fit">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Mode 2: Full eWebCity Edu server (public site + protected app)
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                One Node.js server hosts the public site and the role-protected eWebCity Edu app.
              </p>
            </div>

            <div className="space-y-2 text-[11px]">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-800">Public site (read-only)</div>
                  <code className="text-emerald-700">#/site</code> •{' '}
                  <code className="text-slate-600">GET /api/public/website</code>
                </div>
                <a
                  href="#/site"
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" /> 
                </a>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2">
                <Lock className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-800">Private application security</div>
                  <p className="text-slate-600 mt-0.5 leading-relaxed">
                    All administration is protected by <code>useAuthStore</code> and role permissions. The <code>/api/public/website</code> endpoint serves only the privacy-checked, approved public snapshot; student, ID and financial data are never exposed.
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 space-y-1">
                <div className="font-bold text-slate-900">Hosting profile:</div>
                <div>• Node.js 20+ VPS / Docker (<code>deployment/Dockerfile</code>) or a reverse proxy (Nginx/Caddy + TLS).</div>
                <div>• Ordinary PHP shared hosting cannot run the full eWebCity Edu server — use <strong>Mode 1 (static ZIP / Cloudflare Pages)</strong> instead.</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Website;
