import React, { useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { StaffMember } from '../../types';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import { markAttendance, bulkMarkAttendance } from '../../services/hrService';
import { AttendanceStatus } from '../../types/staffHr';

import { 
  X, CheckCircle2, XCircle, Clock, Search, 
  Printer, Download, UserCheck, AlertTriangle, 
  Calendar, Building, Filter, Edit2
} from 'lucide-react';
import { toast } from '../../utils/toast';

interface StaffAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'present' | 'absent_leave' | 'unmarked' | 'monthly';
}

export const StaffAttendanceModal: React.FC<StaffAttendanceModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'present'

}) => {
  const { staff, institution } = useAppStore();
  const [activeTab, setActiveTab] = useState<'present' | 'absent_leave' | 'unmarked' | 'monthly'>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'teaching' | 'non_teaching'>('all');
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState<'present' | 'absent' | 'leave'>('present');
  const [newInTime, setNewInTime] = useState('08:45 AM');
  const [newReason, setNewReason] = useState('');
  
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);

  const attendanceRecords = useLiveQuery(() => db.staffAttendance.where('date').equals(selectedDate).toArray(), [selectedDate]);
  const [selectedMonth, setSelectedMonth] = useState<string>(new Date().toISOString().slice(0, 7));
  const monthStart = `${selectedMonth}-01`;
  const monthEnd = `${selectedMonth}-31`;
  const monthlyRecords = useLiveQuery(() => db.staffAttendance.where('date').between(monthStart, monthEnd, true, true).toArray(), [selectedMonth]);

  if (!isOpen) return null;

  const staffList = staff || [];
  const todayDate = new Date(selectedDate).toLocaleDateString('en-GB', {
    weekday: 'long',

    year: 'numeric',

    month: 'long',

    day: 'numeric'

  });

  const getAttendanceStatus = (s: StaffMember): { status: 'unmarked' | 'present' | 'absent' | 'leave'; inTime?: string; reason?: string } => {
    const rec = (attendanceRecords || []).find(r => r.staffId === s.id);
    if (rec) {
      return {
        status: rec.status as any,
        inTime: rec.inTime,
        reason: rec.correctionReason
      };
    }
    return { status: 'unmarked' };
  };

  const presentStaff = staffList.filter(s => getAttendanceStatus(s).status === 'present');
  const absentStaff = staffList.filter(s => {
    const st = getAttendanceStatus(s).status;
    return st === 'absent' || st === 'leave';
  });
  const unmarkedStaff = staffList.filter(s => getAttendanceStatus(s).status === 'unmarked');

  const currentList =
    activeTab === 'present'

      ? presentStaff
      : activeTab === 'absent_leave'
      ? absentStaff
      : activeTab === 'unmarked'
      ? unmarkedStaff
      : staffList;

  const filteredList = currentList.filter(s => {
    if (filterType === 'teaching' && s.staffType !== 'teaching') return false;
    if (filterType === 'non_teaching' && s.staffType !== 'non_teaching') return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        (s.nameBn && s.nameBn.includes(q)) ||
        (s.customStaffId && s.customStaffId.toLowerCase().includes(q)) ||
        (s.pdsId && s.pdsId.toLowerCase().includes(q)) ||
        (s.designation && s.designation.toLowerCase().includes(q)) ||
        (s.designationBn && s.designationBn.includes(q)) ||
        (s.mobile && s.mobile.includes(q))
      );
    }
    return true;
  });

  const handleSaveAttendance = async (staffId: string) => {
    try {
      await markAttendance(
        staffId,
        selectedDate,
        newStatus as AttendanceStatus,
        newStatus === 'present' ? newInTime : '',

        '',
        'manual',
        'admin',
        newStatus !== 'present' ? newReason : ''

      );
      setEditingStaffId(null);
      toast.success('Attendance Preserved ');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to save attendance');
    }
  };
  
  const handleBulkMarkPresent = async () => {
    try {
      const records = unmarkedStaff.map(s => ({
        staffId: s.id,
        status: 'present' as AttendanceStatus,
        inTime: '08:45 AM'

      }));
      await bulkMarkAttendance(records, selectedDate, 'admin');
      toast.success('Everyone marked present and saved');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to bulk mark attendance');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    const headers = ['No.', 'ID', 'Staff No.', 'Other name', 'Name', 'Designation', 'Subject', 'Attendance', 'Leave / reason', 'Mobile'];
    const rows = filteredList.map((s, idx) => {
      const att = getAttendanceStatus(s);
      return [
        idx + 1,
        `"${s.customStaffId || ''}"`,
        `"${s.pdsId || ''}"`,
        `"${(s.nameBn || s.name || '').replace(/"/g, '""')}"`,
        `"${(s.name || '').replace(/"/g, '""')}"`,
        `"${(s.designationBn || s.designation || '').replace(/"/g, '""')}"`,
        `"${s.staffType === 'teaching' ? 'Teacher' : 'Staff'}"`,
        `"${att.status === 'present' ? 'Present' : att.status === 'leave' ? 'Leave' : att.status === 'absent' ? 'Absent' : ''}"`,
        `"${(att.inTime || att.reason || '').replace(/"/g, '""')}"`,
        `"${s.mobile || ''}"`
      ];
    });

    const titlePrefix = activeTab === 'present' ? 'Present_Teacher_Staff_List' : 'Teacher_Staff_Attendance';
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${titlePrefix}_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="ewc-modal w-full max-w-5xl my-auto flex flex-col max-h-[92vh] overflow-hidden">
        
        {/* Unmarked Quick Banner */}
        {unmarkedStaff.length > 0 && activeTab !== 'monthly' && (
          <div className="px-6 py-2.5 bg-indigo-50/70 border-b border-indigo-100 flex flex-wrap justify-between items-center gap-2 print:hidden">
            <span className="text-xs font-semibold text-indigo-900">
              Selected Date {unmarkedStaff.length}'s Attendance  Done incomplete.
            </span>
            <button
              onClick={handleBulkMarkPresent}
              className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
            >
              or All to 'Present'  to
            </button>
          </div>
        )}
        <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-50 via-white to-slate-50">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 uppercase tracking-wider mb-1">
              <Building className="w-3.5 h-3.5" />
              <span>{institution?.nameBn || institution?.name || 'which'}</span>
              {institution?.registrationNo && (
                <>
                  <span className="text-slate-300">•</span>
                  <span>Reg. No.: {institution.registrationNo}</span>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                Teacher-Staff Attendance Register
              </h2>
              {activeTab === 'monthly' ? (
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="ewc-input ewc-input-sm ewc-input-auto"
                />
              ) : (
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="ewc-input ewc-input-sm ewc-input-auto"
                />
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="ewc-btn ewc-btn-outline ewc-btn-sm"
              title="Reports Print"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>Print</span>
            </button>
            <button
              onClick={handleExportCSV}
              className="ewc-btn ewc-btn-outline ewc-btn-sm"
              title="Download file"
            >
              <Download className="w-4 h-4 text-indigo-600" />
              <span>Download</span>
            </button>
            <button
              onClick={onClose}
              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Switcher & Metrics Banner */}
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 print:hidden">
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-200/70 p-1 rounded-2xl w-full lg:w-auto">
            <button
              onClick={() => setActiveTab('present')}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all ${
                activeTab === 'present'

                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Present ({presentStaff.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('absent_leave')}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all ${
                activeTab === 'absent_leave'

                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Absent and Leave ({absentStaff.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('unmarked')}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all ${
                activeTab === 'unmarked'

                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span> ({unmarkedStaff.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('monthly')}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all ${
                activeTab === 'monthly'

                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Month to Summary</span>
            </button>
          </div>

          {/* Search & Filter */}
          <div className="flex flex-col sm:flex-row items-center gap-2.5">
            <div className="relative w-full sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Name, Designation or Mobile..."
                className="ewc-input ewc-input-sm w-full pl-9"
              />
            </div>
            <select
              value={filterType}
              onChange={(e: any) => setFilterType(e.target.value)}
              className="ewc-input ewc-input-sm w-full sm:w-auto"
            >
              <option value="all">All Category</option>
              <option value="teaching">Teacher</option>
              <option value="non_teaching">Staff</option>
            </select>
          </div>
        </div>

        {/* Modal Body / Table */}
        <div className="flex-1 overflow-y-auto p-5" id="printable-attendance-area">
          
          {/* Print Letterhead */}
          <div className="hidden print:block mb-6 text-center border-b-2 border-slate-900 pb-4">
            <h1 className="text-2xl font-black text-slate-900">{institution?.nameBn || institution?.name || 'School'}</h1>
            <p className="text-xs text-slate-600">
              {[institution?.registrationNo ? `Reg. No.: ${institution.registrationNo}` : '', institution?.district || institution?.addressBn || institution?.address || ''].filter(Boolean).join(' | ')}
            </p>
            <div className="mt-2 text-sm font-bold text-slate-900 underline">
              {activeTab === 'monthly'
                ? `Month to Attendance Summary (${selectedMonth})`
                : activeTab === 'present'
                ? 'Present Staff List'
                : 'Teacher-Staff Daily Attendance List'}
            </div>
            <p className="text-xs text-slate-500 mt-1">Date: {todayDate}</p>
          </div>

          {activeTab === 'monthly' ? (
            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 shadow-xs">
              <table className="ewc-table w-full text-left">
                <thead>
                  <tr className="bg-slate-50 font-bold text-slate-600 border-b border-slate-200">
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">Teacher / Staff</th>
                    <th className="py-3 px-4">Designation</th>
                    <th className="py-3 px-4 text-center">Present Day</th>
                    <th className="py-3 px-4 text-center">Absent Day</th>
                    <th className="py-3 px-4 text-center">Leave</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredList.map((m, idx) => {
                    const recs = (monthlyRecords || []).filter(r => r.staffId === m.id);
                    const pDays = recs.filter(r => r.status === 'present').length;
                    const aDays = recs.filter(r => r.status === 'absent').length;
                    const lDays = recs.filter(r => r.status === 'leave').length;
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 text-slate-400 font-bold">{idx + 1}</td>
                        <td className="py-3 px-4 font-bold text-slate-900">{m.nameBn || m.name}</td>
                        <td className="py-3 px-4 text-slate-600">{m.designationBn || m.designation}</td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-emerald-700">{pDays}</td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-rose-600">{aDays}</td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-amber-600">{lDays}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : filteredList.length === 0 ? (
            <div className="py-16 text-center">
              <div className="w-14 h-14 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto mb-3">
                <UserCheck className="w-7 h-7" />
              </div>
              <p className="text-sm font-bold text-slate-700">No teachers or staff found</p>
              <p className="text-xs text-slate-500 mt-1">Change the search or filter.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 shadow-xs">
              <table className="ewc-table w-full text-left">
                <thead>
                  <tr className="bg-slate-50/90 text-[11px] font-bold text-slate-600 uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3 px-4 w-12 text-center">#</th>
                    <th className="py-3 px-4">Teacher / Staff description</th>
                    <th className="py-3 px-4">Designation and </th>
                    <th className="py-3 px-4">Communication</th>
                    <th className="py-3 px-4">Attendance</th>
                    <th className="py-3 px-4">Leave / reason</th>
                    <th className="py-3 px-4 text-right print:hidden">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {filteredList.map((member, index) => {
                    const att = getAttendanceStatus(member);
                    const isEditing = editingStaffId === member.id;

                    return (
                      <tr key={member.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 text-center font-bold text-slate-400 text-xs">
                          {index + 1}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-xs shrink-0 overflow-hidden">
                              {member.photo ? (
                                <img src={member.photo} alt="" className="w-full h-full object-cover" />
                              ) : (
                                (member.name || 'S').charAt(0)
                              )}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900">
                                {member.nameBn || member.name}
                              </div>
                              <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                                <span>ID: {member.customStaffId}</span>
                                {member.pdsId && (
                                  <>
                                    <span className="text-slate-300">•</span>
                                    <span className="font-mono text-indigo-600 font-medium">PDS: {member.pdsId}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-800">
                            {member.designationBn || member.designation}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {member.subject ? `: ${member.subject}` : member.staffType === 'teaching' ? 'Teacher' : 'Support / administration'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                          {member.mobile || member.contact || '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          {isEditing ? (
                            <select
                              value={newStatus}
                              onChange={(e: any) => setNewStatus(e.target.value)}
                              className="ewc-input ewc-input-sm ewc-input-auto"
                            >
                              <option value="present">Present (Present)</option>
                              <option value="absent">Absent (Absent)</option>
                              <option value="leave">Leave (On Leave)</option>
                            </select>
                          ) : (
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                              att.status === 'unmarked'

                                ? 'bg-slate-100 text-slate-500 border border-slate-200'
                                : att.status === 'present'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : att.status === 'leave'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${
                                att.status === 'present' ? 'bg-emerald-500' : att.status === 'leave' ? 'bg-amber-500' : 'bg-rose-500'

                              }`}></span>
                              <span>{att.status === 'unmarked' ? 'empty' : att.status === 'present' ? 'Present' : att.status === 'leave' ? 'Leave' : 'Absent'}</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          {isEditing ? (
                            newStatus === 'present' ? (
                              <input
                                type="text"
                                value={newInTime}
                                onChange={(e) => setNewInTime(e.target.value)}
                                placeholder="e.g. 08:45 AM"
                                className="ewc-input ewc-input-sm w-28 font-mono"
                              />
                            ) : (
                              <input
                                type="text"
                                value={newReason}
                                onChange={(e) => setNewReason(e.target.value)}
                                placeholder="Leave reason or comment..."
                                className="ewc-input ewc-input-sm w-40"
                              />
                            )
                          ) : (
                            <div className="text-xs text-slate-600 flex items-center gap-1">
                              {att.status === 'present' && <Clock className="w-3.5 h-3.5 text-emerald-500" />}
                              <span>{att.status === 'present' ? (att.inTime || '08:45 AM') : (att.reason || ' none')}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right print:hidden">
                          {isEditing ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleSaveAttendance(member.id)}
                                className="ewc-btn ewc-btn-primary ewc-btn-sm"
                              >
                                Save/Preserve
                              </button>
                              <button
                                onClick={() => setEditingStaffId(null)}
                                className="ewc-btn ewc-btn-ghost ewc-btn-sm"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setEditingStaffId(member.id);
                                setNewStatus(att.status === 'unmarked' ? 'present' : att.status);
                                setNewInTime(att.inTime || '08:45 AM');
                                setNewReason(att.reason || '');
                              }}
                              className="ewc-btn ewc-btn-outline ewc-btn-sm ml-auto"
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>Change</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {/* Signature section for Print */}
          <div className="hidden print:grid grid-cols-3 gap-8 mt-16 pt-8 text-center text-xs text-slate-700">
            <div>
              <div className="border-t border-slate-400 pt-1 font-bold">Office Assistant / Register </div>
              <div className="text-[10px] text-slate-500">Signature and Date</div>
            </div>
            <div>
              <div className="border-t border-slate-400 pt-1 font-bold">Assistant Head Teacher</div>
              <div className="text-[10px] text-slate-500">Signature and Date</div>
            </div>
            <div>
              <div className="border-t border-slate-400 pt-1 font-bold">Head of School / Principal</div>
              <div className="text-[10px] text-slate-500">Signature and </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-500 flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              <span>Total Present: <strong className="text-slate-800">{presentStaff.length}</strong> person(s)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
              <span>Absent/Leave: <strong className="text-slate-800">{absentStaff.length}</strong> person(s)</span>
            </span>
          </div>

          <button
            onClick={onClose}
            className="ewc-btn ewc-btn-outline ewc-btn-sm"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
