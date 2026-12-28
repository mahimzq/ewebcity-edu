import React, { useState, useMemo } from 'react';
import { getCivilLabels, getEmploymentTypeLabel, getActiveCountryProfile } from '../constants/countryProfiles';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { useAppStore } from '../store/useAppStore';
import { generateReport } from '../services/exportService';
import { StaffMember } from '../types';
import { StaffProfileModal } from '../components/hr/StaffProfileModal';
import { StaffFormModal } from '../components/hr/StaffFormModal';
import { MandatoryProfileLockModal } from '../components/hr/MandatoryProfileLockModal';
import { TeacherAllocationTab } from '../components/hr/TeacherAllocationTab';
import { PayrollManagementTab } from '../components/hr/PayrollManagementTab';
import { StaffIdCardTab } from '../components/hr/StaffIdCardTab';
import { StaffAttendanceModal } from '../components/hr/StaffAttendanceModal';
import { StaffDesignationSubjectSettingsModal } from '../components/hr/StaffDesignationSubjectSettingsModal';
import { StaffReportModal } from '../components/hr/StaffReportModal';
import { STAFF_CATEGORY_LABELS } from '../data/defaultStaffMaster';
import { VirtualizedTable } from '../components/common/VirtualizedTable';
import { 
  notifyTeacherAdded, 
  notifyTeacherUpdated, 
  notifyTeacherDeleted, 
  toast 
} from '../utils/toast';
import { 
  Users, UserPlus, UserCheck, DollarSign, CreditCard, 
  Search, Eye, Edit3, Trash2, ShieldAlert, 
  CheckCircle2, Briefcase, GraduationCap, 
  Lock, LayoutGrid, List, Phone, Mail, Download,
  Check, X, FileSpreadsheet, Printer, ShieldCheck, Building,
  HelpCircle, ChevronRight, ArrowUpDown, Award, Settings,
  Clock, AlertCircle, ChevronDown, ChevronUp, FileText,
  ArrowLeft, ArrowRight, Star, Zap
} from 'lucide-react';

const HumanResources: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { 
    staff, 
    addStaffMember, 
    updateStaffMember, 
    deleteStaffMember,
    institution,
    whiteLabel,
    staffDesignations,
    staffSubjects
  } = useAppStore();

  const initialTabFromQuery = useMemo(() => {
    const params = new URLSearchParams(location.search);
    const t = params.get('tab');
    if (t === 'allocation' || t === 'payroll' || t === 'id_card' || t === 'directory') {
      return t;
    }
    return 'directory';
  }, [location.search]);

  const [activeTab, setActiveTab] = useState<'directory' | 'allocation' | 'payroll' | 'id_card'>(
    initialTabFromQuery
  );

  React.useEffect(() => {
    const params = new URLSearchParams(location.search);
    const t = params.get('tab');
    if (t === 'allocation' || t === 'payroll' || t === 'id_card' || t === 'directory') {
      setActiveTab(t);
    }
  }, [location.search]);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'cards' : 'table'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'teaching' | 'non_teaching' | 'mpo' | 'non_mpo' | 'incomplete'>('all');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');

  // Modals state
  const [selectedStaffForProfile, setSelectedStaffForProfile] = useState<StaffMember | null>(null);
  const [selectedStaffForEdit, setSelectedStaffForEdit] = useState<StaffMember | null>(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [formInitialStep, setFormInitialStep] = useState(1);
  const [selectedStaffForLockCheck, setSelectedStaffForLockCheck] = useState<StaffMember | null>(null);
  const [isLockModalOpen, setIsLockModalOpen] = useState(false);
  const [lockActionTitle, setLockActionTitle] = useState('Leave application / transfer / release ');

  // New sub-module modals
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
  const [attendanceModalTab, setAttendanceModalTab] = useState<'present' | 'absent_leave' | 'unmarked' | 'monthly'>('present');
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [settingsModalTab, setSettingsModalTab] = useState<'designations' | 'subjects'>('designations');
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportModalType, setReportModalType] = useState<'working' | 'vacant'>('working');
  const [showDesignationBreakdown, setShowDesignationBreakdown] = useState(false);

  const staffList = staff || [];
  const todayIso = new Date().toISOString().split('T')[0];
  const todayDbAttendance =
    useLiveQuery(() => db.staffAttendance.where('date').equals(todayIso).toArray(), [todayIso]) || [];

  // Get unique departments/subjects for filter dropdown
  const departments = Array.from(
    new Set(staffList.map(s => s.department || s.subject).filter(Boolean))
  ) as string[];

  // Filtered staff calculation
  const filteredStaff = staffList.filter(s => {
    if (filterType === 'teaching' && s.staffType !== 'teaching') return false;
    if (filterType === 'non_teaching' && s.staffType !== 'non_teaching') return false;
    if (filterType === 'mpo' && s.employmentType !== 'mpo') return false;
    if (filterType === 'non_mpo' && s.employmentType === 'mpo') return false;
    if (filterType === 'incomplete' && (s.profileCompletion || 0) >= 100) return false;

    if (selectedDepartment !== 'all') {
      const staffDept = s.department || s.subject;
      if (staffDept !== selectedDepartment) return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        (s.nameBn && s.nameBn.includes(q)) ||
        (s.customStaffId && s.customStaffId.toLowerCase().includes(q)) ||
        (s.pdsId && s.pdsId.toLowerCase().includes(q)) ||
        (s.designation && s.designation.toLowerCase().includes(q)) ||
        (s.designationBn && s.designationBn.includes(q)) ||
        (s.subject && s.subject.toLowerCase().includes(q)) ||
        (s.mobile && s.mobile.includes(q)) ||
        (s.email && s.email.toLowerCase().includes(q))
      );
    }
    return true;
  });

  // KPI calculations
  const totalStaffCount = staffList.length;
  const teachingCount = staffList.filter(s => s.staffType === 'teaching').length;
  const nonTeachingCount = staffList.filter(s => s.staffType === 'non_teaching').length;
  const mpoCount = staffList.filter(s => s.employmentType === 'mpo').length;
  const nonMpoCount = staffList.filter(s => s.employmentType === 'non_mpo').length;
  const contractualCount = staffList.filter(s => s.employmentType === 'contractual' || s.employmentType === 'part_time').length;

  const designationsList = staffDesignations || [];
  const totalSanctionedPosts = designationsList.reduce((acc, d) => acc + (d.sanctionedPosts || 0), 0);
  const totalWorkingPosts = staffList.length;
  const totalVacantPosts = Math.max(0, totalSanctionedPosts - totalWorkingPosts);

  const todayAttMap = new Map(todayDbAttendance.map(r => [r.staffId, r.status]));
  const todayPresentCount = staffList.filter(s => {
    const dbSt = todayAttMap.get(s.id);
    if (dbSt) return dbSt === 'present';
    if (s.todayAttendanceStatus) return s.todayAttendanceStatus === 'present';
    return s.status !== 'on_leave';
  }).length;

  const todayAbsentCount = staffList.filter(s => {
    const dbSt = todayAttMap.get(s.id);
    if (dbSt) return dbSt === 'absent' || dbSt === 'leave';
    if (s.todayAttendanceStatus) return s.todayAttendanceStatus === 'absent' || s.todayAttendanceStatus === 'leave';
    return s.status === 'on_leave';
  }).length;

  const getWorkingForDesignation = (desId: string, desName: string, desNameBn: string) => {
    return staffList.filter(s => 
      s.designationId === desId || 
      (s.designation && s.designation.toLowerCase() === desName.toLowerCase()) ||
      (s.designationBn && s.designationBn === desNameBn)
    ).length;
  };

  const incompleteCount = staffList.filter(s => (s.profileCompletion || 0) < 100).length;
  const avgCompletion = totalStaffCount > 0 
    ? Math.round(staffList.reduce((acc, s) => acc + (s.profileCompletion || 0), 0) / totalStaffCount) 
    : 100;

  // Handlers
  const handleOpenEnrollment = () => {
    setSelectedStaffForEdit(null);
    setFormInitialStep(1);
    setIsFormModalOpen(true);
  };

  const handleEditStaff = (staffMember: StaffMember, step = 1) => {
    setSelectedStaffForEdit(staffMember);
    setFormInitialStep(step);
    setIsFormModalOpen(true);
  };

  const handleSaveStaff = (savedStaff: StaffMember) => {
    const exists = staffList.some(s => s.id === savedStaff.id);
    const displayName = savedStaff.nameBn || savedStaff.name;
    if (exists) {
      updateStaffMember(savedStaff.id, savedStaff);
      notifyTeacherUpdated(displayName);
    } else {
      addStaffMember(savedStaff);
      notifyTeacherAdded(displayName);
    }
  };

  const handleDeleteStaff = (id: string, name: string) => {
    if (confirm(`Up  confirmedmanner "${name}"-'s Information Want to Delete?`)) {
      deleteStaffMember(id);
      notifyTeacherDeleted(name);
    }
  };

  const handleTriggerLockCheck = (member: StaffMember, actionName: string) => {
    setSelectedStaffForLockCheck(member);
    setLockActionTitle(actionName);
    setIsLockModalOpen(true);
  };

  // Export Staff List to CSV with UTF-8 BOM
  const handleExportCSV = () => {
    if (filteredStaff.length === 0) {
      toast.error('Export Dones For Any Teacher/Staffs Information none.');
      return;
    }

    const headers = [
      'ID',
      'PDS Number',
      'Name (Alternate)',
      'Name (English)',
      'Designation',
      'type',
      'Employment type',
      'Mobile',
      'Email',
       '/ Division',
      'Blood Group',
      'Salary scale',
      'Profile Completethat (%)'
    ];

    const rows = filteredStaff.map(s => [
      `"${s.customStaffId || ''}"`,
      `"${s.pdsId || ''}"`,
      `"${(s.nameBn || s.name || '').replace(/"/g, '""')}"`,
      `"${(s.name || '').replace(/"/g, '""')}"`,
      `"${(s.designationBn || s.designation || '').replace(/"/g, '""')}"`,
      `"${s.staffType === 'teaching' ? 'Teacher' : 'Staff'}"`,
      `"${getEmploymentTypeLabel(s.employmentType)}"`,
      `"${s.mobile || ''}"`,
      `"${s.email || ''}"`,
      `"${s.subject || s.department || ''}"`,
      `"${s.bloodGroup || ''}"`,
      `"${s.payCode || ''}"`,
      `"${s.profileCompletion || 0}%"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `ewebcity-edu_staff_list_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      
      {/* Unified Module Header Card */}
      <div className="ewc-card p-5 sm:p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-indigo-600">
            <Building className="w-3.5 h-3.5 text-indigo-500" />
            <span>Human Resources and Institutional Administration</span>
            {new URLSearchParams(location.search).get('returnTo') === 'hsp' && (
              <Link
                to="/students/scholarships"
                className="ml-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 font-bold"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Back to dashboard</span>
              </Link>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Teacher and Staff Management
          </h1>
          <p className="text-xs text-slate-500 max-w-2xl">
            Staff records, designations and vacancies, class teacher allocation, monthly payroll and ID cards.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full lg:w-auto shrink-0 flex-wrap">
          <Link
            to="/committee"
            className="px-3.5 py-2 text-xs font-bold text-amber-800 hover:text-amber-950 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl flex items-center gap-1.5 transition-all"
          >
            <Award className="w-3.5 h-3.5 text-amber-600" />
            <span>School Board</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>

          <button
            onClick={handleExportCSV}
            className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
            title="Download file"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span>Export (CSV)</span>
          </button>

          <button
            onClick={handleOpenEnrollment}
            className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>New staff member</span>
          </button>
        </div>
      </div>

          {/* 3-BLOCK STATISTICAL OVERVIEW (User Requested Layout) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            
            {/* BLOCK 1: Designation, Approved Position and  Position */}
            <div className="ewc-card p-5 flex flex-col justify-between hover:border-indigo-200 transition-all">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg">
                      <Award className="w-4 h-4" />
                    </div>
                    <h3 className="font-black text-sm text-slate-900">Approved posts & designations</h3>
                  </div>
                  <button
                    onClick={() => {
                      setSettingsModalTab('designations');
                      setIsSettingsModalOpen(true);
                    }}
                    className="ewc-btn ewc-btn-secondary ewc-btn-sm"
                    title="Designation & subject settings"
                  >
                    <Settings className="w-3 h-3" />
                    <span>Settings</span>
                  </button>
                </div>

                {/* Metrics Matrix */}
                <div className="grid grid-cols-3 gap-2 py-4 text-center">
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="text-[11px] font-bold text-slate-500">Designation Number</div>
                    <div className="text-lg font-black text-slate-900 mt-1">{designationsList.length} <span className="text-[10px] font-normal text-slate-400"></span></div>
                  </div>
                  <div className="p-2.5 bg-indigo-50/50 rounded-xl border border-indigo-100/70">
                    <div className="text-[11px] font-bold text-indigo-700">Approved Position</div>
                    <div className="text-lg font-black text-indigo-900 mt-1">{totalSanctionedPosts} <span className="text-[10px] font-normal text-indigo-400"></span></div>
                  </div>
                  <div className="p-2.5 bg-emerald-50/50 rounded-xl border border-emerald-100/70">
                    <div className="text-[11px] font-bold text-emerald-700"></div>
                    <div className="text-lg font-black text-emerald-900 mt-1">{totalWorkingPosts} <span className="text-[10px] font-normal text-emerald-500">staff</span></div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs px-1 text-slate-600 bg-slate-50 p-2 rounded-xl border border-slate-100">
                  <span className="font-medium flex items-center gap-1">
                    <span className={`w-2 h-2 rounded-full ${totalVacantPosts > 0 ? 'bg-rose-500' : 'bg-emerald-500'}`}></span>
                    <span>Current vacancies:</span>
                  </span>
                  <strong className={`font-black ${totalVacantPosts > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                    {totalVacantPosts} 
                  </strong>
                </div>
              </div>

              {/* Block 1 Action Buttons */}
              <div className="pt-4 mt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    setReportModalType('working');
                    setIsReportModalOpen(true);
                  }}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm flex-1"
                >
                  <Users className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Hide list</span>
                </button>
                <button
                  onClick={() => {
                    setReportModalType('vacant');
                    setIsReportModalOpen(true);
                  }}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm flex-1"
                >
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                  <span>Vacancy list</span>
                </button>
                <button
                  onClick={() => setShowDesignationBreakdown(!showDesignationBreakdown)}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm ewc-btn-icon"
                  title={showDesignationBreakdown ? "Hide list" : "Show approved posts and vacancies by designation"}
                >
                  {showDesignationBreakdown ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* BLOCK 2: Employment type */}
            <div className="ewc-card p-5 flex flex-col justify-between hover:border-sky-200 transition-all">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-sky-50 text-sky-600 rounded-lg">
                      <Briefcase className="w-4 h-4" />
                    </div>
                    <h3 className="font-black text-sm text-slate-900">Employment type</h3>
                  </div>
                  <span className="text-[11px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-100">
                    3 Category
                  </span>
                </div>

                {/* Metrics Matrix */}
                <div className="grid grid-cols-3 gap-2 py-4 text-center">
                  <div className="p-2.5 bg-sky-50/60 rounded-xl border border-sky-100">
                    <div className="text-[11px] font-bold text-sky-800">Government-paid</div>
                    <div className="text-lg font-black text-sky-900 mt-1">{mpoCount} <span className="text-[10px] font-normal text-sky-600">staff</span></div>
                  </div>
                  <div className="p-2.5 bg-amber-50/60 rounded-xl border border-amber-100">
                    <div className="text-[11px] font-bold text-amber-800">School-paid</div>
                    <div className="text-lg font-black text-amber-900 mt-1">{nonMpoCount} <span className="text-[10px] font-normal text-amber-600">staff</span></div>
                  </div>
                  <div className="p-2.5 bg-indigo-50/60 rounded-xl border border-indigo-100">
                    <div className="text-[11px] font-bold text-indigo-800">Contract / part-time</div>
                    <div className="text-lg font-black text-indigo-900 mt-1">{contractualCount} <span className="text-[10px] font-normal text-indigo-600">staff</span></div>
                  </div>
                </div>

                {/* Ratio visual bar */}
                <div className="space-y-1.5 mt-1">
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Government-paid share</span>
                    <span className="font-bold text-slate-800">
                      {totalStaffCount > 0 ? Math.round((mpoCount / totalStaffCount) * 100) : 0}%
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden flex">
                    <div 
                      className="bg-sky-500 h-full" 
                      style={{ width: `${totalStaffCount > 0 ? (mpoCount / totalStaffCount) * 100 : 0}%` }} 
                      title={`Government-paid: ${mpoCount}`}
                    />
                    <div 
                      className="bg-amber-500 h-full" 
                      style={{ width: `${totalStaffCount > 0 ? (nonMpoCount / totalStaffCount) * 100 : 0}%` }} 
                      title={`School-paid: ${nonMpoCount}`}
                    />
                    <div 
                      className="bg-indigo-500 h-full" 
                      style={{ width: `${totalStaffCount > 0 ? (contractualCount / totalStaffCount) * 100 : 0}%` }} 
                      title={`Contract / part-time: ${contractualCount}`}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 mt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>Government-paid: <strong className="text-slate-800">{mpoCount}</strong></span>
                <span className="text-slate-300">•</span>
                <span>School-paid / contract: <strong className="text-slate-800">{nonMpoCount + contractualCount}</strong></span>
              </div>
            </div>

            {/* BLOCK 3: Attendance and person(s) Account (Clickable Attendance Cards!) */}
            <div className="ewc-card p-5 flex flex-col justify-between hover:border-emerald-200 transition-all">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg">
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <h3 className="font-black text-sm text-slate-900">Today's attendance</h3>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>Live</span>
                  </span>
                </div>

                {/* Clickable Matrix */}
                <div className="grid grid-cols-3 gap-2 py-4 text-center">
                  
                  {/* Total Staff */}
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="text-[11px] font-bold text-slate-500">Total staff</div>
                    <div className="text-lg font-black text-slate-900 mt-1">{totalStaffCount} <span className="text-[10px] font-normal text-slate-400">staff</span></div>
                  </div>

                  {/* Clickable: Today Present */}
                  <button
                    onClick={() => {
                      setAttendanceModalTab('present');
                      setIsAttendanceModalOpen(true);
                    }}
                    className="p-2.5 bg-emerald-50 hover:bg-emerald-100/80 rounded-xl border border-emerald-200 transition-all text-center group cursor-pointer"
                    title="Show the list of teachers present today"
                  >
                    <div className="text-[11px] font-bold text-emerald-800 flex items-center justify-center gap-1">
                      <span>Present</span>
                      <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform text-emerald-600" />
                    </div>
                    <div className="text-lg font-black text-emerald-700 mt-1">{todayPresentCount} <span className="text-[10px] font-normal text-emerald-600">staff</span></div>
                  </button>

                  {/* Clickable: Absent / On Leave */}
                  <button
                    onClick={() => {
                      setAttendanceModalTab('absent_leave');
                      setIsAttendanceModalOpen(true);
                    }}
                    className="p-2.5 bg-rose-50 hover:bg-rose-100/80 rounded-xl border border-rose-200 transition-all text-center group cursor-pointer"
                    title="Show the list of staff absent or on leave today"
                  >
                    <div className="text-[11px] font-bold text-rose-800 flex items-center justify-center gap-1">
                      <span>Absent/Leave</span>
                      <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform text-rose-600" />
                    </div>
                    <div className="text-lg font-black text-rose-700 mt-1">{todayAbsentCount} <span className="text-[10px] font-normal text-rose-600">staff</span></div>
                  </button>

                </div>
              </div>

              <div className="pt-4 mt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Attendance rate: <strong className="text-emerald-700 font-bold">{totalStaffCount > 0 ? Math.round((todayPresentCount / totalStaffCount) * 100) : 0}%</strong></span>
                <button
                  onClick={() => {
                    setAttendanceModalTab('present');
                    setIsAttendanceModalOpen(true);
                  }}
                  className="font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                >
                  <span>Print register</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            </div>

          </div>

          {/* Collapsible Sanctioned vs Working Table */}
          {showDesignationBreakdown && (
            <div className="ewc-card p-5 animate-in fade-in duration-200">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-indigo-600" />
                  <h3 className="font-black text-sm text-slate-900">Approved posts, filled posts and vacancies by designation</h3>
                </div>
                <button
                  onClick={() => {
                    setSettingsModalTab('designations');
                    setIsSettingsModalOpen(true);
                  }}
                  className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Designation settings</span>
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="ewc-table w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 font-bold text-slate-600 border-b border-slate-200">
                      <th className="py-2.5 px-3">Designation</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3 text-center">Approved Position</th>
                      <th className="py-2.5 px-3 text-center">Filled</th>
                      <th className="py-2.5 px-3 text-center">Vacant</th>
                      <th className="py-2.5 px-3">Salary scale</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {designationsList.map((d) => {
                      const working = getWorkingForDesignation(d.id, d.name, d.nameBn);
                      const vacant = Math.max(0, d.sanctionedPosts - working);
                      const catMeta = STAFF_CATEGORY_LABELS[d.category] || STAFF_CATEGORY_LABELS.support_staff;
                      return (
                        <tr key={d.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3">
                            <span className="font-bold text-slate-900">{d.nameBn}</span>
                            <span className="text-[11px] text-slate-400 font-mono ml-2">({d.name})</span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${catMeta.badgeColor}`}>
                              {catMeta.bn}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-slate-800">{d.sanctionedPosts}</td>
                          <td className="py-2.5 px-3 text-center font-bold text-emerald-600">{working}</td>
                          <td className="py-2.5 px-3 text-center font-bold">
                            <span className={vacant > 0 ? 'text-rose-600' : 'text-slate-400'}>{vacant}</span>
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-500">{d.payGrade || '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

      {/* Main Navigation Segmented Tabs */}
      <div className="bg-slate-100/90 p-1.5 rounded-2xl border border-slate-200 flex items-center gap-1.5 overflow-x-auto">
        <button
          onClick={() => setActiveTab('directory')}
          className={`px-4 py-2.5 text-xs font-bold rounded-xl flex items-center gap-2 whitespace-nowrap transition-all ${
            activeTab === 'directory'

              ? 'bg-white text-indigo-700 shadow-sm border border-slate-200/60'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
          }`}
        >
          <Users className="w-4 h-4 text-indigo-600" />
          <span>Staff directory</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
            activeTab === 'directory' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-200 text-slate-600'

          }`}>
            {totalStaffCount}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('allocation')}
          className={`px-4 py-2.5 text-xs font-bold rounded-xl flex items-center gap-2 whitespace-nowrap transition-all ${
            activeTab === 'allocation'

              ? 'bg-white text-indigo-700 shadow-sm border border-slate-200/60'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
          }`}
        >
          <UserCheck className="w-4 h-4 text-emerald-600" />
          <span>Class & subject teacher allocation</span>
        </button>

        <button
          onClick={() => setActiveTab('payroll')}
          className={`px-4 py-2.5 text-xs font-bold rounded-xl flex items-center gap-2 whitespace-nowrap transition-all ${
            activeTab === 'payroll'

              ? 'bg-white text-indigo-700 shadow-sm border border-slate-200/60'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
          }`}
        >
          <DollarSign className="w-4 h-4 text-emerald-600" />
          <span>Monthly payroll</span>
        </button>

        <button
          onClick={() => setActiveTab('id_card')}
          className={`px-4 py-2.5 text-xs font-bold rounded-xl flex items-center gap-2 whitespace-nowrap transition-all ${
            activeTab === 'id_card'

              ? 'bg-white text-indigo-700 shadow-sm border border-slate-200/60'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
          }`}
        >
          <CreditCard className="w-4 h-4 text-indigo-600" />
          <span>ID cards (ID Card Studio)</span>
        </button>
      </div>

      {/* TAB 1: STAFF DIRECTORY */}
      {activeTab === 'directory' && (
        <div className="space-y-4">
          
          {/* Enhanced Filters & Search Toolbar */}
          <div className="ewc-card p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
            
            {/* Filter Pills with Counts */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
              {[
                { id: 'all', label: 'All', count: totalStaffCount },
                { id: 'teaching', label: 'Teacher', count: teachingCount },
                { id: 'non_teaching', label: 'Staff', count: nonTeachingCount },
                { id: 'mpo', label: 'Government-paid', count: mpoCount },
                { id: 'non_mpo', label: 'School-paid', count: totalStaffCount - mpoCount },
                { id: 'incomplete', label: 'Incomplete Profile', count: incompleteCount, alert: incompleteCount > 0 },
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setFilterType(f.id as any)}
                  className={`px-3 py-1.5 text-xs rounded-xl font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                    filterType === f.id
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                      : f.alert 
                        ? 'bg-amber-50 text-amber-700 hover:bg-amber-100/80 border border-amber-200/80' 
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                  }`}
                >
                  <span>{f.label}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                    filterType === f.id ? 'bg-white/20 text-white' : 'bg-white/60 text-slate-500'

                  }`}>
                    {f.count}
                  </span>
                </button>
              ))}
            </div>

            {/* Department Dropdown, Search and Layout Toggle */}
            <div className="flex flex-wrap items-center gap-3">
              
              {/* Department filter */}
              {departments.length > 0 && (
                <select
                  value={selectedDepartment}
                  onChange={(e) => setSelectedDepartment(e.target.value)}
                  className="ewc-input ewc-input-sm ewc-input-auto"
                >
                  <option value="all">All Division / </option>
                  {departments.map((dept, idx) => (
                    <option key={idx} value={dept}>{dept}</option>
                  ))}
                </select>
              )}

              {/* Search Bar with Clear Button */}
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Name, Designation or ID to search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="ewc-input ewc-input-sm w-full pl-9 pr-8"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Table / Grid Switcher */}
              <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  onClick={() => setViewMode('table')}
                  className={`p-1.5 rounded-lg transition-all ${
                    viewMode === 'table' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'

                  }`}
                  title="bill "
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('cards')}
                  className={`p-1.5 rounded-lg transition-all ${
                    viewMode === 'cards' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'

                  }`}
                  title="card "
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>

            </div>

          </div>

          {/* TABLE VIEW WITH VIRTUALIZATION */}
          {viewMode === 'table' ? (
            <div className="ewc-card overflow-hidden">
              {filteredStaff.length > 15 && (
                <div className="flex items-center justify-between px-5 py-2 bg-slate-50/80 border-b border-slate-200/60 text-xs">
                  <div className="flex items-center gap-2 text-slate-600 font-medium">
                    <span>Total Teacher/Staff: <strong className="text-slate-900">{filteredStaff.length}</strong> person(s)</span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-[11px] font-semibold">
                    <Zap className="w-3 h-3 text-emerald-600 fill-emerald-600 animate-pulse" />
                    <span>Fast list view</span>
                  </div>
                </div>
              )}
              <VirtualizedTable<StaffMember>
                items={filteredStaff}
                colSpan={7}
                estimatedRowHeight={72}
                maxHeight="650px"
                virtualizationThreshold={15}
                header={
                  <tr className="bg-slate-50/90 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                    <th className="p-3.5 pl-5">Teacher/Staff</th>
                    <th className="p-3.5">Designation and subject</th>
                    <th className="p-3.5">Category and pay source</th>
                    <th className="p-3.5">Contact</th>
                    <th className="p-3.5">Profile audit</th>
                    <th className="p-3.5 text-center">Leave / transfer</th>
                    <th className="p-3.5 pr-5 text-right">Actions</th>
                  </tr>
                }
                renderRow={(member) => {
                  const completion = member.profileCompletion || 0;
                  const isLocked = completion < 100;
                  return (
                    <tr key={member.id} className="hover:bg-slate-50/80 transition-colors group">
                      
                      {/* Member Name + Photo + Custom ID */}
                      <td className="p-3.5 pl-5">
                        <div className="flex items-center gap-3">
                          <div className="relative shrink-0">
                            {member.photo ? (
                              <img
                                src={member.photo}
                                alt={member.name}
                                className="w-10 h-10 rounded-xl object-cover border border-slate-200 bg-slate-100"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 font-black flex items-center justify-center text-sm">
                                {member.name.charAt(0)}
                              </div>
                            )}
                            <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                              member.status === 'active' ? 'bg-emerald-500' : 'bg-slate-300'

                            }`} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900 text-sm block truncate group-hover:text-indigo-600 transition-colors">
                                {member.nameBn || member.name}
                              </span>
                              {member.bloodGroup && (
                                <span className="px-1.5 py-0.2 bg-rose-50 text-rose-600 border border-rose-100 rounded text-[9px] font-bold">
                                  {member.bloodGroup}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                              <span className="font-mono text-indigo-600 font-semibold bg-indigo-50 px-1.5 py-0.2 rounded text-[10px]">
                                {member.customStaffId}
                              </span>
                              {member.pdsId && (
                                <span className="font-mono text-slate-500 text-[10px]">
                                  PDS: {member.pdsId}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Designation */}
                      <td className="p-3.5">
                        <span className="font-bold text-slate-800 text-xs block">
                          {member.designationBn || member.designation}
                        </span>
                        {member.subject ? (
                          <span className="text-[11px] text-slate-500 font-medium">
                            : {member.subject}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">General Section</span>
                        )}
                      </td>

                      {/* Employment type */}
                      <td className="p-3.5">
                        <div className="space-y-1">
                          <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            member.staffType === 'teaching'

                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}>
                            {member.staffType === 'teaching' ? 'Teacher' : 'Staff'}
                          </span>
                          <span className={`block text-[10px] font-medium ${
                            member.employmentType === 'mpo' ? 'text-sky-600 font-semibold' : 'text-slate-500'

                          }`}>
                            {getEmploymentTypeLabel(member.employmentType)}
                          </span>
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="p-3.5">
                        <div className="space-y-0.5 text-[11px]">
                          <span className="font-mono text-slate-800 font-medium block">
                            {member.mobile || member.contact || '-'}
                          </span>
                          <span className="text-slate-400 block truncate max-w-[150px]">
                            {member.email || '-'}
                          </span>
                        </div>
                      </td>

                      {/* Profile Completion Bar */}
                      <td className="p-3.5">
                        <div className="w-28 space-y-1">
                          <div className="flex justify-between text-[10px] font-bold">
                            <span className={completion >= 100 ? 'text-emerald-600' : 'text-amber-600'}>
                              {completion}%
                            </span>
                            <span className="text-slate-400 text-[9px] font-normal">
                              {completion >= 100 ? 'complete' : 'incomplete'}
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                completion >= 100 
                                  ? 'bg-emerald-500' 
                                  : completion >= 70 
                                    ? 'bg-amber-500' 
                                    : 'bg-rose-500'
                              }`}
                              style={{ width: `${completion}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Mandatory Lock Action Indicator */}
                      <td className="p-3.5 text-center">
                        <button
                          onClick={() => handleTriggerLockCheck(member, 'Leave application and transfer')}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg flex items-center justify-center gap-1 mx-auto transition-all ${
                            isLocked
                              ? 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 shadow-xs cursor-pointer'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 shadow-xs cursor-pointer'
                          }`}
                          title={isLocked ? 'Profile incomplete — locked' : 'Ready for use'}
                        >
                          {isLocked ? (
                            <>
                              <Lock className="w-3 h-3 text-amber-600" />
                              <span> to </span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Prepared</span>
                            </>
                          )}
                        </button>
                      </td>

                      {/* Action Buttons */}
                      <td className="p-3.5 pr-5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setSelectedStaffForProfile(member)}
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
                            title="complete Profile / "
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEditStaff(member, 1)}
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
                            title="Profile Edit"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteStaff(member.id, member.nameBn || member.name)}
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>

                    </tr>
                  );
                }}
                emptyState={
                  <div className="p-12 text-center text-slate-400 space-y-3">
                    <Users className="w-12 h-12 mx-auto text-slate-300 stroke-1" />
                    <p className="text-sm font-bold text-slate-700">No teachers or staff found.</p>
                    <p className="text-xs text-slate-500">Change the filter or add a new staff member.</p>
                    <button
                      onClick={handleOpenEnrollment}
                      className="ewc-btn ewc-btn-secondary ewc-btn-sm inline-block cursor-pointer"
                    >
                      + Add a new teacher
                    </button>
                  </div>
                }
              />
            </div>
          ) : (
            /* MODERN CARD GRID VIEW */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStaff.map((member) => {
                const completion = member.profileCompletion || 0;
                const isLocked = completion < 100;
                return (
                  <div
                    key={member.id}
                    className="ewc-card p-5 hover:shadow-md hover:border-indigo-200 transition-all flex flex-col justify-between space-y-4"
                  >
                    <div>
                      <div className="flex items-start gap-3.5">
                        <div className="relative shrink-0">
                          {member.photo ? (
                            <img
                              src={member.photo}
                              alt={member.name}
                              className="w-14 h-14 rounded-2xl object-cover border border-slate-200 bg-slate-100"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-700 font-black flex items-center justify-center text-xl">
                              {member.name.charAt(0)}
                            </div>
                          )}
                          <span className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-white ${
                            member.status === 'active' ? 'bg-emerald-500' : 'bg-slate-300'

                          }`} />
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                              member.staffType === 'teaching'

                                ? 'bg-emerald-50 text-emerald-700' 
                                : 'bg-slate-100 text-slate-700'
                            }`}>
                              {member.staffType === 'teaching' ? 'Teacher' : 'Staff'}
                            </span>
                            {member.bloodGroup && (
                              <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">
                                {member.bloodGroup}
                              </span>
                            )}
                          </div>
                          
                          <h4 className="font-bold text-slate-900 text-sm truncate mt-1">
                            {member.nameBn || member.name}
                          </h4>
                          <p className="text-xs text-slate-600 font-medium truncate">
                            {member.designationBn || member.designation}
                          </p>
                          <div className="flex items-center gap-1.5 mt-1 font-mono text-[10px] text-slate-400">
                            <span className="text-indigo-600 font-semibold">{member.customStaffId}</span>
                            {member.pdsId && <span>• PDS: {member.pdsId}</span>}
                          </div>
                        </div>
                      </div>

                      {/* Meta Tags */}
                      <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                        {member.mobile && (
                          <div className="flex items-center gap-2">
                            <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="font-mono text-slate-800">{member.mobile}</span>
                          </div>
                        )}
                        {member.subject && (
                          <div className="flex items-center gap-2">
                            <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">: {member.subject}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Completion bar & Footer Actions */}
                    <div className="space-y-3 pt-2">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] font-bold">
                          <span className="text-slate-500">Profile audit</span>
                          <span className={completion >= 100 ? 'text-emerald-600' : 'text-amber-600'}>
                            {completion}% {completion >= 100 ? '✓' : ''}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              completion >= 100 ? 'bg-emerald-500' : completion >= 70 ? 'bg-amber-500' : 'bg-rose-500'

                            }`}
                            style={{ width: `${completion}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                        <button
                          onClick={() => handleTriggerLockCheck(member, 'Leave / transfer')}
                          className={`text-[11px] font-bold px-2 py-1 rounded-lg flex items-center gap-1 transition-all ${
                            isLocked 
                              ? 'bg-amber-50 text-amber-700 hover:bg-amber-100' 
                              : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          {isLocked ? <Lock className="w-3 h-3 text-amber-600" /> : <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                          <span>{isLocked ? ' to check' : 'Prepared'}</span>
                        </button>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setSelectedStaffForProfile(member)}
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                            title="complete Profile"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEditStaff(member, 1)}
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                            title="Edit"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* TAB 2: TEACHER ALLOCATION */}
      {activeTab === 'allocation' && <TeacherAllocationTab />}

      {/* TAB 3: PAYROLL MANAGEMENT */}
      {activeTab === 'payroll' && <PayrollManagementTab />}

      {/* TAB 4: ID CARD PRINT */}
      {activeTab === 'id_card' && <StaffIdCardTab />}

      {/* MODAL 1: FULL BIO-DATA / PROFILE VIEW */}
      {selectedStaffForProfile && (
        <StaffProfileModal
          isOpen={!!selectedStaffForProfile}
          staff={selectedStaffForProfile}
          onClose={() => setSelectedStaffForProfile(null)}
          onEdit={(staff) => {
            setSelectedStaffForProfile(null);
            handleEditStaff(staff, 1);
          }}
        />
      )}

      {/* MODAL 2: PROGRESSIVE ENROLLMENT / EDIT WIZARD */}
      {isFormModalOpen && (
        <StaffFormModal
          isOpen={isFormModalOpen}
          staffToEdit={selectedStaffForEdit}
          initialStep={formInitialStep}
          onClose={() => {
            setIsFormModalOpen(false);
            setSelectedStaffForEdit(null);
          }}
          onSave={handleSaveStaff}
        />
      )}

      {/* MODAL 3: MANDATORY PROFILE LOCK MODAL */}
      {isLockModalOpen && selectedStaffForLockCheck && (
        <MandatoryProfileLockModal
          isOpen={isLockModalOpen}
          staff={selectedStaffForLockCheck}
          actionTitle={lockActionTitle}
          onClose={() => {
            setIsLockModalOpen(false);
            setSelectedStaffForLockCheck(null);
          }}
          onProceedToEdit={(staff) => {
            setIsLockModalOpen(false);
            handleEditStaff(staff, 2);
          }}
        />
      )}

      {/* MODAL 4: STAFF ATTENDANCE TRACKER & LOGS */}
      <StaffAttendanceModal
        isOpen={isAttendanceModalOpen}
        onClose={() => setIsAttendanceModalOpen(false)}
        initialTab={attendanceModalTab}
      />

      {/* MODAL 5: DESIGNATION & SUBJECT MASTER SETTINGS */}
      <StaffDesignationSubjectSettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        initialTab={settingsModalTab}
      />

      {/* MODAL 6: OFFICIAL STAFF & VACANCY REPORTS */}
      <StaffReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        reportType={reportModalType}
      />

    </div>
  );
};

export default HumanResources;

