import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  Save,
  Users,
  XCircle,
} from 'lucide-react';
import { ModulePageHeader } from '../../components/common/ModulePageHeader';
import { KpiStrip } from '../../components/ui/KpiStrip';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useStudentAttendanceStore } from '../../store/useStudentAttendanceStore';
import { StudentAttendance } from '../../types';
import { isClassMatch, isSectionMatch } from '../../utils/academicRelations';
import { generateId } from '../../utils/generateId';
import { exportInstitutionalTablePdf } from '../../utils/institutionalPrintPdf';
import { exportSecureSpreadsheet } from '../../utils/secureSpreadsheet';
import { isActiveStudent } from '../../utils/studentStatus';
import { toast } from '../../utils/toast';

export default function StudentAttendanceWorkspace() {
  const language = useAppStore((state) => state.language);
  const institution = useAppStore((state) => state.institution);
  const staff = useAppStore((state) => state.staff);
  const academicClasses = useAppStore((state) => state.academicClasses) || [];
  const academicSections = useAppStore((state) => state.academicSections) || [];
  const students = useAppStore((state) => state.students) || [];
  const currentUser = useAuthStore((state) => state.currentUser);

  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? String(v) : String(v));

  const { loadAttendance, saveAttendance, attendanceRecords, loading } =
    useStudentAttendanceStore();

  const [selectedClass, setSelectedClass] = useState<string>('');
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );

  const [localRecords, setLocalRecords] = useState<Record<string, StudentAttendance>>({});
  const [unsavedChanges, setUnsavedChanges] = useState(false);

  // Auto-select first class on initial mount
  useEffect(() => {
    if (!selectedClass && academicClasses.length > 0) {
      setSelectedClass(academicClasses[0].id);
    }
  }, [academicClasses, selectedClass]);

  // Include global sections (where s.classId is undefined) as well as class-specific sections
  const availableSections = useMemo(
    () =>
      academicSections.filter(
        (s) => !(s as { classId?: string }).classId || (s as { classId?: string }).classId === selectedClass
      ),
    [academicSections, selectedClass]
  );

  const targetStudents = useMemo(() => {
    if (!selectedClass) return [];
    return students
      .filter(
        (s) =>
          isActiveStudent(s) &&
          isClassMatch(s, selectedClass, academicClasses) &&
          (selectedSection === 'all' || isSectionMatch(s, selectedSection, academicSections))
      )
      .sort((a, b) => (parseInt(a.roll, 10) || 999999) - (parseInt(b.roll, 10) || 999999));
  }, [students, selectedClass, selectedSection, academicClasses, academicSections]);

  useEffect(() => {
    if (selectedClass && selectedDate) {
      loadAttendance(selectedClass, selectedSection, selectedDate);
    }
  }, [selectedClass, selectedSection, selectedDate, loadAttendance]);

  useEffect(() => {
    const map: Record<string, StudentAttendance> = {};
    attendanceRecords.forEach((r) => {
      map[r.studentId] = r;
    });
    setLocalRecords(map);
    setUnsavedChanges(false);
  }, [attendanceRecords]);

  const actorName = currentUser?.name || currentUser?.username || 'Teacher';

  const handleStatusChange = (
    studentId: string,
    studentSectionId: string | undefined,
    status: StudentAttendance['status']

  ) => {
    const now = new Date().toISOString();
    setLocalRecords((prev) => {
      const existing = prev[studentId];
      return {
        ...prev,
        [studentId]: {
          id: existing?.id || generateId('att_'),
          studentId,
          classId: selectedClass,
          sectionId:
            selectedSection !== 'all'

              ? selectedSection
              : studentSectionId || 'all',
          date: selectedDate,
          status,
          note: existing?.note,
          createdAt: existing?.createdAt || now,
          updatedAt: now,
          recordedBy: actorName,
        },
      };
    });
    setUnsavedChanges(true);
  };

  const handleNoteChange = (studentId: string, note: string) => {
    const now = new Date().toISOString();
    setLocalRecords((prev) => {
      const existing = prev[studentId];
      if (!existing) {
        return {
          ...prev,
          [studentId]: {
            id: generateId('att_'),
            studentId,
            classId: selectedClass,
            sectionId: selectedSection,
            date: selectedDate,
            status: 'present',

            note,
            createdAt: now,
            updatedAt: now,
            recordedBy: actorName,
          },
        };
      }
      return {
        ...prev,
        [studentId]: {
          ...existing,
          note,
          updatedAt: now,
        },
      };
    });
    setUnsavedChanges(true);
  };

  const markAll = (status: StudentAttendance['status']) => {
    const now = new Date().toISOString();
    const map: Record<string, StudentAttendance> = { ...localRecords };
    targetStudents.forEach((student) => {
      const existing = map[student.id];
      map[student.id] = {
        id: existing?.id || generateId('att_'),
        studentId: student.id,
        classId: selectedClass,
        sectionId:
          selectedSection !== 'all'

            ? selectedSection
            : student.sectionId || 'all',
        date: selectedDate,
        status,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        recordedBy: actorName,
        note: existing?.note,
      };
    });
    setLocalRecords(map);
    setUnsavedChanges(true);
  };

  const handleSave = async () => {
    const relevant = targetStudents
      .map((s) => localRecords[s.id])
      .filter(Boolean);
    if (relevant.length === 0) {
      toast.error('Mark attendance first.');
      return;
    }
    await saveAttendance(relevant);
    setUnsavedChanges(false);
    toast.success(
      'Attendance saved successfully!'
    );
  };

  const stats = useMemo(() => {
    let present = 0;
    let absent = 0;
    let lateLeave = 0;
    targetStudents.forEach((s) => {
      const st = localRecords[s.id]?.status;
      if (st === 'present') present += 1;
      else if (st === 'absent') absent += 1;
      else if (st === 'late' || st === 'leave') lateLeave += 1;
    });
    return { present, absent, lateLeave, unmarked: targetStudents.length - present - absent - lateLeave };
  }, [targetStudents, localRecords]);

  const selectedClassObj = academicClasses.find((c) => c.id === selectedClass);
  const selectedSecObj = academicSections.find((s) => s.id === selectedSection);

  const statusLabel = (st?: StudentAttendance['status']) => {
    if (st === 'present') return 'Present';
    if (st === 'absent') return 'Absent';
    if (st === 'late') return 'Late';
    if (st === 'leave') return 'Leave';
    return 'Unmarked';
  };

  const handleExportPdf = async () => {
    const clsTitle = selectedClassObj
      ? isBn
        ? selectedClassObj.nameBn || selectedClassObj.name
        : selectedClassObj.name
      : '';
    const secTitle = selectedSecObj
      ? isBn
        ? selectedSecObj.nameBn || selectedSecObj.name
        : selectedSecObj.name
      : 'All Sections';

    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      title: `Daily Attendance Sheet — ${clsTitle}`,
      subtitle: `${'Section'}: ${secTitle} • ${
        'Date'
      }: ${fmt(selectedDate)} • ${'Present'}: ${fmt(stats.present)} / ${fmt(
        targetStudents.length
      )}`,
      columns: [
        { header: 'Roll', align: 'center', width: '65px' },
        { header: 'Student ID', width: '95px' },
        { header: 'Student Name' },
        { header: 'Section', align: 'center', width: '85px' },
        { header: 'Attendance', align: 'center', width: '95px' },
        { header: 'Remarks', width: '135px' },
      ],
      rows: targetStudents.map((st) => [
        fmt(st.roll || '-'),
        st.studentId,
        isBn ? st.nameBn || st.name : st.name,
        st.section || '-',

        statusLabel(localRecords[st.id]?.status),
        localRecords[st.id]?.note || '',

      ]),
      filename: `Student_Attendance_${selectedDate}.pdf`,
      leftSignLabel: 'Class Teacher',

    });
  };

  const handleExportExcel = () => {
    const header = ['Date', 'Class', 'Section', 'Roll', 'Student ID', 'Student Name', 'Status', 'Note'];
    const rows = targetStudents.map((st) => [
      selectedDate,
      selectedClassObj?.name || st.class,
      st.section || '',

      st.roll || '',

      st.studentId,
      st.nameBn || st.name,
      localRecords[st.id]?.status || 'unmarked',

      localRecords[st.id]?.note || '',

    ]);
    exportSecureSpreadsheet([header, ...rows], 'Attendance', `Attendance_${selectedDate}.xlsx`);
  };

  return (
    <div className="space-y-4">
      <ModulePageHeader
        title={'Student Daily Attendance'}
        subtitle={
          'Class & section daily attendance register with instant summary and PDF/Excel export'
        }
        icon={<Calendar className="w-4 h-4" />}
        breadcrumbs={[
          { label: 'Students', to: '/students' },
          { label: 'Attendance' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={targetStudents.length === 0}
              onClick={handleExportPdf}
              className="ewc-btn ewc-btn-outline ewc-btn-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              disabled={targetStudents.length === 0}
              onClick={handleExportExcel}
              className="ewc-btn ewc-btn-secondary ewc-btn-sm"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!unsavedChanges || loading}
              className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{'Save Attendance'}</span>
            </button>
          </div>
        }
      />

      <KpiStrip
        items={[
          {
            id: 'total',

            label: 'Total Cohort',

            value: fmt(targetStudents.length),
            icon: Users,
            accentClass: 'bg-slate-100 text-slate-700',

          },
          {
            id: 'present',

            label: 'Present',

            value: fmt(stats.present),
            icon: CheckCircle2,
            accentClass: 'bg-emerald-50 text-emerald-700',

          },
          {
            id: 'absent',

            label: 'Absent',

            value: fmt(stats.absent),
            icon: XCircle,
            accentClass: 'bg-rose-50 text-rose-700',

          },
          {
            id: 'late_leave',

            label: 'Late / Leave / Unmarked',

            value: `${fmt(stats.lateLeave)} / ${fmt(stats.unmarked)}`,
            icon: Clock,
            accentClass: 'bg-amber-50 text-amber-700',

          },
        ]}
      />

      {/* Filter Bar */}
      <div className="ewc-card p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {'Class *'}
            </label>
            <select
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                setSelectedSection('all');
              }}
              className="ewc-input ewc-input-sm w-full"
            >
              <option value="">{'-- Select Class --'}</option>
              {academicClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {isBn ? c.nameBn || c.name : c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {'Section'}
            </label>
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              disabled={!selectedClass}
              className="ewc-input ewc-input-sm w-full"
            >
              <option value="all">{'All Sections'}</option>
              {availableSections.map((s) => (
                <option key={s.id} value={s.id}>
                  {isBn ? s.nameBn || s.name : s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {'Date'}
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="ewc-input ewc-input-sm w-full"
            />
          </div>
        </div>
      </div>

      {!selectedClass ? (
        <div className="ewc-card p-10 text-center text-xs text-slate-500">
          {'Select a class above to load the attendance register.'}
        </div>
      ) : (
        <div className="ewc-card overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-50">
            <h2 className="text-xs font-bold text-slate-800">
              {`${targetStudents.length} Active Students`}
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => markAll('present')}
                className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer"
              >
                {'Mark All Present'}
              </button>
              <button
                type="button"
                onClick={() => markAll('absent')}
                className="ewc-btn ewc-btn-danger ewc-btn-sm cursor-pointer"
              >
                {'Mark All Absent'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="ewc-table min-w-full">
              <thead className="bg-slate-50 text-slate-600 font-semibold">
                <tr>
                  <th className="px-4 py-2.5 text-left w-20">{'Roll'}</th>
                  <th className="px-4 py-2.5 text-left">{'Student'}</th>
                  <th className="px-4 py-2.5 text-center">{'Status'}</th>
                  <th className="px-4 py-2.5 text-left">{'Note'}</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-100">
                {targetStudents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-10 text-center text-xs text-slate-500">
                      {'No active students found in this class/section.'}
                    </td>
                  </tr>
                ) : (
                  targetStudents.map((student) => {
                    const record = localRecords[student.id];
                    return (
                      <tr key={student.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-2.5 whitespace-nowrap font-mono font-bold text-slate-700">
                          {fmt(student.roll || '-')}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">
                            {isBn ? student.nameBn || student.name : student.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {student.studentId}
                            {student.section ? ` • ${student.section}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap text-center">
                          <div className="inline-flex rounded-lg overflow-hidden border border-slate-200">
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(student.id, student.sectionId, 'present')
                              }
                              className={`px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                                record?.status === 'present'

                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {'Present'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(student.id, student.sectionId, 'absent')
                              }
                              className={`px-2.5 py-1 text-xs font-semibold border-l border-slate-200 transition-colors cursor-pointer ${
                                record?.status === 'absent'

                                  ? 'bg-rose-600 text-white'
                                  : 'bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {'Absent'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(student.id, student.sectionId, 'late')
                              }
                              className={`px-2.5 py-1 text-xs font-semibold border-l border-slate-200 transition-colors cursor-pointer ${
                                record?.status === 'late'

                                  ? 'bg-amber-500 text-white'
                                  : 'bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {'Late'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(student.id, student.sectionId, 'leave')
                              }
                              className={`px-2.5 py-1 text-xs font-semibold border-l border-slate-200 transition-colors cursor-pointer ${
                                record?.status === 'leave'

                                  ? 'bg-sky-600 text-white'
                                  : 'bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {'Leave'}
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <input
                            type="text"
                            value={record?.note || ''}
                            onChange={(e) => handleNoteChange(student.id, e.target.value)}
                            placeholder={'Note...'}
                            className="ewc-input ewc-input-sm w-full min-w-[120px]"
                          />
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
}
