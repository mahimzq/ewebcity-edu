/**
 * Report Cards Module
 * Cameroon primary progress report booklet (MINEDUB 2018), English or French edition.
 */
import React, { useMemo, useState } from 'react';
import { Search, Eye, Languages } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { CameroonReportCard } from '../components/reportcard/CameroonReportCard';
import { getActiveCountryProfile, getClassDef } from '../constants/countryProfiles';
import { findClass } from '../utils/academicRelations';

type View = 'list' | 'preview';

/** MINEDUB levels: Level I (Class 1–2 / SIL–CP), Level II (Class 3–4 / CE1–CE2), Level III (Class 5–6 / CM1–CM2). */
function primaryLevelFor(classId?: string, className?: string): string {
  const def = (classId && getClassDef(classId)) || undefined;
  const order = def?.order ?? Number((className || '').match(/\d+/)?.[0] || 0);
  if (order >= 5) return 'III';
  if (order >= 3) return 'II';
  return 'I';
}

export default function ReportCards() {
  const [view, setView] = useState<View>('list');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const country = getActiveCountryProfile();
  const [lang, setLang] = useState<'en' | 'fr'>(country.reportLanguage);

  const { students, academicClasses, institution, classTeacherAssignments } = useAppStore();
  const classes = academicClasses || [];

  const filteredStudents = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return (students || []).filter(s => {
      if (classFilter) {
        const cls = findClass(s.classId || s.class, classes);
        if (cls?.id !== classFilter) return false;
      }
      if (!q) return true;
      return (
        (s.name || '').toLowerCase().includes(q) ||
        (s.studentId || '').toLowerCase().includes(q) ||
        (s.roll || '').toLowerCase().includes(q)
      );
    });
  }, [students, searchQuery, classFilter, classes]);

  const selectedStudent = (students || []).find(s => s.id === selectedStudentId);

  if (view === 'preview' && selectedStudent) {
    const cls = findClass(selectedStudent.classId || selectedStudent.class, classes);
    const teacher = (classTeacherAssignments || []).find(
      a => a.classId === cls?.id && (!a.sectionId || a.sectionId === selectedStudent.sectionId)
    );
    const year = new Date().getFullYear();

    return (
      <CameroonReportCard
        lang={lang}
        student={{
          name: selectedStudent.name || selectedStudent.nameBn || '—',
          dateOfBirth: selectedStudent.dateOfBirth,
          photo: selectedStudent.photo,
          className: cls?.name || selectedStudent.class || '',
          level: primaryLevelFor(cls?.id, cls?.name || selectedStudent.class),
          schoolYear: selectedStudent.session || `${year}/${year + 1}`,
          classTeacher: teacher?.teacherName || '',
          healthStatus: selectedStudent.disability || '',
        }}
        school={{
          name: institution?.name || 'School',
          logo: institution?.logoUrl || institution?.logo,
          subdivision: institution?.subdivision || '',
          division: institution?.district || '',
          region: institution?.division || '',
          phone: institution?.mobile || '',
          email: institution?.email || '',
          address: institution?.address || '',
        }}
        onBack={() => {
          setView('list');
          setSelectedStudentId(null);
        }}
      />
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="bg-gradient-to-r from-indigo-600 to-indigo-800 rounded-2xl p-6 text-white">
        <p className="text-xs font-semibold tracking-widest uppercase opacity-80 mb-1">eWebCity Edu · Report Cards</p>
        <h1 className="text-2xl font-bold">Report Cards</h1>
        <p className="text-sm opacity-80 mt-1">
          Primary school progress report booklet (MINEDUB 2018 curriculum) in English or French.
        </p>
      </div>

      <div className="ewc-card flex flex-wrap items-center gap-3 p-4">
        <Languages className="w-4 h-4 text-indigo-600" />
        <span className="text-sm font-medium">Booklet language</span>
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-700 p-1 rounded-lg text-sm font-semibold">
          {(['en', 'fr'] as const).map(l => (
            <button
              key={l}
              type="button"
              onClick={() => setLang(l)}
              className={`px-3 py-1 rounded-md transition-colors ${lang === l ? 'bg-indigo-600 text-white' : 'hover:bg-slate-200 dark:hover:bg-slate-600'}`}
            >
              {l === 'en' ? 'English' : 'Français'}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500">
          Default for {country.countryName} ({country.systemName}): {country.reportLanguage === 'fr' ? 'Français' : 'English'}
        </span>
      </div>

      <div className="ewc-card p-6">
        <h3 className="text-lg font-semibold mb-4">Choose a pupil</h3>
        <div className="flex flex-wrap gap-3 mb-4">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Name, student ID or roll no."
              className="ewc-input w-full pl-9"
            />
          </div>
          <select
            value={classFilter}
            onChange={e => setClassFilter(e.target.value)}
            className="ewc-input ewc-input-auto"
          >
            <option value="">All classes</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="ewc-table w-full">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700">
                <th className="text-left py-2 px-3 font-medium text-slate-500 uppercase text-xs">Pupil</th>
                <th className="text-left py-2 px-3 font-medium text-slate-500 uppercase text-xs">Student ID</th>
                <th className="text-left py-2 px-3 font-medium text-slate-500 uppercase text-xs">Class</th>
                <th className="text-left py-2 px-3 font-medium text-slate-500 uppercase text-xs">Session</th>
                <th className="text-right py-2 px-3"></th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.slice(0, 100).map(s => {
                const cls = findClass(s.classId || s.class, classes);
                return (
                  <tr key={s.id} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-700/30">
                    <td className="py-3 px-3 font-medium">{s.name || s.nameBn || '—'}</td>
                    <td className="py-3 px-3 text-slate-500">{s.studentId || s.id}</td>
                    <td className="py-3 px-3">{cls?.name || s.class || '-'}</td>
                    <td className="py-3 px-3 text-slate-500">{s.session || '-'}</td>
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => {
                          setSelectedStudentId(s.id);
                          setView('preview');
                        }}
                        className="ewc-btn ewc-btn-primary ewc-btn-sm"
                      >
                        <Eye className="w-3.5 h-3.5" /> Open report card
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredStudents.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No pupils found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
