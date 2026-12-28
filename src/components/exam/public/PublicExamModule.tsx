import React, { useState, useMemo, useRef } from 'react';
import { 
  Award, 
  FileDown,
  RefreshCw,
  Eye,
  Search, 
  Edit3, 
  Check, 
  X, 
  Users, 
  Building2, 
  Calendar, 
  Filter, 
  Star, 
  CheckCircle2, 
  AlertCircle,
  FileSpreadsheet,
  Layers,
  GraduationCap
} from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { Student } from '../../../types';
import { defaultMasterPublicExams } from '../../../constants/masterLookups';
import { getActiveCountryProfile, getClassDef } from '../../../constants/countryProfiles';
import { isClassMatch, isSessionMatch, isGroupMatch, isSectionMatch } from '../../../utils/academicRelations';
import { isActiveStudent } from '../../../utils/studentStatus';
import { downloadExamReportPDF } from '../../../utils/pdfGenerator';

export const PublicExamModule: React.FC = () => {
  const {
    language,
    institution,
    academicSessions,
    academicClasses,
    academicGroups,
    academicSections,
    students,
    masterPublicExams,
    updateStudent
  } = useAppStore();

  const isBn = language === 'bn';
  const reportRef = useRef<HTMLDivElement>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Available public exams
  const publicExams = useMemo(() => {
    return (masterPublicExams && masterPublicExams.length > 0) 
      ? masterPublicExams 
      : defaultMasterPublicExams;
  }, [masterPublicExams]);

  // Filters
  const defaultSession = academicSessions?.find(s => s.isDefault)?.name || academicSessions?.[0]?.name || '2026';
  const [selectedSession, setSelectedSession] = useState<string>(defaultSession);
  const [selectedExamCode, setSelectedExamCode] = useState<string>(defaultMasterPublicExams[0]?.code || '');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('auto');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Editing state for board roll & reg
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editBoardRoll, setEditBoardRoll] = useState<string>('');
  const [editBoardReg, setEditBoardReg] = useState<string>('');

  // Active view: 'list' | 'print'
  const [isPrintView, setIsPrintView] = useState<boolean>(false);

  // Active public exam item
  const currentPublicExam = useMemo(() => {
    return publicExams.find(e => e.code === selectedExamCode || e.id === selectedExamCode) || publicExams[0];
  }, [publicExams, selectedExamCode]);

  // Candidates: students in the class that sits the selected national examination, or an explicit class override
  const candidateStudents = useMemo(() => {
    const examToken = (currentPublicExam?.code || selectedExamCode || '').toLowerCase();
    return (students || []).filter(st => {
      if (!isActiveStudent(st)) return false;
      const matchSes = isSessionMatch(st, selectedSession, academicSessions);
      if (!matchSes) return false;

      if (selectedClassFilter !== 'auto') {
        if (!isClassMatch(st, selectedClassFilter, academicClasses)) return false;
      } else {
        // The country profile says which class sits each national examination.
        const examDef = getActiveCountryProfile().exams.find(
          e => `pexam_${e.id}` === currentPublicExam?.id || e.shortName === currentPublicExam?.code || e.id === examToken
        );
        const classDef = examDef ? getClassDef(examDef.afterClassId) : undefined;
        const isTargetClass = classDef
          ? isClassMatch(st, classDef.id, academicClasses) || isClassMatch(st, classDef.name, academicClasses)
          : true;
        if (!isTargetClass) return false;
      }

      const matchGrp = selectedGroup === 'all' || isGroupMatch(st, selectedGroup, academicGroups);
      if (!matchGrp) return false;

      const matchSec = selectedSection === 'all' || isSectionMatch(st, selectedSection, academicSections);
      if (!matchSec) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = (st.name || '').toLowerCase().includes(q) || (st.nameBn || '').toLowerCase().includes(q);
        const matchRoll = (st.roll || '').includes(q) || (st.boardRollNo || '').includes(q);
        const matchReg = (st.registrationNo || '').includes(q) || (st.studentId || '').toLowerCase().includes(q);
        if (!matchName && !matchRoll && !matchReg) return false;
      }

      return true;
    }).sort((a, b) => {
      const rA = parseInt(a.roll || '999999', 10);
      const rB = parseInt(b.roll || '999999', 10);
      return (isNaN(rA) ? 999999 : rA) - (isNaN(rB) ? 999999 : rB);
    });
  }, [students, selectedSession, academicSessions, selectedClassFilter, academicClasses, currentPublicExam, selectedExamCode, selectedGroup, academicGroups, selectedSection, academicSections, searchQuery]);

  // Summary counts
  const totalCandidates = candidateStudents.length;
  const femaleCandidates = candidateStudents.filter(st => {
    const g = String(st.gender || '').toLowerCase();
    return g === 'female' || g === 'f' || g === 'girl';
  }).length;
  const maleCandidates = totalCandidates - femaleCandidates;
  const registeredCount = candidateStudents.filter(st => Boolean(st.boardRollNo && st.registrationNo)).length;

  const handleStartEdit = (student: Student) => {
    setEditingStudentId(student.id);
    setEditBoardRoll(student.boardRollNo || '');
    setEditBoardReg(student.registrationNo || '');
  };

  const handleSaveEdit = (studentId: string) => {
    updateStudent(studentId, {
      boardRollNo: editBoardRoll.trim(),
      registrationNo: editBoardReg.trim()
    });
    setEditingStudentId(null);
  };

  const handleDownloadPdf = async () => {
    if (!reportRef.current || isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    try {
      const fileName = `Public_Exam_${selectedExamCode}_Candidates_${selectedSession}.pdf`;
      await downloadExamReportPDF(reportRef.current, fileName, {
        orientation: 'portrait',

        format: 'a4',

      });
    } catch (err) {
      console.error('Failed to download Public Exam PDF:', err);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden print:block print:h-auto print:overflow-visible">
      {/* Unified Header, Metrics & Filter Toolbar */}
      <div className="ewc-card p-2.5 space-y-2 shrink-0 print:hidden">
        {/* Top Row: Title + Compact Metrics + PDF Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-purple-50 text-purple-700 shrink-0">
              <Award className="w-4 h-4" />
            </span>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
              <span>{'Public Examination'}</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
                {isBn ? (currentPublicExam.nameBn || currentPublicExam.name) : currentPublicExam.name}
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Compact Inline KPI Pills */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 font-semibold">
                <Users className="w-3 h-3 text-blue-600" />
                <span>{'Candidates:'}</span>
                <b className="font-extrabold">{isBn ? String(totalCandidates) : totalCandidates}</b>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 font-semibold">
                <GraduationCap className="w-3 h-3 text-indigo-600" />
                <span>{'Boys/Girls:'}</span>
                <b className="font-extrabold">{isBn ? String(maleCandidates) : maleCandidates}/{isBn ? String(femaleCandidates) : femaleCandidates}</b>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                <span>{'Roll & Reg:'}</span>
                <b className="font-extrabold">{isBn ? String(registeredCount) : registeredCount}/{isBn ? String(totalCandidates) : totalCandidates}</b>
              </span>
              <span className="hidden xl:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                <Building2 className="w-3 h-3 text-amber-600" />
                <span className="truncate max-w-[140px]">
                  {institution.examCenterBn || institution.examCenter || ('Not set')}
                </span>
              </span>
            </div>

            {/* Preview & PDF Download Buttons */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setIsPrintView(!isPrintView)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  isPrintView 
                    ? 'bg-purple-600 text-white shadow-2xs' 
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{isBn ? (isPrintView ? 'List ' : 'Register Preview') : (isPrintView ? 'Back to List' : 'Preview')}</span>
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
                  {isBn ? String(s.name) : s.name} {s.isDefault ? ('(Active)') : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
              {'Public Exam'}
            </label>
            <select
              value={selectedExamCode}
              onChange={(e) => {
                setSelectedExamCode(e.target.value);
                setSelectedClassFilter('auto');
              }}
              className="ewc-input ewc-input-sm w-full"
            >
              {publicExams.map((pe) => (
                <option key={pe.id} value={pe.code || pe.id}>
                  {isBn ? (pe.nameBn || pe.name) : pe.name} ({pe.code || pe.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
              {'Class'}
            </label>
            <select
              value={selectedClassFilter}
              onChange={(e) => setSelectedClassFilter(e.target.value)}
              className="ewc-input ewc-input-sm w-full"
            >
              <option value="auto">{'Auto by Exam'}</option>
              {(academicClasses || []).map((cls) => (
                <option key={cls.id} value={cls.id}>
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
                placeholder={'Name, roll or reg...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="ewc-input ewc-input-sm w-full"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Workspace: Print View OR Candidates Table */}
      {isPrintView ? (
        /* Printable Board Candidate Register */
        <div ref={reportRef} className="ewc-card flex-1 min-h-0 overflow-y-auto p-6 print:p-0 print:border-none print:shadow-none print:overflow-visible space-y-6">
          <div className="text-center pb-4 border-b border-slate-300">
            <h1 className="text-xl font-bold text-slate-900">{institution.nameBn || institution.name}</h1>
            <p className="text-xs text-slate-600">{institution.address || institution.addressBn}</p>
            <div className="flex items-center justify-center gap-3 text-xs text-slate-700 mt-1 font-semibold">
              {institution.registrationNo && (
                <>
                  <span>{'Reg. No.:'} {isBn ? String(institution.registrationNo) : institution.registrationNo}</span>
                  <span>•</span>
                </>
              )}
              <span>{'Board:'} {institution.board || 'Dhaka'}</span>
              <span>•</span>
              <span>{'Session:'} {isBn ? String(selectedSession) : selectedSession}</span>
            </div>
            <div className="inline-block mt-3 px-4 py-1 bg-slate-100 rounded-full border border-slate-300 text-xs font-bold text-slate-900">
              {isBn ? (currentPublicExam.nameBn || currentPublicExam.name) : currentPublicExam.name} — {'Final Candidate Register'}
            </div>
          </div>

          <table className="w-full text-left border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-900 font-bold border-b border-slate-300">
                <th className="p-2 border border-slate-300 text-center w-12">{'SL'}</th>
                <th className="p-2 border border-slate-300 text-center w-16">{'Class Roll'}</th>
                <th className="p-2 border border-slate-300">{'Student Name'}</th>
                <th className="p-2 border border-slate-300 text-center">{'Sec & Group'}</th>
                <th className="p-2 border border-slate-300 text-center">{'Candidate No.'}</th>
                <th className="p-2 border border-slate-300 text-center">{'Registration No'}</th>
                <th className="p-2 border border-slate-300 text-center">{'Signature'}</th>
              </tr>
            </thead>
            <tbody>
              {candidateStudents.map((st, idx) => (
                <tr key={st.id} className="border-b border-slate-200">
                  <td className="p-2 border border-slate-300 text-center font-medium">
                    {isBn ? String(idx + 1) : idx + 1}
                  </td>
                  <td className="p-2 border border-slate-300 text-center font-bold">
                    {isBn ? String(st.roll) : st.roll}
                  </td>
                  <td className="p-2 border border-slate-300">
                    <div className="font-bold text-slate-900">{st.nameBn || st.name}</div>
                    <div className="text-[10px] text-slate-500">{st.name}</div>
                  </td>
                  <td className="p-2 border border-slate-300 text-center">
                    <div>{st.section || 'A'}</div>
                    <div className="text-[10px] text-slate-500">{st.group || 'General'}</div>
                  </td>
                  <td className="p-2 border border-slate-300 text-center font-mono font-bold">
                    {st.boardRollNo ? (isBn ? String(st.boardRollNo) : st.boardRollNo) : '—'}
                  </td>
                  <td className="p-2 border border-slate-300 text-center font-mono">
                    {st.registrationNo ? (isBn ? String(st.registrationNo) : st.registrationNo) : '—'}
                  </td>
                  <td className="p-2 border border-slate-300 text-center w-28"></td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Footer Signatures */}
          <div className="pt-12 flex justify-between items-end text-xs text-slate-800">
            <div className="text-center">
              <div className="w-36 border-t border-slate-400 pt-1 font-semibold">{'Convener'}</div>
            </div>
            <div className="text-center">
              <div className="w-36 border-t border-slate-400 pt-1 font-semibold">{'Headmaster / Principal'}</div>
            </div>
          </div>
        </div>
      ) : (
        /* Interactive Candidates Table */
        <div ref={reportRef} className="ewc-card flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="hidden print:block text-center p-4 border-b-2 border-slate-800">
            <h1 className="text-lg font-bold text-slate-900">{institution.nameBn || institution.name}</h1>
            <p className="text-xs text-slate-600">{institution.address || institution.addressBn}</p>
            <div className="inline-block mt-1.5 px-3 py-0.5 bg-slate-100 rounded-full border border-slate-400 text-xs font-bold text-slate-900">
              {isBn ? (currentPublicExam.nameBn || currentPublicExam.name) : currentPublicExam.name} — {`Board Candidate List (${selectedSession})`}
            </div>
          </div>
          <div className="px-3.5 py-2 border-b border-slate-100 flex items-center justify-between shrink-0 print:hidden">
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-2">
              <span>{'Board Examinee Candidates'}</span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {isBn ? String(candidateStudents.length) : candidateStudents.length} {''}
              </span>
            </h3>
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              {'* Click edit to update candidate and registration numbers'}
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
                  <th className="p-2.5 text-center">{'Candidate No.'}</th>
                  <th className="p-2.5 text-center">{'Registration No'}</th>
                  <th className="p-2.5 text-center">{'Status'}</th>
                  <th className="p-2.5 text-right">{'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {candidateStudents.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Users className="w-8 h-8 text-slate-300" />
                        <span className="font-medium text-xs">
                          {'No candidates found for selected filter'}
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  candidateStudents.map((st, idx) => {
                    const isEditing = editingStudentId === st.id;
                    const hasBoardData = Boolean(st.boardRollNo && st.registrationNo);

                    return (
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
                        <td className="p-3 text-center">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editBoardRoll}
                              onChange={(e) => setEditBoardRoll(e.target.value)}
                              placeholder="Candidate No."
                              className="ewc-input ewc-input-sm w-24 text-center font-mono"
                            />
                          ) : (
                            <span className="font-mono font-bold text-slate-800">
                              {st.boardRollNo ? (isBn ? String(st.boardRollNo) : st.boardRollNo) : '—'}
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-center">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editBoardReg}
                              onChange={(e) => setEditBoardReg(e.target.value)}
                              placeholder="Reg No"
                              className="ewc-input ewc-input-sm w-28 text-center font-mono"
                            />
                          ) : (
                            <span className="font-mono text-slate-700">
                              {st.registrationNo ? (isBn ? String(st.registrationNo) : st.registrationNo) : '—'}
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-center">
                          {hasBoardData ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{'Complete'}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-semibold border border-amber-200">
                              <AlertCircle className="w-3 h-3" />
                              <span>{'Pending'}</span>
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => handleSaveEdit(st.id)}
                                className="ewc-btn ewc-btn-primary ewc-btn-sm ewc-btn-icon"
                                title={'Save'}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setEditingStudentId(null)}
                                className="ewc-btn ewc-btn-outline ewc-btn-sm ewc-btn-icon"
                                title={'Cancel'}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => handleStartEdit(st)}
                              className="ewc-btn ewc-btn-outline ewc-btn-sm"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>{'Edit'}</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default PublicExamModule;
