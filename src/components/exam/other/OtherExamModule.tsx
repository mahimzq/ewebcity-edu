import React, { useState, useMemo, useRef } from 'react';
import { 
  FileText, 
  FileDown,
  RefreshCw,
  Eye,
  Search, 
  Award, 
  Star, 
  Calendar, 
  Users, 
  BookOpen, 
  CheckCircle2, 
  SlidersHorizontal,
  GraduationCap,
  Layers
} from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { isClassMatch, isSessionMatch, isGroupMatch, isSectionMatch, findClass } from '../../../utils/academicRelations';
import { isActiveStudent } from '../../../utils/studentStatus';
import { downloadExamReportPDF } from '../../../utils/pdfGenerator';

type OtherExamCategory = 'model_test' | 'scholarship' | 'weekly_quiz';

export const OtherExamModule: React.FC = () => {
  const {
    language,
    institution,
    academicSessions,
    academicClasses,
    academicGroups,
    academicSections,
    curriculumMappings,
    students
  } = useAppStore();

  const isBn = language === 'bn';
  const reportRef = useRef<HTMLDivElement>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Filters
  const defaultSession = academicSessions?.find(s => s.isDefault)?.name || academicSessions?.[0]?.name || '2026';
  const [selectedSession, setSelectedSession] = useState<string>(defaultSession);

  const defaultClass = academicClasses?.[0]?.nameBn || academicClasses?.[0]?.name || '9 Class';
  const [selectedClass, setSelectedClass] = useState<string>(defaultClass);
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<OtherExamCategory>('model_test');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isPrintView, setIsPrintView] = useState<boolean>(false);

  // Class object
  const currentClassObj = useMemo(() => {
    return findClass(selectedClass, academicClasses);
  }, [selectedClass, academicClasses]);

  // Active subjects for class
  const classSubjects = useMemo(() => {
    if (!currentClassObj) return [];
    return (curriculumMappings || []).filter(
      m => m.isActive !== false && (m.classId === currentClassObj.id || m.className === selectedClass)
    );
  }, [currentClassObj, curriculumMappings, selectedClass]);

  // Filter students (active only)
  const filteredStudents = useMemo(() => {
    return (students || []).filter(st => {
      if (!isActiveStudent(st)) return false;
      const matchCls = isClassMatch(st, selectedClass, academicClasses);
      const matchSes = isSessionMatch(st, selectedSession, academicSessions);
      const matchGrp = selectedGroup === 'all' || isGroupMatch(st, selectedGroup, academicGroups);
      const matchSec = selectedSection === 'all' || isSectionMatch(st, selectedSection, academicSections);
      if (!matchCls || !matchSes || !matchGrp || !matchSec) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = (st.name || '').toLowerCase().includes(q) || (st.nameBn || '').toLowerCase().includes(q);
        const matchRoll = (st.roll || '').includes(q) || (st.studentId || '').toLowerCase().includes(q);
        if (!matchName && !matchRoll) return false;
      }
      return true;
    }).sort((a, b) => {
      const rA = parseInt(a.roll || '999999', 10);
      const rB = parseInt(b.roll || '999999', 10);
      return (isNaN(rA) ? 999999 : rA) - (isNaN(rB) ? 999999 : rB);
    });
  }, [students, selectedClass, selectedSession, selectedGroup, selectedSection, academicClasses, academicSessions, academicGroups, academicSections, searchQuery]);

  const categories = [
    {
      id: 'model_test' as OtherExamCategory,
      titleBn: ' ',

      titleEn: 'Model Test',

      descBn: 'Board and Annual Exams PreparedMain/Original to complete  ',

      icon: Award,
      badge: 'Prep'

    },
    {
      id: 'scholarship' as OtherExamCategory,
      titleBn: 'Scholarship Exam',

      titleEn: 'Scholarship Exam',

      descBn: 'Merit Verification, nt and General Scholarship Exam Main/Originalwhich',

      icon: GraduationCap,
      badge: 'Talent'

    },
    {
      id: 'weekly_quiz' as OtherExamCategory,
      titleBn: 'that to Main/Originalwhich',

      titleEn: 'Weekly Evaluation',

      descBn: 'whichBased quiz and that to Class Main/Originalwhich',

      icon: FileText,
      badge: 'Continuous'

    }
  ];

  const handleDownloadPdf = async () => {
    if (!reportRef.current || isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    try {
      const safeClass = (selectedClass || 'Class').replace(/\s+/g, '_');
      const fileName = `Other_Exam_${selectedCategory}_${safeClass}_${selectedSession}.pdf`;
      await downloadExamReportPDF(reportRef.current, fileName, {
        orientation: 'portrait',

        format: 'a4',

      });
    } catch (err) {
      console.error('Failed to download Other Exam PDF:', err);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden print:block print:h-auto print:overflow-visible">
      {/* Unified Header, Category Switcher & Filter Toolbar */}
      <div className="ewc-card p-2.5 space-y-2 shrink-0 print:hidden">
        {/* Top Row: Title + Category Switcher Pills + PDF Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-teal-50 text-teal-700 shrink-0">
              <FileText className="w-4 h-4" />
            </span>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
              <span>{'Other Examinations'}</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                {categories.find(c => c.id === selectedCategory)?.titleBn}
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Category Switcher Pills */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200/80">
              {categories.map((cat) => {
                const Icon = cat.icon;
                const isSelected = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-teal-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{isBn ? cat.titleBn : cat.titleEn}</span>
                  </button>
                );
              })}
            </div>

            {/* Preview & PDF Download Buttons */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setIsPrintView(!isPrintView)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  isPrintView 
                    ? 'bg-teal-600 text-white shadow-2xs' 
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{isBn ? (isPrintView ? 'List ' : 'Sheet Preview') : (isPrintView ? 'Back to List' : 'Preview')}</span>
              </button>
              <button
                onClick={handleDownloadPdf}
                disabled={isDownloadingPdf}
                className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
              >
                {isDownloadingPdf ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>{'Generating PDF...'}</span>
                  </>
                ) : (
                  <>
                    <FileDown className="w-3.5 h-3.5" />
                    <span>{'Download PDF'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Row: 5 Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
              {'Session'}
            </label>
            <select
              value={selectedSession}
              onChange={(e) => setSelectedSession(e.target.value)}
              className="ewc-input ewc-input-sm w-full"
            >
              {(academicSessions || []).map((s) => (
                <option key={s.id} value={s.name}>
                  {isBn ? String(s.name) : s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
              {'Class'}
            </label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="ewc-input ewc-input-sm w-full"
            >
              {(academicClasses || []).map((cls) => (
                <option key={cls.id} value={cls.nameBn || cls.name}>
                  {isBn ? (cls.nameBn || cls.name) : cls.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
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
                  {isBn ? (grp.nameBn || grp.name) : grp.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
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
                  {sec.name} {sec.nameBn ? `(${sec.nameBn})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 sm:col-span-1">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
              {'Search'}
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder={'Name or roll...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="ewc-input ewc-input-sm w-full"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Workspace: Table / Printable Area */}
      {isPrintView ? (
        <div ref={reportRef} className="ewc-card flex-1 min-h-0 overflow-y-auto p-6 print:p-0 print:border-none print:shadow-none print:overflow-visible space-y-6">
          <div className="text-center pb-4 border-b border-slate-300">
            <h1 className="text-xl font-bold text-slate-900">{institution.nameBn || institution.name}</h1>
            <p className="text-xs text-slate-600">{institution.address || institution.addressBn}</p>
            <div className="flex items-center justify-center gap-3 text-xs text-slate-700 mt-1 font-semibold">
              <span>{'Class:'} {selectedClass}</span>
              <span>•</span>
              <span>{'Session:'} {isBn ? String(selectedSession) : selectedSession}</span>
              <span>•</span>
              <span>{categories.find(c => c.id === selectedCategory)?.titleBn}</span>
            </div>
          </div>

          <table className="w-full text-left border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-900 font-bold border-b border-slate-300">
                <th className="p-2 border border-slate-300 text-center w-12">{'SL'}</th>
                <th className="p-2 border border-slate-300 text-center w-16">{'Roll'}</th>
                <th className="p-2 border border-slate-300">{'Student Name'}</th>
                <th className="p-2 border border-slate-300 text-center">{'Sec'}</th>
                <th className="p-2 border border-slate-300 text-center">{'Group'}</th>
                <th className="p-2 border border-slate-300 text-center w-24">{'Marks'}</th>
                <th className="p-2 border border-slate-300 text-center w-28">{'Remarks'}</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.map((st, idx) => (
                <tr key={st.id} className="border-b border-slate-200">
                  <td className="p-2 border border-slate-300 text-center font-medium">{isBn ? String(idx + 1) : idx + 1}</td>
                  <td className="p-2 border border-slate-300 text-center font-bold">{isBn ? String(st.roll) : st.roll}</td>
                  <td className="p-2 border border-slate-300 font-medium">{st.nameBn || st.name}</td>
                  <td className="p-2 border border-slate-300 text-center">{st.section || 'A'}</td>
                  <td className="p-2 border border-slate-300 text-center">{st.group || 'General'}</td>
                  <td className="p-2 border border-slate-300 text-center"></td>
                  <td className="p-2 border border-slate-300 text-center"></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={reportRef} className="ewc-card flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="hidden print:block text-center p-4 border-b-2 border-slate-800">
            <h1 className="text-lg font-bold text-slate-900">{institution.nameBn || institution.name}</h1>
            <p className="text-xs text-slate-600">{institution.address || institution.addressBn}</p>
            <div className="inline-block mt-1.5 px-3 py-0.5 bg-slate-100 rounded-full border border-slate-400 text-xs font-bold text-slate-900">
              {categories.find(c => c.id === selectedCategory)?.titleBn} — {selectedClass} ({isBn ? String(selectedSession) : selectedSession})
            </div>
          </div>
          <div className="px-3.5 py-2 border-b border-slate-100 flex items-center justify-between shrink-0 print:hidden">
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-2">
              <span>{'Student List'}</span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {isBn ? String(filteredStudents.length) : filteredStudents.length} {''}
              </span>
            </h3>
            <span className="text-[11px] text-slate-400">
              {`${selectedClass}`}
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-auto">
            <table className="ewc-table w-full text-left">
              <thead className="sticky top-0 z-10 bg-slate-50 shadow-2xs">
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[11px] tracking-wider">
                  <th className="p-2.5 text-center w-12">{'SL'}</th>
                  <th className="p-2.5 text-center w-16">{'Roll'}</th>
                  <th className="p-2.5">{'Student Name & ID'}</th>
                  <th className="p-2.5 text-center">{'Sec & Group'}</th>
                  <th className="p-2.5 text-center">{'Guardian Mobile'}</th>
                  <th className="p-2.5 text-center">{'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Users className="w-8 h-8 text-slate-300" />
                        <span className="font-medium text-xs">
                          {'No students found for selected filter'}
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((st, idx) => (
                    <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="p-3 text-center text-slate-400 font-mono">
                        {isBn ? String(idx + 1) : idx + 1}
                      </td>
                      <td className="p-3 text-center font-bold text-slate-900">
                        {isBn ? String(st.roll) : st.roll}
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{st.nameBn || st.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{st.studentId}</div>
                      </td>
                      <td className="p-3 text-center">
                        <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium text-[11px]">
                          {st.section || 'A'} • {st.group || 'General'}
                        </span>
                      </td>
                      <td className="p-3 text-center font-mono text-slate-600">
                        {st.guardianMobile || st.mobile || '—'}
                      </td>
                      <td className="p-3 text-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{'Active'}</span>
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default OtherExamModule;
