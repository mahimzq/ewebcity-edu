import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowUpCircle,
  CheckCircle2,
  CheckSquare,
  Download,
  Eye,
  FileSpreadsheet,
  GraduationCap,
  History,
  RotateCcw,
  Search,
  Square,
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
  evaluatePromotionCandidates,
  executePromotionBatch,
  recalculatePromotionRolls,
  rollbackPromotionBatch,
} from '../../../services/institutionalOperationsService';
import {
  PromotionBatchRecord,
  PromotionOutcome,
  PromotionRollStrategy,
  PromotionStudentItem,
} from '../../../types';
import { toBengaliRank } from '../../../utils/examCalculations';
import { exportInstitutionalTablePdf } from '../../../utils/institutionalPrintPdf';
import { exportSecureSpreadsheet } from '../../../utils/secureSpreadsheet';
import { isActiveStudent } from '../../../utils/studentStatus';
import { toast } from '../../../utils/toast';

export const StudentPromotionPage: React.FC = () => {
  const language = useAppStore((s) => s.language);
  const institution = useAppStore((s) => s.institution);
  const staff = useAppStore((s) => s.staff);
  const students = useAppStore((s) => s.students);
  const academicClasses = useAppStore((s) => s.academicClasses);
  const academicSections = useAppStore((s) => s.academicSections);
  const academicGroups = useAppStore((s) => s.academicGroups);
  const academicSessions = useAppStore((s) => s.academicSessions);
  const examTerms = useAppStore((s) => s.examTerms);

  const activeRole = useAuthStore((s) => s.activeRole);
  const currentUser = useAuthStore((s) => s.currentUser);
  const canPromote = hasRolePermission(
    activeRole,
    'students:promote',
    currentUser?.allowedModules
  );

  const isBn = language === 'bn';
  const fmt = (val: string | number) => (isBn ? String(val) : String(val));

  const [activeTab, setActiveTab] = useState<'evaluate' | 'history'>('evaluate');

  const sessionsList = useMemo(() => {
    const set = new Set<string>();
    (academicSessions || []).forEach((s) => {
      if (s.name) set.add(s.name);
    });
    const yr = new Date().getFullYear();
    set.add(String(yr - 1));
    set.add(String(yr));
    set.add(String(yr + 1));
    (students || []).forEach((st) => {
      if (st.session) set.add(st.session);
    });
    return Array.from(set).sort();
  }, [academicSessions, students]);

  const defaultFromSession = useMemo(() => {
    const def = (academicSessions || []).find((s) => s.isDefault)?.name;
    return def || String(new Date().getFullYear());
  }, [academicSessions]);

  const defaultToSession = useMemo(() => {
    const num = parseInt(defaultFromSession, 10);
    if (!Number.isNaN(num)) return String(num + 1);
    return defaultFromSession;
  }, [defaultFromSession]);

  const [fromSession, setFromSession] = useState<string>('all');
  const [fromClassId, setFromClassId] = useState<string>('');
  const [fromSectionId, setFromSectionId] = useState<string>('all');
  const [fromGroupId, setFromGroupId] = useState<string>('all');
  const [examTermId, setExamTermId] = useState<string>('');
  const [rollStrategy, setRollStrategy] = useState<PromotionRollStrategy>('merit');

  const [toSession, setToSession] = useState<string>(defaultToSession);
  const [toClassId, setToClassId] = useState<string>('');
  const [toSectionId, setToSectionId] = useState<string>('');
  const [toGroupId, setToGroupId] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [items, setItems] = useState<PromotionStudentItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [isExecuting, setIsExecuting] = useState(false);

  // Batch History & Modal
  const batches =
    useLiveQuery(async () => {
      const list = await db.promotionBatches.toArray();
      return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }, []) || [];

  const [historySearch, setHistorySearch] = useState('');
  const [inspectingBatch, setInspectingBatch] = useState<PromotionBatchRecord | null>(null);
  const [rollingBackId, setRollingBackId] = useState<string | null>(null);

  // Auto-select first class and natural next target class
  useEffect(() => {
    if (!fromClassId && academicClasses.length > 0) {
      const firstId = academicClasses[0].id;
      setFromClassId(firstId);
      const nextCls = academicClasses[1];
      setToClassId(nextCls ? nextCls.id : 'GRADUATED');
    }
  }, [academicClasses, fromClassId]);

  const handleFromClassChange = (clsId: string) => {
    setFromClassId(clsId);
    const idx = academicClasses.findIndex((c) => c.id === clsId);
    if (idx >= 0 && idx + 1 < academicClasses.length) {
      setToClassId(academicClasses[idx + 1].id);
    } else {
      setToClassId('GRADUATED');
    }
  };

  // Re-evaluate whenever cohort/exam/target parameters change
  useEffect(() => {
    if (!fromClassId || !toClassId) {
      setItems([]);
      setSelectedIds(new Set());
      return;
    }
    const evaluated = evaluatePromotionCandidates({
      fromSession,
      fromClassId,
      fromSectionId,
      fromGroupId,
      toSession,
      toClassId,
      toSectionId: toSectionId || undefined,
      toGroupId: toGroupId || undefined,
      examTermId: examTermId || undefined,
      rollStrategy,
    });
    setItems(evaluated);
    setSelectedIds(new Set(evaluated.map((i) => i.studentId)));
  }, [
    fromSession,
    fromClassId,
    fromSectionId,
    fromGroupId,
    toSession,
    toClassId,
    toSectionId,
    toGroupId,
    examTermId,
    rollStrategy,
    students,
  ]);

  const handleOutcomeChange = (studentId: string, outcome: PromotionOutcome) => {
    const targetCls =
      toClassId === 'GRADUATED'

        ? undefined
        : academicClasses.find((c) => c.id === toClassId);
    const targetSec = toSectionId
      ? academicSections.find((s) => s.id === toSectionId)
      : undefined;
    const targetGrp = toGroupId
      ? academicGroups.find((g) => g.id === toGroupId)
      : undefined;

    setItems((prev) => {
      const next = prev.map((it) => {
        if (it.studentId !== studentId) return it;
        if (outcome === 'promoted') {
          return {
            ...it,
            outcome,
            newClassId: targetCls?.id || toClassId,
            newClassName: targetCls?.name || toClassId,
            newSectionId: targetSec?.id || it.previousSectionId,
            newSectionName: targetSec?.name || it.previousSectionName,
            newGroupId: targetGrp?.id || it.previousGroupId,
            newGroupName: targetGrp?.name || it.previousGroupName,
          };
        }
        return { ...it, outcome };
      });
      return recalculatePromotionRolls(next, rollStrategy);
    });
  };

  const handleRollOverride = (studentId: string, newRoll: string) => {
    setItems((prev) =>
      prev.map((it) => (it.studentId === studentId ? { ...it, newRoll } : it))
    );
  };

  const handleRemarkChange = (studentId: string, remarks: string) => {
    setItems((prev) =>
      prev.map((it) => (it.studentId === studentId ? { ...it, remarks } : it))
    );
  };

  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return items;
    const q = searchQuery.toLowerCase();
    return items.filter(
      (i) =>
        i.studentName.toLowerCase().includes(q) ||
        (i.studentNameBn && i.studentNameBn.includes(q)) ||
        i.studentCode.toLowerCase().includes(q) ||
        i.previousRoll.includes(q)
    );
  }, [items, searchQuery]);

  const selectedItems = useMemo(
    () => items.filter((i) => selectedIds.has(i.studentId)),
    [items, selectedIds]
  );

  const counts = useMemo(() => {
    let promoted = 0;
    let retained = 0;
    let graduated = 0;
    selectedItems.forEach((i) => {
      if (i.outcome === 'promoted') promoted += 1;
      else if (i.outcome === 'graduated') graduated += 1;
      else retained += 1;
    });
    return { promoted, retained, graduated };
  }, [selectedItems]);

  const totalActiveStudents = useMemo(
    () => (students || []).filter((s) => isActiveStudent(s)).length,
    [students]
  );

  const handleToggleAll = () => {
    if (selectedIds.size === filteredItems.length && filteredItems.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredItems.map((i) => i.studentId)));
    }
  };

  const handleToggleRow = (studentId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const handleExecutePromotion = async () => {
    if (!canPromote) {
      toast.error('Permission denied.');
      return;
    }
    if (selectedItems.length === 0) {
      toast.error(
        'Select at least one student.'
      );
      return;
    }
    if (!toSession.trim()) {
      toast.error('Target session is required.');
      return;
    }
    if (toClassId !== 'GRADUATED' && toClassId === fromClassId && fromSession === toSession) {
      toast.error(
        'Target class or session must differ from source.'
      );
      return;
    }

    setIsExecuting(true);
    try {
      const batch = await executePromotionBatch({
        fromSession: fromSession === 'all' ? defaultFromSession : fromSession,
        toSession,
        fromClassId,
        toClassId,
        toSectionId: toSectionId || undefined,
        toGroupId: toGroupId || undefined,
        examTermId: examTermId || undefined,
        rollStrategy,
        items: selectedItems,
        notes: notes.trim() || undefined,
      });

      toast.success(
        `Promotion batch (${batch.batchNo}) executed successfully!`
      );
      setNotes('');
      setActiveTab('history');
    } catch (err) {
      toast.error((err as Error).message || 'Promotion failed');
    } finally {
      setIsExecuting(false);
    }
  };

  const handleRollback = async (batch: PromotionBatchRecord) => {
    if (!canPromote) return;
    setRollingBackId(batch.id);
    try {
      await rollbackPromotionBatch(batch.id);
      toast.success(
        `Batch ${batch.batchNo} rolled back successfully.`
      );
      if (inspectingBatch?.id === batch.id) {
        const refreshed = await db.promotionBatches.get(batch.id);
        setInspectingBatch(refreshed || null);
      }
    } catch (err) {
      toast.error((err as Error).message || 'Rollback failed');
    } finally {
      setRollingBackId(null);
    }
  };

  const getOutcomeLabel = (outcome: PromotionOutcome) => {
    if (outcome === 'promoted') return 'Promoted';
    if (outcome === 'graduated') return 'Graduated';
    return 'Retained';
  };

  const handleExportBatchPdf = async (batch: PromotionBatchRecord) => {
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      orientation: 'landscape',

      title: `Student Promotion Sheet — ${batch.batchNo}`,
      subtitle: `From: ${batch.fromClassName} (${batch.fromSession}) → To: ${batch.toClassName} (${batch.toSession})`,
      metaRight: `Date: ${batch.createdAt.slice(0, 10)}`,
      columns: [
        { header: 'SL', align: 'center', width: '44px' },
        { header: 'ID', width: '90px' },
        { header: 'Student Name' },
        { header: 'Prev Roll', align: 'center', width: '75px' },
        { header: 'GPA / Marks', align: 'center', width: '105px' },
        { header: 'Merit', align: 'center', width: '70px' },
        { header: 'Outcome', align: 'center', width: '130px' },
        { header: 'New Class', width: '115px' },
        { header: 'New Roll', align: 'center', width: '75px' },
      ],
      rows: batch.items.map((it, idx) => [
        fmt(idx + 1),
        it.studentCode,
        isBn ? it.studentNameBn || it.studentName : it.studentName,
        fmt(it.previousRoll || '-'),
        it.examGpa !== undefined
          ? `${fmt(it.examGpa.toFixed(2))} (${fmt(it.examTotalMarks || 0)})`
          : '-',
        it.meritRank ? (isBn ? toBengaliRank(it.meritRank) : `#${it.meritRank}`) : '-',

        getOutcomeLabel(it.outcome),
        it.newClassName,
        it.outcome === 'graduated' ? '-' : fmt(it.newRoll || '-'),
      ]),
      filename: `Promotion_Sheet_${batch.batchNo}.pdf`,
      leftSignLabel: 'Class Teacher',

    });
  };

  const handleExportBatchExcel = (batch: PromotionBatchRecord) => {
    const header = [
      'Batch No',
      'Student ID',
      'Student Name',
      'Previous Session',
      'Previous Class',
      'Previous Section',
      'Previous Roll',
      'Exam GPA',
      'Exam Marks',
      'Merit Rank',
      'Outcome',
      'New Session',
      'New Class',
      'New Section',
      'New Roll',
      'Remarks',
    ];
    const rows = batch.items.map((it) => [
      batch.batchNo,
      it.studentCode,
      it.studentNameBn || it.studentName,
      it.previousSession,
      it.previousClassName,
      it.previousSectionName || '',

      it.previousRoll,
      it.examGpa !== undefined ? it.examGpa.toFixed(2) : '',

      it.examTotalMarks !== undefined ? it.examTotalMarks : '',

      it.meritRank || '',

      it.outcome,
      it.newSession,
      it.newClassName,
      it.newSectionName || '',

      it.newRoll,
      it.remarks || '',

    ]);
    exportSecureSpreadsheet([header, ...rows], 'Promotion', `Promotion_${batch.batchNo}.xlsx`);
  };

  const filteredBatches = useMemo(() => {
    if (!historySearch.trim()) return batches;
    const q = historySearch.toLowerCase();
    return batches.filter(
      (b) =>
        b.batchNo.toLowerCase().includes(q) ||
        b.fromClassName.toLowerCase().includes(q) ||
        b.toClassName.toLowerCase().includes(q) ||
        b.toSession.toLowerCase().includes(q)
    );
  }, [batches, historySearch]);

  return (
    <div className="space-y-4">
      <ModulePageHeader
        title={'Student Promotion & Progression'}
        subtitle={
          'Evaluate exam merit, assign new rolls, promote cohorts across sessions, or graduate terminal classes to Alumni'
        }
        icon={<ArrowUpCircle className="w-4 h-4" />}
        breadcrumbs={[
          { label: 'Students', to: '/students' },
          { label: 'Promotion' },
        ]}
        tabs={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('evaluate')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'evaluate'

                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <ArrowUpCircle className="w-3.5 h-3.5" />
              <span>{'Evaluate & Execute'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'history'

                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>
                {`Batch Register (${batches.length})`}
              </span>
            </button>
          </div>
        }
      />

      <KpiStrip
        items={[
          {
            id: 'active',

            label: 'Active Students',

            value: fmt(totalActiveStudents),
            icon: Users,
            accentClass: 'bg-slate-100 text-slate-700',

          },
          {
            id: 'cohort',

            label: 'Selected Cohort',

            value: fmt(items.length),
            sublabel: `${selectedItems.length} selected`,
            icon: CheckSquare,
            accentClass: 'bg-indigo-50 text-indigo-700',

          },
          {
            id: 'promoted',

            label: 'Ready to Advance',

            value: fmt(counts.promoted + counts.graduated),
            sublabel:
              counts.retained > 0
                ? `Retained: ${counts.retained}`
                : 'Rolls auto-computed',
            icon: GraduationCap,
            accentClass: 'bg-emerald-50 text-emerald-700',

          },
          {
            id: 'batches',

            label: 'Executed Batches',

            value: fmt(batches.filter((b) => !b.isRolledBack).length),
            icon: History,
            accentClass: 'bg-amber-50 text-amber-700',

            onClick: () => setActiveTab('history'),
          },
        ]}
      />

      {activeTab === 'evaluate' && (
        <div className="space-y-4">
          {/* Source & Target Configuration */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Source Cohort */}
            <div className="ewc-card p-4 space-y-3">
              <div className="text-xs font-bold text-slate-800 uppercase tracking-wide border-b border-slate-100 pb-2">
                {'1. Current Cohort & Exam Basis'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Current Session'}
                  </label>
                  <select
                    value={fromSession}
                    onChange={(e) => setFromSession(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="all">{'All Sessions'}</option>
                    {sessionsList.map((ses) => (
                      <option key={ses} value={ses}>
                        {fmt(ses)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Current Class *'}
                  </label>
                  <select
                    value={fromClassId}
                    onChange={(e) => handleFromClassChange(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    {academicClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isBn ? c.nameBn || c.name : c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Section Filter'}
                  </label>
                  <select
                    value={fromSectionId}
                    onChange={(e) => setFromSectionId(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="all">{'All Sections'}</option>
                    {academicSections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {isBn ? s.nameBn || s.name : s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Group Filter'}
                  </label>
                  <select
                    value={fromGroupId}
                    onChange={(e) => setFromGroupId(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="all">{'All Groups'}</option>
                    {academicGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {isBn ? g.nameBn || g.name : g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Evaluation Exam Term (Optional for Merit & Pass/Fail)'}
                  </label>
                  <select
                    value={examTermId}
                    onChange={(e) => setExamTermId(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="">
                      {'Direct Promotion (Without Exam Filter)'}
                    </option>
                    {examTerms.map((term) => (
                      <option key={term.id} value={term.id}>
                        {isBn ? term.nameBn || term.name : term.name}
                        {term.year ? ` (${fmt(term.year)})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Target Destination */}
            <div className="ewc-card p-4 space-y-3">
              <div className="text-xs font-bold text-indigo-900 uppercase tracking-wide border-b border-indigo-100 pb-2">
                {'2. Target Session, Class & Roll Policy'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {'Target Session *'}
                  </label>
                  <input
                    type="text"
                    list="promotion-target-sessions"
                    value={toSession}
                    onChange={(e) => setToSession(e.target.value)}
                    placeholder="2027"
                    className="ewc-input ewc-input-sm w-full"
                  />
                  <datalist id="promotion-target-sessions">
                    {sessionsList.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {'Target Class *'}
                  </label>
                  <select
                    value={toClassId}
                    onChange={(e) => setToClassId(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    {academicClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isBn ? c.nameBn || c.name : c.name}
                      </option>
                    ))}
                    <option value="GRADUATED">
                      {'🎓 Graduated (Move to Alumni Directory)'}
                    </option>
                  </select>
                </div>

                {toClassId !== 'GRADUATED' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {'Target Section'}
                      </label>
                      <select
                        value={toSectionId}
                        onChange={(e) => setToSectionId(e.target.value)}
                        className="ewc-input ewc-input-sm w-full"
                      >
                        <option value="">
                          {'Keep Previous Section'}
                        </option>
                        {academicSections.map((s) => (
                          <option key={s.id} value={s.id}>
                            {isBn ? s.nameBn || s.name : s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {'Target Group'}
                      </label>
                      <select
                        value={toGroupId}
                        onChange={(e) => setToGroupId(e.target.value)}
                        className="ewc-input ewc-input-sm w-full"
                      >
                        <option value="">
                          {'Keep Previous Group'}
                        </option>
                        {academicGroups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {isBn ? g.nameBn || g.name : g.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {'New Roll Assignment Strategy'}
                  </label>
                  <select
                    value={rollStrategy}
                    onChange={(e) => setRollStrategy(e.target.value as PromotionRollStrategy)}
                    disabled={toClassId === 'GRADUATED'}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="merit">
                      {'By Merit Rank (1, 2, 3...)'}
                    </option>
                    <option value="sequential">
                      {'Sequential by Previous Roll'}
                    </option>
                    <option value="keep">
                      {'Keep Existing Roll Number'}
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {'Batch Notes'}
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={
                      'Annual progression remarks'
                    }
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Candidate Roster Table */}
          <div className="ewc-card overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleAll}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm"
                >
                  {selectedIds.size === filteredItems.length && filteredItems.length > 0 ? (
                    <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
                  ) : (
                    <Square className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>{'Select All'}</span>
                </button>
                <span className="text-xs font-semibold text-slate-600">
                  {`Promoted: ${counts.promoted} • Retained: ${counts.retained} • Graduated: ${counts.graduated}`}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={'Search student...'}
                    className="ewc-input ewc-input-sm w-full pl-8"
                  />
                </div>
                {canPromote && (
                  <button
                    type="button"
                    disabled={isExecuting || selectedItems.length === 0}
                    onClick={handleExecutePromotion}
                    className="ewc-btn ewc-btn-primary ewc-btn-sm whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {isExecuting
                        ? 'Executing...'
                        : `Execute (${selectedItems.length})`}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                {'No active students found matching the selected cohort filters.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="ewc-table w-full text-left">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 w-10 text-center">#</th>
                      <th className="py-2.5 px-3">{'Student & ID'}</th>
                      <th className="py-2.5 px-3 text-center">{'Prev Roll'}</th>
                      <th className="py-2.5 px-3 text-center">
                        {'Exam Result'}
                      </th>
                      <th className="py-2.5 px-3 text-center">{'Merit'}</th>
                      <th className="py-2.5 px-3">{'Decision'}</th>
                      <th className="py-2.5 px-3 text-center">{'New Roll'}</th>
                      <th className="py-2.5 px-3">{'Remarks'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredItems.map((item) => {
                      const checked = selectedIds.has(item.studentId);
                      return (
                        <tr
                          key={item.studentId}
                          className={checked ? 'bg-white hover:bg-slate-50/70' : 'bg-slate-50/50 opacity-60'}
                        >
                          <td className="py-2 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleRow(item.studentId)}
                              className="w-3.5 h-3.5 rounded text-indigo-600 border-slate-300"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <div className="font-semibold text-slate-800">
                              {isBn ? item.studentNameBn || item.studentName : item.studentName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {item.studentCode}
                              {item.previousSectionName ? ` • ${item.previousSectionName}` : ''}
                              {item.previousGroupName ? ` • ${item.previousGroupName}` : ''}
                            </div>
                          </td>
                          <td className="py-2 px-3 text-center font-mono font-semibold text-slate-700">
                            {fmt(item.previousRoll)}
                          </td>
                          <td className="py-2 px-3 text-center">
                            {item.examGpa !== undefined ? (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                  item.examPassed
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                                }`}
                              >
                                {item.examGrade} ({fmt(item.examGpa.toFixed(2))}) •{' '}
                                {fmt(item.examTotalMarks || 0)}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center font-semibold text-indigo-700">
                            {item.meritRank
                              ? isBn
                                ? toBengaliRank(item.meritRank)
                                : `#${item.meritRank}`
                              : '—'}
                          </td>
                          <td className="py-2 px-3">
                            <select
                              value={item.outcome}
                              onChange={(e) =>
                                handleOutcomeChange(
                                  item.studentId,
                                  e.target.value as PromotionOutcome
                                )
                              }
                              className={`border rounded-lg px-2 py-1 text-xs font-semibold outline-none ${
                                item.outcome === 'promoted'

                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                  : item.outcome === 'graduated'
                                  ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                                  : 'bg-amber-50 border-amber-300 text-amber-800'
                              }`}
                            >
                              {toClassId !== 'GRADUATED' && (
                                <option value="promoted">
                                  {'Promoted'}
                                </option>
                              )}
                              <option value="graduated">
                                {'Graduated (Alumni)'}
                              </option>
                              <option value="retained">
                                {'Retained'}
                              </option>
                            </select>
                          </td>
                          <td className="py-2 px-3 text-center">
                            {item.outcome === 'graduated' ? (
                              <span className="text-slate-400">—</span>
                            ) : (
                              <input
                                type="text"
                                value={item.newRoll}
                                onChange={(e) =>
                                  handleRollOverride(item.studentId, e.target.value)
                                }
                                className="ewc-input ewc-input-sm w-16 text-center font-mono"
                              />
                            )}
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={item.remarks || ''}
                              onChange={(e) => handleRemarkChange(item.studentId, e.target.value)}
                              placeholder={'Note...'}
                              className="ewc-input ewc-input-sm w-full min-w-[110px]"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="ewc-card overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-800">
              {'Executed Promotion Batch Register'}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder={'Search batch or class...'}
                className="ewc-input ewc-input-sm w-full pl-8"
              />
            </div>
          </div>

          {filteredBatches.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {'No promotion batches have been executed yet.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="ewc-table w-full text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">{'Batch & Date'}</th>
                    <th className="py-2.5 px-3">{'Cohort Transition'}</th>
                    <th className="py-2.5 px-3 text-center">{'Roll Policy'}</th>
                    <th className="py-2.5 px-3 text-center">{'Summary'}</th>
                    <th className="py-2.5 px-3 text-center">{'Status'}</th>
                    <th className="py-2.5 px-3 text-right">{'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBatches.map((batch) => (
                    <tr key={batch.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-bold text-slate-800">{batch.batchNo}</div>
                        <div className="text-[11px] text-slate-500">
                          {fmt(batch.createdAt.slice(0, 10))} • {batch.createdBy}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-800">
                          {batch.fromClassName} ({fmt(batch.fromSession)}) → {batch.toClassName} (
                          {fmt(batch.toSession)})
                        </div>
                        {batch.examTermName && (
                          <div className="text-[11px] text-slate-500">
                            {'Exam:'} {batch.examTermName}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center capitalize font-medium text-slate-700">
                        {batch.rollStrategy}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">
                          {`P:${batch.promotedCount} | R:${batch.retainedCount} | G:${batch.graduatedCount}`}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {batch.isRolledBack ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                            {'Rolled Back'}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                            {'Applied'}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setInspectingBatch(batch)}
                            title={'View Roster'}
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportBatchPdf(batch)}
                            title={'Download PDF'}
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportBatchExcel(batch)}
                            title={'Export Excel'}
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                          </button>
                          {canPromote && !batch.isRolledBack && (
                            <button
                              type="button"
                              disabled={rollingBackId === batch.id}
                              onClick={() => handleRollback(batch)}
                              title={'Rollback Batch'}
                              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon ewc-btn-ghost-danger"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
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
      )}

      {/* Batch Roster Inspection Modal */}
      {inspectingBatch && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3">
          <div className="ewc-modal w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {`Promotion Batch Roster — ${inspectingBatch.batchNo}`}
                </h3>
                <p className="text-xs text-slate-500">
                  {inspectingBatch.fromClassName} ({fmt(inspectingBatch.fromSession)}) →{' '}
                  {inspectingBatch.toClassName} ({fmt(inspectingBatch.toSession)})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExportBatchPdf(inspectingBatch)}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectingBatch(null)}
                  className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <table className="ewc-table w-full text-left">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-2.5">{'ID'}</th>
                    <th className="py-2 px-2.5">{'Name'}</th>
                    <th className="py-2 px-2.5 text-center">{'Prev Roll'}</th>
                    <th className="py-2 px-2.5 text-center">{'GPA'}</th>
                    <th className="py-2 px-2.5 text-center">{'Outcome'}</th>
                    <th className="py-2 px-2.5">{'New Class'}</th>
                    <th className="py-2 px-2.5 text-center">{'New Roll'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inspectingBatch.items.map((it) => (
                    <tr key={it.studentId}>
                      <td className="py-1.5 px-2.5 font-mono">{it.studentCode}</td>
                      <td className="py-1.5 px-2.5 font-medium">
                        {isBn ? it.studentNameBn || it.studentName : it.studentName}
                      </td>
                      <td className="py-1.5 px-2.5 text-center">{fmt(it.previousRoll)}</td>
                      <td className="py-1.5 px-2.5 text-center">
                        {it.examGpa !== undefined ? fmt(it.examGpa.toFixed(2)) : '—'}
                      </td>
                      <td className="py-1.5 px-2.5 text-center font-semibold">
                        {getOutcomeLabel(it.outcome)}
                      </td>
                      <td className="py-1.5 px-2.5">{it.newClassName}</td>
                      <td className="py-1.5 px-2.5 text-center font-bold">
                        {it.outcome === 'graduated' ? '—' : fmt(it.newRoll)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentPromotionPage;
