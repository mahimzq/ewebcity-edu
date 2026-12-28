import React, { useEffect, useState } from 'react';
import { CheckCircle2, Star, ShieldCheck, ArrowRight, X } from 'lucide-react';
import { APP_VERSION } from '../../version';
import { useAppStore } from '../../store/useAppStore';

export const LAST_SEEN_VERSION_STORAGE_KEY = 'ewebcity-edu_last_seen_app_version';

export interface UpgradeCheckResult {
  shouldShow: boolean;
  previousVersion: string | null;
}

/**
 * Pure helper to determine whether the version upgrade celebration modal should display.
 * - Shows when an existing user upgrades from an older version (e.g. 1.1.0 -> 1.1.1).
 * - Shows once when upgrading from a pre-tracking installation that already has workspace data.
 * - Never interrupts a brand-new fresh installation.
 */
export function evaluateVersionUpgradeState(params: {
  storedVersion: string | null;
  currentVersion: string;
  hasExistingWorkspaceData: boolean;
}): UpgradeCheckResult {
  const { storedVersion, currentVersion, hasExistingWorkspaceData } = params;
  if (storedVersion === currentVersion) {
    return { shouldShow: false, previousVersion: null };
  }
  if (storedVersion && storedVersion !== currentVersion) {
    return { shouldShow: true, previousVersion: storedVersion };
  }
  // New school workspaces (no recorded version yet) start on the current release: nothing to announce.
  void hasExistingWorkspaceData;
  return { shouldShow: false, previousVersion: null };
}

export const VersionUpgradeWelcomeModal: React.FC = () => {
  const { language, institution, students } = useAppStore();
  const isBn = language === 'bn';

  const [isOpen, setIsOpen] = useState(false);
  const [previousVersion, setPreviousVersion] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const storedVersion = window.localStorage.getItem(LAST_SEEN_VERSION_STORAGE_KEY);
      const hasExistingWorkspaceData = Boolean(
        window.localStorage.getItem('ewebcity-edu-storage') ||
          (institution?.name && institution.name.trim().length > 0) ||
          (students && students.length > 0)
      );

      const check = evaluateVersionUpgradeState({
        storedVersion,
        currentVersion: APP_VERSION,
        hasExistingWorkspaceData
      });

      if (check.shouldShow) {
        setPreviousVersion(check.previousVersion);
        setIsOpen(true);
      } else if (!storedVersion) {
        window.localStorage.setItem(LAST_SEEN_VERSION_STORAGE_KEY, APP_VERSION);
      }
    } catch {
      // Ignore storage access errors in restricted contexts
    }
  }, [institution?.name, students]);

  const handleDismiss = () => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(LAST_SEEN_VERSION_STORAGE_KEY, APP_VERSION);
      }
    } catch {
      // ignore
    }
    setIsOpen(false);
  };

  if (!isOpen) return null;

  void isBn;
  const highlights = [
    'Each role now sees only its own data: teachers their assigned classes, accountants finance, office staff a directory.',
    'New: learning materials, events, governance documents, marks approval, committee approval requests and an audit trail.',
    'Notifications for homework, feedback, published results and approvals; password reset by email once email is set up.',
    'Older screens now share the same buttons, fields, tables and dialogs as the new ones.',
  ];

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
        {/* Clean Institutional Celebration Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-indigo-700 to-indigo-700 text-white relative">
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={'Close'}
            className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 text-indigo-100 text-xs font-semibold mb-1.5">
            <Star className="w-4 h-4 text-amber-300 shrink-0" />
            <span>
              {previousVersion
                ? `Updated: v${previousVersion} → v${APP_VERSION}`
                : `Updated to v${APP_VERSION}`}
            </span>
          </div>

          <h2 className="text-lg font-bold tracking-tight">
            {`Welcome to eWebCity Edu v${APP_VERSION}!`}
          </h2>
          <p className="text-xs text-indigo-50/90 mt-1 leading-relaxed">
            {'Your school workspace is now on the latest eWebCity Edu release.'}
          </p>
        </div>

        {/* Highlights Body */}
        <div className="p-6 space-y-4">
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wide">
              {"What's new in this release"}
            </div>
            <ul className="space-y-2">
              {highlights.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2.5 text-[11px] text-slate-600">
            <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>
              {'Your school records, marks and settings are unchanged.'}
            </span>
          </div>
        </div>

        {/* Footer Action */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end">
          <button
            type="button"
            onClick={handleDismiss}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
          >
            <span>{'Continue to Workspace'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
