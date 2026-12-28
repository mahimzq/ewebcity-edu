import React, { useState, useMemo } from 'react';
import { 
  Plus, 
  Edit2, 
  Trash2, 
  CheckCircle2, 
  Star, 
  Award, 
  BookOpen, 
  SlidersHorizontal, 
  ShieldCheck, 
  Check, 
  X,
  AlertTriangle,
  RotateCcw
} from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { ExamTerm, GradingRule, MeritTieBreakerKey } from '../../../types';
import { isClassMatch, isSessionMatch } from '../../../utils/academicRelations';
import { DEFAULT_MERIT_RANKING_POLICY } from '../../../utils/examCalculations';
import { OFFICIAL_SECONDARY_GOLDEN_CORPUS, verifyExamPolicyAgainstCorpus } from '../../../data/goldenExamFixtures';
import toast from 'react-hot-toast';

export const InternalExamSettings: React.FC = () => {
  const {
    language,
    examTerms,
    addExamTerm,
    updateExamTerm,
    deleteExamTerm,
    setDefaultExamTerm,
    academicClasses,
    academicSessions,
    curriculums,
    curriculumMappings,
    students,
    examResults,
    gradingRules,
    updateGradingRule,
    resetGradingRules,
    examRankingPolicy,
    updateExamRankingPolicy
  } = useAppStore();

  const isBn = language === 'bn';
  const activeRankingPolicy = examRankingPolicy || DEFAULT_MERIT_RANKING_POLICY;
  const verificationResult = verifyExamPolicyAgainstCorpus(OFFICIAL_SECONDARY_GOLDEN_CORPUS);

  // Active Policy Sub-View: 'none' (table only) | 'grade' | 'ranking' | 'continuous' | 'other'
  const [activePolicyTab, setActivePolicyTab] = useState<'none' | 'grade' | 'ranking' | 'continuous' | 'other'>('none');

  // Term Modal State
  const [isTermModalOpen, setIsTermModalOpen] = useState(false);
  const [editingTerm, setEditingTerm] = useState<ExamTerm | null>(null);
  const [termFormData, setTermFormData] = useState<Partial<ExamTerm>>({
    name: '',

    nameBn: '',

    year: '2026',

    termCode: 'term_1',

    startDate: '',

    endDate: '',

    status: 'upcoming',

    isDefault: false,
    description: '',

    curriculumId: curriculums?.find(c => c.isDefault)?.id || ''

  });

  const handleOpenTermModal = (term?: ExamTerm) => {
    if (term) {
      setEditingTerm(term);
      setTermFormData(term);
    } else {
      setEditingTerm(null);
      setTermFormData({
        name: '',

        nameBn: '',

        year: '2026',

        termCode: `term_${(examTerms || []).length + 1}`,
        startDate: new Date().toISOString().split('T')[0],
        endDate: '',

        status: 'upcoming',

        isDefault: false,
        description: '',

        curriculumId: curriculums?.find(c => c.isDefault)?.id || ''

      });
    }
    setIsTermModalOpen(true);
  };

  const handleSaveTerm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!termFormData.name && !termFormData.nameBn) return;

    if (editingTerm) {
      updateExamTerm(editingTerm.id, termFormData);
    } else {
      const newTerm: ExamTerm = {
        id: `term_${Date.now()}`,
        name: termFormData.name || termFormData.nameBn || 'New Exam',

        nameBn: termFormData.nameBn || termFormData.name,
        year: termFormData.year || '2026',

        termCode: termFormData.termCode || `term_${Date.now()}`,
        startDate: termFormData.startDate,
        endDate: termFormData.endDate,
        status: termFormData.status || 'upcoming',

        isDefault: termFormData.isDefault || false,
        description: termFormData.description,
        curriculumId: termFormData.curriculumId || curriculums?.find(c => c.isDefault)?.id || ''

      };
      addExamTerm(newTerm);
    }
    setIsTermModalOpen(false);
  };

  // Classes for the matrix headers
  const sortedClasses = useMemo(() => {
    return [...(academicClasses || [])].sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
  }, [academicClasses]);

  // Dynamic statistics per Exam Term for the table (Matches PDF Page 2)
  const examStatsList = useMemo(() => {
    return (examTerms || []).map((term) => {
      // Find students in this exam's year
      const yearStudents = (students || []).filter(s => isSessionMatch(s, term.year));

      // Class-wise enrolled count
      const classStudentCounts: Record<string, number> = {};
      let totalEnrolled = 0;

      // Class-wise passed count
      const classPassedCounts: Record<string, number> = {};
      let totalPassed = 0;
      let totalExaminees = 0;

      sortedClasses.forEach((cls) => {
        const clsStudents = yearStudents.filter(s => isClassMatch(s, cls.nameBn || cls.name, academicClasses));
        classStudentCounts[cls.id] = clsStudents.length;
        totalEnrolled += clsStudents.length;

        // Examinees in this class for this exam
        const examineeIds = new Set(
          (examResults || [])
            .filter(r => r.examId === term.id && isClassMatch({ class: r.className, classId: r.classId }, cls.id, academicClasses))
            .map(r => r.studentId)
        );

        totalExaminees += examineeIds.size;

        // Passed students in this class for this exam
        let passedInClass = 0;
        examineeIds.forEach(stId => {
          const studentResults = (examResults || []).filter(r => r.examId === term.id && r.studentId === stId);
          // If all entered subjects are passed and at least 1 subject entered
          const isFail = studentResults.some(r => r.isPassed === false || r.grade === 'F');
          if (!isFail && studentResults.length > 0) {
            passedInClass++;
          }
        });

        classPassedCounts[cls.id] = passedInClass;
        totalPassed += passedInClass;
      });

      let passRateStatus = 'Upcoming';
      if (term.status === 'ongoing') {
        passRateStatus = 'Ongoing';
      } else if (totalExaminees > 0) {
        const pct = Math.round((totalPassed / totalExaminees) * 100);
        passRateStatus = `${pct}%`;
      }

      return {
        term,
        classStudentCounts,
        totalEnrolled,
        classPassedCounts,
        totalPassed,
        totalExaminees,
        passRateStatus
      };
    });
  }, [examTerms, students, examResults, sortedClasses, academicClasses, isBn]);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
      {/* 1. Compact Settings Sub-Toolbar & View Switcher */}
      <div className="ewc-card shrink-0 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        {/* Segmented Sub-View Switcher */}
        <div className="bg-slate-100 p-1 rounded-lg flex flex-wrap items-center gap-1 border border-slate-200/80">
          <button
            type="button"
            onClick={() => setActivePolicyTab('none')}
            className={`px-3 py-1.5 rounded-md font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer ${
              activePolicyTab === 'none'

                ? 'bg-white text-indigo-700 shadow-2xs border border-indigo-100'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
            <span>{'Exam & Term List'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePolicyTab(activePolicyTab === 'grade' ? 'none' : 'grade')}
            className={`px-3 py-1.5 rounded-md font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer ${
              activePolicyTab === 'grade'

                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>{'Grade Policy'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePolicyTab(activePolicyTab === 'ranking' ? 'none' : 'ranking')}
            className={`px-3 py-1.5 rounded-md font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer ${
              activePolicyTab === 'ranking'

                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            <span>{'Merit Ranking Policy'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePolicyTab(activePolicyTab === 'continuous' ? 'none' : 'continuous')}
            className={`px-3 py-1.5 rounded-md font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer ${
              activePolicyTab === 'continuous'

                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{'Continuous Assessment Policy'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePolicyTab(activePolicyTab === 'other' ? 'none' : 'other')}
            className={`px-3 py-1.5 rounded-md font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer ${
              activePolicyTab === 'other'

                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{'Others'}</span>
          </button>
        </div>

        {/* Right Contextual Action */}
        <div className="flex items-center gap-2">
          {activePolicyTab !== 'none' && (
            <button
              type="button"
              onClick={() => setActivePolicyTab('none')}
              className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
            >
              <span>← {'Back to Term List'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => handleOpenTermModal()}
            className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{'Add New Exam'}</span>
          </button>
        </div>
      </div>

      {/* 2. Active Workspace Panel (Replaces View Instead of Vertical Stacking) */}
      <div className="ewc-card flex-1 min-h-0 flex flex-col overflow-hidden">
        {activePolicyTab === 'none' && (
          <div className="flex-1 min-h-0 overflow-auto">
            <table className="ewc-table w-full text-center">
              <thead className="sticky top-0 z-10 shadow-2xs">
                {/* Row 1 Header */}
                <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300 text-[11px]">
                  <th rowSpan={2} className="p-2 border-r border-slate-300 min-w-[50px] bg-slate-100">{'Year'}</th>
                  <th rowSpan={2} className="p-2 border-r border-slate-300 min-w-[65px] bg-slate-100">{'Term'}</th>
                  <th rowSpan={2} className="p-2 border-r border-slate-300 min-w-[130px] text-left pl-3 bg-slate-100">{'Exam Name'}</th>
                  <th colSpan={sortedClasses.length + 1} className="p-2 border-r border-slate-300 bg-indigo-50 text-indigo-950">
                    {'Participating Class & Student Count'}
                  </th>
                  <th colSpan={sortedClasses.length + 1} className="p-2 border-r border-slate-300 bg-emerald-50 text-emerald-950">
                    {'Result Summary (Passed)'}
                  </th>
                  <th rowSpan={2} className="p-2 border-r border-slate-300 min-w-[70px] bg-slate-100">{'Pass Rate'}</th>
                  <th rowSpan={2} className="p-2 border-r border-slate-300 min-w-[105px] bg-slate-100">{'Policy Approval'}</th>
                  <th rowSpan={2} className="p-2 min-w-[80px] bg-slate-100">{'Action'}</th>
                </tr>

                {/* Row 2 Sub-Header */}
                <tr className="bg-slate-50 text-[10px] sm:text-[11px] font-bold text-slate-700 border-b border-slate-300">
                  {/* Enrolled classes */}
                  {sortedClasses.map(cls => (
                    <th key={`enrolled_${cls.id}`} className="p-1.5 border-r border-slate-300 w-10 bg-slate-50">
                      {cls.nameBn ? cls.nameBn.replace(' Class', '') : cls.name}
                    </th>
                  ))}
                  <th className="p-1.5 border-r border-slate-300 w-12 font-extrabold bg-indigo-100 text-indigo-900">{'Total'}</th>

                  {/* Passed classes */}
                  {sortedClasses.map(cls => (
                    <th key={`passed_${cls.id}`} className="p-1.5 border-r border-slate-300 w-10 text-emerald-800 bg-slate-50">
                      {cls.nameBn ? cls.nameBn.replace(' Class', '') : cls.name}
                    </th>
                  ))}
                  <th className="p-1.5 border-r border-slate-300 w-12 font-extrabold bg-emerald-100 text-emerald-900">{'Total'}</th>
                </tr>
              </thead>

              <tbody>
                {examStatsList.length === 0 ? (
                  <tr>
                    <td colSpan={sortedClasses.length * 2 + 7} className="p-8 text-center text-slate-400">
                      {'No exam terms configured.'}
                    </td>
                  </tr>
                ) : (
                  examStatsList.map(({ term, classStudentCounts, totalEnrolled, classPassedCounts, totalPassed, passRateStatus }) => {
                    const isDefault = term.isDefault;
                    return (
                      <tr 
                        key={term.id} 
                        className={`hover:bg-slate-50/80 border-b border-slate-200 transition-colors ${
                          isDefault ? 'bg-indigo-50/20 font-medium' : ''

                        }`}
                      >
                        {/* Year */}
                        <td className="p-2 border-r border-slate-300 font-mono font-bold text-slate-700">
                          {isBn ? String(term.year) : term.year}
                        </td>

                        {/* Term Code */}
                        <td className="p-2 border-r border-slate-300 font-medium text-slate-600">
                          {term.termCode || 'Term'}
                        </td>

                        {/* Exam Name with Active Pill */}
                        <td className="p-2 border-r border-slate-300 text-left pl-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900">
                              {isBn ? (term.nameBn || term.name) : term.name}
                            </span>
                            {isDefault && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                {'Active'}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Enrolled Counts per Class */}
                        {sortedClasses.map(cls => (
                          <td key={`cnt_${term.id}_${cls.id}`} className="p-1.5 border-r border-slate-200">
                            {isBn ? String(classStudentCounts[cls.id] || 0) : (classStudentCounts[cls.id] || 0)}
                          </td>
                        ))}
                        <td className="p-1.5 border-r border-slate-300 font-bold bg-indigo-50/30 text-indigo-950">
                          {isBn ? String(totalEnrolled) : totalEnrolled}
                        </td>

                        {/* Passed Counts per Class */}
                        {sortedClasses.map(cls => (
                          <td key={`pass_${term.id}_${cls.id}`} className="p-1.5 border-r border-slate-200 text-emerald-700 font-medium">
                            {isBn ? String(classPassedCounts[cls.id] || 0) : (classPassedCounts[cls.id] || 0)}
                          </td>
                        ))}
                        <td className="p-1.5 border-r border-slate-300 font-bold bg-emerald-50/30 text-emerald-950">
                          {isBn ? String(totalPassed) : totalPassed}
                        </td>

                        {/* Pass Rate Status */}
                        <td className="p-2 border-r border-slate-300 font-bold">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] ${
                            passRateStatus.includes('%') 
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' 
                              : passRateStatus === 'Ongoing' || passRateStatus === 'Ongoing'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-slate-100 text-slate-600'
                          }`}>
                            {passRateStatus}
                          </span>
                        </td>

                        {/* Exam Policy Final Approval */}
                        <td className="p-1.5 border-r border-slate-300">
                          {term.isPolicyApproved ? (
                            <button
                              type="button"
                              onClick={() =>
                                updateExamTerm(term.id, {
                                  isPolicyApproved: false,
                                  policyApprovedAt: undefined
                                })
                              }
                              title={'Click to revert to draft'}
                              className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer"
                            >
                              <ShieldCheck className="w-3 h-3" />
                              <span>{'Approved'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                updateExamTerm(term.id, {
                                  isPolicyApproved: true,
                                  policyApprovedAt: new Date().toISOString(),
                                  policyApprovedBy: 'Academic Authority',

                                  policyVersion: '2025.1.0'

                                })
                              }
                              className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{'Approve'}</span>
                            </button>
                          )}
                        </td>

                        {/* Action buttons */}
                        <td className="p-1.5">
                          <div className="flex items-center justify-center gap-1">
                            {!isDefault && (
                              <button
                                onClick={() => setDefaultExamTerm(term.id)}
                                title={'Set as Active'}
                                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => handleOpenTermModal(term)}
                              title={'Edit'}
                              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            {examTerms.length > 1 && (
                              <button
                                onClick={() => {
                                  if (confirm('Delete this exam term?')) {
                                    deleteExamTerm(term.id);
                                  }
                                }}
                                title={'Delete'}
                                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Grade Policy Panel */}
        {activePolicyTab === 'grade' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="shrink-0 px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-600" />
                <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                  {'National Curriculum Grading Policy (100 Marks)'}
                </h4>
              </div>
              <button
                onClick={resetGradingRules}
                className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{'Reset to Default'}</span>
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-auto p-3 space-y-3">
              <div className="ewc-card overflow-hidden">
                <table className="ewc-table w-full text-center">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <th className="p-2.5">{'Marks Range'}</th>
                      <th className="p-2.5">{'Letter Grade'}</th>
                      <th className="p-2.5">{'Grade Point'}</th>
                      <th className="p-2.5">{'Remarks (English)'}</th>
                      <th className="p-2.5">{'Remarks (Alternate)'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(gradingRules || []).map((rule) => (
                      <tr key={rule.id} className="border-b border-slate-100 hover:bg-slate-50/80">
                        <td className="p-2 font-mono font-bold text-slate-800">
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={rule.minMarks}
                              onChange={(e) =>
                                updateGradingRule(rule.id, { minMarks: Number(e.target.value) || 0 })
                              }
                              className="ewc-input ewc-input-sm w-14 text-center"
                            />
                            <span>-</span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={rule.maxMarks}
                              onChange={(e) =>
                                updateGradingRule(rule.id, { maxMarks: Number(e.target.value) || 0 })
                              }
                              className="ewc-input ewc-input-sm w-14 text-center"
                            />
                          </div>
                        </td>
                        <td className="p-2 font-black text-slate-900">
                          <input
                            type="text"
                            value={rule.grade}
                            onChange={(e) => updateGradingRule(rule.id, { grade: e.target.value })}
                            className="ewc-input ewc-input-sm w-14 text-center"
                          />
                        </td>
                        <td className="p-2 font-mono font-bold text-emerald-700">
                          <input
                            type="number"
                            step="0.25"
                            min={0}
                            max={5}
                            value={rule.gpa}
                            onChange={(e) =>
                              updateGradingRule(rule.id, { gpa: Number(e.target.value) || 0 })
                            }
                            className="ewc-input ewc-input-sm w-16 text-center"
                          />
                        </td>
                        <td className="p-2 text-slate-600">
                          <input
                            type="text"
                            value={rule.remarks}
                            onChange={(e) => updateGradingRule(rule.id, { remarks: e.target.value })}
                            className="ewc-input ewc-input-sm w-full min-w-[100px] text-center"
                          />
                        </td>
                        <td className="p-2 font-medium text-slate-800">
                          <input
                            type="text"
                            value={rule.remarksBn || ''}
                            onChange={(e) =>
                              updateGradingRule(rule.id, { remarksBn: e.target.value })
                            }
                            className="ewc-input ewc-input-sm w-full min-w-[110px] text-center"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {verificationResult && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs text-emerald-900 font-semibold">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{'Passes the built-in calculation tests.'}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Merit Ranking Policy Panel */}
        {activePolicyTab === 'ranking' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="shrink-0 px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-emerald-600" />
                <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                  {'Centralized Merit Ranking Policy'}
                </h4>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                {'Single Engine Across All Reports'}
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-auto p-4 space-y-4">
              {/* Primary Ranking Method */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    updateExamRankingPolicy({
                      basis: 'total_marks',

                      tieBreakerOrder: ['gpa', 'failed_count', 'roll']

                    });
                    toast.success('Merit Ranking Basis set to Total Obtained Marks');
                  }}
                  className={`text-left p-4 rounded-xl border-2 transition-all cursor-pointer ${
                    activeRankingPolicy.basis === 'total_marks'

                      ? 'border-emerald-600 bg-emerald-50/60 shadow-2xs'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs sm:text-sm font-bold text-slate-900">
                      {'Total Obtained Marks Based'}
                    </span>
                    {activeRankingPolicy.basis === 'total_marks' && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {'Ranks eligible students in descending order of Total Obtained Marks. Ties break deterministically via GPA and Class Roll.'}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    updateExamRankingPolicy({
                      basis: 'gpa',

                      tieBreakerOrder: ['total_marks', 'failed_count', 'roll']

                    });
                    toast.success('Merit Ranking Basis set to GPA Based');
                  }}
                  className={`text-left p-4 rounded-xl border-2 transition-all cursor-pointer ${
                    activeRankingPolicy.basis === 'gpa'

                      ? 'border-emerald-600 bg-emerald-50/60 shadow-2xs'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs sm:text-sm font-bold text-slate-900">
                      {'GPA Based'}
                    </span>
                    {activeRankingPolicy.basis === 'gpa' && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {'Ranks eligible students in descending order of GPA. Ties break deterministically via Total Obtained Marks and Class Roll.'}
                  </p>
                </button>
              </div>

              {/* Mandatory Pass-First Hierarchy */}
              <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-950 space-y-1">
                  <p className="font-bold">
                    {'Mandatory Pass-First Hierarchy (Enforced for Both Policies)'}
                  </p>
                  <ol className="list-decimal list-inside text-[11px] text-amber-900 space-y-0.5">
                    <li>
                      {'Students who passed all compulsory subjects always rank ahead of failed students (e.g., Passed 510 > Failed 520).'}
                    </li>
                    <li>
                      {'Students who failed 1+ subjects rank after passed students in descending order of the selected policy.'}
                    </li>
                    <li>
                      {'Completely absent, unentered, or withheld (WH) students are excluded from merit positions.'}
                    </li>
                  </ol>
                </div>
              </div>

              {/* Deterministic Tie-Breaker Configuration */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">
                    {'Deterministic Tie-Breaker Order'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {'Applied sequentially when primary metric is tied'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(activeRankingPolicy.tieBreakerOrder || ['gpa', 'total_marks', 'failed_count', 'roll']).map(
                    (tb: MeritTieBreakerKey, idx: number, arr: MeritTieBreakerKey[]) => {
                      const labelMap: Record<MeritTieBreakerKey, string> = {
                        gpa: 'Higher GPA',

                        total_marks: 'Higher Total Marks',

                        failed_count: 'Fewer Failed Subjects',

                        roll: 'Lower Class Roll'

                      };
                      const moveUp = () => {
                        if (idx === 0) return;
                        const nextOrder = [...arr];
                        [nextOrder[idx - 1], nextOrder[idx]] = [nextOrder[idx], nextOrder[idx - 1]];
                        updateExamRankingPolicy({ tieBreakerOrder: nextOrder });
                      };
                      return (
                        <div
                          key={tb}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800"
                        >
                          <span className="w-4 h-4 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold inline-flex items-center justify-center">
                            {isBn ? String(idx + 1) : idx + 1}
                          </span>
                          <span>{labelMap[tb]}</span>
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={moveUp}
                              title={'Move higher priority'}
                              className="ewc-btn ewc-btn-outline ewc-btn-sm ml-1 cursor-pointer"
                            >
                              ↑
                            </button>
                          )}
                        </div>
                      );
                    }
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Continuous Assessment Policy Panel */}
        {activePolicyTab === 'continuous' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="shrink-0 px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-emerald-600" />
              <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                {'Continuous Assessment Policy'}
              </h4>
            </div>
            <div className="flex-1 min-h-0 overflow-auto p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200 space-y-2">
                  <span className="font-bold text-slate-900 block text-xs">
                    {'Physical Education & Health'}
                  </span>
                  <p className="text-slate-600 leading-relaxed">
                    {'100% evaluated through class activities. Stored on marksheets without skewing core academic GPA.'}
                  </p>
                </div>
                <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200 space-y-2">
                  <span className="font-bold text-slate-900 block text-xs">
                    {'Career Education & Co-Curricular'}
                  </span>
                  <p className="text-slate-600 leading-relaxed">
                    {'Assessed continuously via practical projects and logged directly on marksheets.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Other Policies Panel */}
        {activePolicyTab === 'other' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="shrink-0 px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                {'Other Academic & Pass Policies'}
              </h4>
            </div>
            <div className="flex-1 min-h-0 overflow-auto p-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="bg-slate-50/80 p-3.5 rounded-xl border border-slate-200">
                  <span className="font-bold text-slate-900 block mb-1">
                    {'Paired Paper Pass'}
                  </span>
                  <p className="text-slate-500 text-[11px] leading-relaxed">
                    {'Bangla & English 1st and 2nd papers combined pass rules.'}
                  </p>
                </div>

                <div className="bg-slate-50/80 p-3.5 rounded-xl border border-slate-200">
                  <span className="font-bold text-slate-900 block mb-1">
                    {'4th Subject Bonus'}
                  </span>
                  <p className="text-slate-500 text-[11px] leading-relaxed">
                    {'GPA above 2.0 in optional subject is added to overall GPA up to 5.00.'}
                  </p>
                </div>

                <div className="bg-slate-50/80 p-3.5 rounded-xl border border-slate-200">
                  <span className="font-bold text-slate-900 block mb-1">
                    {'Absent & Withheld'}
                  </span>
                  <p className="text-slate-500 text-[11px] leading-relaxed">
                    {'Student marked Absent receives F and Withheld receives WH.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. Term Modal (Add / Edit) */}
      {isTermModalOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="ewc-modal max-w-md w-full p-5 sm:p-6 space-y-4 zoom-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                {editingTerm 
                  ? ('Edit Exam Term') 
                  : ('Add New Exam Term')}
              </h3>
              <button
                onClick={() => setIsTermModalOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTerm} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">{'Exam Name (Alternate)'}</label>
                <input
                  type="text"
                  required
                  placeholder="Such As: Annual Exam 2026"
                  value={termFormData.nameBn || ''}
                  onChange={(e) => setTermFormData({ ...termFormData, nameBn: e.target.value })}
                  className="ewc-input w-full"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">{'Exam Name (English)'}</label>
                <input
                  type="text"
                  placeholder="e.g. Annual Examination 2026"
                  value={termFormData.name || ''}
                  onChange={(e) => setTermFormData({ ...termFormData, name: e.target.value })}
                  className="ewc-input w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">{'Session Year'}</label>
                  <select
                    value={termFormData.year || '2026'}
                    onChange={(e) => setTermFormData({ ...termFormData, year: e.target.value })}
                    className="ewc-input w-full"
                  >
                    {(academicSessions || []).map(s => (
                      <option key={s.id} value={s.name}>{s.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">{'Term Code'}</label>
                  <input
                    type="text"
                    value={termFormData.termCode || ''}
                    onChange={(e) => setTermFormData({ ...termFormData, termCode: e.target.value })}
                    placeholder="term_1 / term_2 / test"
                    className="ewc-input w-full font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">{'Start Date'}</label>
                  <input
                    type="date"
                    value={termFormData.startDate || ''}
                    onChange={(e) => setTermFormData({ ...termFormData, startDate: e.target.value })}
                    className="ewc-input w-full"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">{'End Date'}</label>
                  <input
                    type="date"
                    value={termFormData.endDate || ''}
                    onChange={(e) => setTermFormData({ ...termFormData, endDate: e.target.value })}
                    className="ewc-input w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">{'Status'}</label>
                  <select
                    value={termFormData.status || 'upcoming'}
                    onChange={(e) => setTermFormData({ ...termFormData, status: e.target.value as any })}
                    className="ewc-input w-full"
                  >
                    <option value="upcoming">{'Upcoming'}</option>
                    <option value="ongoing">{'Ongoing'}</option>
                    <option value="completed">{'Completed'}</option>
                    <option value="published">{'Published'}</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">{'Curriculum'}</label>
                  <select
                    value={termFormData.curriculumId || ''}
                    onChange={(e) => setTermFormData({ ...termFormData, curriculumId: e.target.value })}
                    className="ewc-input w-full"
                  >
                    <option value="">{'Active Curriculum (Default)'}</option>
                    {(curriculums || []).map(curr => (
                      <option key={curr.id} value={curr.id}>
                        {isBn ? curr.nameBn || curr.name : curr.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="chkDefault"
                    checked={Boolean(termFormData.isDefault)}
                    onChange={(e) => setTermFormData({ ...termFormData, isDefault: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <label htmlFor="chkDefault" className="font-bold text-slate-700 cursor-pointer">
                    {'Set as active default exam'}
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="chkPolicyApproved"
                    checked={Boolean(termFormData.isPolicyApproved)}
                    onChange={(e) =>
                      setTermFormData({
                        ...termFormData,
                        isPolicyApproved: e.target.checked,
                        policyApprovedAt: e.target.checked ? new Date().toISOString() : undefined,
                        policyApprovedBy: e.target.checked ? 'Academic Authority' : undefined,
                        policyVersion: e.target.checked ? '2025.1.0' : undefined
                      })
                    }
                    className="rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <label htmlFor="chkPolicyApproved" className="font-bold text-slate-700 cursor-pointer">
                    {'Exam Policy Final Approved (Official Tabulation & Reports)'}
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsTermModalOpen(false)}
                  className="ewc-btn ewc-btn-outline"
                >
                  {'Cancel'}
                </button>
                <button
                  type="submit"
                  className="ewc-btn ewc-btn-primary"
                >
                  {'Save Exam'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
