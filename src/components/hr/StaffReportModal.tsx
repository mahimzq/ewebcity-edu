import React from 'react';
import { getCivilLabels, getEmploymentTypeLabel, getActiveCountryProfile } from '../../constants/countryProfiles';
import { useAppStore } from '../../store/useAppStore';
import { STAFF_CATEGORY_LABELS } from '../../data/defaultStaffMaster';
import { 
  X, Printer, Download, Building, Award, 
  Users, AlertCircle, CheckCircle2, Calendar 
} from 'lucide-react';

interface StaffReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportType: 'working' | 'vacant';
}

export const StaffReportModal: React.FC<StaffReportModalProps> = ({
  isOpen,
  onClose,
  reportType
}) => {
  const { staff, staffDesignations, institution } = useAppStore();

  if (!isOpen) return null;

  const staffList = staff || [];
  const designations = staffDesignations || [];

  const todayDate = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',

    year: 'numeric',

    month: 'long',

    day: 'numeric'

  });
  const todayDateEn = new Date().toISOString().split('T')[0];

  // Helper for working count
  const getWorkingCount = (desId: string, desName: string, desNameBn: string) => {
    return staffList.filter(s => 
      s.designationId === desId || 
      (s.designation && s.designation.toLowerCase() === desName.toLowerCase()) ||
      (s.designationBn && s.designationBn === desNameBn)
    ).length;
  };

  const totalSanctioned = designations.reduce((acc, d) => acc + (d.sanctionedPosts || 0), 0);
  const totalWorking = staffList.length;
  const totalVacant = Math.max(0, totalSanctioned - totalWorking);

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    if (reportType === 'working') {
      const headers = ['Order', 'ID', 'PDS Number', 'Name (Alternate)', 'Name (English)', 'Designation', 'Department', 'Division', 'Job Type', 'Joining Date', 'Mobile', 'Salary '];
      const rows = staffList.map((s, idx) => [
        idx + 1,
        `"${s.customStaffId || ''}"`,
        `"${s.pdsId || ''}"`,
        `"${(s.nameBn || s.name || '').replace(/"/g, '""')}"`,
        `"${(s.name || '').replace(/"/g, '""')}"`,
        `"${(s.designationBn || s.designation || '').replace(/"/g, '""')}"`,
        `"${s.subject || s.department || ''}"`,
        `"${s.staffType === 'teaching' ? 'Teacher' : 'Staff'}"`,
        `"${getEmploymentTypeLabel(s.employmentType)}"`,
        `"${s.joiningDate || ''}"`,
        `"${s.mobile || s.contact || ''}"`,
        `"${s.payCode || ''}"`
      ]);

      const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `_Teacher_Staff_List_${todayDateEn}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      const headers = ['Order', 'Designation ID', 'Designation (Alternate)', 'Designation (English)', 'Category', 'Approved Position', ' Position', 'vacantPosition', 'Salary Grade', 'which'];
      const rows = designations.map((d, idx) => {
        const working = getWorkingCount(d.id, d.name, d.nameBn);
        const vacant = Math.max(0, d.sanctionedPosts - working);
        const catMeta = STAFF_CATEGORY_LABELS[d.category] || STAFF_CATEGORY_LABELS.support_staff;
        return [
          idx + 1,
          `"${d.id}"`,
          `"${d.nameBn}"`,
          `"${d.name}"`,
          `"${catMeta.bn}"`,
          d.sanctionedPosts,
          working,
          vacant,
          `"${d.payGrade || ''}"`,
          `"${vacant > 0 ? `${vacant} Position vacant` : 'Position filled'}"`
        ];
      });

      const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `Approved_and_vacantPosition's_List_${todayDateEn}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  return (
    <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="ewc-modal w-full max-w-5xl my-auto flex flex-col max-h-[92vh] overflow-hidden">
        
        {/* Header (Top Controls) */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 print:hidden">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-2xl ${reportType === 'working' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
              {reportType === 'working' ? <Users className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">
                {reportType === 'working' ? ' Staff List and Report' : 'Approved Positions and Vacancy Report'}
              </h2>
              <p className="text-xs text-slate-500">
                {reportType === 'working' ? `Total  person(s): ${totalWorking}` : `Total vacantPosition: ${totalVacant}  (Approved: ${totalSanctioned})`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="ewc-btn ewc-btn-outline ewc-btn-sm"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>Print</span>
            </button>
            <button
              onClick={handleExportCSV}
              className="ewc-btn ewc-btn-primary ewc-btn-sm"
            >
              <Download className="w-4 h-4" />
              <span>Download (CSV/PDF)</span>
            </button>
            <button
              onClick={onClose}
              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Content Body */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 bg-white" id="printable-report-area">
          
          {/* Institutional Letterhead */}
          <div className="text-center border-b-2 border-slate-900 pb-5 mb-6">
            <div className="flex items-center justify-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">
              <span>{getCivilLabels().stateName}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {institution?.nameBn || institution?.name || 'School and College'}
            </h1>
            <p className="text-xs text-slate-600 mt-1">
               (Reg. No.): <strong className="font-mono">{institution?.registrationNo || '105820'}</strong> | : {institution?.establishedYear || '1995'} | Education Board: {institution?.board || 'Dhaka'}
            </p>
            <p className="text-xs text-slate-500">
              Post Office: {institution?.postOffice || 'Sadar'}, Subdivision: {institution?.subdivision || 'Sadar'}, District: {institution?.district || 'Dhaka'}
            </p>

            <div className="mt-4 inline-block px-4 py-1.5 rounded-full bg-slate-100 border border-slate-300 text-xs sm:text-sm font-black text-slate-900 tracking-wide uppercase">
              {reportType === 'working' ? ' Staff Approved List' : 'Approved Positions and Vacancy Report'}
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5 font-medium">Report Date: {todayDate}</p>
          </div>

          {/* Quick Stat Summary Cards */}
          <div className="grid grid-cols-3 gap-4 mb-6 print:border print:border-slate-300 print:p-3 print:rounded-lg">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Total Approved Position</div>
              <div className="text-xl font-black text-slate-900 mt-0.5">{totalSanctioned} </div>
            </div>
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-center">
              <div className="text-[11px] font-bold text-emerald-700 uppercase">Current </div>
              <div className="text-xl font-black text-emerald-800 mt-0.5">{totalWorking} person(s)</div>
            </div>
            <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 text-center">
              <div className="text-[11px] font-bold text-rose-700 uppercase">Total vacantPosition</div>
              <div className="text-xl font-black text-rose-800 mt-0.5">{totalVacant} </div>
            </div>
          </div>

          {/* Report Data Table */}
          {reportType === 'working' ? (
            <div className="overflow-x-auto rounded-xl border border-slate-300">
              <table className="ewc-table w-full text-left">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                    <th className="py-2.5 px-3 w-10 text-center border-r border-slate-200">#</th>
                    <th className="py-2.5 px-3 border-r border-slate-200">ID and PDS</th>
                    <th className="py-2.5 px-3 border-r border-slate-200">Teacher/Staff name</th>
                    <th className="py-2.5 px-3 border-r border-slate-200">Designation and </th>
                    <th className="py-2.5 px-3 border-r border-slate-200"></th>
                    <th className="py-2.5 px-3 border-r border-slate-200">Joining</th>
                    <th className="py-2.5 px-3 border-r border-slate-200">Mobile</th>
                    <th className="py-2.5 px-3">Grade /  to</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-700">
                  {staffList.map((member, idx) => (
                    <tr key={member.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 text-center font-bold text-slate-500 border-r border-slate-200">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200">
                        <div className="font-mono font-bold text-slate-900">{member.customStaffId}</div>
                        {member.pdsId && <div className="font-mono text-[10px] text-indigo-600">PDS: {member.pdsId}</div>}
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200">
                        <div className="font-bold text-slate-900">{member.nameBn || member.name}</div>
                        <div className="text-[10px] text-slate-500">{member.name}</div>
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200">
                        <div className="font-semibold text-slate-800">{member.designationBn || member.designation}</div>
                        {member.subject && <div className="text-[10px] text-slate-500">: {member.subject}</div>}
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          member.employmentType === 'mpo' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-700'

                        }`}>
                          {getEmploymentTypeLabel(member.employmentType)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] border-r border-slate-200">
                        {member.joiningDate || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] border-r border-slate-200">
                        {member.mobile || member.contact || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-600">
                        {member.payCode || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-300">
              <table className="ewc-table w-full text-left">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                    <th className="py-2.5 px-3 w-10 text-center border-r border-slate-200">#</th>
                    <th className="py-2.5 px-3 border-r border-slate-200">Designation name </th>
                    <th className="py-2.5 px-3 border-r border-slate-200">Category</th>
                    <th className="py-2.5 px-3 text-center border-r border-slate-200">Approved Position</th>
                    <th className="py-2.5 px-3 text-center border-r border-slate-200"> Position</th>
                    <th className="py-2.5 px-3 text-center border-r border-slate-200">vacantPosition</th>
                    <th className="py-2.5 px-3 border-r border-slate-200">Salary  to</th>
                    <th className="py-2.5 px-3">comment / Current Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-700">
                  {designations.map((d, idx) => {
                    const working = getWorkingCount(d.id, d.name, d.nameBn);
                    const vacant = Math.max(0, d.sanctionedPosts - working);
                    const catMeta = STAFF_CATEGORY_LABELS[d.category] || STAFF_CATEGORY_LABELS.support_staff;

                    return (
                      <tr key={d.id} className={vacant > 0 ? 'bg-rose-50/40 hover:bg-rose-50' : 'hover:bg-slate-50'}>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-500 border-r border-slate-200">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-200">
                          <div className="font-bold text-slate-900">{d.nameBn}</div>
                          <div className="text-[10px] text-slate-500 font-mono">{d.name} ({d.id})</div>
                        </td>
                        <td className="py-2.5 px-3 border-r border-slate-200">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${catMeta.badgeColor}`}>
                            {catMeta.bn}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-900 border-r border-slate-200">
                          {d.sanctionedPosts}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-emerald-700 border-r border-slate-200">
                          {working}
                        </td>
                        <td className="py-2.5 px-3 text-center border-r border-slate-200">
                          <span className={`font-black ${vacant > 0 ? 'text-rose-700 text-sm' : 'text-slate-400'}`}>
                            {vacant}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-600 border-r border-slate-200">
                          {d.payGrade || '—'}
                        </td>
                        <td className="py-2.5 px-3">
                          {vacant > 0 ? (
                            <span className="text-rose-700 font-bold flex items-center gap-1">
                              <AlertCircle className="w-3 h-3" />
                              <span>{vacant} Position vacant ( Required)</span>
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-medium flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Position filled</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 font-black text-slate-900 border-t-2 border-slate-400">
                    <td colSpan={3} className="py-3 px-3 text-right border-r border-slate-300">
                      OverallTotal:
                    </td>
                    <td className="py-3 px-3 text-center text-sm border-r border-slate-300">
                      {totalSanctioned} 
                    </td>
                    <td className="py-3 px-3 text-center text-sm text-emerald-800 border-r border-slate-300">
                      {totalWorking} person(s)
                    </td>
                    <td className="py-3 px-3 text-center text-sm text-rose-800 border-r border-slate-300">
                      {totalVacant} 
                    </td>
                    <td colSpan={2} className="py-3 px-3 text-slate-600 text-xs font-normal">
                      vacantPosition's : {totalSanctioned > 0 ? Math.round((totalVacant / totalSanctioned) * 100) : 0}%
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {/* Official Signatures */}
          <div className="grid grid-cols-3 gap-8 mt-20 pt-8 text-center text-xs text-slate-800">
            <div>
              <div className="border-t border-slate-400 pt-1.5 font-bold">PreparedDoer / Office Assistant</div>
              <div className="text-[10px] text-slate-500">Signature and Date</div>
            </div>
            <div>
              <div className="border-t border-slate-400 pt-1.5 font-bold">Head of School / Principal</div>
              <div className="text-[10px] text-slate-500">Signature and Institutional </div>
            </div>
            <div>
              <div className="border-t border-slate-400 pt-1.5 font-bold">Chairman, School Board /  </div>
              <div className="text-[10px] text-slate-500">Signature and </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
