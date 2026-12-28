import React, { useState, useMemo, useRef } from 'react';
import {
  FileDown,
  RefreshCw,
  BarChart3,
  Trophy,
  LayoutGrid,
  GraduationCap,
  TrendingUp,
  BarChart2,
  ClipboardList
} from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { calculateExamOverviewStatistics } from '../../../utils/examOverviewCalculations';
import {
  calculateStudentExamSummary,
  calculateClassMeritList
} from '../../../utils/examCalculations';
import {
  resolveClassCurriculumSubjects,
  resolveExamCommitteeSignatories
} from '../../../utils/examReportUtils';
import { resolveLocalizedSubjectName } from '../../../utils/localizationResolver';
import { MeritListView } from '../MeritListView';
import { TabulationSheetView } from '../TabulationSheetView';
import { StudentMarksheetCard } from '../StudentMarksheetCard';
import { ExamLetterhead } from '../reports/ExamLetterhead';
import { ExamCommitteeSignatureFooter } from '../reports/ExamCommitteeSignatureFooter';
import { PromotionReportStudio } from '../reports/PromotionReportStudio';
import { ReportLanguageToggle, useReportLanguage } from '../reports/ReportLanguageToggle';
import { ExamTerm, SubjectItem, CurriculumSubjectMapping } from '../../../types';
import {
  isClassMatch,
  isSessionMatch,
  isGroupMatch,
  isSectionMatch
} from '../../../utils/academicRelations';
import { isActiveStudent } from '../../../utils/studentStatus';
import { downloadExamReportPDF } from '../../../utils/pdfGenerator';

interface InternalExamReportsProps {
  selectedSession: string;
  selectedExamId: string;
}

type ReportViewType =
  | 'overview'
  | 'merit'
  | 'tabulation'
  | 'marksheet'
  | 'promotion'
  | 'statistics'
  | 'distribution';

export const InternalExamReports: React.FC<InternalExamReportsProps> = ({
  selectedSession,
  selectedExamId
}) => {
  const {
    language,
    institution,
    examTerms,
    academicClasses,
    academicGroups,
    academicSections,
    students,
    curriculums,
    curriculumMappings,
    masterSubjects,
    masterReligions,
    gradingRules,
    examResults,
    staff,
    subCommittees,
    examineeSelections,
    examRankingPolicy
  } = useAppStore();

  const isBn = language === 'bn';
  const [reportLang, setReportLang, rptIsBn] = useReportLanguage(isBn);
  const reportContainerRef = useRef<HTMLDivElement>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [activeReport, setActiveReport] = useState<ReportViewType>('overview');

  const sortedClasses = useMemo(() => {
    return [...(academicClasses || [])].sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
  }, [academicClasses]);

  const defaultClass = sortedClasses[0]?.nameBn || sortedClasses[0]?.name || '6 Class';
  const [reportClass, setReportClass] = useState<string>(defaultClass);
  const [reportGroup, setReportGroup] = useState<string>('all');
  const [reportSection, setReportSection] = useState<string>('all');

  const currentExam = useMemo(() => {
    return (
      (examTerms || []).find(e => e.id === selectedExamId) ||
      examTerms?.[0] ||
      ({
        id: selectedExamId,
        name: 'Annual Exam',

        nameBn: 'Annual Exam',

        year: selectedSession,
        status: 'ongoing'

      } as ExamTerm)
    );
  }, [examTerms, selectedExamId, selectedSession]);

  const stats = useMemo(() => {
    return calculateExamOverviewStatistics({
      selectedSession,
      selectedExamId: currentExam.id,
      students,
      academicClasses,
      academicGroups,
      academicSections,
      examTerms,
      curriculumMappings,
      curriculums,
      gradingRules,
      examResults,
      examineeSelections
    });
  }, [
    selectedSession,
    currentExam,
    students,
    academicClasses,
    academicGroups,
    academicSections,
    examTerms,
    curriculumMappings,
    curriculums,
    gradingRules,
    examResults,
    examineeSelections
  ]);

  const committeeSignatories = useMemo(() => {
    return resolveExamCommitteeSignatories({
      subCommittees,
      staff,
      institution,
      academicYear: selectedSession
    });
  }, [subCommittees, staff, institution, selectedSession]);

  const cohortStudents = useMemo(() => {
    const resultStudentIds = new Set<string>();
    (examResults || []).forEach(r => {
      if (r.examId === currentExam.id) {
        if (r.studentId) resultStudentIds.add(r.studentId);
        if (r.studentDbId) resultStudentIds.add(r.studentDbId);
      }
    });
    return (students || [])
      .filter(st => {
        const matchCls = isClassMatch(st, reportClass, academicClasses);
        const matchSec = reportSection === 'all' || isSectionMatch(st, reportSection, academicSections);
        const matchGrp = reportGroup === 'all' || isGroupMatch(st, reportGroup, academicGroups);
        const matchSes = isSessionMatch(st, selectedSession);
        const hasExamHistory =
          resultStudentIds.has(st.id) || (st.studentId ? resultStudentIds.has(st.studentId) : false);
        return matchCls && matchSec && matchGrp && matchSes && (isActiveStudent(st) || hasExamHistory);
      })
      .sort((a, b) => (parseInt(a.roll || '999999', 10) || 999999) - (parseInt(b.roll || '999999', 10) || 999999));
  }, [
    students,
    examResults,
    currentExam.id,
    reportClass,
    reportSection,
    reportGroup,
    selectedSession,
    academicClasses,
    academicSections,
    academicGroups
  ]);

  // Strict active-curriculum subjects (group-preserving for accurate per-student evaluation)
  const availableSubjects = useMemo<(SubjectItem | CurriculumSubjectMapping)[]>(() => {
    return resolveClassCurriculumSubjects({
      curriculumMappings,
      curriculums,
      exam: currentExam,
      targetClass: reportClass,
      targetGroup: reportGroup,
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
    reportClass,
    reportGroup,
    academicClasses,
    academicGroups
  ]);

  // Deduplicated unique subject list for Subject-wise Statistics table
  const uniqueDisplaySubjects = useMemo<(SubjectItem | CurriculumSubjectMapping)[]>(() => {
    return resolveClassCurriculumSubjects({
      curriculumMappings,
      curriculums,
      exam: currentExam,
      targetClass: reportClass,
      targetGroup: reportGroup,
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
    reportClass,
    reportGroup,
    academicClasses,
    academicGroups
  ]);

  // Real evaluated summaries for Statistics & Distribution reports (zero dummy numbers)
  const cohortRankedSummaries = useMemo(() => {
    if (activeReport !== 'statistics' && activeReport !== 'distribution') {
      return [];
    }
    const rollsMap: Record<string, number> = {};
    cohortStudents.forEach(st => {
      rollsMap[st.id] = parseInt(st.roll || '999999', 10) || 999999;
    });
    const summaries = cohortStudents.map(st =>
      calculateStudentExamSummary(
        st.id,
        availableSubjects,
        examResults,
        currentExam.id,
        gradingRules,
        st,
        masterReligions,
        academicGroups
      )
    );
    return calculateClassMeritList(summaries, rollsMap, currentExam.meritRankingPolicy || examRankingPolicy);
  }, [
    activeReport,
    cohortStudents,
    availableSubjects,
    examResults,
    currentExam.id,
    currentExam.meritRankingPolicy,
    examRankingPolicy,
    gradingRules,
    masterReligions,
    academicGroups
  ]);

  const summaryByStudentId = useMemo(() => {
    const map = new Map<string, (typeof cohortRankedSummaries)[0]>();
    cohortRankedSummaries.forEach(s => map.set(s.studentId, s));
    return map;
  }, [cohortRankedSummaries]);

  // Comprehensive institutional statistics for the active class & exam
  const detailedStatistics = useMemo(() => {
    if (activeReport !== 'statistics') return null;

    const isFemale = (g?: string) => {
      const s = String(g || '').toLowerCase();
      return s === 'female' || s === 'Student (Male)' || s === 'Female' || s === 'f';
    };

    const genderBuckets = {
      male: { enrolled: 0, appeared: 0, passed: 0, failed: 0, absent: 0, gpa5: 0 },
      female: { enrolled: 0, appeared: 0, passed: 0, failed: 0, absent: 0, gpa5: 0 },
      total: { enrolled: 0, appeared: 0, passed: 0, failed: 0, absent: 0, gpa5: 0 }
    };

    const gradeCounts: Record<'A+' | 'A' | 'A-' | 'B' | 'C' | 'D' | 'F', number> = {
      'A+': 0,
      A: 0,
      'A-': 0,
      B: 0,
      C: 0,
      D: 0,
      F: 0
    };

    let failed1 = 0;
    let failed2 = 0;
    let failed3Plus = 0;
    let highestTotal = 0;
    let sumTotalMarks = 0;

    cohortStudents.forEach(st => {
      const sum = summaryByStudentId.get(st.id);
      const bucket = isFemale(st.gender) ? genderBuckets.female : genderBuckets.male;
      bucket.enrolled += 1;
      genderBuckets.total.enrolled += 1;

      const hasMarks = Boolean(sum && (sum.hasAnyMarks ?? sum.subjectReports.some(r => r.hasMarks)) && !sum.isCompletelyAbsent);
      if (!hasMarks || !sum) {
        bucket.absent += 1;
        genderBuckets.total.absent += 1;
        return;
      }

      bucket.appeared += 1;
      genderBuckets.total.appeared += 1;
      sumTotalMarks += sum.totalObtained;
      if (sum.totalObtained > highestTotal) highestTotal = sum.totalObtained;

      if (sum.isPassed) {
        bucket.passed += 1;
        genderBuckets.total.passed += 1;
        if (sum.grade === 'A+') {
          gradeCounts['A+'] += 1;
          bucket.gpa5 += 1;
          genderBuckets.total.gpa5 += 1;
        } else if (sum.grade === 'A') gradeCounts.A += 1;
        else if (sum.grade === 'A-') gradeCounts['A-'] += 1;
        else if (sum.grade === 'B') gradeCounts.B += 1;
        else if (sum.grade === 'C') gradeCounts.C += 1;
        else if (sum.grade === 'D') gradeCounts.D += 1;
      } else {
        bucket.failed += 1;
        genderBuckets.total.failed += 1;
        gradeCounts.F += 1;
        if (sum.failedSubjectCount === 1) failed1 += 1;
        else if (sum.failedSubjectCount === 2) failed2 += 1;
        else if (sum.failedSubjectCount >= 3) failed3Plus += 1;
      }
    });

    const subjectRows = uniqueDisplaySubjects.map(sub => {
      const subCode = (sub as SubjectItem).code || (sub as CurriculumSubjectMapping).subjectCode || '';
      let appeared = 0;
      let passed = 0;
      let aPlus = 0;
      let highest = 0;
      let sumScore = 0;

      cohortRankedSummaries.forEach(sum => {
        const rep = sum.subjectReports.find(
          r =>
            r.subject.id === sub.id ||
            (subCode &&
              ((r.subject as SubjectItem).code || (r.subject as CurriculumSubjectMapping).subjectCode) === subCode)
        );
        if (rep && rep.hasMarks) {
          appeared += 1;
          if (rep.evaluation.isPassed) passed += 1;
          if (rep.evaluation.grade === 'A+') aPlus += 1;
          if (rep.evaluation.total > highest) highest = rep.evaluation.total;
          sumScore += rep.evaluation.total;
        }
      });

      return {
        id: sub.id,
        code: subCode,
        nameBn: resolveLocalizedSubjectName(sub, masterSubjects || [], true),
        nameEn: resolveLocalizedSubjectName(sub, masterSubjects || [], false),
        fullMarks: sub.fullMarks || 100,
        appeared,
        passed,
        failed: Math.max(0, appeared - passed),
        passRate: appeared > 0 ? Number(((passed / appeared) * 100).toFixed(1)) : 0,
        aPlus,
        highest,
        average: appeared > 0 ? Number((sumScore / appeared).toFixed(1)) : 0
      };
    });

    const passRate =
      genderBuckets.total.appeared > 0
        ? Number(((genderBuckets.total.passed / genderBuckets.total.appeared) * 100).toFixed(2))
        : 0;
    const avgMarks =
      genderBuckets.total.appeared > 0
        ? Number((sumTotalMarks / genderBuckets.total.appeared).toFixed(1))
        : 0;

    return {
      genderBuckets,
      gradeCounts,
      failed1,
      failed2,
      failed3Plus,
      highestTotal,
      avgMarks,
      passRate,
      subjectRows
    };
  }, [activeReport, cohortStudents, summaryByStudentId, uniqueDisplaySubjects, cohortRankedSummaries]);

  const renderNum = (val: number) => {
    if (val === 0) return <span className="text-slate-300">-</span>;
    return rptIsBn ? String(val) : val;
  };

  // Views that provide their own dedicated Studio PDF controls
  const hasOwnPdfControls =
    activeReport === 'merit' ||
    activeReport === 'tabulation' ||
    activeReport === 'marksheet' ||
    activeReport === 'promotion';

  const handleDownloadActiveReportPdf = async () => {
    if (!reportContainerRef.current || isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    try {
      const safeClass = (reportClass || 'Class').replace(/\s+/g, '_');
      const isLandscape = activeReport === 'overview';
      const fileName = `Exam_Report_${activeReport}_${safeClass}_${selectedSession}.pdf`;
      await downloadExamReportPDF(reportContainerRef.current, fileName, {
        orientation: isLandscape ? 'landscape' : 'portrait',

        format: 'a4'

      });
    } catch (err) {
      console.error('Failed to download Exam Report PDF:', err);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const reportGroupLabel = useMemo(() => {
    if (reportGroup === 'all') return undefined;
    const grp = (academicGroups || []).find(
      g => g.name === reportGroup || g.nameBn === reportGroup || g.id === reportGroup
    );
    return rptIsBn ? grp?.nameBn || reportGroup : grp?.name || reportGroup;
  }, [reportGroup, academicGroups, rptIsBn]);

  const reportSectionLabel = reportSection === 'all' ? undefined : reportSection;
  const examLine = rptIsBn
    ? `Exam: ${currentExam.nameBn || currentExam.name} — ${String(selectedSession)}`
    : `Examination: ${currentExam.name} — ${selectedSession}`;
  const classLine = [
    `${'Class:'} ${reportClass}`,
    reportGroupLabel ? `${'Group:'} ${reportGroupLabel}` : '',

    reportSectionLabel ? `${'Section:'} ${reportSectionLabel}` : ''

  ]
    .filter(Boolean)
    .join(' • ');

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden print:block print:h-auto print:overflow-visible">
      {/* Unified Two-Tier Report Switcher & Context Bar (Zero Overlap / Zero Button Shift) */}
      <div className="ewc-card p-2.5 flex flex-col gap-2 shrink-0 print:hidden">
        {/* Row 1: Report Switcher Tabs + Overview PDF Action */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {[
              { id: 'overview' as ReportViewType, labelBn: 'Summary', labelEn: 'Summary', icon: BarChart3 },
              { id: 'merit' as ReportViewType, labelBn: 'MeritList', labelEn: 'Merit List', icon: Trophy },
              { id: 'tabulation' as ReportViewType, labelBn: 'tabulation', labelEn: 'Tabulation', icon: LayoutGrid },
              { id: 'marksheet' as ReportViewType, labelBn: 'Results Statement', labelEn: 'Marksheet', icon: GraduationCap },
              { id: 'promotion' as ReportViewType, labelBn: 'Promotion', labelEn: 'Promotion', icon: TrendingUp },
              { id: 'statistics' as ReportViewType, labelBn: 'Statistics', labelEn: 'Statistics', icon: BarChart2 },
              { id: 'distribution' as ReportViewType, labelBn: 'Distribution Register', labelEn: 'Distribution', icon: ClipboardList }
            ].map(tab => {
              const Icon = tab.icon;
              const isActive = activeReport === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveReport(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-indigo-600'}`} />
                  <span>{isBn ? tab.labelBn : tab.labelEn}</span>
                </button>
              );
            })}
          </div>

          {activeReport === 'overview' && (
            <div className="flex items-center gap-2">
              <ReportLanguageToggle value={reportLang} onChange={setReportLang} />
              <button
                type="button"
                onClick={handleDownloadActiveReportPdf}
                disabled={isDownloadingPdf}
                className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer shrink-0"
              >
                {isDownloadingPdf ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileDown className="w-3.5 h-3.5" />
                )}
                <span>{'Download PDF'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Row 2: Dedicated Filter & Action Bar for Class-Specific Reports */}
        {activeReport !== 'overview' && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500">
                  {'Class:'}
                </span>
                <select
                  value={reportClass}
                  onChange={(e) => setReportClass(e.target.value)}
                  aria-label={'Class'}
                  className="ewc-input ewc-input-sm ewc-input-auto"
                >
                  {sortedClasses.map(cls => (
                    <option key={cls.id} value={cls.nameBn || cls.name}>
                      {isBn ? cls.nameBn || cls.name : cls.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500">
                  {'Group:'}
                </span>
                <select
                  value={reportGroup}
                  onChange={(e) => setReportGroup(e.target.value)}
                  aria-label={'Group'}
                  className="ewc-input ewc-input-sm ewc-input-auto"
                >
                  <option value="all">{'All Groups'}</option>
                  {(academicGroups || []).map(grp => (
                    <option key={grp.id} value={grp.name}>
                      {isBn ? grp.nameBn || grp.name : grp.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500">
                  {'Section:'}
                </span>
                <select
                  value={reportSection}
                  onChange={(e) => setReportSection(e.target.value)}
                  aria-label={'Section'}
                  className="ewc-input ewc-input-sm ewc-input-auto"
                >
                  <option value="all">{'All Sections'}</option>
                  {(academicSections || []).map(sec => (
                    <option key={sec.id} value={sec.nameBn || sec.name}>
                      {isBn ? sec.nameBn || sec.name : sec.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!hasOwnPdfControls && (
              <div className="flex items-center gap-2 shrink-0">
                <ReportLanguageToggle value={reportLang} onChange={setReportLang} />
                <button
                  type="button"
                  onClick={handleDownloadActiveReportPdf}
                  disabled={isDownloadingPdf}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer shrink-0"
                >
                  {isDownloadingPdf ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileDown className="w-3.5 h-3.5" />
                  )}
                  <span>{'Download PDF'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Active Report Workspace */}
      {activeReport === 'overview' ? (
        <div
          ref={reportContainerRef}
          className="ewc-card flex-1 min-h-0 flex flex-col overflow-hidden print:block print:h-auto print:overflow-visible print:border-none"
        >
          <div className="hidden print:block px-2 pt-1">
            <ExamLetterhead
              institution={institution}
              reportTitle={'Result Summary Report'}
              examLine={examLine}
              classLine={`${'All Classes'}`}
              isBn={isBn}
              variant="left-logo"
            />
          </div>

          <div className="flex-1 min-h-0 overflow-auto">
            <table className="ewc-table w-full text-center">
              <thead className="sticky top-0 z-10">
                <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300 text-[11px]">
                  <th rowSpan={2} className="px-2 py-1.5 border-r border-slate-300 w-px whitespace-nowrap bg-slate-100">
                    {'Class'}
                  </th>
                  <th rowSpan={2} className="px-2 py-1.5 border-r border-slate-300 w-px whitespace-nowrap bg-slate-100">
                    {'Group'}
                  </th>
                  <th colSpan={2} className="p-1.5 border-r border-slate-300 bg-sky-50 text-sky-950">{'Students'}</th>
                  <th colSpan={2} className="p-1.5 border-r border-slate-300 bg-indigo-50 text-indigo-950">{'Examinees'}</th>
                  <th colSpan={2} className="p-1.5 border-r border-slate-300 bg-emerald-50 text-emerald-950">{'Passed'}</th>
                  <th colSpan={2} className="p-1.5 border-r border-slate-300 bg-rose-50 text-rose-950">{'Failed'}</th>
                  <th colSpan={6} className="p-1.5 bg-amber-50 text-amber-950">{'GPA Breakdown'}</th>
                </tr>
                <tr className="bg-slate-50 text-[10px] font-bold text-slate-700 border-b border-slate-300">
                  <th className="p-1.5 border-r border-slate-300">{'Tot'}</th>
                  <th className="p-1.5 border-r border-slate-300 text-pink-700">{'Girl'}</th>
                  <th className="p-1.5 border-r border-slate-300">{'Tot'}</th>
                  <th className="p-1.5 border-r border-slate-300 text-pink-700">{'Girl'}</th>
                  <th className="p-1.5 border-r border-slate-300 text-emerald-700">{'Tot'}</th>
                  <th className="p-1.5 border-r border-slate-300 text-pink-700">{'Girl'}</th>
                  <th className="p-1.5 border-r border-slate-300 text-rose-700">{'Tot'}</th>
                  <th className="p-1.5 border-r border-slate-300 text-pink-700">{'Girl'}</th>
                  <th className="p-1 border-r border-slate-300 bg-amber-50">A+</th>
                  <th className="p-1 border-r border-slate-300 bg-amber-50">A</th>
                  <th className="p-1 border-r border-slate-300 bg-amber-50">A-</th>
                  <th className="p-1 border-r border-slate-300 bg-amber-50">B</th>
                  <th className="p-1 border-r border-slate-300 bg-amber-50">C</th>
                  <th className="p-1 bg-amber-50">D</th>
                </tr>
              </thead>
              <tbody>
                {stats.classes.map(cls => {
                  const totalRows = cls.hasMultipleGroups ? cls.groupRows.length + 1 : cls.groupRows.length;
                  return (
                    <React.Fragment key={`rep_cls_${cls.classId}`}>
                      {cls.groupRows.map((grpRow, gIdx) => (
                        <tr key={`rep_grp_${cls.classId}_${grpRow.groupName}`} className="hover:bg-slate-50 border-b border-slate-200">
                          {gIdx === 0 && (
                            <td rowSpan={totalRows} className="px-2.5 py-1.5 border-r border-slate-300 font-bold text-slate-900 bg-slate-50/50 align-middle whitespace-nowrap">
                              {isBn ? cls.classNameBn : cls.className}
                            </td>
                          )}
                          <td className="px-2.5 py-1.5 border-r border-slate-300 font-medium text-slate-700 text-left whitespace-nowrap">
                            {isBn ? grpRow.groupNameBn : grpRow.groupName}
                          </td>
                          <td className="p-1.5 border-r border-slate-200 font-semibold">{renderNum(grpRow.totalStudents)}</td>
                          <td className="p-1.5 border-r border-slate-300 text-pink-700">{renderNum(grpRow.femaleStudents)}</td>
                          <td className="p-1.5 border-r border-slate-200 font-semibold">{renderNum(grpRow.totalExaminees)}</td>
                          <td className="p-1.5 border-r border-slate-300 text-pink-700">{renderNum(grpRow.femaleExaminees)}</td>
                          <td className="p-1.5 border-r border-slate-200 font-bold text-emerald-700">{renderNum(grpRow.totalPassed)}</td>
                          <td className="p-1.5 border-r border-slate-300 text-pink-700 font-semibold">{renderNum(grpRow.femalePassed)}</td>
                          <td className="p-1.5 border-r border-slate-200 text-rose-700">{renderNum(grpRow.totalFailed)}</td>
                          <td className="p-1.5 border-r border-slate-300 text-pink-700">{renderNum(grpRow.femaleFailed)}</td>
                          <td className="p-1.5 border-r border-slate-200 font-bold text-amber-700">{renderNum(grpRow.gpa5_00)}</td>
                          <td className="p-1.5 border-r border-slate-200">{renderNum(grpRow.gpa4_00_4_99)}</td>
                          <td className="p-1.5 border-r border-slate-200">{renderNum(grpRow.gpa3_50_3_99)}</td>
                          <td className="p-1.5 border-r border-slate-200">{renderNum(grpRow.gpa3_00_3_49)}</td>
                          <td className="p-1.5 border-r border-slate-200">{renderNum(grpRow.gpa2_00_2_99)}</td>
                          <td className="p-1.5">{renderNum(grpRow.gpa1_00_1_99)}</td>
                        </tr>
                      ))}

                      {cls.hasMultipleGroups && cls.subtotalRow && (
                        <tr className="bg-slate-100/70 font-bold text-slate-800 border-b-2 border-slate-300">
                          <td className="px-2.5 py-1.5 border-r border-slate-300 text-left text-indigo-900 whitespace-nowrap">
                            {isBn ? cls.subtotalRow.groupNameBn : cls.subtotalRow.groupName}
                          </td>
                          <td className="p-1.5 border-r border-slate-200">{renderNum(cls.subtotalRow.totalStudents)}</td>
                          <td className="p-1.5 border-r border-slate-300 text-pink-700">{renderNum(cls.subtotalRow.femaleStudents)}</td>
                          <td className="p-1.5 border-r border-slate-200">{renderNum(cls.subtotalRow.totalExaminees)}</td>
                          <td className="p-1.5 border-r border-slate-300 text-pink-700">{renderNum(cls.subtotalRow.femaleExaminees)}</td>
                          <td className="p-1.5 border-r border-slate-200 text-emerald-800">{renderNum(cls.subtotalRow.totalPassed)}</td>
                          <td className="p-1.5 border-r border-slate-300 text-pink-700">{renderNum(cls.subtotalRow.femalePassed)}</td>
                          <td className="p-1.5 border-r border-slate-200 text-rose-800">{renderNum(cls.subtotalRow.totalFailed)}</td>
                          <td className="p-1.5 border-r border-slate-300 text-pink-700">{renderNum(cls.subtotalRow.femaleFailed)}</td>
                          <td className="p-1.5 border-r border-slate-200 text-amber-800">{renderNum(cls.subtotalRow.gpa5_00)}</td>
                          <td className="p-1.5 border-r border-slate-200">{renderNum(cls.subtotalRow.gpa4_00_4_99)}</td>
                          <td className="p-1.5 border-r border-slate-200">{renderNum(cls.subtotalRow.gpa3_50_3_99)}</td>
                          <td className="p-1.5 border-r border-slate-200">{renderNum(cls.subtotalRow.gpa3_00_3_49)}</td>
                          <td className="p-1.5 border-r border-slate-200">{renderNum(cls.subtotalRow.gpa2_00_2_99)}</td>
                          <td className="p-1.5">{renderNum(cls.subtotalRow.gpa1_00_1_99)}</td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
              <tfoot className="sticky bottom-0 z-10">
                <tr className="bg-slate-900 text-white font-bold text-xs print:bg-slate-200 print:text-slate-900">
                  <td colSpan={2} className="p-2 border-r border-slate-700 text-center">
                    {isBn ? stats.grandTotal.groupNameBn : stats.grandTotal.groupName}
                  </td>
                  <td className="p-2 border-r border-slate-800 text-sky-300 print:text-slate-900">{renderNum(stats.grandTotal.totalStudents)}</td>
                  <td className="p-2 border-r border-slate-800 text-pink-300 print:text-slate-900">{renderNum(stats.grandTotal.femaleStudents)}</td>
                  <td className="p-2 border-r border-slate-800 text-indigo-300 print:text-slate-900">{renderNum(stats.grandTotal.totalExaminees)}</td>
                  <td className="p-2 border-r border-slate-800 text-pink-300 print:text-slate-900">{renderNum(stats.grandTotal.femaleExaminees)}</td>
                  <td className="p-2 border-r border-slate-800 text-emerald-400 print:text-emerald-800">{renderNum(stats.grandTotal.totalPassed)}</td>
                  <td className="p-2 border-r border-slate-800 text-pink-300 print:text-slate-900">{renderNum(stats.grandTotal.femalePassed)}</td>
                  <td className="p-2 border-r border-slate-800 text-rose-400 print:text-rose-800">{renderNum(stats.grandTotal.totalFailed)}</td>
                  <td className="p-2 border-r border-slate-800 text-pink-300 print:text-slate-900">{renderNum(stats.grandTotal.femaleFailed)}</td>
                  <td className="p-2 border-r border-slate-800 text-amber-300 print:text-amber-800">{renderNum(stats.grandTotal.gpa5_00)}</td>
                  <td className="p-2 border-r border-slate-800 text-amber-200 print:text-slate-900">{renderNum(stats.grandTotal.gpa4_00_4_99)}</td>
                  <td className="p-2 border-r border-slate-800 text-amber-200 print:text-slate-900">{renderNum(stats.grandTotal.gpa3_50_3_99)}</td>
                  <td className="p-2 border-r border-slate-800 text-amber-200 print:text-slate-900">{renderNum(stats.grandTotal.gpa3_00_3_49)}</td>
                  <td className="p-2 border-r border-slate-800 text-amber-200 print:text-slate-900">{renderNum(stats.grandTotal.gpa2_00_2_99)}</td>
                  <td className="p-2 text-amber-200 print:text-slate-900">{renderNum(stats.grandTotal.gpa1_00_1_99)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="hidden print:block px-2 pb-2">
            <ExamCommitteeSignatureFooter
              signatories={committeeSignatories}
              showAutoSignature={false}
              isBn={isBn}
              compact
            />
          </div>
        </div>
      ) : (
        <div
          ref={reportContainerRef}
          className="ewc-card flex-1 min-h-0 overflow-auto p-3 sm:p-4 print:p-0 print:border-none print:overflow-visible"
        >
          {activeReport === 'merit' && (
            <MeritListView
              institution={institution}
              exam={currentExam}
              className={reportClass}
              sectionName={reportSectionLabel}
              groupName={reportGroupLabel}
              sessionName={selectedSession}
              subjects={availableSubjects}
              students={cohortStudents}
              gradingRules={gradingRules}
              examResults={examResults}
              isBn={isBn}
            />
          )}

          {activeReport === 'tabulation' && (
            <TabulationSheetView
              institution={institution}
              exam={currentExam}
              className={reportClass}
              sectionName={reportSectionLabel}
              groupName={reportGroupLabel}
              sessionName={selectedSession}
              subjects={availableSubjects}
              students={cohortStudents}
              gradingRules={gradingRules}
              examResults={examResults}
              isBn={isBn}
            />
          )}

          {activeReport === 'marksheet' && (
            <StudentMarksheetCard
              institution={institution}
              exam={currentExam}
              className={reportClass}
              sectionName={reportSectionLabel}
              groupName={reportGroupLabel}
              sessionName={selectedSession}
              subjects={availableSubjects}
              students={cohortStudents}
              gradingRules={gradingRules}
              examResults={examResults}
              isBn={isBn}
            />
          )}

          {activeReport === 'promotion' && (
            <PromotionReportStudio
              institution={institution}
              sessionName={selectedSession}
              className={reportClass}
              groupName={reportGroupLabel}
              sectionName={reportSectionLabel}
              examTerms={examTerms}
              subjects={availableSubjects}
              students={cohortStudents}
              gradingRules={gradingRules}
              examResults={examResults}
              masterSubjects={masterSubjects || []}
              masterReligions={masterReligions || []}
              academicGroups={academicGroups || []}
              academicClasses={academicClasses || []}
              staff={staff}
              subCommittees={subCommittees}
              isBn={isBn}
            />
          )}

          {activeReport === 'statistics' && detailedStatistics && (
            <div className="max-w-4xl mx-auto space-y-5 text-slate-900">
              <ExamLetterhead
                institution={institution}
                reportTitle={'Examination Statistical Report'}
                examLine={examLine}
                classLine={classLine}
                isBn={rptIsBn}
                variant="left-logo"
              />

              {/* 1. Key Performance Indicators */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
                {[
                  {
                    label: 'Enrolled',

                    val: detailedStatistics.genderBuckets.total.enrolled,
                    cls: 'bg-slate-50 border-slate-300 text-slate-900'

                  },
                  {
                    label: 'Appeared',

                    val: detailedStatistics.genderBuckets.total.appeared,
                    cls: 'bg-indigo-50/50 border-indigo-200 text-indigo-800'

                  },
                  {
                    label: 'Pass Rate',

                    val: `${detailedStatistics.passRate}%`,
                    raw: true,
                    cls: 'bg-emerald-50/60 border-emerald-200 text-emerald-800'

                  },
                  {
                    label: 'GPA 5.00 (A+)',

                    val: detailedStatistics.gradeCounts['A+'],
                    cls: 'bg-amber-50/60 border-amber-200 text-amber-800'

                  },
                  {
                    label: 'Highest / Avg',

                    val: `${detailedStatistics.highestTotal} / ${detailedStatistics.avgMarks}`,
                    raw: true,
                    cls: 'bg-sky-50/60 border-sky-200 text-sky-900'

                  }
                ].map((kpi) => (
                  <div key={kpi.label} className={`p-2.5 rounded-lg border ${kpi.cls}`}>
                    <div className="text-[10.5px] font-bold opacity-80">{kpi.label}</div>
                    <div className="text-base font-extrabold font-mono mt-0.5">
                      {kpi.raw
                        ? rptIsBn
                          ? String(String(kpi.val))
                          : kpi.val
                        : rptIsBn
                        ? String(Number(kpi.val))
                        : kpi.val}
                    </div>
                  </div>
                ))}
              </div>

              {/* 2. Gender-Wise Participation & Pass Summary Table */}
              <div>
                <h4 className="text-xs font-bold text-slate-800 mb-1.5">
                  {'1. Gender-wise Participation & Pass Summary'}
                </h4>
                <table className="w-full text-xs text-center border-collapse border border-slate-800 tabular-nums">
                  <thead>
                    <tr className="bg-slate-100 font-bold text-slate-900">
                      <th className="border border-slate-800 p-2 text-left pl-3">{'Category'}</th>
                      <th className="border border-slate-800 p-2">{'Enrolled'}</th>
                      <th className="border border-slate-800 p-2">{'Appeared'}</th>
                      <th className="border border-slate-800 p-2">{'Absent'}</th>
                      <th className="border border-slate-800 p-2">{'Passed'}</th>
                      <th className="border border-slate-800 p-2">{'Failed'}</th>
                      <th className="border border-slate-800 p-2">{'Pass Rate'}</th>
                      <th className="border border-slate-800 p-2">{'GPA 5.00'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(
                      [
                        { key: 'male', label: 'Male', data: detailedStatistics.genderBuckets.male, bold: false },
                        { key: 'female', label: 'Female', data: detailedStatistics.genderBuckets.female, bold: false },
                        { key: 'total', label: 'Total', data: detailedStatistics.genderBuckets.total, bold: true }
                      ]
                    ).map((row) => {
                      const rate = row.data.appeared > 0 ? ((row.data.passed / row.data.appeared) * 100).toFixed(2) : '0.00';
                      const fmt = (v: number) => (rptIsBn ? String(v) : v);
                      return (
                        <tr key={row.key} className={row.bold ? 'bg-slate-100/80 font-bold' : ''}>
                          <td className="border border-slate-800 p-1.5 text-left pl-3 font-semibold">{row.label}</td>
                          <td className="border border-slate-800 p-1.5">{fmt(row.data.enrolled)}</td>
                          <td className="border border-slate-800 p-1.5">{fmt(row.data.appeared)}</td>
                          <td className="border border-slate-800 p-1.5 text-slate-600">{fmt(row.data.absent)}</td>
                          <td className="border border-slate-800 p-1.5 text-emerald-700 font-semibold">{fmt(row.data.passed)}</td>
                          <td className="border border-slate-800 p-1.5 text-rose-700">{fmt(row.data.failed)}</td>
                          <td className="border border-slate-800 p-1.5 font-semibold">
                            {rptIsBn ? `${String(rate)}%` : `${rate}%`}
                          </td>
                          <td className="border border-slate-800 p-1.5 text-amber-800 font-bold">{fmt(row.data.gpa5)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* 3. GPA/Grade Distribution & Failure Depth Side-by-Side */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-7">
                  <h4 className="text-xs font-bold text-slate-800 mb-1.5">
                    {'2. Grade / GPA Distribution'}
                  </h4>
                  <table className="w-full text-xs text-center border-collapse border border-slate-800 tabular-nums">
                    <thead>
                      <tr className="bg-slate-100 font-bold">
                        <th className="border border-slate-800 p-1.5">{'Grade'}</th>
                        <th className="border border-slate-800 p-1.5">{'GPA Range'}</th>
                        <th className="border border-slate-800 p-1.5">{'Count'}</th>
                        <th className="border border-slate-800 p-1.5">{'Share (%)'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(
                        [
                          { g: 'A+' as const, range: '5.00' },
                          { g: 'A' as const, range: '4.00 – 4.99' },
                          { g: 'A-' as const, range: '3.50 – 3.99' },
                          { g: 'B' as const, range: '3.00 – 3.49' },
                          { g: 'C' as const, range: '2.00 – 2.99' },
                          { g: 'D' as const, range: '1.00 – 1.99' },
                          { g: 'F' as const, range: '0.00' }
                        ]
                      ).map((item) => {
                        const cnt = detailedStatistics.gradeCounts[item.g];
                        const share =
                          detailedStatistics.genderBuckets.total.appeared > 0
                            ? ((cnt / detailedStatistics.genderBuckets.total.appeared) * 100).toFixed(1)
                            : '0.0';
                        return (
                          <tr key={item.g}>
                            <td className={`border border-slate-800 p-1 font-bold ${item.g === 'F' ? 'text-rose-700' : 'text-slate-900'}`}>
                              {item.g}
                            </td>
                            <td className="border border-slate-800 p-1 font-mono">{item.range}</td>
                            <td className="border border-slate-800 p-1 font-bold">
                              {rptIsBn ? String(cnt) : cnt}
                            </td>
                            <td className="border border-slate-800 p-1">
                              {rptIsBn ? `${String(share)}%` : `${share}%`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="md:col-span-5">
                  <h4 className="text-xs font-bold text-slate-800 mb-1.5">
                    {'3. Failure Depth Analysis'}
                  </h4>
                  <table className="w-full text-xs text-center border-collapse border border-slate-800 tabular-nums">
                    <thead>
                      <tr className="bg-slate-100 font-bold">
                        <th className="border border-slate-800 p-1.5 text-left pl-2.5">{'Category'}</th>
                        <th className="border border-slate-800 p-1.5 w-20">{'Count'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-slate-800 p-1.5 text-left pl-2.5">
                          {'Failed in 1 Subject'}
                        </td>
                        <td className="border border-slate-800 p-1.5 font-bold text-amber-700">
                          {rptIsBn ? String(detailedStatistics.failed1) : detailedStatistics.failed1}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-slate-800 p-1.5 text-left pl-2.5">
                          {'Failed in 2 Subjects'}
                        </td>
                        <td className="border border-slate-800 p-1.5 font-bold text-rose-600">
                          {rptIsBn ? String(detailedStatistics.failed2) : detailedStatistics.failed2}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-slate-800 p-1.5 text-left pl-2.5">
                          {'Failed in 3+ Subjects'}
                        </td>
                        <td className="border border-slate-800 p-1.5 font-bold text-rose-800">
                          {rptIsBn ? String(detailedStatistics.failed3Plus) : detailedStatistics.failed3Plus}
                        </td>
                      </tr>
                      <tr className="bg-slate-50 font-bold">
                        <td className="border border-slate-800 p-1.5 text-left pl-2.5">
                          {'Total Failed'}
                        </td>
                        <td className="border border-slate-800 p-1.5 text-rose-700">
                          {rptIsBn
                            ? String(detailedStatistics.genderBuckets.total.failed)
                            : detailedStatistics.genderBuckets.total.failed}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 4. Subject-Wise Statistical Breakdown */}
              <div>
                <h4 className="text-xs font-bold text-slate-800 mb-1.5">
                  {'4. Subject-wise Detailed Statistics'}
                </h4>
                <table className="w-full text-xs text-center border-collapse border border-slate-800 tabular-nums">
                  <thead>
                    <tr className="bg-slate-100 font-bold text-slate-900">
                      <th className="border border-slate-800 p-1.5 w-14">{'Code'}</th>
                      <th className="border border-slate-800 p-1.5 text-left pl-2.5">{'Subject'}</th>
                      <th className="border border-slate-800 p-1.5">{'Full'}</th>
                      <th className="border border-slate-800 p-1.5">{'Appeared'}</th>
                      <th className="border border-slate-800 p-1.5">{'Passed'}</th>
                      <th className="border border-slate-800 p-1.5">{'Failed'}</th>
                      <th className="border border-slate-800 p-1.5">{'Pass %'}</th>
                      <th className="border border-slate-800 p-1.5">A+</th>
                      <th className="border border-slate-800 p-1.5">{'Avg'}</th>
                      <th className="border border-slate-800 p-1.5">{'Highest'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailedStatistics.subjectRows.map((sub) => (
                      <tr key={sub.id} className="border-b border-slate-300">
                        <td className="border border-slate-800 p-1.5 font-mono">{sub.code || '—'}</td>
                        <td className="border border-slate-800 p-1.5 text-left pl-2.5 font-semibold">
                          {rptIsBn ? sub.nameBn : sub.nameEn}
                        </td>
                        <td className="border border-slate-800 p-1.5 font-mono">
                          {rptIsBn ? String(sub.fullMarks) : sub.fullMarks}
                        </td>
                        <td className="border border-slate-800 p-1.5">
                          {rptIsBn ? String(sub.appeared) : sub.appeared}
                        </td>
                        <td className="border border-slate-800 p-1.5 text-emerald-700 font-semibold">
                          {rptIsBn ? String(sub.passed) : sub.passed}
                        </td>
                        <td className="border border-slate-800 p-1.5 text-rose-700">
                          {rptIsBn ? String(sub.failed) : sub.failed}
                        </td>
                        <td className="border border-slate-800 p-1.5 font-semibold">
                          {rptIsBn ? `${String(sub.passRate)}%` : `${sub.passRate}%`}
                        </td>
                        <td className="border border-slate-800 p-1.5 font-bold text-amber-800">
                          {rptIsBn ? String(sub.aPlus) : sub.aPlus}
                        </td>
                        <td className="border border-slate-800 p-1.5">
                          {rptIsBn ? String(sub.average) : sub.average}
                        </td>
                        <td className="border border-slate-800 p-1.5 font-bold">
                          {rptIsBn ? String(sub.highest) : sub.highest}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ExamCommitteeSignatureFooter
                signatories={committeeSignatories}
                showAutoSignature={false}
                isBn={rptIsBn}
                compact
              />
            </div>
          )}

          {activeReport === 'distribution' && (
            <div className="max-w-4xl mx-auto space-y-4">
              <ExamLetterhead
                institution={institution}
                reportTitle={'Marksheet Distribution Register'}
                examLine={examLine}
                classLine={classLine}
                isBn={rptIsBn}
                variant="left-logo"
              />

              <table className="w-full text-xs text-center border-collapse border border-slate-800">
                <thead>
                  <tr className="bg-slate-100 font-bold text-slate-900">
                    <th className="border border-slate-800 p-2 w-14">{'Roll'}</th>
                    <th className="border border-slate-800 p-2 text-left pl-3">{'Student Name'}</th>
                    <th className="border border-slate-800 p-2 text-left pl-3">{rptIsBn ? 'Father Name' : "Father name"}</th>
                    <th className="border border-slate-800 p-2 w-16">{'GPA'}</th>
                    <th className="border border-slate-800 p-2 w-24">{'Date'}</th>
                    <th className="border border-slate-800 p-2 w-32">{'Receiver'}</th>
                    <th className="border border-slate-800 p-2 w-28">{'Signature'}</th>
                  </tr>
                </thead>
                <tbody>
                  {cohortStudents.map(st => {
                    const sum = summaryByStudentId.get(st.id);
                    const hasMarks = sum?.subjectReports.some(r => r.hasMarks);
                    return (
                      <tr key={st.id} className="h-9 border-b border-slate-300">
                        <td className="border border-slate-800 p-1.5 font-mono font-bold">
                          {rptIsBn ? String(st.roll || '—') : st.roll || '—'}
                        </td>
                        <td className="border border-slate-800 p-1.5 text-left pl-3 font-semibold">
                          {rptIsBn ? st.nameBn || st.name : st.name}
                        </td>
                        <td className="border border-slate-800 p-1.5 text-left pl-3 text-slate-700">
                          {rptIsBn ? st.fatherNameBn || st.fatherName || '—' : st.fatherName || '—'}
                        </td>
                        <td className="border border-slate-800 p-1.5 font-mono font-bold">
                          {hasMarks && sum ? (rptIsBn ? String(sum.gpa.toFixed(2)) : sum.gpa.toFixed(2)) : '—'}
                        </td>
                        <td className="border border-slate-800 p-1.5" />
                        <td className="border border-slate-800 p-1.5" />
                        <td className="border border-slate-800 p-1.5" />
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <ExamCommitteeSignatureFooter
                signatories={committeeSignatories}
                showAutoSignature={false}
                isBn={rptIsBn}
                compact
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default InternalExamReports;
