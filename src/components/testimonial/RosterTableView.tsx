import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Trash2, 
  Edit3, 
  Eye, 
  CheckCircle2, 
  AlertTriangle, 
  CheckSquare, 
  Square, 
  FileText,
  AlertCircle,
  Clock
} from 'lucide-react';
import { TestimonialRosterItem, TestimonialExam } from '../../types/testimonial';

interface RosterTableViewProps {
  rosterItems: TestimonialRosterItem[];
  activeExam: TestimonialExam;
  selectedStudentIds: Set<string>;
  onToggleSelectStudent: (studentId: string) => void;
  onSelectAllStudents: () => void;
  onPreviewStudent: (studentId: string) => void;
  onEditStudent: (studentId: string) => void;
  onRemoveStudentFromExam: (studentIds: string[]) => void;
  onOpenBulkEditor: () => void;
  onOpenStudentImport: () => void;
}

export const RosterTableView: React.FC<RosterTableViewProps> = ({
  rosterItems,
  activeExam,
  selectedStudentIds,
  onToggleSelectStudent,
  onSelectAllStudents,
  onPreviewStudent,
  onEditStudent,
  onRemoveStudentFromExam,
  onOpenBulkEditor,
  onOpenStudentImport,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCompleteness, setFilterCompleteness] = useState<'all' | 'complete' | 'incomplete'>('all');
  const [confirmRemovalModal, setConfirmRemovalModal] = useState<{
    isOpen: boolean;
    studentIds: string[];
    title: string;
  }>({
    isOpen: false,
    studentIds: [],
    title: '',

  });

  // Filtered Roster
  const filteredRoster = useMemo(() => {
    return rosterItems.filter(item => {
      // Completeness filter
      if (filterCompleteness === 'complete' && item.missingFieldsEn?.length) return false;
      if (filterCompleteness === 'incomplete' && (!item.missingFieldsEn || item.missingFieldsEn.length === 0)) return false;

      // Text search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = (item.name || '').toLowerCase().includes(q) || (item.nameBn || '').includes(q);
        const matchesRoll = (item.boardRollNo || '').includes(q);
        const matchesReg = (item.registrationNo || '').includes(q);
        const matchesStudentId = (item.studentId || '').toLowerCase().includes(q);
        if (!matchesName && !matchesRoll && !matchesReg && !matchesStudentId) return false;
      }

      return true;
    });
  }, [rosterItems, filterCompleteness, searchQuery]);

  const isAllSelected = filteredRoster.length > 0 && selectedStudentIds.size === filteredRoster.length;

  const handleOpenSingleRemoval = (item: TestimonialRosterItem) => {
    setConfirmRemovalModal({
      isOpen: true,
      studentIds: [item.studentId],
      title: `Remove ${item.name || item.nameBn} (No. ${item.boardRollNo}) from this examination`,
    });
  };

  const handleOpenBulkRemoval = () => {
    if (selectedStudentIds.size === 0) return;
    setConfirmRemovalModal({
      isOpen: true,
      studentIds: Array.from(selectedStudentIds),
      title: `Remove ${selectedStudentIds.size} selected student(s) from this examination`,
    });
  };

  const handleConfirmRemoval = () => {
    onRemoveStudentFromExam(confirmRemovalModal.studentIds);
    setConfirmRemovalModal({ isOpen: false, studentIds: [], title: '' });
  };

  return (
    <div className="ewc-card flex flex-col overflow-hidden">
      {/* Control & Search Bar */}
      <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1 min-w-[240px]">
          {/* Search Box */}
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Student name, candidate no., reg. no..."
              className="ewc-input ewc-input-sm w-full pl-9"
            />
          </div>

          {/* Completeness Filter */}
          <div className="ewc-card flex items-center p-0.5 text-xs font-medium text-slate-700">
            <button
              onClick={() => setFilterCompleteness('all')}
              className={`px-3 py-1 rounded-lg transition-colors ${
                filterCompleteness === 'all' ? 'bg-emerald-700 text-white font-bold' : 'hover:bg-slate-100'

              }`}
            >
              All ({rosterItems.length})
            </button>
            <button
              onClick={() => setFilterCompleteness('complete')}
              className={`px-3 py-1 rounded-lg transition-colors ${
                filterCompleteness === 'complete' ? 'bg-emerald-700 text-white font-bold' : 'hover:bg-slate-100'

              }`}
            >
              Complete
            </button>
            <button
              onClick={() => setFilterCompleteness('incomplete')}
              className={`px-3 py-1 rounded-lg transition-colors ${
                filterCompleteness === 'incomplete' ? 'bg-amber-600 text-white font-bold' : 'hover:bg-slate-100'

              }`}
            >
              Incomplete
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          {selectedStudentIds.size > 0 && (
            <button
              type="button"
              onClick={handleOpenBulkRemoval}
              className="ewc-btn ewc-btn-danger ewc-btn-sm"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove from roster ({selectedStudentIds.size})</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenBulkEditor}
            className="ewc-btn ewc-btn-outline ewc-btn-sm"
          >
            <Edit3 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Bulk editor</span>
          </button>

          <button
            type="button"
            onClick={onOpenStudentImport}
            className="ewc-btn ewc-btn-primary ewc-btn-sm"
          >
            <span>+ Add students</span>
          </button>
        </div>
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto">
        <table className="ewc-table w-full text-left">
          <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 select-none">
            <tr>
              <th className="py-3 px-3 w-10 text-center">
                <button
                  type="button"
                  onClick={onSelectAllStudents}
                  className="flex items-center justify-center text-slate-500 hover:text-emerald-700"
                >
                  {isAllSelected ? (
                    <CheckSquare className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Square className="w-4 h-4" />
                  )}
                </button>
              </th>
              <th className="py-3 px-3 w-16">Candidate No.</th>
              <th className="py-3 px-3">Student</th>
              <th className="py-3 px-3">Parents</th>
              <th className="py-3 px-3">Reg. no. & session</th>
              <th className="py-3 px-3">Stream & result</th>
              <th className="py-3 px-3 text-center">Data completeness</th>
              <th className="py-3 px-3 text-center">Issue status</th>
              <th className="py-3 px-3 text-center">Distribution</th>
              <th className="py-3 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredRoster.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-12 text-center text-slate-400 text-sm">
                  {rosterItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-2">
                      <FileText className="w-8 h-8 text-slate-300" />
                      <p>No students have been added to this examination yet.</p>
                      <button
                        onClick={onOpenStudentImport}
                        className="ewc-btn ewc-btn-primary ewc-btn-sm mt-1"
                      >
                        Import students
                      </button>
                    </div>
                  ) : (
                    'No students match your search.'
                  )}
                </td>
              </tr>
            ) : (
              filteredRoster.map((item) => {
                const isSelected = selectedStudentIds.has(item.studentId);
                const missingList = item.activeMissing || item.missingFieldsEn || [];
                const hasMissing = missingList.length > 0;

                return (
                  <tr
                    key={item.studentId}
                    className={`transition-colors ${
                      isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50/80'

                    }`}
                  >
                    <td className="py-2.5 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelectStudent(item.studentId)}
                        className="rounded-sm border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                      />
                    </td>

                    <td className="py-2.5 px-3 font-bold text-slate-900">
                      {String(item.boardRollNo || '—')}
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900">
                        {item.nameBn || item.name}
                      </div>
                      {item.name && item.nameBn && (
                        <div className="text-[11px] text-slate-500 font-medium">
                          {item.name}
                        </div>
                      )}
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="text-slate-800 font-medium">
                        Father: {item.fatherName || item.fatherNameBn || '—'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Mother: {item.motherName || item.motherNameBn || '—'}
                      </div>
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="font-mono text-slate-800 font-semibold">
                        {item.registrationNo || '—'}
                      </div>
                      <div className="text-[11px] text-slate-500 font-medium">
                        Session: {String(item.session || '—')}
                      </div>
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-800">
                        {item.group || '—'}
                      </div>
                      <div className="font-bold text-emerald-700">
                        Result: {item.gpa ? String(item.gpa) : '—'}
                      </div>
                    </td>

                    {/* Data Completeness */}
                    <td className="py-2.5 px-3 text-center">
                      {hasMissing ? (
                        <span
                          title={`Missing: ${missingList.join(', ')}`}

                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 cursor-help"
                        >
                          <AlertTriangle className="w-3 h-3 text-amber-600" />
                          Incomplete ({missingList.length})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          Complete
                        </span>
                      )}
                    </td>

                    {/* Issuance Status */}
                    <td className="py-2.5 px-3 text-center">
                      {item.isIssued ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                          Issued ({item.issuedSerialNo})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600">
                          Draft
                        </span>
                      )}
                    </td>

                    {/* Distribution Status */}
                    <td className="py-2.5 px-3 text-center">
                      {item.distributionStatus === 'distributed' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          Distribution Complete
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                          <Clock className="w-3 h-3" />
                          Not yet collected
                        </span>
                      )}
                    </td>

                    {/* Action Buttons */}
                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onPreviewStudent(item.studentId)}
                          title="Testimonial Preview"
                          className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditStudent(item.studentId)}
                          title="Edit details"
                          className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenSingleRemoval(item)}
                          title="Remove from this examination"
                          className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Confirmation Modal for Removal */}
      {confirmRemovalModal.isOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="ewc-modal w-full max-w-md overflow-hidden">
            <div className="p-5 flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center text-red-600 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h4 className="font-bold text-slate-900 text-base">
                  {confirmRemovalModal.title}
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  This does not delete the student profile. The student is only removed from the <strong className="text-slate-800">{activeExam.displayName}</strong> roster.
                </p>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmRemovalModal({ isOpen: false, studentIds: [], title: '' })}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemoval}
                className="ewc-btn ewc-btn-danger ewc-btn-sm"
              >
                Yes, remove from roster
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
