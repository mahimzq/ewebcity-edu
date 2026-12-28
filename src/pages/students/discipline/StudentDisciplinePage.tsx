import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  HeartHandshake,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { db } from '../../../db/database';
import { useAppStore } from '../../../store/useAppStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { hasRolePermission } from '../../../security/permissions';
import { ModulePageHeader } from '../../../components/common/ModulePageHeader';
import { KpiStrip } from '../../../components/ui/KpiStrip';
import {
  createDisciplineIncident,
  deleteDisciplineIncident,
  updateDisciplineIncident,
} from '../../../services/institutionalOperationsService';
import {
  DisciplineActionType,
  DisciplineCategory,
  DisciplineIncidentRecord,
  DisciplineSeverity,
  DisciplineStatus,
} from '../../../types';
import { findClass, isClassMatch } from '../../../utils/academicRelations';
import {
  exportInstitutionalTablePdf,
  exportReactElementToPdf,
  formatInstitutionAddressLine,
  resolveHeadmasterSignatory,
} from '../../../utils/institutionalPrintPdf';
import { exportSecureSpreadsheet } from '../../../utils/secureSpreadsheet';
import { isActiveStudent } from '../../../utils/studentStatus';
import { toast } from '../../../utils/toast';

export const StudentDisciplinePage: React.FC = () => {
  const language = useAppStore((s) => s.language);
  const institution = useAppStore((s) => s.institution);
  const staff = useAppStore((s) => s.staff);
  const students = useAppStore((s) => s.students);
  const academicClasses = useAppStore((s) => s.academicClasses);

  const activeRole = useAuthStore((s) => s.activeRole);
  const currentUser = useAuthStore((s) => s.currentUser);
  const canManage = hasRolePermission(
    activeRole,
    'students:discipline',
    currentUser?.allowedModules
  );

  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? String(v) : String(v));

  const [activeTab, setActiveTab] = useState<'register' | 'summary'>('register');

  const records =
    useLiveQuery(async () => {
      const all = await db.disciplineRecords.toArray();
      return all.sort((a, b) => b.incidentDate.localeCompare(a.incidentDate));
    }, []) || [];

  const studentMap = useMemo(() => {
    const map = new Map<string, (typeof students)[number]>();
    (students || []).forEach((s) => map.set(s.id, s));
    return map;
  }, [students]);

  const staffMap = useMemo(() => {
    const map = new Map<string, (typeof staff)[number]>();
    (staff || []).forEach((s) => map.set(s.id, s));
    return map;
  }, [staff]);

  // Filters
  const [filterClassId, setFilterClassId] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterSeverity, setFilterSeverity] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Summary lookup
  const [summaryClassId, setSummaryClassId] = useState<string>('all');
  const [summaryStudentId, setSummaryStudentId] = useState<string>('');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [modalClassFilter, setModalClassFilter] = useState<string>('all');
  const [formStudentId, setFormStudentId] = useState<string>('');
  const [formDate, setFormDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [formCategory, setFormCategory] = useState<DisciplineCategory>('classroom_conduct');
  const [formSeverity, setFormSeverity] = useState<DisciplineSeverity>('minor');
  const [formTitle, setFormTitle] = useState<string>('');
  const [formDescription, setFormDescription] = useState<string>('');
  const [formReportedBy, setFormReportedBy] = useState<string>('');
  const [formAction, setFormAction] = useState<DisciplineActionType>('counseling');
  const [formCounselor, setFormCounselor] = useState<string>('');
  const [formGuardianNotified, setFormGuardianNotified] = useState<boolean>(false);
  const [formMeetingDate, setFormMeetingDate] = useState<string>('');
  const [formFollowUpDate, setFormFollowUpDate] = useState<string>('');
  const [formResolutionNote, setFormResolutionNote] = useState<string>('');
  const [formStatus, setFormStatus] = useState<DisciplineStatus>('open');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const categoryLabel = (c: DisciplineCategory) => {
    const map: Record<DisciplineCategory, [string, string]> = {
      attendance_truancy: ['Absent / class ', 'Attendance / Truancy'],

      uniform_code: ['Form and Discipline Rule', 'Uniform & Dress Code'],

      classroom_conduct: ['Classs Conduct', 'Classroom Conduct'],

      exam_misconduct: ['Exams', 'Exam Misconduct'],

      property_damage: ['Institutions Position ', 'Property Damage'],

      bullying_harassment: [' / bullying', 'Bullying / Harassment'],

      other: ['Other', 'Other'],

    };
    return isBn ? map[c][0] : map[c][1];
  };

  const severityLabel = (s: DisciplineSeverity) => {
    const map: Record<DisciplineSeverity, [string, string]> = {
      minor: ['General', 'Minor'],

      moderate: ['', 'Moderate'],

      major: ['', 'Major'],

      critical: [' ', 'Critical'],

    };
    return isBn ? map[s][0] : map[s][1];
  };

  const actionLabel = (a: DisciplineActionType) => {
    const map: Record<DisciplineActionType, [string, string]> = {
      verbal_warning: [' to ', 'Verbal Warning'],

      written_warning: ['written ', 'Written Warning'],

      guardian_summon: ['Guardian ', 'Guardian Summon'],

      counseling: ['counseling and ', 'Counseling Session'],

      probation: ['Conduct Base (Base)', 'Behavioral Probation'],

      fine_restitution: ['Fill ', 'Restitution'],

      suspension: [' to ', 'Temporary Suspension'],

    };
    return isBn ? map[a][0] : map[a][1];
  };

  const statusLabel = (st: DisciplineStatus) => {
    const map: Record<DisciplineStatus, [string, string]> = {
      open: ['Ongoing', 'Open'],

      counseling: ['counseling ', 'In Counseling'],

      monitoring: ['Base', 'Monitoring'],

      resolved: ['Resolved', 'Resolved'],

    };
    return isBn ? map[st][0] : map[st][1];
  };

  const openCreateModal = () => {
    setEditingId(null);
    setModalClassFilter('all');
    setFormStudentId('');
    setFormDate(new Date().toISOString().split('T')[0]);
    setFormCategory('classroom_conduct');
    setFormSeverity('minor');
    setFormTitle('');
    setFormDescription('');
    setFormReportedBy('');
    setFormAction('counseling');
    setFormCounselor('');
    setFormGuardianNotified(false);
    setFormMeetingDate('');
    setFormFollowUpDate('');
    setFormResolutionNote('');
    setFormStatus('open');
    setIsModalOpen(true);
  };

  const openEditModal = (rec: DisciplineIncidentRecord) => {
    setEditingId(rec.id);
    setModalClassFilter('all');
    setFormStudentId(rec.studentId);
    setFormDate(rec.incidentDate);
    setFormCategory(rec.category);
    setFormSeverity(rec.severity);
    setFormTitle(rec.title);
    setFormDescription(rec.description);
    setFormReportedBy(rec.reportedByStaffId || '');
    setFormAction(rec.actionTaken);
    setFormCounselor(rec.counselorStaffId || '');
    setFormGuardianNotified(rec.guardianNotified);
    setFormMeetingDate(rec.guardianMeetingDate || '');
    setFormFollowUpDate(rec.followUpDate || '');
    setFormResolutionNote(rec.resolutionNote || '');
    setFormStatus(rec.status);
    setIsModalOpen(true);
  };

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    if (!formStudentId || !formTitle.trim()) {
      toast.error(
        'Student and title are required.'
      );
      return;
    }

    setIsSaving(true);
    try {
      if (editingId) {
        await updateDisciplineIncident(editingId, {
          studentId: formStudentId,
          incidentDate: formDate,
          category: formCategory,
          severity: formSeverity,
          title: formTitle.trim(),
          description: formDescription.trim(),
          reportedByStaffId: formReportedBy || undefined,
          actionTaken: formAction,
          counselorStaffId: formCounselor || undefined,
          guardianNotified: formGuardianNotified,
          guardianMeetingDate: formMeetingDate || undefined,
          followUpDate: formFollowUpDate || undefined,
          resolutionNote: formResolutionNote.trim() || undefined,
          status: formStatus,
        });
        toast.success('Record updated.');
      } else {
        await createDisciplineIncident({
          studentId: formStudentId,
          incidentDate: formDate,
          category: formCategory,
          severity: formSeverity,
          title: formTitle.trim(),
          description: formDescription.trim(),
          reportedByStaffId: formReportedBy || undefined,
          actionTaken: formAction,
          counselorStaffId: formCounselor || undefined,
          guardianNotified: formGuardianNotified,
          guardianMeetingDate: formMeetingDate || undefined,
          followUpDate: formFollowUpDate || undefined,
          resolutionNote: formResolutionNote.trim() || undefined,
          status: formStatus,
        });
        toast.success('Case recorded.');
      }
      setIsModalOpen(false);
    } catch (err) {
      toast.error((err as Error).message || 'Save failed');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (filterClassId !== 'all' && !isClassMatch({ classId: r.classId }, filterClassId, academicClasses)) {
        return false;
      }
      if (filterStatus !== 'all' && r.status !== filterStatus) return false;
      if (filterSeverity !== 'all' && r.severity !== filterSeverity) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const st = studentMap.get(r.studentId);
      return (
        r.caseNo.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        (st?.name && st.name.toLowerCase().includes(q)) ||
        (st?.nameBn && st.nameBn.includes(q)) ||
        (st?.studentId && st.studentId.toLowerCase().includes(q))
      );
    });
  }, [records, filterClassId, filterStatus, filterSeverity, searchQuery, academicClasses, studentMap]);

  const handlePrintGuardianLetter = async (rec: DisciplineIncidentRecord) => {
    const st = studentMap.get(rec.studentId);
    const cls = findClass(rec.classId || st?.classId || st?.class, academicClasses);
    const head = resolveHeadmasterSignatory(institution, staff, isBn);
    const counselor = rec.counselorStaffId ? staffMap.get(rec.counselorStaffId) : undefined;
    const instName = isBn
      ? institution?.nameBn || institution?.name || 'Education Institution'
      : institution?.name || 'Educational Institution';
    const addr = formatInstitutionAddressLine(institution, isBn);

    const doc = (
      <div
        data-pdf-page="true"
        style={{
          width: '794px',

          minHeight: '1123px',

          padding: '48px 56px',

          boxSizing: 'border-box',

          backgroundColor: '#ffffff',

          color: '#0f172a',

          display: 'flex',

          flexDirection: 'column',

          justifyContent: 'space-between',

          fontFamily: "'Inter', 'Inter', system-ui, sans-serif",

        }}
      >
        <div>
          <div
            style={{
              textAlign: 'center',

              borderBottom: '2px solid #0f172a',

              paddingBottom: '12px',

              marginBottom: '18px',

            }}
          >
            <div style={{ fontSize: '22px', fontWeight: 800 }}>{instName}</div>
            {addr && <div style={{ fontSize: '12.5px', color: '#334155' }}>{addr}</div>}
            {institution?.registrationNo && (
              <div style={{ fontSize: '11.5px', color: '#475569' }}>
                Reg. No.: {fmt(institution.registrationNo)}
              </div>
            )}
          </div>

          <div
            style={{
              display: 'flex',

              justifyContent: 'space-between',

              fontSize: '12px',

              fontWeight: 600,
              marginBottom: '22px',

            }}
          >
            <div>
              {'Case No: '}
              {rec.caseNo}
            </div>
            <div>
              {'Date: '}
              {fmt(rec.incidentDate)}
            </div>
          </div>

          <div style={{ fontSize: '13px', marginBottom: '18px', lineHeight: 1.6 }}>
            <div>{'To,'}</div>
            <div style={{ fontWeight: 700 }}>
              {st?.guardianName || st?.fatherNameBn || st?.fatherName || ('Respected Guardian')}
            </div>
            <div>
              {'Student:'}{' '}
              <strong>{isBn ? st?.nameBn || st?.name : st?.name}</strong> (ID:{' '}
              {st?.studentId || '-'}, {'Class:'}{' '}
              {isBn ? cls?.nameBn || cls?.name || st?.class : cls?.name || st?.class},{' '}
              {'Roll:'} {fmt(st?.roll || '-')})
            </div>
          </div>

          <div style={{ fontSize: '14px', fontWeight: 700, marginBottom: '14px' }}>
            {`Subject: Student Conduct & Counseling Notification (${rec.title})`}
          </div>

          <p style={{ fontSize: '13px', lineHeight: 1.75, marginBottom: '14px' }}>
            {`Dear Guardian, this is to inform you that on ${rec.incidentDate}, a matter concerning "${categoryLabel(rec.category)}" was recorded regarding your ward.`}
          </p>

          <div
            style={{
              border: '1px solid #cbd5e1',

              backgroundColor: '#f8fafc',

              borderRadius: '8px',

              padding: '14px',

              fontSize: '12.5px',

              lineHeight: 1.65,
              marginBottom: '16px',

            }}
          >
            <div>
              <strong>{'Details:'}</strong> {rec.description || rec.title}
            </div>
            <div style={{ marginTop: '6px' }}>
              <strong>{'Action Taken:'}</strong>{' '}
              {actionLabel(rec.actionTaken)} ({severityLabel(rec.severity)})
            </div>
            {rec.guardianMeetingDate && (
              <div style={{ marginTop: '6px' }}>
                <strong>{'Guardian Meeting Date:'}</strong>{' '}
                {fmt(rec.guardianMeetingDate)}
              </div>
            )}
            {rec.resolutionNote && (
              <div style={{ marginTop: '6px' }}>
                <strong>{'Counseling Note:'}</strong>{' '}
                {rec.resolutionNote}
              </div>
            )}
          </div>

          <p style={{ fontSize: '13px', lineHeight: 1.7 }}>
            {'We sincerely appreciate your cooperation in guiding the student toward positive academic and personal growth.'}
          </p>
        </div>

        <div
          style={{
            display: 'flex',

            justifyContent: 'space-between',

            alignItems: 'flex-end',

            paddingTop: '40px',

            fontSize: '12px',

          }}
        >
          <div style={{ borderTop: '1px solid #475569', paddingTop: '4px', minWidth: '155px', textAlign: 'center' }}>
            {counselor
              ? `${counselor.name} (Counselor)`
              : 'Class Teacher / Counselor'}
          </div>
          <div style={{ textAlign: 'center', minWidth: '180px' }}>
            {head.signature && (
              <img
                src={head.signature}
                alt="Signature"
                style={{ height: '34px', objectFit: 'contain', margin: '0 auto 3px auto', display: 'block' }}
              />
            )}
            <div style={{ borderTop: '1px solid #0f172a', paddingTop: '4px', fontWeight: 700 }}>
              {head.name || head.title}
            </div>
            {head.name && <div style={{ fontSize: '11px', color: '#475569' }}>{head.title}</div>}
          </div>
        </div>
      </div>
    );

    await exportReactElementToPdf(doc, `Guardian_Notice_${rec.caseNo}.pdf`);
  };

  const handleExportRegisterPdf = async () => {
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      orientation: 'landscape',

      title: 'Student Discipline & Counseling Register',

      columns: [
        { header: 'Case No', width: '95px' },
        { header: 'Date', align: 'center', width: '80px' },
        { header: 'Student & Class' },
        { header: 'Category & Title' },
        { header: 'Severity', align: 'center', width: '75px' },
        { header: 'Action Taken', width: '120px' },
        { header: 'Status', align: 'center', width: '85px' },
      ],
      rows: filteredRecords.map((r) => {
        const st = studentMap.get(r.studentId);
        const cls = findClass(r.classId, academicClasses);
        return [
          r.caseNo,
          fmt(r.incidentDate),
          `${isBn ? st?.nameBn || st?.name || '-' : st?.name || '-'} (${
            isBn ? cls?.nameBn || cls?.name || st?.class || '' : cls?.name || st?.class || ''

          })`,
          `${categoryLabel(r.category)}: ${r.title}`,
          severityLabel(r.severity),
          actionLabel(r.actionTaken),
          statusLabel(r.status),
        ];
      }),
      filename: 'Student_Discipline_Register.pdf',

      leftSignLabel: 'Discipline Convener',

    });
  };

  const handleExportExcel = () => {
    const header = [
      'Case No',
      'Date',
      'Student ID',
      'Student Name',
      'Class',
      'Category',
      'Severity',
      'Title',
      'Action Taken',
      'Guardian Notified',
      'Status',
      'Resolution Note',
    ];
    const rows = filteredRecords.map((r) => {
      const st = studentMap.get(r.studentId);
      const cls = findClass(r.classId, academicClasses);
      return [
        r.caseNo,
        r.incidentDate,
        st?.studentId || '',

        st?.nameBn || st?.name || '',

        cls?.name || st?.class || '',

        categoryLabel(r.category),
        r.severity,
        r.title,
        actionLabel(r.actionTaken),
        r.guardianNotified ? 'Yes' : 'No',

        r.status,
        r.resolutionNote || '',

      ];
    });
    exportSecureSpreadsheet([header, ...rows], 'Discipline', 'Student_Discipline_Register.xlsx');
  };

  const modalStudents = useMemo(() => {
    return (students || []).filter(
      (s) =>
        isActiveStudent(s) &&
        (modalClassFilter === 'all' || isClassMatch(s, modalClassFilter, academicClasses))
    );
  }, [students, modalClassFilter, academicClasses]);

  const summaryCandidates = useMemo(() => {
    return (students || []).filter(
      (s) =>
        summaryClassId === 'all' || isClassMatch(s, summaryClassId, academicClasses)
    );
  }, [students, summaryClassId, academicClasses]);

  const selectedSummaryStudent = summaryStudentId ? studentMap.get(summaryStudentId) : undefined;
  const studentCases = useMemo(
    () => records.filter((r) => r.studentId === summaryStudentId),
    [records, summaryStudentId]
  );

  return (
    <div className="space-y-4">
      <ModulePageHeader
        title={'Discipline & Counseling'}
        subtitle={
          'Track behavioral incidents, counseling interventions, guardian notifications, and student conduct standing'
        }
        icon={<ShieldAlert className="w-4 h-4" />}
        breadcrumbs={[
          { label: 'Students', to: '/students' },
          { label: 'Discipline' },
        ]}
        actions={
          canManage ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="ewc-btn ewc-btn-primary ewc-btn-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{'New Case'}</span>
            </button>
          ) : undefined
        }
        tabs={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('register')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'register'

                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>
                {`Incident Register (${records.length})`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'summary'

                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>{'Student Conduct Lookup'}</span>
            </button>
          </div>
        }
      />

      <KpiStrip
        items={[
          {
            id: 'total',

            label: 'Total Cases',

            value: fmt(records.length),
            icon: ShieldAlert,
            accentClass: 'bg-slate-100 text-slate-700',

          },
          {
            id: 'open',

            label: 'Open / Monitoring',

            value: fmt(records.filter((r) => r.status !== 'resolved').length),
            icon: AlertTriangle,
            accentClass: 'bg-amber-50 text-amber-700',

          },
          {
            id: 'counseling',

            label: 'In Counseling',

            value: fmt(
              records.filter(
                (r) => r.status === 'counseling' || r.actionTaken === 'counseling'
              ).length
            ),
            icon: HeartHandshake,
            accentClass: 'bg-indigo-50 text-indigo-700',

          },
          {
            id: 'resolved',

            label: 'Resolved',

            value: fmt(records.filter((r) => r.status === 'resolved').length),
            icon: CheckCircle2,
            accentClass: 'bg-emerald-50 text-emerald-700',

          },
        ]}
      />

      {activeTab === 'register' && (
        <div className="ewc-card overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterClassId}
                onChange={(e) => setFilterClassId(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="all">{'All Classes'}</option>
                {academicClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isBn ? c.nameBn || c.name : c.name}
                  </option>
                ))}
              </select>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="all">{'All Statuses'}</option>
                <option value="open">{statusLabel('open')}</option>
                <option value="counseling">{statusLabel('counseling')}</option>
                <option value="monitoring">{statusLabel('monitoring')}</option>
                <option value="resolved">{statusLabel('resolved')}</option>
              </select>

              <select
                value={filterSeverity}
                onChange={(e) => setFilterSeverity(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="all">{'All Severities'}</option>
                <option value="minor">{severityLabel('minor')}</option>
                <option value="moderate">{severityLabel('moderate')}</option>
                <option value="major">{severityLabel('major')}</option>
                <option value="critical">{severityLabel('critical')}</option>
              </select>

              <div className="relative w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={'Search case or student...'}
                  className="ewc-input ewc-input-sm w-full pl-8"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={filteredRecords.length === 0}
                onClick={handleExportRegisterPdf}
                className="ewc-btn ewc-btn-primary ewc-btn-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                disabled={filteredRecords.length === 0}
                onClick={handleExportExcel}
                className="ewc-btn ewc-btn-secondary ewc-btn-sm"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {'No discipline or counseling records found.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="ewc-table w-full text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">{'Case & Date'}</th>
                    <th className="py-2.5 px-3">{'Student'}</th>
                    <th className="py-2.5 px-3">{'Incident'}</th>
                    <th className="py-2.5 px-3 text-center">{'Severity'}</th>
                    <th className="py-2.5 px-3">{'Action'}</th>
                    <th className="py-2.5 px-3 text-center">{'Status'}</th>
                    <th className="py-2.5 px-3 text-right">{'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecords.map((rec) => {
                    const st = studentMap.get(rec.studentId);
                    const cls = findClass(rec.classId, academicClasses);
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3">
                          <div className="font-mono font-bold text-slate-800">{rec.caseNo}</div>
                          <div className="text-[11px] text-slate-500">{fmt(rec.incidentDate)}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-800">
                            {isBn ? st?.nameBn || st?.name || '-' : st?.name || '-'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {st?.studentId} •{' '}
                            {isBn ? cls?.nameBn || cls?.name || st?.class : cls?.name || st?.class}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 max-w-[230px]">
                          <div className="font-semibold text-slate-800 truncate">{rec.title}</div>
                          <div className="text-[11px] text-slate-500">{categoryLabel(rec.category)}</div>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                              rec.severity === 'critical' || rec.severity === 'major'

                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : rec.severity === 'moderate'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {severityLabel(rec.severity)}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-700">
                          {actionLabel(rec.actionTaken)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {canManage ? (
                            <select
                              value={rec.status}
                              onChange={async (e) => {
                                await updateDisciplineIncident(rec.id, {
                                  status: e.target.value as DisciplineStatus,
                                });
                                toast.success(
                                  'Status updated'
                                );
                              }}
                              className={`border rounded-md px-2 py-1 text-[11px] font-semibold outline-none ${
                                rec.status === 'resolved'

                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  : 'bg-amber-50 border-amber-200 text-amber-800'
                              }`}
                            >
                              <option value="open">{statusLabel('open')}</option>
                              <option value="counseling">{statusLabel('counseling')}</option>
                              <option value="monitoring">{statusLabel('monitoring')}</option>
                              <option value="resolved">{statusLabel('resolved')}</option>
                            </select>
                          ) : (
                            <span>{statusLabel(rec.status)}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handlePrintGuardianLetter(rec)}
                              title={'Guardian Letter PDF'}
                              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(rec)}
                                  title={'Edit'}
                                  className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await deleteDisciplineIncident(rec.id);
                                    toast.success('Deleted');
                                  }}
                                  title={'Delete'}
                                  className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon ewc-btn-ghost-danger"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'summary' && (
        <div className="ewc-card p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {'Filter Class'}
              </label>
              <select
                value={summaryClassId}
                onChange={(e) => {
                  setSummaryClassId(e.target.value);
                  setSummaryStudentId('');
                }}
                className="ewc-input ewc-input-sm w-full"
              >
                <option value="all">{'All Classes'}</option>
                {academicClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isBn ? c.nameBn || c.name : c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {'Select Student'}
              </label>
              <select
                value={summaryStudentId}
                onChange={(e) => setSummaryStudentId(e.target.value)}
                className="ewc-input ewc-input-sm w-full"
              >
                <option value="">
                  {'-- Choose Student --'}
                </option>
                {summaryCandidates.map((s) => (
                  <option key={s.id} value={s.id}>
                    {isBn ? s.nameBn || s.name : s.name} ({s.studentId}) — {s.class}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedSummaryStudent && (
            <div className="border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {isBn
                      ? selectedSummaryStudent.nameBn || selectedSummaryStudent.name
                      : selectedSummaryStudent.name}{' '}
                    ({selectedSummaryStudent.studentId})
                  </div>
                  <div className="text-xs text-slate-500">
                    {selectedSummaryStudent.class} • {'Roll:'}{' '}
                    {fmt(selectedSummaryStudent.roll)}
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    studentCases.some((c) => c.status !== 'resolved')
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  }`}
                >
                  {studentCases.some((c) => c.status !== 'resolved')
                    ? 'Active Counseling / Monitoring'
                    : 'Satisfactory Conduct (Good Standing)'}
                </span>
              </div>

              {studentCases.length === 0 ? (
                <div className="text-xs text-emerald-700 font-medium py-4 text-center">
                  {'No disciplinary incidents recorded for this student.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {studentCases.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-800">
                          {c.caseNo} — {c.title} ({fmt(c.incidentDate)})
                        </div>
                        <div className="text-slate-600 mt-0.5">{c.description}</div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          {categoryLabel(c.category)} • {actionLabel(c.actionTaken)} •{' '}
                          {statusLabel(c.status)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePrintGuardianLetter(c)}
                        className="ewc-btn ewc-btn-outline ewc-btn-sm shrink-0"
                      >
                        PDF
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3 overflow-y-auto">
          <div className="ewc-modal w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingId
                  ? 'Edit Discipline & Counseling Case'
                  : 'New Discipline & Counseling Case'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRecord} className="flex-1 overflow-y-auto p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Class Filter'}
                  </label>
                  <select
                    value={modalClassFilter}
                    onChange={(e) => setModalClassFilter(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="all">{'All Classes'}</option>
                    {academicClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isBn ? c.nameBn || c.name : c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Student *'}
                  </label>
                  <select
                    required
                    value={formStudentId}
                    onChange={(e) => setFormStudentId(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="">
                      {'-- Choose Student --'}
                    </option>
                    {modalStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {isBn ? s.nameBn || s.name : s.name} ({s.studentId}) — {s.class}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Incident Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Category'}
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as DisciplineCategory)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="classroom_conduct">{categoryLabel('classroom_conduct')}</option>
                    <option value="attendance_truancy">{categoryLabel('attendance_truancy')}</option>
                    <option value="uniform_code">{categoryLabel('uniform_code')}</option>
                    <option value="exam_misconduct">{categoryLabel('exam_misconduct')}</option>
                    <option value="bullying_harassment">{categoryLabel('bullying_harassment')}</option>
                    <option value="property_damage">{categoryLabel('property_damage')}</option>
                    <option value="other">{categoryLabel('other')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Severity'}
                  </label>
                  <select
                    value={formSeverity}
                    onChange={(e) => setFormSeverity(e.target.value as DisciplineSeverity)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="minor">{severityLabel('minor')}</option>
                    <option value="moderate">{severityLabel('moderate')}</option>
                    <option value="major">{severityLabel('major')}</option>
                    <option value="critical">{severityLabel('critical')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Action Taken'}
                  </label>
                  <select
                    value={formAction}
                    onChange={(e) => setFormAction(e.target.value as DisciplineActionType)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="counseling">{actionLabel('counseling')}</option>
                    <option value="verbal_warning">{actionLabel('verbal_warning')}</option>
                    <option value="written_warning">{actionLabel('written_warning')}</option>
                    <option value="guardian_summon">{actionLabel('guardian_summon')}</option>
                    <option value="probation">{actionLabel('probation')}</option>
                    <option value="fine_restitution">{actionLabel('fine_restitution')}</option>
                    <option value="suspension">{actionLabel('suspension')}</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Summary Title *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder={
                      'Brief incident or counseling topic...'
                    }
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Detailed Description'}
                  </label>
                  <textarea
                    rows={2}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Reported By'}
                  </label>
                  <select
                    value={formReportedBy}
                    onChange={(e) => setFormReportedBy(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="">{'-- Optional --'}</option>
                    {staff.map((stf) => (
                      <option key={stf.id} value={stf.id}>
                        {isBn ? stf.nameBn || stf.name : stf.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Assigned Counselor'}
                  </label>
                  <select
                    value={formCounselor}
                    onChange={(e) => setFormCounselor(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="">{'-- Optional --'}</option>
                    {staff.map((stf) => (
                      <option key={stf.id} value={stf.id}>
                        {isBn ? stf.nameBn || stf.name : stf.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Guardian Meeting Date'}
                  </label>
                  <input
                    type="date"
                    value={formMeetingDate}
                    onChange={(e) => setFormMeetingDate(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Follow-up Date'}
                  </label>
                  <input
                    type="date"
                    value={formFollowUpDate}
                    onChange={(e) => setFormFollowUpDate(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <input
                    id="guardian-notified-chk"
                    type="checkbox"
                    checked={formGuardianNotified}
                    onChange={(e) => setFormGuardianNotified(e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600"
                  />
                  <label htmlFor="guardian-notified-chk" className="text-xs font-semibold text-slate-700">
                    {'Guardian Notified'}
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Status'}
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as DisciplineStatus)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="open">{statusLabel('open')}</option>
                    <option value="counseling">{statusLabel('counseling')}</option>
                    <option value="monitoring">{statusLabel('monitoring')}</option>
                    <option value="resolved">{statusLabel('resolved')}</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Counseling / Resolution Note'}
                  </label>
                  <textarea
                    rows={2}
                    value={formResolutionNote}
                    onChange={(e) => setFormResolutionNote(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm"
                >
                  {'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  {isSaving
                    ? 'Saving...'
                    : 'Save Case'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentDisciplinePage;
