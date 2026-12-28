import React, { useMemo, useRef, useState } from 'react';
import {
  FileDown,
  RefreshCw,
  CheckCircle2,
  Award,
  Users,
  GraduationCap,
  ClipboardCheck,
  BarChart3,
  PieChart as PieChartIcon
} from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { calculateExamOverviewStatistics } from '../../../utils/examOverviewCalculations';
import {
  computeExamProgressMetrics,
  resolveExamCommitteeSignatories
} from '../../../utils/examReportUtils';
import { downloadExamReportPDF } from '../../../utils/pdfGenerator';
import { ExamLetterhead } from '../reports/ExamLetterhead';
import { ExamCommitteeSignatureFooter } from '../reports/ExamCommitteeSignatureFooter';

interface InternalExamOverviewProps {
  selectedSession: string;
  setSelectedSession: (ses: string) => void;
  selectedExamId: string;
  setSelectedExamId: (examId: string) => void;
}

export const InternalExamOverview: React.FC<InternalExamOverviewProps> = ({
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
    gradingRules,
    examResults,
    staff,
    subCommittees,
    examineeSelections
  } = useAppStore();

  const isBn = language === 'bn';
  const overviewPrintRef = useRef<HTMLDivElement>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const sessionExams = useMemo(() => {
    const list = (examTerms || []).filter(e => !e.year || e.year === selectedSession);
    return list.length > 0 ? list : examTerms || [];
  }, [examTerms, selectedSession]);

  const currentExam = useMemo(() => {
    return sessionExams.find(e => e.id === selectedExamId) || sessionExams[0];
  }, [sessionExams, selectedExamId]);

  const stats = useMemo(() => {
    return calculateExamOverviewStatistics({
      selectedSession,
      selectedExamId: currentExam?.id || selectedExamId,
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
    selectedExamId,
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

  const dashboardMetrics = useMemo(() => {
    return computeExamProgressMetrics({
      selectedSession,
      selectedExamId: currentExam?.id || selectedExamId,
      exam: currentExam,
      students,
      academicClasses,
      academicGroups,
      academicSections,
      curriculumMappings,
      curriculums,
      examResults,
      examineeSelections,
      stats
    });
  }, [
    selectedSession,
    currentExam,
    selectedExamId,
    students,
    academicClasses,
    academicGroups,
    academicSections,
    curriculumMappings,
    curriculums,
    examResults,
    examineeSelections,
    stats
  ]);

  const committeeSignatories = useMemo(() => {
    return resolveExamCommitteeSignatories({
      subCommittees,
      staff,
      institution,
      academicYear: selectedSession
    });
  }, [subCommittees, staff, institution, selectedSession]);

  const handleDownloadOverview = async () => {
    if (!overviewPrintRef.current || isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    try {
      const examTitle = (currentExam?.name || 'Exam').replace(/\s+/g, '_');
      const fileName = `Exam_Overview_${examTitle}_${selectedSession}.pdf`;
      await downloadExamReportPDF(overviewPrintRef.current, fileName, {
        orientation: 'landscape',

        format: 'a4'

      });
    } catch (err) {
      console.error('Failed to download Exam Overview PDF:', err);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const renderNum = (val: number) => {
    if (val === 0) return <span className="text-slate-300 print:text-slate-400">-</span>;
    return isBn ? String(val) : val;
  };

  // Compute SVG Donut Chart arcs from real grade distribution
  const donutSegments = useMemo(() => {
    const total = dashboardMetrics.gradeDistribution.reduce((s, g) => s + g.count, 0);
    const radius = 38;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    return {
      total,
      circumference,
      segments: dashboardMetrics.gradeDistribution
        .filter(g => g.count > 0)
        .map(g => {
          const pct = total > 0 ? g.count / total : 0;
          const length = pct * circumference;
          const seg = { ...g, length, offset, pct: Math.round(pct * 100) };
          offset += length;
          return seg;
        })
    };
  }, [dashboardMetrics.gradeDistribution]);

  const maxClassCount = useMemo(() => {
    return Math.max(
      1,
      ...dashboardMetrics.classProgress.map(c => Math.max(c.enrolled, c.examinees))
    );
  }, [dashboardMetrics.classProgress]);

  const readinessLabel =
    dashboardMetrics.resultReadinessStatus === 'ready'

      ? 'Ready'
      : dashboardMetrics.resultReadinessStatus === 'in_progress'
      ? 'In Progress'
      : 'Not Started';

  const readinessColor =
    dashboardMetrics.resultReadinessStatus === 'ready'

      ? 'text-emerald-700'
      : dashboardMetrics.resultReadinessStatus === 'in_progress'
      ? 'text-amber-700'
      : 'text-slate-500';

  const examNameDisplay = isBn
    ? currentExam?.nameBn || currentExam?.name || 'Exam'
    : currentExam?.name || 'Examination';

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden print:block print:h-auto print:overflow-visible">
      {/* 1. Compact KPI & Progress Bar */}
      <div className="ewc-card shrink-0 px-3 py-2 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2 flex-1 min-w-[260px]">
          <div className="bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/80 flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-medium text-slate-500 truncate">
                {'Students'}
              </div>
              <div className="text-xs font-bold text-slate-900">
                {isBn ? String(stats.totalEnrolled) : stats.totalEnrolled}
              </div>
            </div>
          </div>

          <div className="bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/80 flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-indigo-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-medium text-slate-500 truncate">
                {'Examinees'}
              </div>
              <div className="text-xs font-bold text-slate-900">
                {isBn ? String(stats.totalExaminees) : stats.totalExaminees}
              </div>
            </div>
          </div>

          <div className="bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/80 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-medium text-slate-500 truncate">
                {'Passed'}
              </div>
              <div className="text-xs font-bold text-emerald-700 truncate">
                {isBn ? String(stats.totalPassed) : stats.totalPassed} (
                {isBn ? String(stats.overallPassRate) : stats.overallPassRate}%)
              </div>
            </div>
          </div>

          <div className="bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/80 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-medium text-slate-500 truncate">
                {'GPA 5.00'}
              </div>
              <div className="text-xs font-bold text-amber-700">
                {isBn ? String(stats.grandTotal.gpa5_00) : stats.grandTotal.gpa5_00}
              </div>
            </div>
          </div>

          <div className="bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/80 flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-indigo-600 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-medium text-slate-500 truncate">
                {'Marks Entry'}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-900">
                  {`${dashboardMetrics.overallMarksCompletionPercent}%`}
                </span>
                <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full transition-all"
                    style={{ width: `${dashboardMetrics.overallMarksCompletionPercent}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/80 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-slate-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-medium text-slate-500 truncate">
                {'Readiness'}
              </div>
              <div className={`text-xs font-bold truncate ${readinessColor}`}>
                {readinessLabel} (
                {`${dashboardMetrics.classesReadyCount}/${dashboardMetrics.totalActiveClasses}`}
                )
              </div>
            </div>
          </div>
        </div>

        <button
          onClick={handleDownloadOverview}
          disabled={isDownloadingPdf}
          type="button"
          className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer shrink-0"
        >
          {isDownloadingPdf ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>{'Generating...'}</span>
            </>
          ) : (
            <>
              <FileDown className="w-3.5 h-3.5" />
              <span>{'Download PDF'}</span>
            </>
          )}
        </button>
      </div>

      {/* 2. Scrollable Dashboard Body (Charts + Master Statistical Table) */}
      <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto pr-0.5 print:overflow-visible print:block">
        {/* Executive Visual Analytics Row (Bar Chart + Donut Chart) */}
        <div className="shrink-0 grid grid-cols-1 lg:grid-cols-12 gap-2 print:hidden">
          {/* Bar Chart: Class-wise Examinees, Passed & Marks Entry Progress */}
          <div className="ewc-card lg:col-span-7 p-3 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
                <span>
                  {'Class-wise Examinees, Passed & Marks Progress'}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[10px] font-medium text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-xs bg-indigo-500 inline-block" />
                  {'Examinees'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-xs bg-emerald-500 inline-block" />
                  {'Passed'}
                </span>
              </div>
            </div>

            {dashboardMetrics.classProgress.length === 0 ? (
              <div className="h-28 flex items-center justify-center text-xs text-slate-400">
                {'No class data available'}
              </div>
            ) : (
              <div className="grid grid-flow-col auto-cols-fr gap-2 items-end h-28 pt-3 px-1">
                {dashboardMetrics.classProgress.map(cls => {
                  const examH = Math.max(4, Math.round((cls.examinees / maxClassCount) * 76));
                  const passH = Math.max(
                    cls.passed > 0 ? 4 : 0,
                    Math.round((cls.passed / maxClassCount) * 76)
                  );
                  const shortLabel = (isBn ? cls.classNameBn : cls.className).replace(' Class', '');
                  return (
                    <div
                      key={cls.classId}
                      className="flex flex-col items-center gap-1 min-w-0"
                      title={`${isBn ? cls.classNameBn : cls.className} — ${
                        'Examinees'
                      }: ${cls.examinees}, ${'Passed'}: ${cls.passed}, ${
                        'Marks'
                      }: ${cls.marksCompletionPercent}%`}
                    >
                      <div className="w-full flex items-end justify-center gap-1 h-[78px]">
                        <div
                          className="w-3 sm:w-4 bg-indigo-500/85 rounded-t transition-all"
                          style={{ height: `${examH}px` }}
                        />
                        <div
                          className="w-3 sm:w-4 bg-emerald-500 rounded-t transition-all"
                          style={{ height: `${passH}px` }}
                        />
                      </div>
                      <div className="text-[10px] font-semibold text-slate-700 truncate max-w-full">
                        {shortLabel}
                      </div>
                      <div className="text-[9px] font-mono text-slate-500">
                        {`${cls.marksCompletionPercent}%`}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Donut Chart: GPA Grade Distribution */}
          <div className="ewc-card lg:col-span-5 p-3 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <PieChartIcon className="w-3.5 h-3.5 text-emerald-600" />
                <span>{'Grade Distribution'}</span>
              </div>
              <span className="text-[10px] font-semibold text-slate-500">
                {`Evaluated: ${donutSegments.total}`}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <div className="relative w-24 h-24 shrink-0">
                <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke="#f1f5f9"
                    strokeWidth="12"
                  />
                  {donutSegments.segments.map(seg => (
                    <circle
                      key={seg.grade}
                      cx="50"
                      cy="50"
                      r="38"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="12"
                      strokeDasharray={`${seg.length} ${donutSegments.circumference}`}
                      strokeDashoffset={-seg.offset}
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-xs font-bold text-slate-900 leading-none">
                    {`${stats.overallPassRate}%`}
                  </span>
                  <span className="text-[9px] text-slate-500 mt-0.5">
                    {'Pass'}
                  </span>
                </div>
              </div>

              <div className="flex-1 grid grid-cols-2 gap-x-2 gap-y-1 text-[10px]">
                {dashboardMetrics.gradeDistribution.map(item => (
                  <div key={item.grade} className="flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1.5 text-slate-700 truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-semibold">{item.grade}</span>
                    </span>
                    <span className="font-mono font-bold text-slate-900">
                      {isBn ? String(item.count) : item.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Master Statistical Table (Content-Based Column Widths + Official PDF Sheet) */}
        <div
          ref={overviewPrintRef}
          className="ewc-card flex-1 min-h-[240px] flex flex-col overflow-hidden print:p-0 print:border-none print:block print:overflow-visible"
        >
          {/* Printable Institutional Letterhead (Shown in PDF) */}
          <div className="hidden print:block px-2 pt-1">
            <ExamLetterhead
              institution={institution}
              reportTitle={'Examination Overview Report'}
              examLine={`${'Examination:'} ${examNameDisplay}`}
              classLine={`${'Academic Session:'} ${
                isBn ? String(selectedSession) : selectedSession
              }`}
              isBn={isBn}
              variant="left-logo"
            />
          </div>

          {/* Screen Table Sub-header */}
          <div className="shrink-0 px-3 py-1.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2 print:hidden">
            <span className="text-xs font-bold text-slate-800">
              {`${examNameDisplay} — Class & Group Breakdown`}
            </span>
            <span className="text-[11px] font-medium text-slate-500">
              {`Session: ${selectedSession}`}
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-auto print:overflow-visible">
            <table className="ewc-table w-full text-center print:text-[9pt]">
              <thead className="sticky top-0 z-10 print:static">
                <tr className="bg-slate-100 text-slate-900 font-bold border-b border-slate-300 print:border-slate-800 text-[11px]">
                  <th
                    rowSpan={2}
                    className="px-2 py-1.5 border-r border-slate-300 print:border-slate-800 w-px whitespace-nowrap bg-slate-100"
                  >
                    {'Class'}
                  </th>
                  <th
                    rowSpan={2}
                    className="px-2 py-1.5 border-r border-slate-300 print:border-slate-800 w-px whitespace-nowrap bg-slate-100"
                  >
                    {'Group'}
                  </th>
                  <th colSpan={2} className="px-1.5 py-1 border-r border-slate-300 print:border-slate-800 bg-sky-50 text-sky-950">
                    {'Enrolled'}
                  </th>
                  <th colSpan={2} className="px-1.5 py-1 border-r border-slate-300 print:border-slate-800 bg-indigo-50 text-indigo-950">
                    {'Examinees'}
                  </th>
                  <th colSpan={2} className="px-1.5 py-1 border-r border-slate-300 print:border-slate-800 bg-emerald-50 text-emerald-950">
                    {'Passed'}
                  </th>
                  <th colSpan={2} className="px-1.5 py-1 border-r border-slate-300 print:border-slate-800 bg-rose-50 text-rose-950">
                    {'Failed'}
                  </th>
                  <th colSpan={6} className="px-1.5 py-1 bg-amber-50 text-amber-950">
                    {'GPA Breakdown'}
                  </th>
                </tr>
                <tr className="bg-slate-50 text-[10px] font-bold text-slate-700 border-b border-slate-300 print:border-slate-800">
                  <th className="px-1.5 py-1 border-r border-slate-300 print:border-slate-800">{'Tot'}</th>
                  <th className="px-1.5 py-1 border-r border-slate-300 print:border-slate-800 text-pink-700">{'Girl'}</th>
                  <th className="px-1.5 py-1 border-r border-slate-300 print:border-slate-800">{'Tot'}</th>
                  <th className="px-1.5 py-1 border-r border-slate-300 print:border-slate-800 text-pink-700">{'Girl'}</th>
                  <th className="px-1.5 py-1 border-r border-slate-300 print:border-slate-800 text-emerald-700">{'Tot'}</th>
                  <th className="px-1.5 py-1 border-r border-slate-300 print:border-slate-800 text-pink-700">{'Girl'}</th>
                  <th className="px-1.5 py-1 border-r border-slate-300 print:border-slate-800 text-rose-700">{'Tot'}</th>
                  <th className="px-1.5 py-1 border-r border-slate-300 print:border-slate-800 text-pink-700">{'Girl'}</th>
                  <th className="px-1 py-1 border-r border-slate-300 print:border-slate-800 bg-amber-50">A+</th>
                  <th className="px-1 py-1 border-r border-slate-300 print:border-slate-800 bg-amber-50">A</th>
                  <th className="px-1 py-1 border-r border-slate-300 print:border-slate-800 bg-amber-50">A-</th>
                  <th className="px-1 py-1 border-r border-slate-300 print:border-slate-800 bg-amber-50">B</th>
                  <th className="px-1 py-1 border-r border-slate-300 print:border-slate-800 bg-amber-50">C</th>
                  <th className="px-1 py-1 bg-amber-50">D</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 print:divide-slate-700">
                {stats.classes.length === 0 ? (
                  <tr>
                    <td colSpan={16} className="p-6 text-center text-slate-400">
                      {'No data available'}
                    </td>
                  </tr>
                ) : (
                  stats.classes.map(clsStat => (
                    <React.Fragment key={clsStat.classId}>
                      {clsStat.groupRows.map((grpRow, gIdx) => (
                        <tr
                          key={`${clsStat.classId}_${grpRow.groupId || gIdx}`}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          {gIdx === 0 && (
                            <td
                              rowSpan={clsStat.groupRows.length + (clsStat.subtotalRow ? 1 : 0)}
                              className="px-2.5 py-1.5 border-r border-slate-300 print:border-slate-800 font-bold text-slate-900 bg-white align-middle whitespace-nowrap"
                            >
                              {isBn ? clsStat.classNameBn : clsStat.className}
                            </td>
                          )}
                          <td className="px-2.5 py-1.5 border-r border-slate-300 print:border-slate-800 font-medium text-slate-700 text-left whitespace-nowrap">
                            {isBn ? grpRow.groupNameBn : grpRow.groupName}
                          </td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800 font-semibold">{renderNum(grpRow.totalStudents)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-300 print:border-slate-800 text-pink-700">{renderNum(grpRow.femaleStudents)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800 font-semibold">{renderNum(grpRow.totalExaminees)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-300 print:border-slate-800 text-pink-700">{renderNum(grpRow.femaleExaminees)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800 text-emerald-700 font-bold">{renderNum(grpRow.totalPassed)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-300 print:border-slate-800 text-pink-700 font-semibold">{renderNum(grpRow.femalePassed)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800 text-rose-700">{renderNum(grpRow.totalFailed)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-300 print:border-slate-800 text-pink-700">{renderNum(grpRow.femaleFailed)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800 font-bold text-amber-700">{renderNum(grpRow.gpa5_00)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800">{renderNum(grpRow.gpa4_00_4_99)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800">{renderNum(grpRow.gpa3_50_3_99)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800">{renderNum(grpRow.gpa3_00_3_49)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800">{renderNum(grpRow.gpa2_00_2_99)}</td>
                          <td className="px-1.5 py-1.5">{renderNum(grpRow.gpa1_00_1_99)}</td>
                        </tr>
                      ))}

                      {clsStat.subtotalRow && (
                        <tr className="bg-slate-100/80 font-bold text-slate-900 border-b border-slate-300 print:border-slate-800">
                          <td className="px-2.5 py-1.5 border-r border-slate-300 print:border-slate-800 text-left text-indigo-900 whitespace-nowrap">
                            {isBn ? clsStat.subtotalRow.groupNameBn : clsStat.subtotalRow.groupName}
                          </td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800">{renderNum(clsStat.subtotalRow.totalStudents)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-300 print:border-slate-800 text-pink-800">{renderNum(clsStat.subtotalRow.femaleStudents)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800">{renderNum(clsStat.subtotalRow.totalExaminees)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-300 print:border-slate-800 text-pink-800">{renderNum(clsStat.subtotalRow.femaleExaminees)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800 text-emerald-800">{renderNum(clsStat.subtotalRow.totalPassed)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-300 print:border-slate-800 text-pink-800">{renderNum(clsStat.subtotalRow.femalePassed)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800 text-rose-800">{renderNum(clsStat.subtotalRow.totalFailed)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-300 print:border-slate-800 text-pink-800">{renderNum(clsStat.subtotalRow.femaleFailed)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800 text-amber-800">{renderNum(clsStat.subtotalRow.gpa5_00)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800">{renderNum(clsStat.subtotalRow.gpa4_00_4_99)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800">{renderNum(clsStat.subtotalRow.gpa3_50_3_99)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800">{renderNum(clsStat.subtotalRow.gpa3_00_3_49)}</td>
                          <td className="px-1.5 py-1.5 border-r border-slate-200 print:border-slate-800">{renderNum(clsStat.subtotalRow.gpa2_00_2_99)}</td>
                          <td className="px-1.5 py-1.5">{renderNum(clsStat.subtotalRow.gpa1_00_1_99)}</td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))
                )}
              </tbody>

              <tfoot className="sticky bottom-0 z-10 print:static">
                <tr className="bg-slate-900 text-white font-bold text-xs print:bg-slate-200 print:text-slate-900 print:border-t-2 print:border-slate-900">
                  <td colSpan={2} className="px-2.5 py-2 border-r border-slate-700 print:border-slate-800 text-center">
                    {isBn ? stats.grandTotal.groupNameBn : stats.grandTotal.groupName}
                  </td>
                  <td className="px-1.5 py-2 border-r border-slate-800 text-sky-300 print:text-slate-900">{renderNum(stats.grandTotal.totalStudents)}</td>
                  <td className="px-1.5 py-2 border-r border-slate-800 text-pink-300 print:text-slate-900">{renderNum(stats.grandTotal.femaleStudents)}</td>
                  <td className="px-1.5 py-2 border-r border-slate-800 text-indigo-300 print:text-slate-900">{renderNum(stats.grandTotal.totalExaminees)}</td>
                  <td className="px-1.5 py-2 border-r border-slate-800 text-pink-300 print:text-slate-900">{renderNum(stats.grandTotal.femaleExaminees)}</td>
                  <td className="px-1.5 py-2 border-r border-slate-800 text-emerald-400 print:text-emerald-800">{renderNum(stats.grandTotal.totalPassed)}</td>
                  <td className="px-1.5 py-2 border-r border-slate-800 text-pink-300 print:text-slate-900">{renderNum(stats.grandTotal.femalePassed)}</td>
                  <td className="px-1.5 py-2 border-r border-slate-800 text-rose-400 print:text-rose-800">{renderNum(stats.grandTotal.totalFailed)}</td>
                  <td className="px-1.5 py-2 border-r border-slate-800 text-pink-300 print:text-slate-900">{renderNum(stats.grandTotal.femaleFailed)}</td>
                  <td className="px-1.5 py-2 border-r border-slate-800 text-amber-300 print:text-amber-800">{renderNum(stats.grandTotal.gpa5_00)}</td>
                  <td className="px-1.5 py-2 border-r border-slate-800 text-amber-200 print:text-slate-900">{renderNum(stats.grandTotal.gpa4_00_4_99)}</td>
                  <td className="px-1.5 py-2 border-r border-slate-800 text-amber-200 print:text-slate-900">{renderNum(stats.grandTotal.gpa3_50_3_99)}</td>
                  <td className="px-1.5 py-2 border-r border-slate-800 text-amber-200 print:text-slate-900">{renderNum(stats.grandTotal.gpa3_00_3_49)}</td>
                  <td className="px-1.5 py-2 border-r border-slate-800 text-amber-200 print:text-slate-900">{renderNum(stats.grandTotal.gpa2_00_2_99)}</td>
                  <td className="px-1.5 py-2 text-amber-200 print:text-slate-900">{renderNum(stats.grandTotal.gpa1_00_1_99)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Printable Examination Committee Signature Footer */}
          <div className="hidden print:block px-2 pb-2">
            <ExamCommitteeSignatureFooter
              signatories={committeeSignatories}
              showAutoSignature={false}
              isBn={isBn}
              compact
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default InternalExamOverview;
