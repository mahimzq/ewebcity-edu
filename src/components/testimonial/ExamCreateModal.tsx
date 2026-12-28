import React, { useState } from 'react';
import { X, Plus, BookOpen, AlertCircle } from 'lucide-react';
import { 
  DEFAULT_EXAM_TYPES, 
  EXAM_BODY_OPTIONS, 
  TestimonialExam 
} from '../../types/testimonial';
import { Institution } from '../../types';
import { resolveAuthoritativeExamCenter } from '../../services/masterActivationService';

interface ExamCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (exam: TestimonialExam) => void;
  existingExams: TestimonialExam[];
  institution?: Institution | null;
  onSelectExisting?: (examId: string) => void;
}

export const ExamCreateModal: React.FC<ExamCreateModalProps> = ({
  isOpen,
  onClose,
  onSave,
  existingExams,
  institution,
  onSelectExisting,
}) => {
  const currentYear = new Date().getFullYear().toString();
  const authoritativeCenter = resolveAuthoritativeExamCenter(institution);
  const [examType, setExamType] = useState<string>(DEFAULT_EXAM_TYPES[0]?.id || 'school_leaving');
  const [year, setYear] = useState(currentYear);
  const [board, setBoard] = useState<string>(
    EXAM_BODY_OPTIONS.find(b => b.nameEn === institution?.board)?.id ||
    EXAM_BODY_OPTIONS.find(b => b.nameEn === DEFAULT_EXAM_TYPES[0]?.body)?.id ||
    EXAM_BODY_OPTIONS[0]?.id || ''
  );
  const [examCenter, setExamCenter] = useState(
    authoritativeCenter.examCenterEn || authoritativeCenter.examCenterBn || (institution?.subdivision ? `${institution.subdivision}-1` : '')
  );
  const [customNameBn, setCustomNameBn] = useState('');
  const [customNameEn, setCustomNameEn] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  // Find selected exam metadata
  const selectedTypeObj = DEFAULT_EXAM_TYPES.find(t => t.id === examType) || DEFAULT_EXAM_TYPES[0];
  const selectedBoardObj = EXAM_BODY_OPTIONS.find(b => b.id === board) || EXAM_BODY_OPTIONS[0] || { id: '', nameEn: '', nameBn: '' };

  // Auto-derived display names
  const derivedNameBn = customNameBn.trim() || `${selectedTypeObj.name} ${year}`;
  const derivedNameEn = customNameEn.trim() || `${selectedTypeObj.name} ${year}`;

  // Composite uniqueness check: examType + year
  const duplicateExam = existingExams.find(
    e => e.examType.toLowerCase() === examType.toLowerCase() && e.year === year
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!year || year.length !== 4) {
      setErrorMsg('Enter a 4-digit year, e.g. 2026');
      return;
    }

    if (duplicateExam) {
      setErrorMsg(`"${duplicateExam.displayName}" already exists.`);
      return;
    }

    const newExam: TestimonialExam = {
      id: `exam_${examType.toLowerCase()}_${year}_${Date.now()}`,
      institutionId: institution?.registrationNo || 'inst_default',

      examType: selectedTypeObj.id,
      examTypeId: selectedTypeObj.id,
      year: year.trim(),
      board: selectedBoardObj.nameEn,
      boardBn: selectedBoardObj.nameEn,
      displayName: derivedNameEn,
      displayNameBn: derivedNameBn,
      examCenter: examCenter.trim(),
      examCenterBn: examCenter.trim(),

      status: 'active',

      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSave(newExam);
    onClose();
  };

  return (
    <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="ewc-modal w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-emerald-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-lg leading-tight">New examination roster</h3>
              <p className="text-emerald-100 text-xs mt-0.5">Leaving certificates for a public examination or end of course</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-white/15 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {duplicateExam && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-start justify-between gap-3 text-amber-900 text-xs">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">{duplicateExam.displayName}</span> already exists.
                </div>
              </div>
              {onSelectExisting && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectExisting(duplicateExam.id);
                    onClose();
                  }}
                  className="ewc-btn ewc-btn-secondary ewc-btn-sm shrink-0"
                >
                  Open it
                </button>
              )}
            </div>
          )}

          {errorMsg && !duplicateExam && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Exam Type & Year Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Examination <span className="text-red-500">*</span>
              </label>
              <select
                value={examType}
                onChange={(e) => {
                  setExamType(e.target.value);
                  const body = DEFAULT_EXAM_TYPES.find(t => t.id === e.target.value)?.body;
                  const match = EXAM_BODY_OPTIONS.find(b => b.nameEn === body);
                  if (match) setBoard(match.id);
                }}
                className="ewc-input w-full"
              >
                {DEFAULT_EXAM_TYPES.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.fullName} ({type.name})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Year <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="2026"
                maxLength={4}
                className="ewc-input w-full"
                required
              />
            </div>
          </div>

          {/* Board & Exam Center */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Examination body <span className="text-red-500">*</span>
              </label>
              <select
                value={board}
                onChange={(e) => setBoard(e.target.value)}
                className="ewc-input w-full"
              >
                {EXAM_BODY_OPTIONS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Examination centre
              </label>
              <input
                type="text"
                value={examCenter}
                onChange={(e) => setExamCenter(e.target.value)}
                placeholder="e.g. Buea Centre 1"
                className="ewc-input w-full"
              />
            </div>
          </div>

          {/* Generated Display Names Preview */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Display name
            </span>
            <div className="text-xs text-slate-800 space-y-1">
                            <div><span className="text-slate-500 font-medium">English:</span> <strong className="text-emerald-800">{derivedNameEn}</strong></div>
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="ewc-btn ewc-btn-ghost"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!!duplicateExam}
              className="ewc-btn ewc-btn-primary"
            >
              <Plus className="w-4 h-4" />
              <span>Create</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
