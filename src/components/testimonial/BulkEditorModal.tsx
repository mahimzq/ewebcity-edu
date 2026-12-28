import React, { useState, useMemo, useEffect } from 'react';
import { 
  X, 
  Save, 
  RotateCcw, 
  Star, 
  AlertCircle, 
  Check, 
  User, 
  MapPin, 
  GraduationCap 
} from 'lucide-react';
import { TestimonialRosterItem, TestimonialExam } from '../../types/testimonial';
import { EXAM_BODY_OPTIONS } from '../../types/testimonial';

interface BulkEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeExam: TestimonialExam;
  rosterItems: TestimonialRosterItem[];
  onSaveBulkChanges: (updatedItems: TestimonialRosterItem[]) => void;
}

export const BulkEditorModal: React.FC<BulkEditorModalProps> = ({
  isOpen,
  onClose,
  activeExam,
  rosterItems,
  onSaveBulkChanges,
}) => {
  // Local editable draft state
  const [draftItems, setDraftItems] = useState<TestimonialRosterItem[]>(() => 
    JSON.parse(JSON.stringify(rosterItems || []))
  );

  // Sync draft whenever modal is opened or rosterItems are updated
  useEffect(() => {
    if (isOpen && rosterItems) {
      setDraftItems(JSON.parse(JSON.stringify(rosterItems)));
    }
  }, [isOpen, rosterItems]);

  // Active section tab: 'personal' | 'address' | 'result'
  const [activeTab, setActiveTab] = useState<'personal' | 'address' | 'result'>('personal');

  // Quick batch fill state
  const [batchField, setBatchField] = useState<string>('subdivision');
  const [batchValue, setBatchValue] = useState<string>('');

  // Confirmation dialog before saving
  const [showReviewDialog, setShowReviewDialog] = useState(false);

  // Map of original items for dirty checking
  const originalMap = useMemo(() => {
    const map = new Map<string, TestimonialRosterItem>();
    rosterItems.forEach(item => map.set(item.studentId, item));
    return map;
  }, [rosterItems]);

  // Track changed fields per studentId
  const dirtyChanges = useMemo(() => {
    const changes: { studentId: string; studentName: string; fields: string[] }[] = [];
    draftItems.forEach(draft => {
      const orig = originalMap.get(draft.studentId);
      if (!orig) return;
      const modifiedFields: string[] = [];
      const keys = Object.keys(draft) as (keyof TestimonialRosterItem)[];
      keys.forEach(k => {
        if (draft[k] !== orig[k]) {
          modifiedFields.push(String(k));
        }
      });
      if (modifiedFields.length > 0) {
        changes.push({
          studentId: draft.studentId,
          studentName: draft.name || draft.nameBn,
          fields: modifiedFields,
        });
      }
    });
    return changes;
  }, [draftItems, originalMap]);

  if (!isOpen) return null;

  const handleCellChange = (studentId: string, field: keyof TestimonialRosterItem, value: any) => {
    setDraftItems(prev => 
      prev.map(item => {
        if (item.studentId === studentId) {
          return { ...item, [field]: value };
        }
        return item;
      })
    );
  };

  const handleApplyBatchFill = () => {
    if (!batchValue.trim()) return;
    setDraftItems(prev => 
      prev.map(item => ({
        ...item,
        [batchField]: batchValue.trim(),
      }))
    );
    setBatchValue('');
  };

  const handleResetChanges = () => {
    setDraftItems(JSON.parse(JSON.stringify(rosterItems)));
    setShowReviewDialog(false);
  };

  const handleFinalSave = () => {
    onSaveBulkChanges(draftItems);
    setShowReviewDialog(false);
    onClose();
  };

  const isFieldDirty = (studentId: string, field: keyof TestimonialRosterItem) => {
    const orig = originalMap.get(studentId);
    if (!orig) return false;
    const current = draftItems.find(i => i.studentId === studentId);
    if (!current) return false;
    return orig[field] !== current[field];
  };

  return (
    <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3">
      <div className="ewc-modal w-full max-w-6xl max-h-[95vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-emerald-800 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-lg leading-tight">Bulk data editor</h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-emerald-100 text-[11px] font-bold">
                  {activeExam.displayNameBn}
                </span>
              </div>
              <p className="text-emerald-100 text-xs mt-0.5">
                Spreadsheet-style entry with quick fill and live validation
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {dirtyChanges.length > 0 && (
              <span className="px-3 py-1 bg-amber-400 text-amber-950 font-bold text-xs rounded-full animate-pulse">
                {dirtyChanges.length} student record(s) changed
              </span>
            )}
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-white/15 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs & Batch Fill Toolbar */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 shrink-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Group Tabs */}
            <div className="ewc-card flex items-center p-1 gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('personal')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === 'personal'

                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Personal details</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('address')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === 'address'

                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Address</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('result')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === 'result'

                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Result & numbers</span>
              </button>
            </div>

            {/* Quick Batch Fill */}
            <div className="ewc-card flex items-center gap-2 p-1 text-xs">
              <Star className="w-3.5 h-3.5 text-amber-500 ml-1.5 shrink-0" />
              <span className="font-bold text-slate-700">Quick fill:</span>
              <select
                value={batchField}
                onChange={(e) => setBatchField(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="subdivision">Subdivision</option>
                <option value="district">District</option>
                <option value="postOffice">P.O. Box</option>
                <option value="examCenter">Exam centre</option>
                <option value="session">Session</option>
                <option value="board">Examination body</option>
                <option value="group">Stream / series</option>
              </select>
              <input
                type="text"
                value={batchValue}
                onChange={(e) => setBatchValue(e.target.value)}
                placeholder="Value…"
                className="ewc-input ewc-input-sm w-28"
              />
              <button
                type="button"
                onClick={handleApplyBatchFill}
                disabled={!batchValue.trim()}
                className="ewc-btn ewc-btn-primary ewc-btn-sm"
              >
                Apply to all
              </button>
            </div>
          </div>
        </div>

        {/* Spreadsheet Grid */}
        <div className="flex-1 overflow-auto bg-slate-100 p-3">
          <div className="ewc-card overflow-hidden">
            <table className="ewc-table w-full text-left">
              <thead className="bg-slate-200 text-slate-800 sticky top-0 z-20 font-bold border-b border-slate-300 select-none">
                <tr>
                  <th className="py-2.5 px-3 w-12 text-center border-r border-slate-300">#</th>
                  <th className="py-2.5 px-3 w-20 border-r border-slate-300">Candidate No.</th>
                  
                  {activeTab === 'personal' && (
                    <>
                      <th className="py-2.5 px-3 min-w-[170px] border-r border-slate-300">Student name</th>
                      <th className="py-2.5 px-3 min-w-[170px] border-r border-slate-300">Father's name</th>
                      <th className="py-2.5 px-3 min-w-[170px] border-r border-slate-300">Mother's name</th>
                      <th className="py-2.5 px-3 min-w-[130px]">Date of birth</th>
                    </>
                  )}

                  {activeTab === 'address' && (
                    <>
                      <th className="py-2.5 px-3 min-w-[140px] border-r border-slate-300">Town / village</th>
                      <th className="py-2.5 px-3 min-w-[140px] border-r border-slate-300">P.O. Box</th>
                      <th className="py-2.5 px-3 min-w-[140px] border-r border-slate-300">Subdivision</th>
                      <th className="py-2.5 px-3 min-w-[140px]">District</th>
                    </>
                  )}

                  {activeTab === 'result' && (
                    <>
                      <th className="py-2.5 px-3 min-w-[130px] border-r border-slate-300">Registration No</th>
                      <th className="py-2.5 px-3 min-w-[110px] border-r border-slate-300">Session</th>
                      <th className="py-2.5 px-3 min-w-[140px] border-r border-slate-300">Stream / series</th>
                      <th className="py-2.5 px-3 min-w-[100px] border-r border-slate-300">Result</th>
                      <th className="py-2.5 px-3 min-w-[120px] border-r border-slate-300">Examination body</th>
                      <th className="py-2.5 px-3 min-w-[130px]">Exam centre</th>
                    </>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 font-medium">
                {draftItems.map((item, idx) => (
                  <tr key={item.studentId} className="hover:bg-slate-50 transition-colors">
                    <td className="py-1.5 px-3 text-center font-bold text-slate-500 bg-slate-50 border-r border-slate-200">
                      {idx + 1}
                    </td>

                    {/* Candidate No. */}
                    <td className="py-1 px-2 border-r border-slate-200">
                      <input
                        type="text"
                        value={item.boardRollNo || ''}
                        onChange={(e) => handleCellChange(item.studentId, 'boardRollNo', e.target.value)}
                        className={`w-full px-2 py-1 rounded-md text-xs font-bold outline-hidden transition-colors ${
                          isFieldDirty(item.studentId, 'boardRollNo') ? 'bg-amber-100 font-black text-amber-900' : 'bg-transparent focus:bg-emerald-50'

                        }`}
                      />
                    </td>

                    {/* PERSONAL INFO TAB */}
                    {activeTab === 'personal' && (
                      <>
                        <td className="py-1 px-2 border-r border-slate-200">
                          <input
                            type="text"
                            value={item.name || ''}
                            onChange={(e) => handleCellChange(item.studentId, 'name', e.target.value)}
                            placeholder="English Name"
                            className={`w-full px-2 py-1 rounded-md text-xs uppercase outline-hidden ${
                              isFieldDirty(item.studentId, 'name') ? 'bg-amber-100 font-bold' : 'bg-transparent focus:bg-emerald-50'

                            }`}
                          />
                        </td>
                        <td className="py-1 px-2 border-r border-slate-200">
                          <input
                            type="text"
                            value={item.fatherName || ''}
                            onChange={(e) => handleCellChange(item.studentId, 'fatherName', e.target.value)}
                            placeholder="Name of father"
                            className={`w-full px-2 py-1 rounded-md text-xs uppercase outline-hidden ${
                              isFieldDirty(item.studentId, 'fatherName') ? 'bg-amber-100 font-bold' : 'bg-transparent focus:bg-emerald-50'

                            }`}
                          />
                        </td>
                        <td className="py-1 px-2 border-r border-slate-200">
                          <input
                            type="text"
                            value={item.motherName || ''}
                            onChange={(e) => handleCellChange(item.studentId, 'motherName', e.target.value)}
                            placeholder="Name of mother"
                            className={`w-full px-2 py-1 rounded-md text-xs uppercase outline-hidden ${
                              isFieldDirty(item.studentId, 'motherName') ? 'bg-amber-100 font-bold' : 'bg-transparent focus:bg-emerald-50'

                            }`}
                          />
                        </td>
                        <td className="py-1 px-2">
                          <input
                            type="text"
                            value={item.dateOfBirth || ''}
                            onChange={(e) => handleCellChange(item.studentId, 'dateOfBirth', e.target.value)}
                            placeholder="YYYY-MM-DD"
                            className={`w-full px-2 py-1 rounded-md text-xs outline-hidden ${
                              isFieldDirty(item.studentId, 'dateOfBirth') ? 'bg-amber-100 font-bold' : 'bg-transparent focus:bg-emerald-50'

                            }`}
                          />
                        </td>
                      </>
                    )}

                    {/* ADDRESS TAB */}
                    {activeTab === 'address' && (
                      <>
                        <td className="py-1 px-2 border-r border-slate-200">
                          <input
                            type="text"
                            value={item.village || ''}
                            onChange={(e) => handleCellChange(item.studentId, 'village', e.target.value)}
                            className={`w-full px-2 py-1 rounded-md text-xs outline-hidden ${
                              isFieldDirty(item.studentId, 'village') ? 'bg-amber-100 font-bold' : 'bg-transparent focus:bg-emerald-50'

                            }`}
                          />
                        </td>
                        <td className="py-1 px-2 border-r border-slate-200">
                          <input
                            type="text"
                            value={item.postOffice || ''}
                            onChange={(e) => handleCellChange(item.studentId, 'postOffice', e.target.value)}
                            className={`w-full px-2 py-1 rounded-md text-xs outline-hidden ${
                              isFieldDirty(item.studentId, 'postOffice') ? 'bg-amber-100 font-bold' : 'bg-transparent focus:bg-emerald-50'

                            }`}
                          />
                        </td>
                        <td className="py-1 px-2 border-r border-slate-200">
                          <input
                            type="text"
                            value={item.subdivision || ''}
                            onChange={(e) => handleCellChange(item.studentId, 'subdivision', e.target.value)}
                            className={`w-full px-2 py-1 rounded-md text-xs outline-hidden ${
                              isFieldDirty(item.studentId, 'subdivision') ? 'bg-amber-100 font-bold' : 'bg-transparent focus:bg-emerald-50'

                            }`}
                          />
                        </td>
                        <td className="py-1 px-2">
                          <input
                            type="text"
                            value={item.district || ''}
                            onChange={(e) => handleCellChange(item.studentId, 'district', e.target.value)}
                            className={`w-full px-2 py-1 rounded-md text-xs outline-hidden ${
                              isFieldDirty(item.studentId, 'district') ? 'bg-amber-100 font-bold' : 'bg-transparent focus:bg-emerald-50'

                            }`}
                          />
                        </td>
                      </>
                    )}

                    {/* RESULTS TAB */}
                    {activeTab === 'result' && (
                      <>
                        <td className="py-1 px-2 border-r border-slate-200">
                          <input
                            type="text"
                            value={item.registrationNo || ''}
                            onChange={(e) => handleCellChange(item.studentId, 'registrationNo', e.target.value)}
                            className={`w-full px-2 py-1 rounded-md text-xs font-mono outline-hidden ${
                              isFieldDirty(item.studentId, 'registrationNo') ? 'bg-amber-100 font-bold' : 'bg-transparent focus:bg-emerald-50'

                            }`}
                          />
                        </td>
                        <td className="py-1 px-2 border-r border-slate-200">
                          <input
                            type="text"
                            value={item.session || ''}
                            onChange={(e) => handleCellChange(item.studentId, 'session', e.target.value)}
                            placeholder="e.g. 2024-25"
                            className={`w-full px-2 py-1 rounded-md text-xs outline-hidden ${
                              isFieldDirty(item.studentId, 'session') ? 'bg-amber-100 font-bold' : 'bg-transparent focus:bg-emerald-50'

                            }`}
                          />
                        </td>
                        <td className="py-1 px-2 border-r border-slate-200">
                          <input
                            type="text"
                            value={item.group || ''}
                            onChange={(e) => handleCellChange(item.studentId, 'group', e.target.value)}
                            placeholder="e.g. Business Studies"
                            className={`w-full px-2 py-1 rounded-md text-xs outline-hidden ${
                              isFieldDirty(item.studentId, 'group') ? 'bg-amber-100 font-bold' : 'bg-transparent focus:bg-emerald-50'

                            }`}
                          />
                        </td>
                        <td className="py-1 px-2 border-r border-slate-200">
                          <input
                            type="text"
                            value={item.gpa || ''}
                            onChange={(e) => handleCellChange(item.studentId, 'gpa', e.target.value)}
                            placeholder="5.00"
                            className={`w-full px-2 py-1 rounded-md text-xs font-bold text-emerald-800 outline-hidden ${
                              isFieldDirty(item.studentId, 'gpa') ? 'bg-amber-100 font-black' : 'bg-transparent focus:bg-emerald-50'

                            }`}
                          />
                        </td>
                        <td className="py-1 px-2 border-r border-slate-200">
                          <select
                            value={item.board || ''}
                            onChange={(e) => handleCellChange(item.studentId, 'board', e.target.value)}
                            className="w-full px-2 py-1 bg-transparent rounded-md text-xs font-medium outline-hidden"
                          >
                            <option value="">—</option>
                            {item.board && !EXAM_BODY_OPTIONS.some(b => b.nameEn === item.board) && (
                              <option value={item.board}>{item.board}</option>
                            )}
                            {EXAM_BODY_OPTIONS.map(b => (
                              <option key={b.id} value={b.nameEn}>{b.nameEn}</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-1 px-2">
                          <input
                            type="text"
                            value={item.examCenter || ''}
                            onChange={(e) => handleCellChange(item.studentId, 'examCenter', e.target.value)}
                            placeholder="e.g. Nangalkot-1"
                            className={`w-full px-2 py-1 rounded-md text-xs outline-hidden ${
                              isFieldDirty(item.studentId, 'examCenter') ? 'bg-amber-100 font-bold' : 'bg-transparent focus:bg-emerald-50'

                            }`}
                          />
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleResetChanges}
              disabled={dirtyChanges.length === 0}
              className="ewc-btn ewc-btn-ghost ewc-btn-sm"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Change Cancel</span>
            </button>
            <span className="text-slate-400">|</span>
            <span className="text-xs text-slate-600">
              Total Student: <strong className="text-slate-900">{draftItems.length}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="ewc-btn ewc-btn-ghost ewc-btn-sm"
            >
              Close
            </button>
            <button
              type="button"
              disabled={dirtyChanges.length === 0}
              onClick={() => setShowReviewDialog(true)}
              className="ewc-btn ewc-btn-primary ewc-btn-sm"
            >
              <Save className="w-4 h-4" />
              <span>Review & save ({dirtyChanges.length})</span>
            </button>
          </div>
        </div>

        {/* Review & Save Confirmation Dialog */}
        {showReviewDialog && (
          <div className="ewc-modal-overlay fixed inset-0 z-60 flex items-center justify-center p-4">
            <div className="ewc-modal w-full max-w-md overflow-hidden">
              <div className="p-5 space-y-3">
                <div className="flex items-center gap-2.5 text-emerald-800">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center">
                    <Check className="w-5 h-5 text-emerald-700" />
                  </div>
                  <div>
                    <h4 className="font-bold text-base">Review changes</h4>
                    <p className="text-xs text-slate-500">
                      {dirtyChanges.length} student record(s) will be updated
                    </p>
                  </div>
                </div>

                <div className="max-h-48 overflow-y-auto bg-slate-50 rounded-xl p-3 border border-slate-200 divide-y divide-slate-100 text-xs">
                  {dirtyChanges.map(change => (
                    <div key={change.studentId} className="py-1.5 flex justify-between items-center">
                      <span className="font-bold text-slate-800">{change.studentName}</span>
                      <span className="text-[11px] text-emerald-700 font-semibold">
                        {change.fields.length} field(s) changed
                      </span>
                    </div>
                  ))}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  These changes are applied to the student profiles and the examination results together.
                </p>
              </div>

              <div className="px-5 py-3 bg-slate-100 border-t border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowReviewDialog(false)}
                  className="ewc-btn ewc-btn-ghost ewc-btn-sm"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleFinalSave}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  Confirm & save
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
