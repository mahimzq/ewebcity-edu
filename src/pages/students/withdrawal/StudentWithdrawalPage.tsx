/**
 * Unified Student Withdrawal & Transfer Certificate Workspace
 * Route: /students/withdrawal (Student → Student Withdrawal)
 *
 * Strictly follows eWebCity Edu's clean, compact, task-oriented workspace architecture:
 * - Tab 1: Applications (Applications + contextual Review & Decision)
 * - Tab 2: Done Certificate (Issued Certificates + Archive/Letter/Acknowledgement/Delivery)
 * - Tab 3: Distribution Register (Confirmed Deliveries Distribution Register + Dynamic PDF/Print/Excel)
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  LogOut,
  Plus,
  Search,
  Settings,
  FileText,
  Send,
  Printer,
  Download,
  FileSpreadsheet,
  Eye,
  Inbox,
} from 'lucide-react';
import { db } from '../../../db/database';
import { useAppStore } from '../../../store/useAppStore';
import { ModulePageHeader } from '../../../components/common/ModulePageHeader';
import { checkPermission } from '../../../security/guard';
import {
  PublicTcIntakeSubmission,
  RegisterPaperSize,
  TransferApplication,
  TransferApplicationStatus,
  TransferCertificateRecord,
  TransferDeliveryRecord,
  WithdrawalModuleSettings,
} from '../../../types/withdrawal';
import {
  APPLICATION_STATUS_LABELS_BN,
  DEFAULT_WITHDRAWAL_SETTINGS,
  loadWithdrawalSettings,
} from '../../../services/withdrawalDefaults';
import { formatDateLongBn } from '../../../services/withdrawalResolvers';
import { importPublicIntakeAsApplication } from '../../../services/withdrawalService';
import { findClass, findSection } from '../../../utils/academicRelations';
import { recordAuditEvent } from '../../../security/auditLog';
import { useAuthStore } from '../../../store/useAuthStore';
import { NewApplicationModal } from './modals/NewApplicationModal';
import { ApplicationReviewModal } from './modals/ApplicationReviewModal';
import { CertificateArchiveModal } from './modals/CertificateArchiveModal';
import { DeliveryConfirmModal } from './modals/DeliveryConfirmModal';
import { WithdrawalSettingsModal } from './modals/WithdrawalSettingsModal';
import { DistributionRegisterDocument } from './documents/DistributionRegisterDocument';
import { paginateDistributionRegister } from './utils/registerPagination';
import {
  downloadDistributionRegisterPdf,
  exportDistributionRegisterExcel,
  triggerIsolatedPrint,
} from './utils/withdrawalPdfExporter';
import { toast } from '../../../utils/toast';

type WorkspaceTab = 'applications' | 'certificates' | 'register';

function getStatusBadgeClass(status: TransferApplicationStatus | string): string {
  switch (status) {
    case 'approved':
    case 'delivered':
    case 'completed':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'issued':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'under_review':
    case 'submitted':
      return 'bg-slate-100 text-slate-800 border-slate-300';
    case 'correction_required':
    case 'draft':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'rejected':
    case 'revoked':
    case 'cancelled':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export const StudentWithdrawalPage: React.FC = () => {
  const {
    students,
    institution,
    academicClasses,
    academicSections,
    academicSessions,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('applications');
  const [settings, setSettings] = useState<WithdrawalModuleSettings>(DEFAULT_WITHDRAWAL_SETTINGS);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [regSessionId, setRegSessionId] = useState('');
  const [regClassId, setRegClassId] = useState('');
  const [regSectionId, setRegSectionId] = useState('');
  const [regDateFrom, setRegDateFrom] = useState('');
  const [regDateTo, setRegDateTo] = useState('');
  const [regPaperSize, setRegPaperSize] = useState<RegisterPaperSize>('a4');
  const [showRegisterSheetPreview, setShowRegisterSheetPreview] = useState(false);

  // Modals
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [reviewAppId, setReviewAppId] = useState<string | null>(null);
  const [archiveCertId, setArchiveCertId] = useState<string | null>(null);
  const [deliverCert, setDeliverCert] = useState<TransferCertificateRecord | null>(null);
  const [exporting, setExporting] = useState(false);

  // Public Website Intake queue (only shown when integrated backend has pending online submissions)
  const [publicIntakes, setPublicIntakes] = useState<PublicTcIntakeSubmission[]>([]);
  const [intakeMatchStudent, setIntakeMatchStudent] = useState<Record<string, string>>({});

  const registerPrintRef = useRef<HTMLDivElement>(null);

  const canCreate = checkPermission('withdrawal:create');
  const canDeliver = checkPermission('withdrawal:deliver');
  const canExportRegister = checkPermission('withdrawal:export_register');
  const canManageSettings = checkPermission('withdrawal:manage_settings');

  useEffect(() => {
    loadWithdrawalSettings().then((loaded) => {
      setSettings(loaded);
      setRegPaperSize(loaded.registerPaperSize || 'a4');
    });
  }, []);

  // Best-effort check for online intake queue when integrated Express backend is active
  useEffect(() => {
    let active = true;
    const token = typeof window !== 'undefined' ? window.localStorage.getItem('sessionToken') : '';
    const role = useAuthStore.getState().activeRole || '';
    fetch('/api/withdrawal/public-intake', {
      headers: {
        'X-Requested-With': 'EWebCityEduApp',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(role ? { 'x-ewebcity-edu-role': role } : {}),
      },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.items)) {
          setPublicIntakes(
            data.items.filter((i: PublicTcIntakeSubmission) => i.status === 'pending_verification')
          );
        }
      })
      .catch(() => {
        // Offline-first: ignore silently when backend isn't running
      });
    return () => {
      active = false;
    };
  }, []);

  const applications = useLiveQuery(
    () =>
      db.tcApplications
        .toArray()
        .then((rows) => rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))),
    [],
    [] as TransferApplication[]
  );

  const certificates = useLiveQuery(
    () =>
      db.transferCertificates
        .toArray()
        .then((rows) => rows.sort((a, b) => (b.issuedAt || '').localeCompare(a.issuedAt || ''))),
    [],
    [] as TransferCertificateRecord[]
  );

  const deliveries = useLiveQuery(
    () =>
      db.transferDeliveries
        .where('confirmationStatus')
        .equals('confirmed')
        .toArray()
        .then((rows) =>
          rows.sort((a, b) => {
            const d = a.deliveryDate.localeCompare(b.deliveryDate);
            return d !== 0 ? d : a.confirmedAt.localeCompare(b.confirmedAt);
          })
        ),
    [],
    [] as TransferDeliveryRecord[]
  );

  const studentById = useMemo(() => {
    const map = new Map(students.map((s) => [s.id, s]));
    return map;
  }, [students]);

  const deliveryByCertId = useMemo(() => {
    const map = new Map<string, TransferDeliveryRecord>();
    for (const d of deliveries) {
      map.set(d.certificateId, d);
    }
    return map;
  }, [deliveries]);

  const appById = useMemo(() => {
    const map = new Map<string, TransferApplication>();
    for (const a of applications) {
      map.set(a.id, a);
    }
    return map;
  }, [applications]);

  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      if (statusFilter !== 'all' && app.status !== statusFilter) return false;
      if (!q) return true;
      const st = studentById.get(app.studentId);
      const hay = [
        app.applicationNo,
        app.applicantName,
        app.applicantMobile,
        st?.name,
        st?.nameBn,
        st?.studentId,
        st?.fatherName,
        st?.fatherNameBn,
        st?.motherName,
        st?.motherNameBn,
        st?.roll,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [applications, statusFilter, searchQuery, studentById]);

  const filteredCertificates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return certificates.filter((cert) => {
      if (!q) return true;
      const s = cert.snapshot.student;
      const hay = [
        cert.tcNumber,
        cert.memoNo,
        s.nameBn,
        s.nameEn,
        s.studentId,
        s.fatherNameBn,
        s.motherNameBn,
        cert.snapshot.withdrawal.applicationNo,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [certificates, searchQuery]);

  const filteredRegisterEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deliveries.filter((rec) => {
      const s = rec.registerSnapshot;
      if (regSessionId && s.academicSessionId !== regSessionId) return false;
      if (regClassId && s.classId !== regClassId) return false;
      if (regSectionId && s.sectionId !== regSectionId) return false;
      if (regDateFrom && s.deliveryDateIso < regDateFrom) return false;
      if (regDateTo && s.deliveryDateIso > regDateTo) return false;
      if (!q) return true;
      const hay = [
        s.studentNameBn,
        s.fatherNameBn,
        s.motherNameBn,
        s.tcNumber,
        s.applicationNo,
        s.boardRegistrationNo,
        rec.studentId,
        rec.recipientName,
        s.contactMobile,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [deliveries, regSessionId, regClassId, regSectionId, regDateFrom, regDateTo, searchQuery]);

  const registerPages = useMemo(
    () => paginateDistributionRegister(filteredRegisterEntries, { paperSize: regPaperSize }),
    [filteredRegisterEntries, regPaperSize]
  );

  const activeReviewApp = reviewAppId ? applications.find((a) => a.id === reviewAppId) || null : null;
  const activeArchiveCert = archiveCertId
    ? certificates.find((c) => c.id === archiveCertId) || null
    : null;

  const handleExportRegisterPdf = async () => {
    if (!canExportRegister) {
      toast.error('Distribution Register Export Dones Permission none.');
      return;
    }
    setExporting(true);
    try {
      await downloadDistributionRegisterPdf(institution, filteredRegisterEntries, regPaperSize);
      const actor = useAuthStore.getState();
      recordAuditEvent({
        eventType: 'WITHDRAWAL_REGISTER_EXPORTED',
        userId: actor.currentUser?.id,
        username: actor.currentUser?.username,
        role: actor.activeRole || undefined,
        action: 'EXPORT_TC_REGISTER_PDF',

        status: 'SUCCESS',

        severity: 'LOW',

        details: { rowCount: filteredRegisterEntries.length, paperSize: regPaperSize },
      });
      toast.success('Distribution register PDF downloaded.');
    } catch (err: any) {
      toast.error(err?.message || 'PDF export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportRegisterExcel = async () => {
    if (!canExportRegister) {
      toast.error('Distribution Register Export Dones Permission none.');
      return;
    }
    setExporting(true);
    try {
      await exportDistributionRegisterExcel(filteredRegisterEntries);
      const actor = useAuthStore.getState();
      recordAuditEvent({
        eventType: 'WITHDRAWAL_REGISTER_EXPORTED',
        userId: actor.currentUser?.id,
        username: actor.currentUser?.username,
        role: actor.activeRole || undefined,
        action: 'EXPORT_TC_REGISTER_EXCEL',

        status: 'SUCCESS',

        severity: 'LOW',

        details: { rowCount: filteredRegisterEntries.length },
      });
      toast.success('Distribution register Excel file downloaded.');
    } catch (err: any) {
      toast.error(err?.message || 'Excel export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleImportPublicIntake = async (intake: PublicTcIntakeSubmission) => {
    const matchedStudentId = intakeMatchStudent[intake.id];
    if (!matchedStudentId) {
      toast.error('Select the student.');
      return;
    }
    try {
      const app = await importPublicIntakeAsApplication(intake, matchedStudentId);
      setPublicIntakes((prev) => prev.filter((i) => i.id !== intake.id));
      // Best-effort server acknowledgement so imported public intake is not re-queued
      try {
        const token = typeof window !== 'undefined' ? window.localStorage.getItem('sessionToken') : '';
        const role = useAuthStore.getState().activeRole || '';
        await fetch(`/api/withdrawal/public-intake/${encodeURIComponent(intake.id)}`, {
          method: 'PATCH',

          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'EWebCityEduApp',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(role ? { 'x-ewebcity-edu-role': role } : {}),
          },
          body: JSON.stringify({
            status: 'imported',

            linkedApplicationId: app.id,
            linkedApplicationNo: app.applicationNo,
            publicStatusMessageBn: `UpNo's Application (${app.applicationNo}) Institution's Verification  Attached .`,
          }),
        });
      } catch {
        // Offline-first: local import already succeeded
      }
      toast.success(`Online application (${intake.trackingRef}) linked to: ${app.applicationNo}`);
      setReviewAppId(app.id);
    } catch (err: any) {
      toast.error(err?.message || 'The online application could not be added.');
    }
  };

  return (
    <div className="space-y-4">
      <ModulePageHeader
        title="Student Withdrawal & Transfer Certificate"
        subtitle="Applications, verification, transfer certificates, official letters and the delivery register"
        icon={<LogOut className="w-5 h-5" />}
        breadcrumbs={[
          { label: 'Student', to: '/students' },
          { label: 'Student Withdrawal' },
        ]}
        tabs={
          <div className="flex items-center gap-1.5">
            {[
              {
                id: 'applications' as const,
                label: `Applications (${String(applications.length)})`,
              },
              {
                id: 'certificates' as const,
                label: `Issued certificates (${String(certificates.length)})`,
              },
              {
                id: 'register' as const,
                label: `Distribution Register (${String(deliveries.length)})`,
              },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        }
        actions={
          <div className="flex items-center gap-2">
            {canManageSettings && (
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                Policy
              </button>
            )}
            {canCreate && (
              <button
                type="button"
                onClick={() => setIsNewModalOpen(true)}
                className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New Application
              </button>
            )}
          </div>
        }
      />

      {/* Pending Public Website Intake Banner (only shown when genuine submissions exist) */}
      {activeTab === 'applications' && publicIntakes.length > 0 && canCreate && (
        <div className="bg-sky-50 border border-sky-200 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-sky-900">
            <Inbox className="w-4 h-4 text-sky-700" />
            Online and From  Verificationeligible Application ({String(publicIntakes.length)})
          </div>
          <div className="space-y-2">
            {publicIntakes.map((intake) => (
              <div
                key={intake.id}
                className="bg-white border border-sky-200 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-sky-800">{intake.trackingRef}</span> —{' '}
                  <strong>{intake.studentNameInput}</strong> ({intake.classInput}, Roll:{' '}
                  {intake.rollInput || '—'}) • Applicant: {intake.applicantName} (
                  {intake.applicantMobile})
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={intakeMatchStudent[intake.id] || ''}
                    onChange={(e) =>
                      setIntakeMatchStudent((prev) => ({ ...prev, [intake.id]: e.target.value }))
                    }
                    className="ewc-input ewc-input-sm max-w-[220px]"
                  >
                    <option value="">Select the student...</option>
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.nameBn || st.name} ({st.studentId})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleImportPublicIntake(intake)}
                    className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                  >
                    or add
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Single Unified Filter Toolbar */}
      <div className="ewc-card p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'applications'

                  ? 'Application No., Students Name, ID, Father/Mother Name...'
                  : activeTab === 'certificates'
                    ? ' Certificate no., memorandum no., student name or ID...'
                    : 'Name, parent, TC no., application no....'
              }
              className="ewc-input ewc-input-sm w-full pl-9"
            />
          </div>

          {activeTab === 'applications' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="ewc-input ewc-input-sm ewc-input-auto"
            >
              <option value="all">All Status</option>
              {(Object.keys(APPLICATION_STATUS_LABELS_BN) as TransferApplicationStatus[]).map((st) => (
                <option key={st} value={st}>
                  {APPLICATION_STATUS_LABELS_BN[st]}
                </option>
              ))}
            </select>
          )}

          {activeTab === 'register' && (
            <>
              <select
                value={regSessionId}
                onChange={(e) => setRegSessionId(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="">All Session</option>
                {academicSessions.map((ses) => (
                  <option key={ses.id} value={ses.id}>
                    {ses.nameBn || ses.name}
                  </option>
                ))}
              </select>

              <select
                value={regClassId}
                onChange={(e) => setRegClassId(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="">All Class</option>
                {academicClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.nameBn || cls.name}
                  </option>
                ))}
              </select>

              <select
                value={regSectionId}
                onChange={(e) => setRegSectionId(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="">All Section</option>
                {academicSections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.nameBn || sec.name}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={regDateFrom}
                onChange={(e) => setRegDateFrom(e.target.value)}
                title="Distribution date (from)"
                className="ewc-input ewc-input-sm ewc-input-auto"
              />
              <input
                type="date"
                value={regDateTo}
                onChange={(e) => setRegDateTo(e.target.value)}
                title="Distribution date (until)"
                className="ewc-input ewc-input-sm ewc-input-auto"
              />
            </>
          )}
        </div>

        {/* Register-specific Print & Export Actions */}
        {activeTab === 'register' && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={regPaperSize}
              onChange={(e) => setRegPaperSize(e.target.value as RegisterPaperSize)}
              className="ewc-input ewc-input-sm ewc-input-auto"
              title="Registers "
            >
              <option value="a4">A4 Landscape</option>
              <option value="letter">Letter Landscape</option>
              <option value="legal">Legal Landscape</option>
            </select>

            <button
              type="button"
              onClick={() => setShowRegisterSheetPreview((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                showRegisterSheetPreview
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {showRegisterSheetPreview ? 'List ' : 'Print Preview'}
            </button>

            {canExportRegister && (
              <>
                <button
                  type="button"
                  disabled={exporting || filteredRegisterEntries.length === 0}
                  onClick={() => {
                    if (showRegisterSheetPreview && registerPrintRef.current) {
                      triggerIsolatedPrint(
                        registerPrintRef.current,
                        'TC Distribution Register',
                        'landscape',
                        regPaperSize
                      );
                    } else {
                      setShowRegisterSheetPreview(true);
                      setTimeout(() => {
                        if (registerPrintRef.current) {
                          triggerIsolatedPrint(
                            registerPrintRef.current,
                            'TC Distribution Register',
                            'landscape',
                            regPaperSize
                          );
                        }
                      }, 250);
                    }
                  }}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>

                <button
                  type="button"
                  disabled={exporting || filteredRegisterEntries.length === 0}
                  onClick={handleExportRegisterExcel}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Excel
                </button>

                <button
                  type="button"
                  disabled={exporting || filteredRegisterEntries.length === 0}
                  onClick={handleExportRegisterPdf}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {exporting ? 'create ...' : 'Register PDF'}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* VIEW 1: APPLICATIONS TABLE */}
      {activeTab === 'applications' && (
        <div className="ewc-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ewc-table w-full text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="px-4 py-2.5">Application Reference</th>
                  <th className="px-4 py-2.5">Student after</th>
                  <th className="px-4 py-2.5">Class and Roll</th>
                  <th className="px-4 py-2.5">Application date</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Activities</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredApplications.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      No withdrawal applications yet. Create one with{' '}
                      <strong>“New Application”</strong>.
                    </td>
                  </tr>
                ) : (
                  filteredApplications.map((app) => {
                    const st = studentById.get(app.studentId);
                    const cls = findClass(app.classId || st?.class, academicClasses);
                    const sec = findSection(app.sectionId || st?.section, academicSections);
                    return (
                      <tr key={app.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <div className="font-mono font-semibold text-slate-900">
                            {app.applicationNo}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {app.source === 'public_website' ? 'Online and' : 'Internal'}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900">
                            {st?.nameBn || st?.name || 'Student'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Father: {st?.fatherNameBn || st?.fatherName || '—'} • ID:{' '}
                            <span className="font-mono">{st?.studentId || app.studentId}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-800">
                          {cls?.nameBn || app.academicAssessment?.classNameBn || st?.class || '—'}
                          {sec?.nameBn ? ` (${sec.nameBn})` : ''} • Roll{' '}
                          {String(st?.roll || app.academicAssessment?.classRoll || '—')}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">
                          {formatDateLongBn(app.applicationDate)}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold ${getStatusBadgeClass(
                              app.status
                            )}`}
                          >
                            {APPLICATION_STATUS_LABELS_BN[app.status]}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setReviewAppId(app.id)}
                              className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
                            >
                              {app.status === 'submitted' || app.status === 'under_review'
                                ? 'review'
                                : app.status === 'approved'
                                  ? 'Certificate '
                                  : 'Details'}
                            </button>
                            {app.certificateId && (
                              <button
                                type="button"
                                onClick={() => setArchiveCertId(app.certificateId!)}
                                className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer"
                              >
                                Certificate
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: ISSUED CERTIFICATES TABLE */}
      {activeTab === 'certificates' && (
        <div className="ewc-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ewc-table w-full text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="px-4 py-2.5"> Number and Memorandum</th>
                  <th className="px-4 py-2.5">Student after</th>
                  <th className="px-4 py-2.5">Class and Roll</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Activities</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCertificates.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      No transfer certificates issued yet.
                    </td>
                  </tr>
                ) : (
                  filteredCertificates.map((cert) => {
                    const s = cert.snapshot.student;
                    const delivery = deliveryByCertId.get(cert.id);
                    return (
                      <tr key={cert.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <div className="font-mono font-bold text-slate-900">{cert.tcNumber}</div>
                          <div className="text-[11px] text-slate-500">{cert.memoNo}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900">{s.nameBn}</div>
                          <div className="text-[11px] text-slate-500">
                            Father: {s.fatherNameBn} • ID:{' '}
                            <span className="font-mono">{s.studentId}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-800">
                          {s.classNameBn}
                          {s.sectionNameBn ? ` (${s.sectionNameBn})` : ''} • Roll{' '}
                          {String(s.classRoll || '—')}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">
                          {formatDateLongBn(cert.issueDate)}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold ${getStatusBadgeClass(
                              cert.status
                            )}`}
                          >
                            {cert.status === 'delivered'
                              ? 'Delivered'
                              : cert.status === 'issued'
                                ? 'Delivered'
                                : cert.status === 'revoked'
                                  ? 'Cancelled'
                                  : 'Each'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setArchiveCertId(cert.id)}
                              className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              Certificate and 
                            </button>
                            {cert.status === 'issued' && !delivery && canDeliver && (
                              <button
                                type="button"
                                onClick={() => setDeliverCert(cert)}
                                className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                              >
                                <Send className="w-3.5 h-3.5" />
                                Mark delivered
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 3: DISTRIBUTION REGISTER (CONFIRMED DELIVERIES ONLY) */}
      {activeTab === 'register' && (
        <>
          {showRegisterSheetPreview ? (
            <div className="bg-slate-100 border border-slate-200 rounded-xl p-4 overflow-x-auto">
              <div ref={registerPrintRef}>
                <DistributionRegisterDocument
                  institution={institution}
                  pages={registerPages}
                  paperSize={regPaperSize}
                />
              </div>
            </div>
          ) : (
            <div className="ewc-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="ewc-table w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <th className="px-3 py-2.5 w-12">Order</th>
                      <th className="px-3 py-2.5">Student, Father and Mother Name</th>
                      <th className="px-3 py-2.5">Class, Roll and Date of Birth</th>
                      <th className="px-3 py-2.5">Current Address</th>
                      <th className="px-3 py-2.5">Application date & no.</th>
                      <th className="px-3 py-2.5"> No., accept and Mobile</th>
                      <th className="px-3 py-2.5 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRegisterEntries.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                          No delivery records yet. Delivered certificates are added to
                          the delivery register automatically.
                        </td>
                      </tr>
                    ) : (
                      filteredRegisterEntries.map((rec, idx) => {
                        const s = rec.registerSnapshot;
                        return (
                          <tr key={rec.id} className="hover:bg-slate-50/70 align-top">
                            <td className="px-3 py-2.5 font-semibold text-slate-700">
                              {String(String(idx + 1).padStart(2, '0'))}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-semibold text-slate-900">{s.studentNameBn}</div>
                              <div className="text-[11px] text-slate-600">{s.fatherNameBn}</div>
                              <div className="text-[11px] text-slate-600">{s.motherNameBn}</div>
                            </td>
                            <td className="px-3 py-2.5 text-slate-800">
                              <div>{s.classSectionGroupBn}</div>
                              <div>Roll: {s.rollBn}</div>
                              <div className="text-[11px] text-slate-600">{s.dobBn}</div>
                            </td>
                            <td className="px-3 py-2.5 text-slate-700">
                              <div>{s.villageBn}</div>
                              <div className="text-[11px]">
                                {s.postOfficeBn}, {s.subdivisionDistrictBn}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-slate-700">
                              <div>{s.applicationDateBn}</div>
                              <div className="font-mono text-[11px] text-slate-600">
                                {s.boardRegistrationNo}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-mono font-bold text-slate-900">{s.tcNumber}</div>
                              <div className="text-slate-700">{s.deliveryDateBn}</div>
                              <div className="font-mono text-[11px] text-slate-600">
                                {s.contactMobile}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => setArchiveCertId(rec.certificateId)}
                                className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
                              >
                                Save/Preserve
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {filteredRegisterEntries.length > 0 && (
                <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-600 flex items-center justify-between">
                  <span>
                    Total Done Distribution: <strong>{String(filteredRegisterEntries.length)}</strong>{' '}
                    person(s)
                  </span>
                  <span>
                    Print that ({regPaperSize.toUpperCase()} Landscape):{' '}
                    <strong>{String(registerPages.length)}</strong> that
                  </span>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Modals */}
      <NewApplicationModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        settings={settings}
        onCreated={(app) => {
          setActiveTab('applications');
          setReviewAppId(app.id);
        }}
      />

      <ApplicationReviewModal
        application={activeReviewApp}
        settings={settings}
        onClose={() => setReviewAppId(null)}
        onUpdated={() => {
          // Dexie useLiveQuery auto-refreshes
        }}
        onCertificateIssued={(cert) => {
          setReviewAppId(null);
          setActiveTab('certificates');
          setArchiveCertId(cert.id);
        }}
        onOpenCertificate={(certId) => {
          setReviewAppId(null);
          setArchiveCertId(certId);
        }}
      />

      <CertificateArchiveModal
        certificate={activeArchiveCert}
        application={activeArchiveCert ? appById.get(activeArchiveCert.applicationId) : null}
        delivery={activeArchiveCert ? deliveryByCertId.get(activeArchiveCert.id) : null}
        onClose={() => setArchiveCertId(null)}
        onCertificateUpdated={(updated) => {
          setArchiveCertId(updated.id);
        }}
        onDeliveryUpdated={() => {
          // Dexie useLiveQuery auto-refreshes
        }}
        onRequestDeliver={(cert) => {
          setArchiveCertId(null);
          setDeliverCert(cert);
        }}
      />

      <DeliveryConfirmModal
        certificate={deliverCert}
        application={deliverCert ? appById.get(deliverCert.applicationId) : null}
        onClose={() => setDeliverCert(null)}
        onDelivered={() => {
          setActiveTab('register');
        }}
      />

      <WithdrawalSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onSaved={(saved) => {
          setSettings(saved);
          setRegPaperSize(saved.registerPaperSize);
        }}
      />
    </div>
  );
};

export default StudentWithdrawalPage;
