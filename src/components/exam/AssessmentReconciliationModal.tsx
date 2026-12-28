import React, { useState, useMemo } from 'react';
import { AlertTriangle, ShieldAlert, ArrowRight, CheckCircle2, Trash2, RefreshCw, Lock, X } from 'lucide-react';
import {
  AssessmentComponentKey,
  AssessmentReconciliationReport,
  ComponentMigrationMap,
  ReconciliationStrategy
} from '../../utils/assessmentReconciliation';

interface AssessmentReconciliationModalProps {
  isOpen: boolean;
  isBn: boolean;
  subjectLabel: string;
  className: string;
  report: AssessmentReconciliationReport;
  onConfirm: (payload: {
    strategy: ReconciliationStrategy;
    componentMap: ComponentMigrationMap;
    includePublished: boolean;
  }) => void;
  onCancel: () => void;
}

const COMPONENT_LABELS: Record<AssessmentComponentKey, { bn: string; en: string }> = {
  cq: { bn: 'person(s) (CQ)', en: 'Creative (CQ)' },
  mcq: { bn: 'MultipleSelect (MCQ)', en: 'MCQ' },
  practical: { bn: ' to (Prac)', en: 'Practical (Prac)' },
  continuous: { bn: 'Continuous (CA)', en: 'Continuous (CA)' },
  cw: { bn: 'Classs  (CW)', en: 'Class Work (CW)' },
  ct: { bn: 'Class  (CT)', en: 'Class Test (CT)' }
};

export const AssessmentReconciliationModal: React.FC<AssessmentReconciliationModalProps> = ({
  isOpen,
  isBn,
  subjectLabel,
  className,
  report,
  onConfirm,
  onCancel
}) => {
  const [strategy, setStrategy] = useState<ReconciliationStrategy>(
    report.removedComponents.length > 0 ? 'clear_obsolete' : 'keep_untouched'

  );
  const [componentMap, setComponentMap] = useState<ComponentMigrationMap>(() => {
    const init: ComponentMigrationMap = {};
    report.removedComponents.forEach((k) => {
      init[k] = 'discard';
    });
    return init;
  });

  const activeNewComponents = useMemo(() => {
    return (Object.keys(report.newSchema.components) as AssessmentComponentKey[]).filter(
      (k) => (report.newSchema.components[k] ?? 0) > 0
    );
  }, [report.newSchema.components]);

  if (!isOpen) return null;

  const formatNum = (n: number) => (isBn ? String(n) : String(n));
  const labelFor = (k: AssessmentComponentKey) => (isBn ? COMPONENT_LABELS[k].bn : COMPONENT_LABELS[k].en);

  return (
    <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="ewc-modal w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {'Assessment Structure Change & Marks Reconciliation'}
              </h3>
              <p className="text-[11px] text-slate-600">
                {className} • {subjectLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Schema Diff Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-bold text-slate-500 uppercase mb-1.5">
                {'Previous Assessment Structure'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(report.oldSchema.components) as AssessmentComponentKey[]).map((k) => (
                  <span
                    key={k}
                    className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                      report.removedComponents.includes(k)
                        ? 'bg-rose-100 text-rose-800 line-through'
                        : 'bg-slate-200/80 text-slate-800'
                    }`}
                  >
                    {labelFor(k)}: {formatNum(report.oldSchema.components[k] || 0)}
                  </span>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
              <div className="text-[11px] font-bold text-emerald-700 uppercase mb-1.5">
                {'New Assessment Structure'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeNewComponents.map((k) => (
                  <span
                    key={k}
                    className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                      report.addedComponents.includes(k)
                        ? 'bg-emerald-600 text-white'
                        : 'bg-emerald-100 text-emerald-900'
                    }`}
                  >
                    {labelFor(k)}: {formatNum(report.newSchema.components[k] || 0)}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Affected Exams Impact */}
          <div className="ewc-card p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900">
                {`Affected Exams & Mark Entries (${report.totalAffectedResults} records)`}
              </span>
              {report.hasPublishedExamImpact && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800">
                  <Lock className="w-3 h-3" />
                  {'Published Exams Protected'}
                </span>
              )}
            </div>

            <div className="divide-y divide-slate-100">
              {report.affectedExams.map((ex) => (
                <div key={ex.examId} className="py-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-slate-800 truncate">
                      {isBn ? ex.examNameBn : ex.examName}
                    </span>
                    {ex.isPublished && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                        {'Published (Locked)'}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-600 shrink-0">
                    {`${ex.affectedStudentCount} students`}
                    {ex.obsoleteComponentsWithData.length > 0 && (
                      <span className="ml-1.5 text-rose-600 font-semibold">
                        ({ex.obsoleteComponentsWithData.map((k) => k.toUpperCase()).join(', ')})
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Strategy Selection */}
          <div className="space-y-2">
            <div className="font-bold text-slate-900">
              {'How should existing marks be reconciled?'}
            </div>

            {/* Option 1: Clear Obsolete */}
            <label
              className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                strategy === 'clear_obsolete'

                  ? 'border-emerald-600 bg-emerald-50/50'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <input
                type="radio"
                name="recon_strategy"
                checked={strategy === 'clear_obsolete'}
                onChange={() => setStrategy('clear_obsolete')}
                className="mt-0.5 accent-emerald-600"
              />
              <div className="flex-1">
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  {'Clear obsolete legacy components & keep valid active marks (Recommended)'}
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {'Removes marks from removed components (e.g. legacy MCQ), clamps values exceeding new max marks, and keeps valid components intact.'}
                </p>
              </div>
            </label>

            {/* Option 2: Map & Merge */}
            {report.removedComponents.length > 0 && activeNewComponents.length > 0 && (
              <label
                className={`block p-3 rounded-xl border cursor-pointer transition-colors ${
                  strategy === 'map_and_merge'

                    ? 'border-indigo-600 bg-indigo-50/40'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="radio"
                    name="recon_strategy"
                    checked={strategy === 'map_and_merge'}
                    onChange={() => setStrategy('map_and_merge')}
                    className="mt-0.5 accent-indigo-600"
                  />
                  <div className="flex-1">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <RefreshCw className="w-3.5 h-3.5 text-indigo-600" />
                      {'Map & Merge legacy components into new active components'}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {'Transfers existing scores to chosen target components, clamping automatically to target max marks.'}
                    </p>
                  </div>
                </div>

                {strategy === 'map_and_merge' && (
                  <div className="mt-3 pl-6 space-y-2">
                    {report.removedComponents.map((oldKey) => (
                      <div key={oldKey} className="flex items-center gap-2">
                        <span className="px-2 py-1 rounded bg-rose-100 text-rose-800 font-bold text-[11px] min-w-[130px]">
                          {labelFor(oldKey)}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <select
                          value={componentMap[oldKey] || 'discard'}
                          onChange={(e) =>
                            setComponentMap((prev) => ({
                              ...prev,
                              [oldKey]: e.target.value as AssessmentComponentKey | 'discard'
                            }))
                          }
                          className="ewc-input ewc-input-sm flex-1"
                        >
                          <option value="discard">
                            {'Discard'}
                          </option>
                          {activeNewComponents.map((newKey) => (
                            <option key={newKey} value={newKey}>
                              {labelFor(newKey)} ({'Max'}: {formatNum(report.newSchema.components[newKey] || 0)})
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </label>
            )}

            {/* Option 3: Reset for Re-entry */}
            <label
              className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                strategy === 'reset_for_reentry'

                  ? 'border-rose-600 bg-rose-50/40'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <input
                type="radio"
                name="recon_strategy"
                checked={strategy === 'reset_for_reentry'}
                onChange={() => setStrategy('reset_for_reentry')}
                className="mt-0.5 accent-rose-600"
              />
              <div className="flex-1">
                <div className="font-bold text-rose-800 flex items-center gap-1.5">
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  {'Reset affected unpublished exam marks for clean re-entry'}
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {'Deletes affected draft marks with a recovery snapshot so teachers can re-enter marks cleanly.'}
                </p>
              </div>
            </label>

            {/* Option 4: Keep Untouched */}
            <label
              className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                strategy === 'keep_untouched'

                  ? 'border-slate-600 bg-slate-100/70'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <input
                type="radio"
                name="recon_strategy"
                checked={strategy === 'keep_untouched'}
                onChange={() => setStrategy('keep_untouched')}
                className="mt-0.5 accent-slate-700"
              />
              <div className="flex-1">
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-slate-600" />
                  {'Save configuration only without modifying existing marks'}
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {'Result engine will ignore obsolete components, and final publication will remain blocked until reconciled.'}
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
          >
            {'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => onConfirm({ strategy, componentMap, includePublished: false })}
            className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
          >
            {'Approve & Apply Changes'}
          </button>
        </div>
      </div>
    </div>
  );
};
