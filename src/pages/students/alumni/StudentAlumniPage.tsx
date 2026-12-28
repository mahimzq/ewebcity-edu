import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Award,
  Briefcase,
  Download,
  Edit3,
  FileSpreadsheet,
  GraduationCap,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { db } from '../../../db/database';
import { useAppStore } from '../../../store/useAppStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { hasRolePermission } from '../../../security/permissions';
import { ModulePageHeader } from '../../../components/common/ModulePageHeader';
import { KpiStrip } from '../../../components/ui/KpiStrip';
import {
  deleteAlumniRecord,
  saveAlumniRecord,
  syncAlumniFromErp,
} from '../../../services/institutionalOperationsService';
import { AlumniExamType, AlumniRecord } from '../../../types';
import { getActiveCountryProfile } from '../../../constants/countryProfiles';
import {
  exportInstitutionalTablePdf,
  exportReactElementToPdf,
  formatInstitutionAddressLine,
  resolveHeadmasterSignatory,
} from '../../../utils/institutionalPrintPdf';
import { exportSecureSpreadsheet } from '../../../utils/secureSpreadsheet';
import { toast } from '../../../utils/toast';

const getExamTypes = (): AlumniExamType[] => [
  ...getActiveCountryProfile().exams.map(e => e.shortName),
  'Vocational',
  'Class Completion',
  'Other',
];

export const StudentAlumniPage: React.FC = () => {
  const language = useAppStore((s) => s.language);
  const institution = useAppStore((s) => s.institution);
  const staff = useAppStore((s) => s.staff);
  const academicGroups = useAppStore((s) => s.academicGroups);

  const activeRole = useAuthStore((s) => s.activeRole);
  const currentUser = useAuthStore((s) => s.currentUser);
  const canManage = hasRolePermission(
    activeRole,
    'students:alumni',
    currentUser?.allowedModules
  );

  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? String(v) : String(v));

  const alumniList =
    useLiveQuery(async () => {
      const list = await db.alumniRecords.toArray();
      return list.sort((a, b) => {
        const yrCmp = b.graduationYear.localeCompare(a.graduationYear);
        if (yrCmp !== 0) return yrCmp;
        return a.name.localeCompare(b.name);
      });
    }, []) || [];

  const [batchFilter, setBatchFilter] = useState<string>('all');
  const [examFilter, setExamFilter] = useState<string>('all');
  const [notableOnly, setNotableOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState<string>('');
  const [nameBn, setNameBn] = useState<string>('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [fatherName, setFatherName] = useState<string>('');
  const [motherName, setMotherName] = useState<string>('');
  const [graduationYear, setGraduationYear] = useState<string>(String(new Date().getFullYear()));
  const [passingExam, setPassingExam] = useState<AlumniExamType>('Class Completion');
  const [groupName, setGroupName] = useState<string>('');
  const [boardRollNo, setBoardRollNo] = useState<string>('');
  const [registrationNo, setRegistrationNo] = useState<string>('');
  const [gpa, setGpa] = useState<string>('');
  const [mobile, setMobile] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [presentAddress, setPresentAddress] = useState<string>('');
  const [higherEd, setHigherEd] = useState<string>('');
  const [degreeDept, setDegreeDept] = useState<string>('');
  const [occupation, setOccupation] = useState<string>('');
  const [organization, setOrganization] = useState<string>('');
  const [achievements, setAchievements] = useState<string>('');
  const [isNotable, setIsNotable] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const availableBatches = useMemo(() => {
    const set = new Set<string>();
    alumniList.forEach((a) => {
      if (a.graduationYear) set.add(a.graduationYear);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [alumniList]);

  const filteredAlumni = useMemo(() => {
    return alumniList.filter((a) => {
      if (batchFilter !== 'all' && a.graduationYear !== batchFilter) return false;
      if (examFilter !== 'all' && a.passingExam !== examFilter) return false;
      if (notableOnly && !a.isNotable) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        a.name.toLowerCase().includes(q) ||
        (a.nameBn && a.nameBn.includes(q)) ||
        (a.studentCode && a.studentCode.toLowerCase().includes(q)) ||
        (a.boardRollNo && a.boardRollNo.includes(q)) ||
        (a.mobile && a.mobile.includes(q)) ||
        (a.higherEducationInstitute && a.higherEducationInstitute.toLowerCase().includes(q)) ||
        (a.currentOccupation && a.currentOccupation.toLowerCase().includes(q)) ||
        (a.organizationName && a.organizationName.toLowerCase().includes(q))
      );
    });
  }, [alumniList, batchFilter, examFilter, notableOnly, searchQuery]);

  const handleSyncFromErp = async () => {
    if (!canManage) return;
    setIsSyncing(true);
    try {
      const res = await syncAlumniFromErp();
      toast.success(
        `ERP Sync complete: ${res.added} added, ${res.updated} enriched`
      );
    } catch (err) {
      toast.error((err as Error).message || 'Sync failed');
    } finally {
      setIsSyncing(false);
    }
  };

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setNameBn('');
    setGender('Male');
    setFatherName('');
    setMotherName('');
    setGraduationYear(String(new Date().getFullYear()));
    setPassingExam('Class Completion');
    setGroupName(academicGroups[0]?.name || '');
    setBoardRollNo('');
    setRegistrationNo('');
    setGpa('');
    setMobile('');
    setEmail('');
    setPresentAddress('');
    setHigherEd('');
    setDegreeDept('');
    setOccupation('');
    setOrganization('');
    setAchievements('');
    setIsNotable(false);
    setIsModalOpen(true);
  };

  const openEditModal = (rec: AlumniRecord) => {
    setEditingId(rec.id);
    setName(rec.name);
    setNameBn(rec.nameBn || '');
    setGender(rec.gender || 'Male');
    setFatherName(rec.fatherName || '');
    setMotherName(rec.motherName || '');
    setGraduationYear(rec.graduationYear);
    setPassingExam(rec.passingExam);
    setGroupName(rec.groupName || '');
    setBoardRollNo(rec.boardRollNo || '');
    setRegistrationNo(rec.registrationNo || '');
    setGpa(rec.gpa || '');
    setMobile(rec.mobile || '');
    setEmail(rec.email || '');
    setPresentAddress(rec.presentAddress || '');
    setHigherEd(rec.higherEducationInstitute || '');
    setDegreeDept(rec.currentDegreeOrDepartment || '');
    setOccupation(rec.currentOccupation || '');
    setOrganization(rec.organizationName || '');
    setAchievements(rec.achievementsNote || '');
    setIsNotable(Boolean(rec.isNotable));
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !name.trim()) return;
    setIsSaving(true);
    try {
      await saveAlumniRecord({
        id: editingId || undefined,
        name: name.trim(),
        nameBn: nameBn.trim() || undefined,
        gender,
        fatherName: fatherName.trim() || undefined,
        motherName: motherName.trim() || undefined,
        graduationYear: graduationYear.trim() || String(new Date().getFullYear()),
        passingExam,
        groupName: groupName.trim() || undefined,
        boardRollNo: boardRollNo.trim() || undefined,
        registrationNo: registrationNo.trim() || undefined,
        gpa: gpa.trim() || undefined,
        mobile: mobile.trim() || undefined,
        email: email.trim() || undefined,
        presentAddress: presentAddress.trim() || undefined,
        higherEducationInstitute: higherEd.trim() || undefined,
        currentDegreeOrDepartment: degreeDept.trim() || undefined,
        currentOccupation: occupation.trim() || undefined,
        organizationName: organization.trim() || undefined,
        achievementsNote: achievements.trim() || undefined,
        isNotable,
      });
      toast.success(
        'Alumni record saved.'
      );
      setIsModalOpen(false);
    } catch (err) {
      toast.error((err as Error).message || 'Save failed');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportDirectoryPdf = async () => {
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      orientation: 'landscape',

      title: 'Institutional Alumni Directory',

      subtitle:
        batchFilter !== 'all'

          ? `Batch: ${batchFilter}`
          : undefined,
      columns: [
        { header: 'SL', align: 'center', width: '42px' },
        { header: 'Name & Membership' },
        { header: 'Batch & Exam', align: 'center', width: '105px' },
        { header: 'Candidate No. & Result', align: 'center', width: '115px' },
        { header: 'Higher Education' },
        { header: 'Occupation & Org' },
        { header: 'Mobile', align: 'center', width: '98px' },
      ],
      rows: filteredAlumni.map((a, idx) => [
        fmt(idx + 1),
        `${isBn ? a.nameBn || a.name : a.name}${a.membershipNo ? ` (${a.membershipNo})` : ''}`,
        `${fmt(a.graduationYear)} (${a.passingExam})`,
        `${a.boardRollNo ? fmt(a.boardRollNo) : '-'}${a.gpa ? ` • ${fmt(a.gpa)}` : ''}`,
        [a.higherEducationInstitute, a.currentDegreeOrDepartment].filter(Boolean).join(' — ') || '-',
        [a.currentOccupation, a.organizationName].filter(Boolean).join(', ') || '-',
        a.mobile || '-',

      ]),
      filename: 'Alumni_Directory.pdf',

    });
  };

  const handleExportExcel = () => {
    const header = [
      'Membership No',
      'Name (EN)',
      'Name (BN)',
      'Gender',
      'Graduation Year',
      'Passing Exam',
      'Group',
      'Candidate No.',
      'Registration No',
      'Result',
      'Higher Education',
      'Department/Degree',
      'Occupation',
      'Organization',
      'Mobile',
      'Email',
      'Address',
      'Notable',
    ];
    const rows = filteredAlumni.map((a) => [
      a.membershipNo || '',

      a.name,
      a.nameBn || '',

      a.gender,
      a.graduationYear,
      a.passingExam,
      a.groupName || '',

      a.boardRollNo || '',

      a.registrationNo || '',

      a.gpa || '',

      a.higherEducationInstitute || '',

      a.currentDegreeOrDepartment || '',

      a.currentOccupation || '',

      a.organizationName || '',

      a.mobile || '',

      a.email || '',

      a.presentAddress || '',

      a.isNotable ? 'Yes' : 'No',

    ]);
    exportSecureSpreadsheet([header, ...rows], 'Alumni', 'Alumni_Directory.xlsx');
  };

  const handlePrintProfilePdf = async (rec: AlumniRecord) => {
    const head = resolveHeadmasterSignatory(institution, staff, isBn);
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

              marginBottom: '22px',

            }}
          >
            <div style={{ fontSize: '22px', fontWeight: 800 }}>{instName}</div>
            {addr && <div style={{ fontSize: '12.5px', color: '#334155' }}>{addr}</div>}
          </div>

          <div
            style={{
              textAlign: 'center',

              fontSize: '17px',

              fontWeight: 800,
              marginBottom: '20px',

            }}
          >
            {'Alumni Registration Profile Sheet'}
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <tbody>
              {[
                ['Membership No', rec.membershipNo || '-'],
                ['Full Name', `${rec.nameBn ? `${rec.nameBn} (${rec.name})` : rec.name}`],
                [isBn ? 'Father Name' : "Fathers Name", rec.fatherName || '-'],
                [isBn ? 'Mother Name' : "Mothers Name", rec.motherName || '-'],
                ['Batch & Exam', `${fmt(rec.graduationYear)} (${rec.passingExam})`],
                ['Group', rec.groupName || '-'],
                ['Candidate & Reg. No.', `${rec.boardRollNo || '-'} / ${rec.registrationNo || '-'}`],
                ['Result', rec.gpa ? fmt(rec.gpa) : '-'],
                ['Higher Education', [rec.higherEducationInstitute, rec.currentDegreeOrDepartment].filter(Boolean).join(' — ') || '-'],
                ['Occupation & Organization', [rec.currentOccupation, rec.organizationName].filter(Boolean).join(', ') || '-'],
                ['Contact', [rec.mobile, rec.email].filter(Boolean).join(' • ') || '-'],
                ['Address', rec.presentAddress || '-'],
                ['Achievements', rec.achievementsNote || '-'],
              ].map(([k, v], i) => (
                <tr key={i}>
                  <td
                    style={{
                      border: '1px solid #cbd5e1',

                      padding: '8px 10px',

                      width: '34%',

                      fontWeight: 700,
                      backgroundColor: '#f8fafc',

                    }}
                  >
                    {k}
                  </td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '8px 10px' }}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div
          style={{
            display: 'flex',

            justifyContent: 'space-between',

            alignItems: 'flex-end',

            paddingTop: '36px',

            fontSize: '12px',

          }}
        >
          <div style={{ borderTop: '1px solid #475569', paddingTop: '4px', minWidth: '150px', textAlign: 'center' }}>
            {'Alumnus Signature'}
          </div>
          <div style={{ textAlign: 'center', minWidth: '180px' }}>
            {head.signature && (
              <img
                src={head.signature}
                alt="Signature"
                style={{ height: '32px', objectFit: 'contain', margin: '0 auto 3px auto', display: 'block' }}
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

    await exportReactElementToPdf(doc, `Alumni_Profile_${rec.membershipNo || rec.id}.pdf`);
  };

  return (
    <div className="space-y-4">
      <ModulePageHeader
        title={'Alumni Directory & Tracer'}
        subtitle={
          'Alumni register by year, national examination results, further studies and careers'
        }
        icon={<GraduationCap className="w-4 h-4" />}
        breadcrumbs={[
          { label: 'Students', to: '/students' },
          { label: 'Alumni' },
        ]}
        actions={
          canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isSyncing}
                onClick={handleSyncFromErp}
                className="ewc-btn ewc-btn-outline ewc-btn-sm"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>
                  {'Sync Graduated Records'}
                </span>
              </button>
              <button
                type="button"
                onClick={openAddModal}
                className="ewc-btn ewc-btn-primary ewc-btn-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{'Add Alumnus'}</span>
              </button>
            </div>
          ) : undefined
        }
      />

      <KpiStrip
        items={[
          {
            id: 'total',

            label: 'Registered Alumni',

            value: fmt(alumniList.length),
            icon: Users,
            accentClass: 'bg-indigo-50 text-indigo-700',

          },
          {
            id: 'batches',

            label: 'Graduation Batches',

            value: fmt(availableBatches.length),
            icon: GraduationCap,
            accentClass: 'bg-slate-100 text-slate-700',

          },
          {
            id: 'higher_ed',

            label: 'Higher Education Tracked',

            value: fmt(alumniList.filter((a) => Boolean(a.higherEducationInstitute)).length),
            icon: Award,
            accentClass: 'bg-emerald-50 text-emerald-700',

          },
          {
            id: 'career',

            label: 'Career / Notable Alumni',

            value: fmt(
              alumniList.filter((a) => Boolean(a.currentOccupation || a.isNotable)).length
            ),
            icon: Briefcase,
            accentClass: 'bg-amber-50 text-amber-700',

          },
        ]}
      />

      <div className="ewc-card overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              className="ewc-input ewc-input-sm ewc-input-auto"
            >
              <option value="all">{'All Batches'}</option>
              {availableBatches.map((b) => (
                <option key={b} value={b}>
                  {`Batch ${b}`}
                </option>
              ))}
            </select>

            <select
              value={examFilter}
              onChange={(e) => setExamFilter(e.target.value)}
              className="ewc-input ewc-input-sm ewc-input-auto"
            >
              <option value="all">{'All Exams'}</option>
              {getExamTypes().map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setNotableOnly((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                notableOnly
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-white border-slate-300 text-slate-600'
              }`}
            >
              <Star className="w-3.5 h-3.5" />
              <span>{'Notable Only'}</span>
            </button>

            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  'Search name, roll, university...'
                }
                className="ewc-input ewc-input-sm w-full pl-8"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={filteredAlumni.length === 0}
              onClick={handleExportDirectoryPdf}
              className="ewc-btn ewc-btn-primary ewc-btn-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{'Directory PDF'}</span>
            </button>
            <button
              type="button"
              disabled={filteredAlumni.length === 0}
              onClick={handleExportExcel}
              className="ewc-btn ewc-btn-secondary ewc-btn-sm"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
          </div>
        </div>

        {filteredAlumni.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 space-y-2">
            <div>
              {'No alumni records found in the directory.'}
            </div>
            {canManage && (
              <button
                type="button"
                onClick={handleSyncFromErp}
                className="ewc-btn ewc-btn-secondary ewc-btn-sm"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {'Sync Graduated & Testimonial Students from ERP'}
                </span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="ewc-table w-full text-left">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">{'Alumnus'}</th>
                  <th className="py-2.5 px-3 text-center">{'Batch'}</th>
                  <th className="py-2.5 px-3 text-center">{'Candidate No. & Result'}</th>
                  <th className="py-2.5 px-3">{'Higher Education'}</th>
                  <th className="py-2.5 px-3">{'Career'}</th>
                  <th className="py-2.5 px-3">{'Contact'}</th>
                  <th className="py-2.5 px-3 text-right">{'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAlumni.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                        <span>{isBn ? rec.nameBn || rec.name : rec.name}</span>
                        {rec.isNotable && (
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {rec.membershipNo || rec.studentCode || '—'}
                        {rec.groupName ? ` • ${rec.groupName}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-bold">
                        {fmt(rec.graduationYear)}
                      </span>
                      <div className="text-[11px] text-slate-500 mt-0.5">{rec.passingExam}</div>
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono">
                      <div>{rec.boardRollNo ? fmt(rec.boardRollNo) : '—'}</div>
                      {rec.gpa && (
                        <div className="text-[11px] font-semibold text-emerald-700">
                          {fmt(rec.gpa)}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-800">
                        {rec.higherEducationInstitute || '—'}
                      </div>
                      {rec.currentDegreeOrDepartment && (
                        <div className="text-[11px] text-slate-500">
                          {rec.currentDegreeOrDepartment}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-800">
                        {rec.currentOccupation || '—'}
                      </div>
                      {rec.organizationName && (
                        <div className="text-[11px] text-slate-500">{rec.organizationName}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      <div>{rec.mobile || '—'}</div>
                      {rec.email && <div className="text-[11px] text-slate-400">{rec.email}</div>}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handlePrintProfilePdf(rec)}
                          title={'Profile PDF'}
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
                                await deleteAlumniRecord(rec.id);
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Alumnus Modal */}
      {isModalOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3 overflow-y-auto">
          <div className="ewc-modal w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingId
                  ? 'Edit Alumnus Profile'
                  : 'Register New Alumnus'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Full Name (English) *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Full Name (Alternate)'}
                  </label>
                  <input
                    type="text"
                    value={nameBn}
                    onChange={(e) => setNameBn(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Gender'}
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="Male">{'Male'}</option>
                    <option value="Female">{'Female'}</option>
                    <option value="Other">{'Other'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Graduation Year *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={graduationYear}
                    onChange={(e) => setGraduationYear(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Passing Exam'}
                  </label>
                  <select
                    value={passingExam}
                    onChange={(e) => setPassingExam(e.target.value as AlumniExamType)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    {getExamTypes().map((ex) => (
                      <option key={ex} value={ex}>
                        {ex}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Group'}
                  </label>
                  <input
                    type="text"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="Science / Humanities / Business"
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Candidate No.'}
                  </label>
                  <input
                    type="text"
                    value={boardRollNo}
                    onChange={(e) => setBoardRollNo(e.target.value)}
                    className="ewc-input ewc-input-sm w-full font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Reg. No. & Result'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={registrationNo}
                      onChange={(e) => setRegistrationNo(e.target.value)}
                      placeholder="Reg No"
                      className="ewc-input ewc-input-sm flex-1 font-mono"
                    />
                    <input
                      type="text"
                      value={gpa}
                      onChange={(e) => setGpa(e.target.value)}
                      placeholder="GPA"
                      className="ewc-input ewc-input-sm w-20 font-mono text-center"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'Father Name' : "Father name"}
                  </label>
                  <input
                    type="text"
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'Mother Name' : "Mother name"}
                  </label>
                  <input
                    type="text"
                    value={motherName}
                    onChange={(e) => setMotherName(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Higher Education Institute'}
                  </label>
                  <input
                    type="text"
                    value={higherEd}
                    onChange={(e) => setHigherEd(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Department / Degree'}
                  </label>
                  <input
                    type="text"
                    value={degreeDept}
                    onChange={(e) => setDegreeDept(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Current Occupation'}
                  </label>
                  <input
                    type="text"
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Organization Name'}
                  </label>
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Mobile Number'}
                  </label>
                  <input
                    type="text"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Email'}
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Present Address'}
                  </label>
                  <input
                    type="text"
                    value={presentAddress}
                    onChange={(e) => setPresentAddress(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Achievements / Notes'}
                  </label>
                  <input
                    type="text"
                    value={achievements}
                    onChange={(e) => setAchievements(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center gap-2">
                  <input
                    id="notable-alumnus-chk"
                    type="checkbox"
                    checked={isNotable}
                    onChange={(e) => setIsNotable(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-500"
                  />
                  <label htmlFor="notable-alumnus-chk" className="text-xs font-semibold text-slate-700">
                    {'Mark as Notable Alumnus'}
                  </label>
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
                    : 'Save Alumnus'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentAlumniPage;
