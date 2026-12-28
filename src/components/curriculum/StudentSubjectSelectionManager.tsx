import { getDefaultCurriculumId } from '../../data/defaultCurriculumData';
import React, { useMemo, useState } from 'react';
import { Users, AlertTriangle, CheckCircle2, Search } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Student, StudentSubjectSelection, CurriculumSubjectMapping } from '../../types';
import { isClassMatch, isGroupMatch, isSectionMatch } from '../../utils/academicRelations';
import {
  resolveStudentValidationSubjectCodes,
  validateStudentSubjectSelection,
} from '../../services/curriculumActivationService';
import { toast } from '../../utils/toast';

export const StudentSubjectSelectionManager: React.FC = () => {
  const {
    language,
    students,
    academicClasses,
    academicSections,
    academicGroups,
    curriculumMappings,
    curriculums,
    examResults,
    institution,
    updateStudent,
  } = useAppStore();
  const isBn = language === 'bn';

  const activeClasses = academicClasses || [];
  const [selectedClassId, setSelectedClassId] = useState<string>(() => activeClasses[0]?.id || '');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('all');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  React.useEffect(() => {
    if (activeClasses.length > 0 && !activeClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(activeClasses[0].id);
    }
  }, [activeClasses, selectedClassId]);

  const activeClassObj = useMemo(
    () => activeClasses.find((c) => c.id === selectedClassId),
    [activeClasses, selectedClassId]
  );

  // Resolve ONLY active curriculum mappings (isActive !== false) for the selected class
  const classMappings = useMemo<CurriculumSubjectMapping[]>(() => {
    if (!selectedClassId) return [];
    const activeCurrSet = new Set((curriculums || []).filter((c) => c.isActive !== false).map((c) => c.id));
    return (curriculumMappings || []).filter(
      (m) =>
        m.isActive !== false &&
        activeCurrSet.has(m.curriculumId) &&
        (m.classId === selectedClassId ||
          isClassMatch({ classId: m.classId, className: m.className }, selectedClassId, activeClasses))
    );
  }, [curriculumMappings, curriculums, selectedClassId, activeClasses]);

  const activeCurriculumId = classMappings[0]?.curriculumId || curriculums.find((c) => c.isDefault)?.id || getDefaultCurriculumId();

  // Available selective CA options (Class 6-8) and 4th subject options (Class 9-12) from database mappings
  const caOptions = useMemo(() => {
    const map = new Map<string, CurriculumSubjectMapping>();
    classMappings
      .filter((m) => m.electiveGroupId === 'continuous_elective_6_8')
      .forEach((m) => {
        if (!map.has(m.subjectCode)) map.set(m.subjectCode, m);
      });
    return Array.from(map.values());
  }, [classMappings]);

  const fourthOptions = useMemo(() => {
    const map = new Map<string, CurriculumSubjectMapping>();
    classMappings
      .filter((m) => m.isOptional || m.subjectType === 'optional_4th')
      .forEach((m) => {
        if (!map.has(m.subjectCode)) map.set(m.subjectCode, m);
      });
    return Array.from(map.values());
  }, [classMappings]);

  const hasScienceChoice = useMemo(
    () =>
      classMappings.some((m) => !m.isOptional && m.subjectCode === '138') &&
      classMappings.some((m) => !m.isOptional && m.subjectCode === '126'),
    [classMappings]
  );

  const hasHumanitiesChoice = useMemo(
    () =>
      classMappings.some((m) => !m.isOptional && m.subjectCode === '141') &&
      classMappings.some((m) => !m.isOptional && m.subjectCode === '140'),
    [classMappings]
  );

  const cohortStudents = useMemo<Student[]>(() => {
    return (students || [])
      .filter((st) => st.status !== 'withdrawn' && st.status !== 'transferred' && st.status !== 'alumni')
      .filter((st) => isClassMatch(st, selectedClassId, activeClasses))
      .filter((st) => selectedSectionId === 'all' || isSectionMatch(st, selectedSectionId, academicSections))
      .filter((st) => selectedGroupId === 'all' || isGroupMatch(st, selectedGroupId, academicGroups))
      .filter((st) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.trim().toLowerCase();
        return (
          (st.name || '').toLowerCase().includes(q) ||
          (st.nameBn || '').includes(searchQuery.trim()) ||
          String(st.roll || '').includes(q) ||
          String(st.studentId || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (parseInt(String(a.roll || '9999'), 10) || 9999) - (parseInt(String(b.roll || '9999'), 10) || 9999));
  }, [students, selectedClassId, selectedSectionId, selectedGroupId, searchQuery, activeClasses, academicSections, academicGroups]);

  const pendingCount = useMemo(() => {
    return cohortStudents.filter((st) => {
      const sel = st.subjectSelection;
      if (caOptions.length > 1 && !sel?.continuousAssessmentCode) return true;
      if (fourthOptions.length > 0 && !(sel?.fourthSubjectCode || st.optionalSubjectId)) return true;
      return false;
    }).length;
  }, [cohortStudents, caOptions.length, fourthOptions.length]);

  const hasExistingMarksForCode = (studentId: string, subjectCode?: string): boolean => {
    if (!subjectCode) return false;
    return (examResults || []).some(
      (r) =>
        r.studentId === studentId &&
        (r.subjectCode === subjectCode ||
          r.subjectId === subjectCode ||
          String(r.subjectId || '').endsWith(`_${subjectCode}`))
    );
  };

  const applySelectionChange = (
    st: Student,
    patch: Partial<StudentSubjectSelection>,
    replacedCode?: string
  ) => {
    if (replacedCode && hasExistingMarksForCode(st.id, replacedCode)) {
      const ok = window.confirm(
        `This student already has exam marks recorded for previous subject (${replacedCode}). Are you sure you want to change it?`
      );
      if (!ok) return;
    }

    const prev = st.subjectSelection || {};
    const nextSel: StudentSubjectSelection = {
      ...prev,
      ...patch,
      curriculumId: activeCurriculumId,
      updatedAt: new Date().toISOString(),
    };

    // Use canonical shared subject-eligibility resolver so student's single applicable religion
    // variant is resolved cleanly instead of passing all 4 class religion variants into validation.
    const stuGroup = st.group || '';
    const resolved = resolveStudentValidationSubjectCodes({
      student: st,
      classMappings,
      nextSelection: nextSel,
      academicGroups,
    });

    const check = validateStudentSubjectSelection({
      curriculumId: activeCurriculumId,
      className: activeClassObj?.name || st.class || '',
      groupName: stuGroup || 'Common',

      selectedCompulsoryCodes: resolved.selectedCompulsoryCodes,
      selectedCaCodes: resolved.selectedCaCodes,
      fourthSubjectCode: resolved.fourthSubjectCode,
    });

    if (!check.valid) {
      toast.error(check.errors[0]);
      return;
    }

    updateStudent(st.id, {
      optionalSubjectId: nextSel.fourthSubjectCode || undefined,
      subjectSelection: nextSel,
    });
    toast.success('Student subject selection saved');
  };

  return (
    <div className="ewc-card overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-teal-600" />
          <h3 className="text-sm font-bold text-slate-900">
            {'Student-wise Elective & 4th Subject Selection'}
          </h3>
          <span className="text-xs text-slate-500 font-mono">({cohortStudents.length})</span>
        </div>

        {pendingCount > 0 ? (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>
              {`${pendingCount} student(s) have pending subject selections`}
            </span>
          </div>
        ) : cohortStudents.length > 0 ? (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{'All student selections complete'}</span>
          </div>
        ) : null}
      </div>

      {/* Filters */}
      <div className="p-3 border-b border-slate-100 flex flex-wrap items-center gap-2 bg-white">
        <select
          aria-label={'Class'}
          value={selectedClassId}
          onChange={(e) => setSelectedClassId(e.target.value)}
          className="ewc-input ewc-input-sm ewc-input-auto"
        >
          {activeClasses.map((c) => (
            <option key={c.id} value={c.id}>
              {isBn ? c.nameBn || c.name : c.name}
            </option>
          ))}
        </select>

        <select
          aria-label={'Section'}
          value={selectedSectionId}
          onChange={(e) => setSelectedSectionId(e.target.value)}
          className="ewc-input ewc-input-sm ewc-input-auto"
        >
          <option value="all">{'All Sections'}</option>
          {(academicSections || []).map((s) => (
            <option key={s.id} value={s.id}>
              {isBn ? s.nameBn || s.name : s.name}
            </option>
          ))}
        </select>

        <select
          aria-label={'Group'}
          value={selectedGroupId}
          onChange={(e) => setSelectedGroupId(e.target.value)}
          className="ewc-input ewc-input-sm ewc-input-auto"
        >
          <option value="all">{'All Groups'}</option>
          {(academicGroups || []).map((g) => (
            <option key={g.id} value={g.id}>
              {isBn ? g.nameBn || g.name : g.name}
            </option>
          ))}
        </select>

        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={'Search name, roll or ID...'}
            className="ewc-input ewc-input-sm w-full pl-8"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="ewc-table w-full text-left">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[11px] font-bold uppercase">
              <th className="py-2.5 px-3 w-16">{'Roll'}</th>
              <th className="py-2.5 px-3">{'Student'}</th>
              <th className="py-2.5 px-3 w-28">{'Group'}</th>
              {caOptions.length > 1 && (
                <th className="py-2.5 px-3 w-52">{'Selective CA (Select 1)'}</th>
              )}
              {(hasScienceChoice || hasHumanitiesChoice) && (
                <th className="py-2.5 px-3 w-52">{'Group Choice (Compulsory)'}</th>
              )}
              {fourthOptions.length > 0 && (
                <th className="py-2.5 px-3 w-52">{'4th (Optional) Subject'}</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {cohortStudents.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-400">
                  {'No students found for this class.'}
                </td>
              </tr>
            ) : (
              cohortStudents.map((st) => {
                const sel = st.subjectSelection || {};
                const currentFourth = sel.fourthSubjectCode || st.optionalSubjectId || '';
                const currentCa = sel.continuousAssessmentCode || '';
                const currentChoice = (sel.electiveSubjectCodes || [])[0] || '';
                const isSci = /science|Science/i.test(st.group || '');
                const isHum = /humanities|/i.test(st.group || '');

                return (
                  <tr key={st.id} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 font-mono font-bold text-slate-700">{st.roll || '—'}</td>
                    <td className="py-2 px-3 font-semibold text-slate-900">
                      {isBn ? st.nameBn || st.name : st.name}
                      <span className="ml-2 text-[10px] font-mono text-slate-400">{st.studentId}</span>
                    </td>
                    <td className="py-2 px-3 text-slate-600">{st.group || ('General')}</td>

                    {caOptions.length > 1 && (
                      <td className="py-2 px-3">
                        <select
                          value={currentCa}
                          onChange={(e) =>
                            applySelectionChange(st, { continuousAssessmentCode: e.target.value || undefined }, currentCa)
                          }
                          className="ewc-input ewc-input-sm w-full"
                        >
                          <option value="">{'— Select —'}</option>
                          {caOptions.map((opt) => (
                            <option key={opt.subjectCode} value={opt.subjectCode}>
                              {opt.subjectCode} · {isBn ? opt.nameBn : opt.name}
                            </option>
                          ))}
                        </select>
                      </td>
                    )}

                    {(hasScienceChoice || hasHumanitiesChoice) && (
                      <td className="py-2 px-3">
                        {isSci && hasScienceChoice ? (
                          <select
                            value={currentChoice}
                            onChange={(e) =>
                              applySelectionChange(
                                st,
                                { electiveSubjectCodes: e.target.value ? [e.target.value] : [] },
                                currentChoice
                              )
                            }
                            className="ewc-input ewc-input-sm w-full"
                          >
                            <option value="">{'— Select —'}</option>
                            <option value="138">138 · {'Biology'}</option>
                            <option value="126">126 · {'Higher Mathematics'}</option>
                          </select>
                        ) : isHum && hasHumanitiesChoice ? (
                          <select
                            value={currentChoice}
                            onChange={(e) =>
                              applySelectionChange(
                                st,
                                { electiveSubjectCodes: e.target.value ? [e.target.value] : [] },
                                currentChoice
                              )
                            }
                            className="ewc-input ewc-input-sm w-full"
                          >
                            <option value="">{'— Select —'}</option>
                            <option value="141">141 · {'Economics'}</option>
                            <option value="140">140 · {'Civics & Citizenship'}</option>
                          </select>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    )}

                    {fourthOptions.length > 0 && (
                      <td className="py-2 px-3">
                        <select
                          value={currentFourth}
                          onChange={(e) =>
                            applySelectionChange(st, { fourthSubjectCode: e.target.value || undefined }, currentFourth)
                          }
                          className="ewc-input ewc-input-sm w-full"
                        >
                          <option value="">{'— Select —'}</option>
                          {fourthOptions
                            .filter((opt) => opt.subjectCode !== currentChoice)
                            .map((opt) => (
                              <option key={opt.subjectCode} value={opt.subjectCode}>
                                {opt.subjectCode} · {isBn ? opt.nameBn : opt.name}
                              </option>
                            ))}
                        </select>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
