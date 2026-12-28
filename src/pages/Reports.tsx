import { formatCurrency } from '../constants/countryProfiles';
import { getActiveCountryProfile } from '../constants/countryProfiles';
import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Award,
  BarChart3,
  Building2,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Search,
  Users,
  Wallet,
} from 'lucide-react';
import { db } from '../db/database';
import { useAppStore } from '../store/useAppStore';
import { ModulePageHeader } from '../components/common/ModulePageHeader';
import { KpiStrip } from '../components/ui/KpiStrip';
import { generateReport, ReportColumn } from '../services/exportService';
import { isClassMatch } from '../utils/academicRelations';
import { exportInstitutionalTablePdf } from '../utils/institutionalPrintPdf';
import { isActiveStudent } from '../utils/studentStatus';
import { toast } from '../utils/toast';

type ReportDomain =
  | 'students'
  | 'staff'
  | 'finance'
  | 'committee'
  | 'scholarships'
  | 'alumni'
  | 'hostel'
  | 'discipline';

const Reports: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'generator' ? 'generator' : 'executive';
  const [activeTab, setActiveTab] = useState<'executive' | 'generator'>(initialTab);

  const language = useAppStore((s) => s.language);
  const institution = useAppStore((s) => s.institution);
  const students = useAppStore((s) => s.students);
  const staff = useAppStore((s) => s.staff);
  const academicClasses = useAppStore((s) => s.academicClasses);
  const financialTransactions = useAppStore((s) => s.financialTransactions);
  const managingCommittee = useAppStore((s) => s.managingCommittee);
  const otherScholarships = useAppStore((s) => s.otherScholarships);
  const issuedTestimonials = useAppStore((s) => s.issuedTestimonials);

  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? String(v) : String(v));

  const alumniList = useLiveQuery(() => db.alumniRecords.toArray(), []) || [];
  const hostelAllocations = useLiveQuery(() => db.hostelAllocations.toArray(), []) || [];
  const hostelBuildings = useLiveQuery(() => db.hostelBuildings.toArray(), []) || [];
  const hostelRooms = useLiveQuery(() => db.hostelRooms.toArray(), []) || [];
  const disciplineRecords = useLiveQuery(() => db.disciplineRecords.toArray(), []) || [];
  const tcRecords = useLiveQuery(() => db.transferCertificates.toArray(), []) || [];

  const activeStudents = useMemo(
    () => (students || []).filter((s) => isActiveStudent(s)),
    [students]
  );

  const maleCount = useMemo(
    () => activeStudents.filter((s) => s.gender === 'Male').length,
    [activeStudents]
  );
  const femaleCount = useMemo(
    () => activeStudents.filter((s) => s.gender === 'Female').length,
    [activeStudents]
  );

  const financeSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    (financialTransactions || []).forEach((tx) => {
      if (tx.status === 'cancelled') return;
      if (tx.type === 'income') income += Number(tx.amount) || 0;
      else expense += Number(tx.amount) || 0;
    });
    return { income, expense, balance: income - expense };
  }, [financialTransactions]);

  const classDistribution = useMemo(() => {
    return (academicClasses || []).map((cls) => {
      const cohort = activeStudents.filter((s) => isClassMatch(s, cls.id, academicClasses));
      const boys = cohort.filter((s) => s.gender === 'Male').length;
      const girls = cohort.filter((s) => s.gender === 'Female').length;
      return {
        id: cls.id,
        className: isBn ? cls.nameBn || cls.name : cls.name,
        boys,
        girls,
        total: cohort.length,
      };
    });
  }, [academicClasses, activeStudents, isBn]);

  const handleSwitchTab = (next: 'executive' | 'generator') => {
    setActiveTab(next);
    setSearchParams({ tab: next }, { replace: true });
  };

  const handleExportExecutivePdf = async () => {
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      title: 'Executive Institutional Enrollment & Operations Summary',

      subtitle: `Active Students: ${activeStudents.length} • Staff: ${staff.length} • Net Balance: ${getActiveCountryProfile().currency.code} ${financeSummary.balance.toLocaleString()}`,
      columns: [
        { header: 'SL', align: 'center', width: '48px' },
        { header: 'Class Name' },
        { header: 'Boys', align: 'center', width: '95px' },
        { header: 'Girls', align: 'center', width: '95px' },
        { header: 'Total Students', align: 'center', width: '115px' },
      ],
      rows: [
        ...classDistribution.map((row, idx) => [
          fmt(idx + 1),
          row.className,
          fmt(row.boys),
          fmt(row.girls),
          fmt(row.total),
        ]),
        [
          '',
          'Grand Total',
          fmt(maleCount),
          fmt(femaleCount),
          fmt(activeStudents.length),
        ],
      ],
      filename: 'Executive_Institutional_Summary.pdf',

    });
  };

  // ==================== REPORT GENERATOR STATE ====================
  const [domain, setDomain] = useState<ReportDomain>('students');
  const [genClassId, setGenClassId] = useState<string>('all');
  const [genGender, setGenGender] = useState<string>('all');
  const [genTxType, setGenTxType] = useState<string>('all');
  const [genSearch, setGenSearch] = useState<string>('');
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const generatedDataset = useMemo((): {
    title: string;
    columns: ReportColumn[];
    rows: Record<string, string | number>[];
  } => {
    const q = genSearch.trim().toLowerCase();

    if (domain === 'students') {
      const list = activeStudents
        .filter((s) => (genClassId === 'all' ? true : isClassMatch(s, genClassId, academicClasses)))
        .filter((s) => (genGender === 'all' ? true : s.gender === genGender))
        .filter(
          (s) =>
            !q ||
            s.name.toLowerCase().includes(q) ||
            (s.nameBn && s.nameBn.includes(q)) ||
            s.studentId.toLowerCase().includes(q)
        );
      return {
        title: 'Active Student Roster Report',

        columns: [
          { key: 'sl', header: 'SL' },
          { key: 'studentId', header: 'Student ID' },
          { key: 'name', header: 'Student Name' },
          { key: 'class', header: 'Class & Section' },
          { key: 'roll', header: 'Roll' },
          { key: 'guardian', header: 'Father / Guardian' },
          { key: 'mobile', header: 'Mobile' },
        ],
        rows: list.map((s, i) => ({
          sl: fmt(i + 1),
          studentId: s.studentId,
          name: isBn ? s.nameBn || s.name : s.name,
          class: `${s.class}${s.section ? ` (${s.section})` : ''}`,
          roll: fmt(s.roll || '-'),
          guardian: isBn ? s.fatherNameBn || s.fatherName : s.fatherName,
          mobile: s.guardianMobile || s.fatherMobile || s.mobile || '-',

        })),
      };
    }

    if (domain === 'staff') {
      const list = (staff || []).filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          (s.nameBn && s.nameBn.includes(q)) ||
          (s.designation && s.designation.toLowerCase().includes(q))
      );
      return {
        title: 'Teachers & Staff Directory Report',

        columns: [
          { key: 'sl', header: 'SL' },
          { key: 'code', header: 'ID / Index' },
          { key: 'name', header: 'Name' },
          { key: 'designation', header: 'Designation' },
          { key: 'subject', header: 'Subject' },
          { key: 'mobile', header: 'Mobile' },
        ],
        rows: list.map((s, i) => ({
          sl: fmt(i + 1),
          code: s.pdsId || s.customStaffId || s.id,
          name: isBn ? s.nameBn || s.name : s.name,
          designation: isBn ? s.designationBn || s.designation : s.designation,
          subject: s.subject || '-',

          mobile: s.mobile || '-',

        })),
      };
    }

    if (domain === 'finance') {
      const list = (financialTransactions || [])
        .filter((tx) => (genTxType === 'all' ? true : tx.type === genTxType))
        .filter(
          (tx) =>
            !q ||
            tx.voucherNo.toLowerCase().includes(q) ||
            tx.title.toLowerCase().includes(q)
        );
      return {
        title: 'Financial Income & Expense Report',

        columns: [
          { key: 'sl', header: 'SL' },
          { key: 'voucherNo', header: 'Voucher No' },
          { key: 'date', header: 'Date' },
          { key: 'type', header: 'Type' },
          { key: 'title', header: 'Description' },
          { key: 'method', header: 'Method' },
          { key: 'amount', header: `Amount (${getActiveCountryProfile().currency.code})` },
        ],
        rows: list.map((tx, i) => ({
          sl: fmt(i + 1),
          voucherNo: tx.voucherNo,
          date: fmt(tx.date),
          type:
            tx.type === 'income'

              ? 'Income'
              : 'Expense',
          title: isBn ? tx.titleBn || tx.title : tx.title,
          method: tx.paymentMethod,
          amount: fmt(tx.amount),
        })),
      };
    }

    if (domain === 'committee') {
      const members = (managingCommittee?.members || []).filter(
        (m) =>
          !q ||
          m.name.toLowerCase().includes(q) ||
          (m.nameBn && m.nameBn.includes(q))
      );
      return {
        title: 'School Board Roster',

        columns: [
          { key: 'sl', header: 'SL' },
          { key: 'name', header: 'Member Name' },
          { key: 'designation', header: 'Committee Role' },
          { key: 'mobile', header: 'Mobile' },
        ],
        rows: members.map((m, i) => ({
          sl: fmt(i + 1),
          name: isBn ? m.nameBn || m.name : m.name,
          designation: isBn
            ? m.roleTitleBn || m.roleBn || m.designation || m.role
            : m.roleTitleEn || m.designation || m.role,
          mobile: m.mobile || '-',

        })),
      };
    }

    if (domain === 'scholarships') {
      const studentById = new Map((students || []).map((st) => [st.id, st]));
      const resolveName = (studentId: string) => {
        const st = studentById.get(studentId);
        return st ? (isBn ? st.nameBn || st.name : st.name) : studentId;
      };
      const resolveClass = (studentId: string, classId?: string) => {
        const cls = (academicClasses || []).find(
          (c) => c.id === (classId || studentById.get(studentId)?.classId)
        );
        return cls ? (isBn ? cls.nameBn || cls.name : cls.name) : studentById.get(studentId)?.class || '-';
      };
      const combined = (otherScholarships || [])
        .map((sc) => ({
          type: sc.title,
          name: resolveName(sc.studentId),
          cls: resolveClass(sc.studentId),
          bank: sc.sponsorName ? `${sc.provider} — ${sc.sponsorName}` : sc.provider,
          account: sc.amount ? formatCurrency(sc.amount) : sc.coveragePercent ? `${sc.coveragePercent}% of fees` : '-',
          status: sc.status,
        }))
        .filter((r) => !q || String(r.name).toLowerCase().includes(q));

      return {
        title: 'Bursary & Scholarship Beneficiaries',
        columns: [
          { key: 'sl', header: 'SL' },
          { key: 'type', header: 'Award' },
          { key: 'name', header: 'Student' },
          { key: 'cls', header: 'Class' },
          { key: 'bank', header: 'Provider / sponsor' },
          { key: 'account', header: 'Value' },
          { key: 'status', header: 'Status' },
        ],
        rows: combined.map((r, i) => ({ sl: fmt(i + 1), ...r })),
      };
    }

    if (domain === 'alumni') {
      const list = alumniList.filter(
        (a) =>
          !q ||
          a.name.toLowerCase().includes(q) ||
          (a.nameBn && a.nameBn.includes(q)) ||
          a.graduationYear.includes(q)
      );
      return {
        title: 'Alumni Directory Report',

        columns: [
          { key: 'sl', header: 'SL' },
          { key: 'membership', header: 'Membership No' },
          { key: 'name', header: 'Name' },
          { key: 'batch', header: 'Batch & Exam' },
          { key: 'gpa', header: 'GPA' },
          { key: 'career', header: 'Higher Ed / Career' },
          { key: 'mobile', header: 'Mobile' },
        ],
        rows: list.map((a, i) => ({
          sl: fmt(i + 1),
          membership: a.membershipNo || '-',

          name: isBn ? a.nameBn || a.name : a.name,
          batch: `${fmt(a.graduationYear)} (${a.passingExam})`,
          gpa: a.gpa ? fmt(a.gpa) : '-',

          career:
            a.currentOccupation ||
            a.higherEducationInstitute ||
            '-',
          mobile: a.mobile || '-',

        })),
      };
    }

    if (domain === 'hostel') {
      const bMap = new Map(hostelBuildings.map((b) => [b.id, b]));
      const rMap = new Map(hostelRooms.map((r) => [r.id, r]));
      const sMap = new Map((students || []).map((s) => [s.id, s]));
      const list = hostelAllocations.filter((a) => a.status === 'active');
      return {
        title: 'Active Hostel Residents Report',

        columns: [
          { key: 'sl', header: 'SL' },
          { key: 'allocNo', header: 'Alloc No' },
          { key: 'student', header: 'Student' },
          { key: 'building', header: 'Building' },
          { key: 'roomBed', header: 'Room & Bed' },
          { key: 'fee', header: 'Monthly Fee' },
        ],
        rows: list.map((a, i) => {
          const st = sMap.get(a.studentId);
          const bld = bMap.get(a.buildingId);
          const rm = rMap.get(a.roomId);
          return {
            sl: fmt(i + 1),
            allocNo: a.allocationNo,
            student: isBn ? st?.nameBn || st?.name || '-' : st?.name || '-',

            building: isBn ? bld?.nameBn || bld?.name || '-' : bld?.name || '-',

            roomBed: `${rm?.roomNumber || '-'} / ${a.bedNo}`,
            fee: `${fmt(a.monthlyFee)}`,
          };
        }),
      };
    }

    // discipline
    const sMap = new Map((students || []).map((s) => [s.id, s]));
    return {
      title: 'Student Discipline Cases Report',

      columns: [
        { key: 'sl', header: 'SL' },
        { key: 'caseNo', header: 'Case No' },
        { key: 'date', header: 'Date' },
        { key: 'student', header: 'Student' },
        { key: 'title', header: 'Subject' },
        { key: 'status', header: 'Status' },
      ],
      rows: disciplineRecords.map((d, i) => {
        const st = sMap.get(d.studentId);
        return {
          sl: fmt(i + 1),
          caseNo: d.caseNo,
          date: fmt(d.incidentDate),
          student: isBn ? st?.nameBn || st?.name || '-' : st?.name || '-',

          title: d.title,
          status: d.status,
        };
      }),
    };
  }, [
    domain,
    genClassId,
    genGender,
    genTxType,
    genSearch,
    activeStudents,
    academicClasses,
    staff,
    financialTransactions,
    managingCommittee,
    otherScholarships,
    alumniList,
    hostelAllocations,
    hostelBuildings,
    hostelRooms,
    disciplineRecords,
    students,
    isBn,
  ]);

  const handleExportCustom = async (format: 'pdf' | 'xlsx' | 'docx') => {
    if (generatedDataset.rows.length === 0) {
      toast.error('No rows to export.');
      return;
    }
    setIsExporting(true);
    try {
      if (format === 'pdf') {
        await exportInstitutionalTablePdf({
          institution,
          staff,
          isBn,
          orientation: generatedDataset.columns.length > 5 ? 'landscape' : 'portrait',

          title: generatedDataset.title,
          columns: generatedDataset.columns.map((c) => ({ header: c.header })),
          rows: generatedDataset.rows.map((r) =>
            generatedDataset.columns.map((c) => r[c.key] ?? '')
          ),
          filename: `Report_${domain}.pdf`,
        });
      } else {
        await generateReport(
          {
            title: generatedDataset.title,
            columns: generatedDataset.columns,
            data: generatedDataset.rows,
            filename: `Report_${domain}`,
            orientation: 'landscape',

          },
          format
        );
      }
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <ModulePageHeader
        title={'Reports & Executive Analytics'}
        subtitle={
          'Real-time institutional KPI analytics and multi-domain PDF, Excel, and Word report generator'
        }
        icon={<BarChart3 className="w-4 h-4" />}
        tabs={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSwitchTab('executive')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'executive'

                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{'Executive Analytics'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTab('generator')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'generator'

                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{'Report Generator'}</span>
            </button>
          </div>
        }
        actions={
          activeTab === 'executive' ? (
            <button
              type="button"
              onClick={handleExportExecutivePdf}
              className="ewc-btn ewc-btn-primary ewc-btn-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{'Executive PDF'}</span>
            </button>
          ) : undefined
        }
      />

      <KpiStrip
        items={[
          {
            id: 'students',

            label: 'Active Students',

            value: fmt(activeStudents.length),
            sublabel: `Boys: ${maleCount} • Girls: ${femaleCount}`,
            icon: Users,
            accentClass: 'bg-indigo-50 text-indigo-700',

          },
          {
            id: 'staff',

            label: 'Teachers & Staff',

            value: fmt((staff || []).length),
            icon: GraduationCap,
            accentClass: 'bg-emerald-50 text-emerald-700',

          },
          {
            id: 'finance',

            label: 'Net Fund Balance',

            value: `${fmt(financeSummary.balance.toLocaleString())}`,
            sublabel: `Income: ${getActiveCountryProfile().currency.code} ${financeSummary.income.toLocaleString()}`,
            icon: Wallet,
            accentClass: 'bg-amber-50 text-amber-700',

          },
          {
            id: 'alumni_hostel',

            label: 'Alumni & Hostel',

            value: `${fmt(alumniList.length)} / ${fmt(
              hostelAllocations.filter((a) => a.status === 'active').length
            )}`,
            icon: Building2,
            accentClass: 'bg-slate-100 text-slate-700',

          },
        ]}
      />

      {activeTab === 'executive' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Class-wise Gender Breakdown */}
          <div className="ewc-card lg:col-span-7 overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-800">
              {'Class-wise Gender & Enrollment Distribution'}
            </div>
            <div className="overflow-x-auto">
              <table className="ewc-table w-full text-left">
                <thead className="bg-slate-50/70 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">{'Class'}</th>
                    <th className="py-2.5 px-3 text-center">{'Boys'}</th>
                    <th className="py-2.5 px-3 text-center">{'Girls'}</th>
                    <th className="py-2.5 px-3 text-center">{'Total'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classDistribution.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/60">
                      <td className="py-2 px-3 font-semibold text-slate-800">{row.className}</td>
                      <td className="py-2 px-3 text-center font-mono">{fmt(row.boys)}</td>
                      <td className="py-2 px-3 text-center font-mono">{fmt(row.girls)}</td>
                      <td className="py-2 px-3 text-center font-mono font-bold text-indigo-700">
                        {fmt(row.total)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-bold text-slate-900">
                    <td className="py-2.5 px-3">{'Grand Total'}</td>
                    <td className="py-2.5 px-3 text-center font-mono">{fmt(maleCount)}</td>
                    <td className="py-2.5 px-3 text-center font-mono">{fmt(femaleCount)}</td>
                    <td className="py-2.5 px-3 text-center font-mono">
                      {fmt(activeStudents.length)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Institutional Operational Metrics */}
          <div className="ewc-card lg:col-span-5 p-4 space-y-3">
            <div className="text-xs font-bold text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-indigo-600" />
              <span>
                {'Institutional Operations Snapshot'}
              </span>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {[
                [
                  'Total Recorded Income',
                  `${fmt(financeSummary.income.toLocaleString())}`,
                ],
                [
                  'Total Recorded Expense',
                  `${fmt(financeSummary.expense.toLocaleString())}`,
                ],
                [
                  'Bursary & Scholarship Beneficiaries',
                  fmt(otherScholarships?.length || 0),
                ],
                [
                  'Issued Testimonials',
                  fmt((issuedTestimonials || []).length),
                ],
                [
                  'Issued Transfer Certificates',
                  fmt(tcRecords.length),
                ],
                [
                  'School Board Members',
                  fmt((managingCommittee?.members || []).length),
                ],
                [
                  'Discipline Cases (Resolved / Total)',

                  `${fmt(disciplineRecords.filter((d) => d.status === 'resolved').length)} / ${fmt(
                    disciplineRecords.length
                  )}`,
                ],
              ].map(([label, val], idx) => (
                <div key={idx} className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-600 font-medium">{label}</span>
                  <span className="font-mono font-bold text-slate-900">{val}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'generator' && (
        <div className="ewc-card overflow-hidden">
          {/* Controls */}
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={domain}
                onChange={(e) => setDomain(e.target.value as ReportDomain)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="students">{'Student Roster'}</option>
                <option value="staff">{'Teachers & Staff'}</option>
                <option value="finance">{'Finance Ledger'}</option>
                <option value="committee">
                  {'School Board'}
                </option>
                <option value="scholarships">
                  {'Bursaries & Scholarships'}
                </option>
                <option value="alumni">{'Alumni Directory'}</option>
                <option value="hostel">{'Hostel Residents'}</option>
                <option value="discipline">
                  {'Discipline Register'}
                </option>
              </select>

              {domain === 'students' && (
                <>
                  <select
                    value={genClassId}
                    onChange={(e) => setGenClassId(e.target.value)}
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
                    value={genGender}
                    onChange={(e) => setGenGender(e.target.value)}
                    className="ewc-input ewc-input-sm ewc-input-auto"
                  >
                    <option value="all">{'All Genders'}</option>
                    <option value="Male">{'Male'}</option>
                    <option value="Female">{'Female'}</option>
                  </select>
                </>
              )}

              {domain === 'finance' && (
                <select
                  value={genTxType}
                  onChange={(e) => setGenTxType(e.target.value)}
                  className="ewc-input ewc-input-sm ewc-input-auto"
                >
                  <option value="all">{'All Transactions'}</option>
                  <option value="income">{'Income Only'}</option>
                  <option value="expense">{'Expense Only'}</option>
                </select>
              )}

              <div className="relative w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={genSearch}
                  onChange={(e) => setGenSearch(e.target.value)}
                  placeholder={'Filter rows...'}
                  className="ewc-input ewc-input-sm w-full pl-8"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isExporting || generatedDataset.rows.length === 0}
                onClick={() => handleExportCustom('pdf')}
                className="ewc-btn ewc-btn-primary ewc-btn-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                disabled={isExporting || generatedDataset.rows.length === 0}
                onClick={() => handleExportCustom('xlsx')}
                className="ewc-btn ewc-btn-secondary ewc-btn-sm"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                disabled={isExporting || generatedDataset.rows.length === 0}
                onClick={() => handleExportCustom('docx')}
                className="ewc-btn ewc-btn-secondary ewc-btn-sm"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Word (.docx)</span>
              </button>
            </div>
          </div>

          {/* Preview Table */}
          <div className="px-4 py-2 bg-white border-b border-slate-100 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-800">{generatedDataset.title}</span>
            <span className="text-slate-500">
              {`Total Records: ${generatedDataset.rows.length}`}
            </span>
          </div>

          {generatedDataset.rows.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              {'No records match current filters.'}
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[520px]">
              <table className="ewc-table w-full text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 sticky top-0">
                  <tr>
                    {generatedDataset.columns.map((col) => (
                      <th key={col.key} className="py-2.5 px-3">
                        {col.header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {generatedDataset.rows.slice(0, 200).map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      {generatedDataset.columns.map((col) => (
                        <td key={col.key} className="py-2 px-3 text-slate-700">
                          {row[col.key]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Reports;
