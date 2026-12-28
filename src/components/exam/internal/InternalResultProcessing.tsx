import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  FileText,
  FileDown,
  RefreshCw,
  Users,
  Trophy,
  LayoutGrid,
  GraduationCap,
  BarChart2,
  X,
  AlertCircle
} from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { isActiveStudent } from '../../../utils/studentStatus';
import {
  Student,
  SubjectItem,
  CurriculumSubjectMapping,
  ExamResultEntry,
  ExamTerm
} from '../../../types';
import { MarkEntryGrid } from '../MarkEntryGrid';
import { TabulationSheetView } from '../TabulationSheetView';
import { MeritListView } from '../MeritListView';
import { StudentMarksheetCard } from '../StudentMarksheetCard';
import { BlankMarksEntrySheet } from '../reports/BlankMarksEntrySheet';
import { ExamLetterhead } from '../reports/ExamLetterhead';
import { ReportLanguageToggle, useReportLanguage } from '../reports/ReportLanguageToggle';
import { PieDonutChart } from '../../ui/DataCharts';
import {
  isClassMatch,
  isSectionMatch,
  isGroupMatch,
  isSessionMatch,
  findClass,
  isReligionSubject,
  doesStudentMatchReligionSubject
} from '../../../utils/academicRelations';
import { calculateStudentExamSummary } from '../../../utils/examCalculations';
import { resolveClassCurriculumSubjects } from '../../../utils/examReportUtils';
import { detectExamUnreconciledConflicts } from '../../../utils/assessmentReconciliation';
import { AssessmentConflictActionBar } from '../AssessmentConflictActionBar';
import { downloadExamReportPDF } from '../../../utils/pdfGenerator';

interface InternalResultProcessingProps {
  selectedSession: string;
  selectedExamId: string;
  initialClass?: string;
  initialGroup?: string;
  initialSection?: string;
}

type ResultActionModal =
  | 'none'
  | 'blank_form'
  | 'merit'
  | 'tabulation'
  | 'marksheet'
  | 'analytics';

export const InternalResultProcessing: React.FC<InternalResultProcessingProps> = ({
  selectedSession,
  selectedExamId,
  initialClass,
  initialGroup = 'all',

  initialSection = 'all'

}) => {
  const {
    language,
    institution,
    examTerms,
    academicClasses,
    academicSections,
    academicGroups,
    curriculums,
    curriculumMappings,
    masterSubjects,
    masterReligions,
    students,
    gradingRules,
    examResults,
    saveExamResults
  } = useAppStore();

  const isBn = language === 'bn';
  const [analyticsLang, setAnalyticsLang, analyticsIsBn] = useReportLanguage(isBn);
  const analyticsRef = useRef<HTMLDivElement>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const defaultClass =
    initialClass || academicClasses?.[0]?.nameBn || academicClasses?.[0]?.name || '6 Class';
  const [selectedClass, setSelectedClass] = useState<string>(defaultClass);
  const [selectedGroup, setSelectedGroup] = useState<string>(initialGroup);
  const [selectedSection, setSelectedSection] = useState<string>(initialSection);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [activeModal, setActiveModal] = useState<ResultActionModal>('none');

  const currentExam = useMemo<ExamTerm>(() => {
    return (
      (examTerms || []).find(t => t.id === selectedExamId) || {
        id: selectedExamId || 'term_1',

        name: 'Annual Exam',

        nameBn: 'Annual Exam',

        year: selectedSession || '2026',

        status: 'ongoing'

      }
    );
  }, [examTerms, selectedExamId, selectedSession]);

  const currentClassObj = useMemo(() => {
    return findClass(selectedClass, academicClasses);
  }, [selectedClass, academicClasses]);

  // Strict curriculum-isolated & deduplicated subjects for UI dropdown, Blank Sheets & Subject Analytics
  const availableSubjects = useMemo<(SubjectItem | CurriculumSubjectMapping)[]>(() => {
    return resolveClassCurriculumSubjects({
      curriculumMappings,
      curriculums,
      exam: currentExam,
      targetClass: selectedClass,
      targetGroup: selectedGroup,
      academicClasses,
      academicGroups,
      masterSubjects,
      dedupeAcrossGroups: true
    }).map(cm => ({
      ...cm,
      continuousMarks: cm.continuousMarks || cm.caMarks
    })) as (SubjectItem | CurriculumSubjectMapping)[];
  }, [
    curriculumMappings,
    curriculums,
    masterSubjects,
    currentExam,
    selectedClass,
    selectedGroup,
    academicClasses,
    academicGroups
  ]);

  // Group-preserving deduplicated subjects for per-student result evaluation (Merit, Tabulation, Marksheet)
  const calculationSubjects = useMemo<(SubjectItem | CurriculumSubjectMapping)[]>(() => {
    return resolveClassCurriculumSubjects({
      curriculumMappings,
      curriculums,
      exam: currentExam,
      targetClass: selectedClass,
      targetGroup: selectedGroup,
      academicClasses,
      academicGroups,
      masterSubjects,
      dedupeAcrossGroups: false
    }).map(cm => ({
      ...cm,
      continuousMarks: cm.continuousMarks || cm.caMarks
    })) as (SubjectItem | CurriculumSubjectMapping)[];
  }, [
    curriculumMappings,
    curriculums,
    masterSubjects,
    currentExam,
    selectedClass,
    selectedGroup,
    academicClasses,
    academicGroups
  ]);

  useEffect(() => {
    if (availableSubjects.length > 0) {
      if (
        !selectedSubjectId ||
        !availableSubjects.some(
          s =>
            s.id === selectedSubjectId ||
            ((s as SubjectItem).code || (s as CurriculumSubjectMapping).subjectCode) ===
              selectedSubjectId
        )
      ) {
        setSelectedSubjectId(availableSubjects[0].id);
      }
    } else {
      setSelectedSubjectId('');
    }
  }, [availableSubjects, selectedSubjectId]);

  const activeSubject = useMemo(() => {
    return (
      availableSubjects.find(
        s =>
          s.id === selectedSubjectId ||
          ((s as SubjectItem).code || (s as CurriculumSubjectMapping).subjectCode) ===
            selectedSubjectId
      ) || availableSubjects[0]
    );
  }, [availableSubjects, selectedSubjectId]);

  // Cohort students matching filters
  const cohortStudents = useMemo<Student[]>(() => {
    const resultStudentIds = new Set<string>();
    (examResults || []).forEach(r => {
      if (r.examId === selectedExamId) {
        if (r.studentId) resultStudentIds.add(r.studentId);
        if (r.studentDbId) resultStudentIds.add(r.studentDbId);
      }
    });

    return (students || [])
      .filter(st => {
        const matchCls = isClassMatch(st, selectedClass, academicClasses);
        const matchSec =
          selectedSection === 'all' || isSectionMatch(st, selectedSection, academicSections);
        const matchGrp =
          selectedGroup === 'all' || isGroupMatch(st, selectedGroup, academicGroups);
        const matchSes = isSessionMatch(st, selectedSession);
        const hasExamHistory =
          resultStudentIds.has(st.id) ||
          (st.studentId ? resultStudentIds.has(st.studentId) : false);
        return matchCls && matchSec && matchGrp && matchSes && (isActiveStudent(st) || hasExamHistory);
      })
      .sort((a, b) => {
        const rollA = parseInt(a.roll || '999999', 10) || 999999;
        const rollB = parseInt(b.roll || '999999', 10) || 999999;
        return rollA - rollB;
      });
  }, [
    students,
    examResults,
    selectedExamId,
    selectedClass,
    selectedSection,
    selectedGroup,
    selectedSession,
    academicClasses,
    academicSections,
    academicGroups
  ]);

  const markEntryStudents = useMemo<Student[]>(() => {
    if (!activeSubject) return cohortStudents;
    return cohortStudents.filter(st => {
      if (isReligionSubject(activeSubject)) {
        return doesStudentMatchReligionSubject(st, activeSubject);
      }
      return true;
    });
  }, [cohortStudents, activeSubject]);

  // Real database-driven analytics for the active cohort (zero dummy data)
  const cohortAnalytics = useMemo(() => {
    if (activeModal !== 'analytics') return null;

    const summaries = cohortStudents.map(st =>
      calculateStudentExamSummary(
        st.id,
        calculationSubjects,
        examResults,
        selectedExamId,
        gradingRules,
        st,
        masterReligions,
        academicGroups
      )
    );

    const evaluated = summaries.filter(
      s => (s.hasAnyMarks ?? s.subjectReports.some(r => r.hasMarks)) && !s.isCompletelyAbsent
    );
    const absent = cohortStudents.length - evaluated.length;
    const passed = evaluated.filter(s => s.isPassed).length;
    const failed = evaluated.length - passed;
    const failedOne = evaluated.filter(s => !s.isPassed && s.failedSubjectCount === 1).length;
    const failedMultiple = evaluated.filter(s => !s.isPassed && s.failedSubjectCount > 1).length;
    const passRate = evaluated.length > 0 ? Number(((passed / evaluated.length) * 100).toFixed(2)) : 0;

    const grades = {
      'A+': evaluated.filter(s => s.isPassed && s.grade === 'A+').length,
      A: evaluated.filter(s => s.isPassed && s.grade === 'A').length,
      'A-': evaluated.filter(s => s.isPassed && s.grade === 'A-').length,
      B: evaluated.filter(s => s.isPassed && s.grade === 'B').length,
      C: evaluated.filter(s => s.isPassed && s.grade === 'C').length,
      D: evaluated.filter(s => s.isPassed && s.grade === 'D').length,
      F: failed
    };

    const subjectStats = availableSubjects.map(sub => {
      const subCode = (sub as SubjectItem).code || (sub as CurriculumSubjectMapping).subjectCode;
      let appeared = 0;
      let subPassed = 0;
      let highest = 0;
      let sumTotal = 0;

      summaries.forEach(sum => {
        const rep = sum.subjectReports.find(
          r =>
            r.subject.id === sub.id ||
            (subCode &&
              ((r.subject as SubjectItem).code ||
                (r.subject as CurriculumSubjectMapping).subjectCode) === subCode)
        );
        if (rep && rep.hasMarks) {
          appeared += 1;
          if (rep.evaluation.isPassed) subPassed += 1;
          if (rep.evaluation.total > highest) highest = rep.evaluation.total;
          sumTotal += rep.evaluation.total;
        }
      });

      return {
        id: sub.id,
        code: subCode || '',

        nameBn: sub.nameBn || sub.name,
        nameEn: sub.name,
        fullMarks: sub.fullMarks || 100,
        appeared,
        passed: subPassed,
        failed: Math.max(0, appeared - subPassed),
        passRate: appeared > 0 ? Number(((subPassed / appeared) * 100).toFixed(1)) : 0,
        highest,
        average: appeared > 0 ? Number((sumTotal / appeared).toFixed(1)) : 0
      };
    });

    return {
      totalStudents: cohortStudents.length,
      evaluatedCount: evaluated.length,
      absent,
      passed,
      failed,
      failedOne,
      failedMultiple,
      passRate,
      gpa5: grades['A+'],
      grades,
      subjectStats
    };
  }, [
    activeModal,
    cohortStudents,
    calculationSubjects,
    availableSubjects,
    examResults,
    selectedExamId,
    gradingRules,
    masterReligions,
    academicGroups
  ]);

  const handleAutoSave = (newEntries: ExamResultEntry[], clearedIds?: string[]) => {
    return saveExamResults(newEntries, clearedIds);
  };

  const selectedGroupLabel = useMemo(() => {
    if (selectedGroup === 'all') return undefined;
    const g = (academicGroups || []).find(
      item => item.name === selectedGroup || item.nameBn === selectedGroup || item.id === selectedGroup
    );
    return isBn ? g?.nameBn || selectedGroup : g?.name || selectedGroup;
  }, [selectedGroup, academicGroups, isBn]);

  const selectedSectionLabel = selectedSection === 'all' ? undefined : selectedSection;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden print:block print:h-auto print:overflow-visible">
      {/* Workflow Toolbar: Selection Filters + Report Output Actions */}
      <div className="ewc-card p-2.5 space-y-2 shrink-0 print:hidden">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-2 items-end">
          {/* Class */}
          <div className="lg:col-span-2">
            <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">
              {'Class'}
            </label>
            <select
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                setSelectedGroup('all');
                setSelectedSection('all');
              }}
              className="ewc-input ewc-input-sm w-full"
            >
              {(academicClasses || []).map((cls) => (
                <option key={cls.id} value={cls.nameBn || cls.name}>
                  {isBn ? cls.nameBn || cls.name : cls.name}
                </option>
              ))}
            </select>
          </div>

          {/* Group */}
          <div className="lg:col-span-2">
            <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">
              {'Group'}
            </label>
            <select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="ewc-input ewc-input-sm w-full"
            >
              <option value="all">{'All Groups'}</option>
              {(academicGroups || []).map((grp) => (
                <option key={grp.id} value={grp.name}>
                  {isBn ? grp.nameBn || grp.name : grp.name}
                </option>
              ))}
            </select>
          </div>

          {/* Section */}
          <div className="lg:col-span-2">
            <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">
              {'Section'}
            </label>
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              className="ewc-input ewc-input-sm w-full"
            >
              <option value="all">{'All Sections'}</option>
              {(academicSections || []).map((sec) => (
                <option key={sec.id} value={sec.nameBn || sec.name}>
                  {isBn ? sec.nameBn || sec.name : sec.name}
                </option>
              ))}
            </select>
          </div>

          {/* Subject */}
          <div className="col-span-2 sm:col-span-4 lg:col-span-6">
            <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">
              {'Subject'}
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              disabled={availableSubjects.length === 0}
              className="ewc-input ewc-input-sm w-full"
            >
              {availableSubjects.length === 0 ? (
                <option value="">{'No Subjects Mapped'}</option>
              ) : (
                availableSubjects.map((sub, idx) => {
                  const code =
                    (sub as SubjectItem).code || (sub as CurriculumSubjectMapping).subjectCode;
                  return (
                    <option key={sub.id} value={sub.id}>
                      {isBn ? String(idx + 1) : idx + 1}.{' '}
                      {isBn ? sub.nameBn || sub.name : sub.name} ({code})
                    </option>
                  );
                })
              )}
            </select>
          </div>
        </div>

        {/* Clean Single-Row Result Workflow Action Buttons */}
        <div className="pt-1.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-600 font-medium">
            {`Students: ${markEntryStudents.length}`}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveModal('blank_form')}
              disabled={availableSubjects.length === 0}
              className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-slate-600" />
              <span>{'Blank Sheet'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('merit')}
              disabled={cohortStudents.length === 0}
              className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-600" />
              <span>{'Merit List'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('tabulation')}
              disabled={cohortStudents.length === 0}
              className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" />
              <span>{'Tabulation'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('marksheet')}
              disabled={cohortStudents.length === 0}
              className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
            >
              <GraduationCap className="w-3.5 h-3.5 text-emerald-600" />
              <span>{'Marksheet'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('analytics')}
              disabled={cohortStudents.length === 0}
              className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
            >
              <BarChart2 className="w-3.5 h-3.5 text-rose-600" />
              <span>{'Analytics'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Data-Focused Marks Entry Workspace */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden gap-2">
        {selectedExamId && (
          <AssessmentConflictActionBar
            examId={selectedExamId}
            classId={currentClassObj?.id}
            className={selectedClass}
            studentIds={cohortStudents.map((s) => s.id)}
            subjects={calculationSubjects}
            conflicts={detectExamUnreconciledConflicts({
              examId: selectedExamId,
              subjects: calculationSubjects,
              examResults: examResults || [],
              masterSubjects: masterSubjects || [],
              classId: currentClassObj?.id,
              className: selectedClass,
              academicClasses: academicClasses || [],
              studentIds: cohortStudents.map((s) => s.id)
            })}
            isBn={isBn}
            onSelectSubject={(subId) => setSelectedSubjectId(subId)}
          />
        )}
        {!activeSubject ? (
          <div className="ewc-card flex-1 flex flex-col items-center justify-center text-center py-10 px-6 border-amber-200 text-slate-700">
            <AlertCircle className="w-6 h-6 text-amber-600 mb-2" />
            <h4 className="text-sm font-bold text-slate-900">
              {'No subjects mapped for this class'}
            </h4>
          </div>
        ) : markEntryStudents.length === 0 ? (
          <div className="ewc-card flex-1 flex flex-col items-center justify-center text-center py-10 text-slate-500">
            <Users className="w-6 h-6 mb-2 text-slate-400" />
            <p className="text-xs font-semibold text-slate-700">
              {'No students found for this filter'}
            </p>
          </div>
        ) : (
          <div className="ewc-card flex-1 min-h-0 flex flex-col overflow-hidden">
            <MarkEntryGrid
              key={`${selectedExamId}_${activeSubject.id}_${selectedClass}_${selectedSection}_${selectedGroup}`}
              examId={selectedExamId}
              examName={currentExam ? (isBn ? currentExam.nameBn || currentExam.name : currentExam.name) : selectedExamId}
              sessionName={selectedSession}
              className={selectedClass}
              classId={currentClassObj?.id}
              sectionName={selectedSectionLabel || ('All Sections')}
              sessionId={selectedSession}
              groupId={selectedGroup === 'all' ? undefined : selectedGroup}
              subject={activeSubject}
              students={markEntryStudents}
              gradingRules={gradingRules}
              existingResults={examResults}
              onAutoSave={handleAutoSave}
              isBn={isBn}
            />
          </div>
        )}
      </div>

      {/* Focused Report Workspace Modal */}
      {activeModal !== 'none' && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 overflow-hidden">
          <div className="ewc-modal w-full max-w-[96vw] h-[94vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                  {activeModal === 'blank_form' && ('Blank Marks Entry Sheet')}
                  {activeModal === 'merit' && ('Merit List')}
                  {activeModal === 'tabulation' && ('Tabulation Sheet')}
                  {activeModal === 'marksheet' && ('Marksheet Studio')}
                  {activeModal === 'analytics' && ('Result Analytics')}
                </span>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold shrink-0">
                  {selectedClass}
                  {selectedGroupLabel ? ` • ${selectedGroupLabel}` : ''}
                  {selectedSectionLabel ? ` • ${selectedSectionLabel}` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 bg-slate-50/50 dark:bg-slate-950/40">
              {activeModal === 'blank_form' && (
                <BlankMarksEntrySheet
                  institution={institution}
                  exam={currentExam}
                  className={selectedClass}
                  groupName={selectedGroupLabel}
                  sectionName={selectedSectionLabel}
                  sessionName={selectedSession}
                  activeSubject={activeSubject}
                  allSubjects={availableSubjects}
                  students={cohortStudents}
                  isBn={isBn}
                />
              )}

              {activeModal === 'merit' && (
                <MeritListView
                  institution={institution}
                  exam={currentExam}
                  className={selectedClass}
                  sectionName={selectedSectionLabel}
                  groupName={selectedGroupLabel}
                  sessionName={selectedSession}
                  subjects={calculationSubjects}
                  students={cohortStudents}
                  gradingRules={gradingRules}
                  examResults={examResults}
                  isBn={isBn}
                />
              )}

              {activeModal === 'tabulation' && (
                <TabulationSheetView
                  institution={institution}
                  exam={currentExam}
                  className={selectedClass}
                  sectionName={selectedSectionLabel}
                  groupName={selectedGroupLabel}
                  sessionName={selectedSession}
                  subjects={calculationSubjects}
                  students={cohortStudents}
                  gradingRules={gradingRules}
                  examResults={examResults}
                  isBn={isBn}
                />
              )}

              {activeModal === 'marksheet' && (
                <StudentMarksheetCard
                  institution={institution}
                  exam={currentExam}
                  className={selectedClass}
                  sectionName={selectedSectionLabel}
                  groupName={selectedGroupLabel}
                  sessionName={selectedSession}
                  subjects={calculationSubjects}
                  students={cohortStudents}
                  gradingRules={gradingRules}
                  examResults={examResults}
                  isBn={isBn}
                />
              )}

              {activeModal === 'analytics' && cohortAnalytics && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
                    <ReportLanguageToggle value={analyticsLang} onChange={setAnalyticsLang} />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!analyticsRef.current || isDownloadingPdf) return;
                        setIsDownloadingPdf(true);
                        try {
                          const safeClass = (selectedClass || 'Class').replace(/\s+/g, '_');
                          await downloadExamReportPDF(
                            analyticsRef.current,
                            `Result_Analytics_${safeClass}_${selectedSession}.pdf`,
                            { orientation: 'portrait', format: 'a4' }
                          );
                        } finally {
                          setIsDownloadingPdf(false);
                        }
                      }}
                      disabled={isDownloadingPdf}
                      className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                    >
                      {isDownloadingPdf ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileDown className="w-3.5 h-3.5" />
                      )}
                      <span>{'Download PDF'}</span>
                    </button>
                  </div>

                  <div
                    ref={analyticsRef}
                    className="ewc-card p-6 max-w-4xl mx-auto space-y-5 text-slate-900"
                  >
                    <ExamLetterhead
                      institution={institution}
                      reportTitle={'Result Analysis Report'}
                      examLine={`${'Examination:'} ${
                        analyticsIsBn ? currentExam.nameBn || currentExam.name : currentExam.name
                      } — ${analyticsIsBn ? String(selectedSession) : selectedSession}`}
                      classLine={[
                        `${'Class:'} ${selectedClass}`,
                        selectedGroupLabel ? `${'Group:'} ${selectedGroupLabel}` : '',

                        selectedSectionLabel ? `${'Section:'} ${selectedSectionLabel}` : ''

                      ]
                        .filter(Boolean)
                        .join(' • ')}
                      isBn={analyticsIsBn}
                      variant="left-logo"
                    />

                    {/* Dual Summary Boxes: brief Results Statement & GPA-'s  Results Statement */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Left: brief Results Statement */}
                      <div className="border border-slate-800 rounded-lg p-3.5 bg-white">
                        <div className="text-xs font-bold text-slate-900 border-b border-slate-300 pb-1.5 mb-2.5 text-center">
                          {'Brief Result Summary'}
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex-1 text-xs space-y-1">
                            {[
                              { label: 'Total Students, val: cohortAnalytics.totalStudents', cls: 'text-slate-900' },
                              { label: 'Appeared', val: cohortAnalytics.evaluatedCount, cls: 'text-indigo-700' },
                              { label: 'Passed All', val: cohortAnalytics.passed, cls: 'text-emerald-700' },
                              { label: 'Pass Rate (%)', val: `${cohortAnalytics.passRate}%`, cls: 'text-teal-700', raw: true },
                              { label: 'Failed 1 Subject', val: cohortAnalytics.failedOne, cls: 'text-amber-700' },
                              { label: 'Failed Multiple', val: cohortAnalytics.failedMultiple, cls: 'text-rose-700' },
                              { label: 'Absent', val: cohortAnalytics.absent, cls: 'text-slate-600' }
                            ].map(row => (
                              <div key={row.label} className="flex items-center justify-between border-b border-slate-100 pb-0.5">
                                <span className="text-slate-700">{row.label}</span>
                                <span className={`font-bold font-mono ${row.cls}`}>
                                  {row.raw
                                    ? analyticsIsBn
                                      ? String(String(row.val))
                                      : row.val
                                    : analyticsIsBn
                                    ? String(Number(row.val))
                                    : row.val}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="shrink-0 flex flex-col items-center">
                            <PieDonutChart
                              size={88}
                              slices={[
                                { id: 'pass', label: 'Pass', value: cohortAnalytics.passed, color: '#059669' },
                                { id: 'fail1', label: '1 Sub', value: cohortAnalytics.failedOne, color: '#f59e0b' },
                                { id: 'failm', label: 'Multi', value: cohortAnalytics.failedMultiple, color: '#e11d48' },
                                { id: 'abs', label: 'Absent', value: cohortAnalytics.absent, color: '#94a3b8' }
                              ]}
                            />
                            <span className="text-[10px] font-bold text-emerald-700 mt-1">
                              {analyticsIsBn
                                ? ` ${String(cohortAnalytics.passRate)}%`
                                : `Pass ${cohortAnalytics.passRate}%`}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right: GPA-'s  Results Statement */}
                      <div className="border border-slate-800 rounded-lg p-3.5 bg-white">
                        <div className="text-xs font-bold text-slate-900 border-b border-slate-300 pb-1.5 mb-2.5 text-center">
                          {'GPA-wise Result Summary'}
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex-1 text-xs space-y-1">
                            {(
                              [
                                { label: 'A+ (5.00)', val: cohortAnalytics.grades['A+'], dot: 'bg-emerald-600' },
                                { label: 'A (4.00–4.99)', val: cohortAnalytics.grades.A, dot: 'bg-sky-600' },
                                { label: 'A- (3.50–3.99)', val: cohortAnalytics.grades['A-'], dot: 'bg-indigo-600' },
                                { label: 'B (3.00–3.49)', val: cohortAnalytics.grades.B, dot: 'bg-violet-600' },
                                { label: 'C (2.00–2.99)', val: cohortAnalytics.grades.C, dot: 'bg-amber-600' },
                                { label: 'D (1.00–1.99)', val: cohortAnalytics.grades.D, dot: 'bg-slate-500' },
                                { label: 'F (Failed)', val: cohortAnalytics.grades.F, dot: 'bg-rose-600' }
                              ]
                            ).map(row => (
                              <div key={row.label} className="flex items-center justify-between border-b border-slate-100 pb-0.5">
                                <span className="inline-flex items-center gap-1.5 text-slate-700">
                                  <span className={`w-2 h-2 rounded-full ${row.dot}`} />
                                  {row.label}
                                </span>
                                <span className="font-bold font-mono text-slate-900">
                                  {analyticsIsBn ? String(row.val) : row.val}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="shrink-0 flex flex-col items-center">
                            <PieDonutChart
                              size={88}
                              slices={[
                                { id: 'A+', label: 'A+', value: cohortAnalytics.grades['A+'], color: '#059669' },
                                { id: 'A', label: 'A', value: cohortAnalytics.grades.A, color: '#0284c7' },
                                { id: 'A-', label: 'A-', value: cohortAnalytics.grades['A-'], color: '#4f46e5' },
                                { id: 'B', label: 'B', value: cohortAnalytics.grades.B, color: '#7c3aed' },
                                { id: 'C', label: 'C', value: cohortAnalytics.grades.C, color: '#d97706' },
                                { id: 'D', label: 'D', value: cohortAnalytics.grades.D, color: '#64748b' },
                                { id: 'F', label: 'F', value: cohortAnalytics.grades.F, color: '#e11d48' }
                              ]}
                            />
                            <span className="text-[10px] font-bold text-slate-700 mt-1">
                              {analyticsIsBn
                                ? `A+: ${String(cohortAnalytics.grades['A+'])}`
                                : `A+: ${cohortAnalytics.grades['A+']}`}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Subject-Wise Analysis Table */}
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 mb-2">
                        {'Subject-wise Performance Analysis'}
                      </h4>
                      <table className="w-full border-collapse border border-slate-800 text-xs text-center">
                        <thead>
                          <tr className="bg-slate-100 font-bold text-slate-900">
                            <th className="border border-slate-800 px-2 py-2 w-16">
                              {'Code'}
                            </th>
                            <th className="border border-slate-800 px-2.5 py-2 text-left">
                              {'Subject'}
                            </th>
                            <th className="border border-slate-800 px-2 py-2">
                              {'Full'}
                            </th>
                            <th className="border border-slate-800 px-2 py-2">
                              {'Appeared'}
                            </th>
                            <th className="border border-slate-800 px-2 py-2">
                              {'Passed'}
                            </th>
                            <th className="border border-slate-800 px-2 py-2">
                              {'Failed'}
                            </th>
                            <th className="border border-slate-800 px-2 py-2">
                              {'Pass %'}
                            </th>
                            <th className="border border-slate-800 px-2 py-2">
                              {'Avg'}
                            </th>
                            <th className="border border-slate-800 px-2 py-2">
                              {'Highest'}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {cohortAnalytics.subjectStats.map(sub => (
                            <tr key={sub.id} className="border-b border-slate-300">
                              <td className="border border-slate-800 px-2 py-1.5 font-mono">
                                {sub.code || '—'}
                              </td>
                              <td className="border border-slate-800 px-2.5 py-1.5 text-left font-semibold">
                                {analyticsIsBn ? sub.nameBn : sub.nameEn}
                              </td>
                              <td className="border border-slate-800 px-2 py-1.5 font-mono">
                                {analyticsIsBn ? String(sub.fullMarks) : sub.fullMarks}
                              </td>
                              <td className="border border-slate-800 px-2 py-1.5">
                                {analyticsIsBn ? String(sub.appeared) : sub.appeared}
                              </td>
                              <td className="border border-slate-800 px-2 py-1.5 text-emerald-700 font-semibold">
                                {analyticsIsBn ? String(sub.passed) : sub.passed}
                              </td>
                              <td className="border border-slate-800 px-2 py-1.5 text-rose-700">
                                {analyticsIsBn ? String(sub.failed) : sub.failed}
                              </td>
                              <td className="border border-slate-800 px-2 py-1.5 font-semibold">
                                {analyticsIsBn ? `${String(sub.passRate)}%` : `${sub.passRate}%`}
                              </td>
                              <td className="border border-slate-800 px-2 py-1.5">
                                {analyticsIsBn ? String(sub.average) : sub.average}
                              </td>
                              <td className="border border-slate-800 px-2 py-1.5 font-bold">
                                {analyticsIsBn ? String(sub.highest) : sub.highest}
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
          </div>
        </div>
      )}
    </div>
  );
};

export default InternalResultProcessing;
