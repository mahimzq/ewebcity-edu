import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Wrench,
  ChevronDown,
  ChevronUp,
  X
} from 'lucide-react';
import {
  formatConflictSummary,
  UnreconciledExamSubjectConflict
} from '../../utils/assessmentReconciliation';
import { CurriculumSubjectMapping, SubjectItem } from '../../types';
import { useAppStore } from '../../store/useAppStore';

interface AssessmentConflictActionBarProps {
  examId: string;
  classId?: string;
  className?: string;
  studentIds?: string[];
  subjects: (SubjectItem | CurriculumSubjectMapping)[];
  conflicts: UnreconciledExamSubjectConflict[];
  isBn: boolean;
  onSelectSubject?: (subjectId: string) => void;
  onResolved?: (summary: {
    fixedSubjectCount: number;
    updatedRecordCount: number;
    clampedCount: number;
  }) => void;
}

export const AssessmentConflictActionBar: React.FC<AssessmentConflictActionBarProps> = ({
  examId,
  classId,
  className,
  studentIds,
  subjects,
  conflicts,
  isBn,
  onSelectSubject,
  onResolved
}) => {
  const navigate = useNavigate();
  const { autoFixExamAssessmentConflicts } = useAppStore();

  const [isExpanded, setIsExpanded] = useState(true);
  const [confirmTarget, setConfirmTarget] = useState<{
    mode: 'all' | 'single';
    conflict?: UnreconciledExamSubjectConflict;
  } | null>(null);
  const [allowOverflowClamp, setAllowOverflowClamp] = useState(false);
  const [resolutionMessage, setResolutionMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const num = (n: number) => (isBn ? String(n) : String(n));

  const handleOpenCurriculum = (conflict: UnreconciledExamSubjectConflict) => {
    const params = new URLSearchParams();
    if (classId) params.set('classId', classId);
    if (conflict.subjectCode) params.set('subjectCode', conflict.subjectCode);
    params.set('conflict', '1');

    navigate(`/academic/curriculum?${params.toString()}`);
  };

  const handleExecuteAutoFix = () => {
    if (!confirmTarget) return;
    const targetSubjectIds =
      confirmTarget.mode === 'single' && confirmTarget.conflict
        ? [confirmTarget.conflict.subjectId]
        : conflicts.map((c) => c.subjectId);

    const res = autoFixExamAssessmentConflicts({
      examId,
      classId,
      className,
      studentIds,
      subjects,
      targetSubjectIds,
      allowClamping: allowOverflowClamp,
      reason:
        confirmTarget.mode === 'single' && confirmTarget.conflict
          ? `Reconcile ${confirmTarget.conflict.subjectName}`
          : `Reconcile all (${targetSubjectIds.length} subjects)`
    });

    setConfirmTarget(null);
    setAllowOverflowClamp(false);

    if (!res.success) {
      setErrorMessage(res.error || ('Auto-fix failed.'));
      return;
    }

    setErrorMessage(null);
    setResolutionMessage(
      isBn
        ? `successfully Solution : ${num(res.fixedSubjectCount)}s ${num(res.updatedRecordCount)} Number Record  Done ${
            res.clampedCount > 0 ? ` (${num(res.clampedCount)} capped at full marks)` : ''
          }.`
        : `Resolved cleanly: reconciled ${res.updatedRecordCount} mark record(s) across ${res.fixedSubjectCount} subject(s)${
            res.clampedCount > 0 ? ` (${res.clampedCount} clamped to max marks)` : ''
          }.`
    );

    if (onResolved) {
      onResolved({
        fixedSubjectCount: res.fixedSubjectCount,
        updatedRecordCount: res.updatedRecordCount,
        clampedCount: res.clampedCount
      });
    }
  };

  if (conflicts.length === 0 && !resolutionMessage && !errorMessage) {
    return null;
  }

  return (
    <div className="shrink-0 space-y-2 print:hidden">
      {/* Resolution Confirmation Notice */}
      {resolutionMessage && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-emerald-950">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{resolutionMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setResolutionMessage(null)}
            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
            aria-label="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Error Notice */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-300 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-rose-950">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-semibold">{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon ewc-btn-ghost-danger cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Active Conflicts Panel */}
      {conflicts.length > 0 && (
        <div className="bg-amber-50/95 border border-amber-300 rounded-xl overflow-hidden text-xs text-amber-950">
          {/* Header Row */}
          <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsExpanded((v) => !v)}
              className="flex items-center gap-2 text-left font-bold text-amber-950 cursor-pointer"
            >
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {`Assessment Mismatch Detected (${conflicts.length} subject${conflicts.length > 1 ? 's' : ''})`}
              </span>
              {isExpanded ? (
                <ChevronUp className="w-3.5 h-3.5 text-amber-700" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-amber-700" />
              )}
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmTarget({ mode: 'all' })}
                className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
              >
                <Wrench className="w-3 h-3" />
                <span>{'Auto-Fix All'}</span>
              </button>
            </div>
          </div>

          {/* Per-Subject Actionable List */}
          {isExpanded && (
            <div className="border-t border-amber-200/80 bg-white/80 divide-y divide-amber-100">
              {conflicts.map((conflict) => {
                const subLabel = isBn ? conflict.subjectNameBn : conflict.subjectName;
                const issueText = formatConflictSummary(conflict, isBn);

                return (
                  <div
                    key={conflict.subjectId}
                    className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 hover:bg-amber-50/50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {onSelectSubject ? (
                          <button
                            type="button"
                            onClick={() => onSelectSubject(conflict.subjectId)}
                            className="font-bold text-slate-900 hover:text-indigo-700 underline decoration-dotted underline-offset-2 cursor-pointer"
                            title={
                              'Jump to this subject in Mark Entry'

                            }
                          >
                            {subLabel}
                            {conflict.subjectCode ? ` (${conflict.subjectCode})` : ''}
                          </button>
                        ) : (
                          <span className="font-bold text-slate-900">
                            {subLabel}
                            {conflict.subjectCode ? ` (${conflict.subjectCode})` : ''}
                          </span>
                        )}
                        <span className="text-[11px] text-amber-900 font-medium">
                          — {issueText}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                          {`${conflict.affectedStudentCount} student${conflict.affectedStudentCount > 1 ? 's' : ''}`}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {onSelectSubject && (
                        <button
                          type="button"
                          onClick={() => onSelectSubject(conflict.subjectId)}
                          className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
                        >
                          {'Inspect Marks'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenCurriculum(conflict)}
                        className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>{'Curriculum'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmTarget({ mode: 'single', conflict })}
                        className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer"
                      >
                        <Wrench className="w-3 h-3" />
                        <span>{'Auto-Fix'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Auto-Fix Confirmation Modal */}
      {confirmTarget && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="ewc-modal w-full max-w-md overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-emerald-700 shrink-0" />
                <h4 className="text-sm font-bold text-slate-900">
                  {'Confirm Assessment Auto-Fix'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <p className="text-slate-700 leading-relaxed">
                {confirmTarget.mode === 'single' && confirmTarget.conflict
                  ? `Automatically reconcile conflicting marks for "${confirmTarget.conflict.subjectName}" (${confirmTarget.conflict.affectedStudentCount} student(s)):`
                  : `Automatically reconcile conflicting marks across all ${conflicts.length} subject(s):`}
              </p>

              <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <li>
                  {'Obsolete legacy components outside the active curriculum structure will be cleared.'}
                </li>
                <li>
                  {'Marks exceeding configured max marks will be clamped to the allowed maximum.'}
                </li>
                <li>
                  {'Valid marks and published exams remain protected, with a recovery snapshot and audit log saved.'}
                </li>
              </ul>

              <label className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowOverflowClamp}
                  onChange={(e) => setAllowOverflowClamp(e.target.checked)}
                  className="mt-0.5 rounded border-amber-400 text-emerald-600"
                />
                <span className="text-[11px] text-amber-950 leading-snug">
                  {'Explicitly allow clamping marks that exceed max marks (leave unchecked to preserve overflow marks unchanged for manual review).'}
                </span>
              </label>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
              >
                {'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleExecuteAutoFix}
                className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
              >
                {'Confirm & Auto-Fix'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
