import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Flag,
  CheckCircle2,
  ShieldCheck,
  Calendar,
  Users,
  Megaphone,
  Edit3,
  RotateCcw,
  Save,
  X,
  FileDown,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { ccaService, HydratedDailyAssemblyLog } from '../../services/ccaService';
import { generateDailyAssemblyLogBookPdf } from '../../utils/ccaPdfGenerator';
import { CcaStudentSearchSelect } from './CcaStudentSearchSelect';

interface DailyAssemblyWorkspaceProps {
  selectedSessionId: string;
}

export const DailyAssemblyWorkspace: React.FC<DailyAssemblyWorkspaceProps> = ({
  selectedSessionId,
}) => {
  const {
    institution,
    academicSessions,
    staff,
    students,
    academicClasses: classes,
    academicSections: sections,
  } = useAppStore();
  const { currentUser } = useAuthStore();

  const [logs, setLogs] = useState<HydratedDailyAssemblyLog[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Form fields for rapid daily entry
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [date, setDate] = useState<string>(todayIso);
  const [conductorTeacherId, setConductorTeacherId] = useState<string>('');
  const [ptInstructorTeacherId, setPtInstructorTeacherId] = useState<string>('');
  const [studentClassFilterId, setStudentClassFilterId] = useState<string>('');
  const [scriptureReaderStudentId, setScriptureReaderStudentId] = useState<string>('');
  const [oathReaderStudentId, setOathReaderStudentId] = useState<string>('');
  const [totalPresentStudents, setTotalPresentStudents] = useState<string>('');
  const [specialAnnouncement, setSpecialAnnouncement] = useState<string>('');

  const showMessage = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  const loadLogs = useCallback(async () => {
    if (!selectedSessionId) return;
    try {
      const list = await ccaService.getDailyAssemblyLogsHydrated(selectedSessionId);
      setLogs(list);
    } catch (err: any) {
      showMessage('error', err?.message || 'The daily assembly register could not be loaded.');
    }
  }, [selectedSessionId]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  // Default conductor & PT teacher if not set
  useEffect(() => {
    if (!conductorTeacherId && staff.length > 0) {
      setConductorTeacherId(staff[0].id);
    }
    if (!ptInstructorTeacherId && staff.length > 0) {
      setPtInstructorTeacherId(staff[0].id);
    }
  }, [staff, conductorTeacherId, ptInstructorTeacherId]);

  const filteredStudents = useMemo(() => {
    return students.filter((st) => {
      if (st.status && st.status !== 'active') return false;
      if (studentClassFilterId && st.classId !== studentClassFilterId) return false;
      return true;
    });
  }, [students, studentClassFilterId]);

  const resetForm = () => {
    setEditingId(undefined);
    setDate(todayIso);
    setConductorTeacherId(staff[0]?.id || '');
    setPtInstructorTeacherId(staff[0]?.id || '');
    setScriptureReaderStudentId('');
    setOathReaderStudentId('');
    setTotalPresentStudents('');
    setSpecialAnnouncement('');
  };

  const handleSelectLogForEdit = (log: HydratedDailyAssemblyLog) => {
    if (log.headmasterVerified) {
      showMessage(
        'error',
        'A record verified by the Head of School cannot be corrected.'
      );
      return;
    }
    setEditingId(log.id);
    setDate(log.date);
    setConductorTeacherId(log.conductorTeacherId);
    setPtInstructorTeacherId(log.ptInstructorTeacherId || '');
    setScriptureReaderStudentId(log.scriptureReaderStudentId || '');
    setOathReaderStudentId(log.oathReaderStudentId || '');
    setTotalPresentStudents(String(log.totalPresentStudents));
    setSpecialAnnouncement(log.specialAnnouncement || '');
  };

  const handleSaveAssemblyLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSessionId) {
      showMessage('error', ' Select a session.');

      return;
    }
    if (!conductorTeacherId) {
      showMessage('error', 'Select the teacher in charge.');

      return;
    }
    if (!scriptureReaderStudentId) {
      showMessage('error', 'Select the student reading the scripture.');

      return;
    }
    if (!oathReaderStudentId) {
      showMessage('error', 'Select the student leading the oath.');

      return;
    }
    if (!ptInstructorTeacherId) {
      showMessage('error', ' Select the teacher leading the exercise.');

      return;
    }
    const presentCount = Number(totalPresentStudents || '0');
    if (Number.isNaN(presentCount) || presentCount < 0) {
      showMessage('error', 'Enter the number of students present.');

      return;
    }

    try {
      await ccaService.saveDailyAssemblyLog({
        id: editingId,
        sessionId: selectedSessionId,
        date,
        conductorTeacherId,
        scriptureReaderStudentId,
        oathReaderStudentId,
        ptInstructorTeacherId,
        totalPresentStudents: presentCount,
        specialAnnouncement: specialAnnouncement.trim() || undefined,
      });

      await loadLogs();
      showMessage(
        'success',
        editingId
          ? 'Daily assembly record corrected.'
          : 'Daily assembly record saved.'
      );
      resetForm();
    } catch (err: any) {
      showMessage('error', err?.message || 'The assembly record could not be saved.');
    }
  };

  const handleVerifyLog = async (logId: string) => {
    try {
      const headTeacher =
        staff.find(
          (s) =>
            s.designation === 'Head Teacher' ||
            s.designationBn === 'Head of School' ||
            s.designation?.toLowerCase().includes('principal')
        ) || staff[0];

      await ccaService.verifyDailyAssemblyLog(
        logId,
        headTeacher?.id,
        currentUser?.id
      );
      await loadLogs();
      if (editingId === logId) {
        resetForm();
      }
      showMessage('success', 'Daily assembly record verified by the Head of School.');

    } catch (err: any) {
      showMessage('error', err?.message || ' The action failed.');
    }
  };

  const getClassNameBn = (classId?: string) => {
    if (!classId) return '';
    const cls = classes.find((c) => c.id === classId);
    return cls?.nameBn || cls?.name || classId;
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50/70 p-3">
      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`mb-2.5 px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between border shrink-0 ${
            feedback.type === 'success'

              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-0 lg:overflow-hidden">
        {/* Left Panel: Rapid Daily Assembly Entry & Correction Form */}
        <form
          onSubmit={handleSaveAssemblyLog}
          className="ewc-card lg:col-span-5 flex flex-col min-h-0"
        >
          <div className="p-3 border-b border-slate-100 flex items-center justify-between shrink-0">
            <div>
              <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Flag className="w-4 h-4 text-emerald-600" />
                <span>
                  {editingId
                    ? 'Daily Assembly Information Revision/Amendment'
                    : 'Quick daily assembly entry '}
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                 Anthem, oath, scripture reading and attendance record
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="ewc-btn ewc-btn-outline ewc-btn-sm"
              >
                <RotateCcw className="w-3 h-3" />
                <span>New entry</span>
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 min-h-0">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assembly date *
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="ewc-input ewc-input-sm w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Present Student Number *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={totalPresentStudents}
                  onChange={(e) => setTotalPresentStudents(e.target.value)}
                  placeholder="Such As: 450"
                  className="ewc-input ewc-input-sm w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Teacher in charge *
                </label>
                <select
                  required
                  value={conductorTeacherId}
                  onChange={(e) => setConductorTeacherId(e.target.value)}
                  className="ewc-input ewc-input-sm w-full"
                >
                  <option value="">— Select a teacher —</option>
                  {staff.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.nameBn || st.name} ({st.designationBn || st.designation})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                   (PT) and and Teacher *
                </label>
                <select
                  required
                  value={ptInstructorTeacherId}
                  onChange={(e) => setPtInstructorTeacherId(e.target.value)}
                  className="ewc-input ewc-input-sm w-full"
                >
                  <option value="">— Select a teacher —</option>
                  {staff.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.nameBn || st.name} ({st.designationBn || st.designation})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Student Reader Selection with Class Filter */}
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  Scripture reader and oath leader
                </span>
                <select
                  value={studentClassFilterId}
                  onChange={(e) => setStudentClassFilterId(e.target.value)}
                  className="ewc-input ewc-input-sm ewc-input-auto"
                >
                  <option value="">All Class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameBn || c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Holy ReligionBook/Scripture Reader Student *
                </label>
                <CcaStudentSearchSelect
                  students={students}
                  classes={classes}
                  sections={sections}
                  selectedClassId={studentClassFilterId}
                  selectedStudentIds={scriptureReaderStudentId ? [scriptureReaderStudentId] : []}
                  onSelectStudentIds={(ids) => setScriptureReaderStudentId(ids[0] || '')}
                  multiple={false}
                  placeholder="Search or select the scripture reader (name or roll)..."
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Oath leader (student) *
                </label>
                <CcaStudentSearchSelect
                  students={students}
                  classes={classes}
                  sections={sections}
                  selectedClassId={studentClassFilterId}
                  selectedStudentIds={oathReaderStudentId ? [oathReaderStudentId] : []}
                  onSelectStudentIds={(ids) => setOathReaderStudentId(ids[0] || '')}
                  multiple={false}
                  placeholder="Search or select the oath reader (name or roll)..."
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                End Declaration / Motto / No (Optional)
              </label>
              <textarea
                rows={2}
                value={specialAnnouncement}
                onChange={(e) => setSpecialAnnouncement(e.target.value)}
                placeholder="For example: guidance on cleanliness and safety awareness..."
                className="ewc-input ewc-input-sm resize-none w-full"
              />
            </div>
          </div>

          <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2 shrink-0">
            <button
              type="submit"
              className="ewc-btn ewc-btn-primary ewc-btn-sm"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {editingId
                  ? 'Save record'
                  : 'Save assembly record'}
              </span>
            </button>
          </div>
        </form>

        {/* Right Panel: Daily Assembly Register Table & Headmaster Verification */}
        <div className="ewc-card lg:col-span-7 flex flex-col min-h-0">
          <div className="p-3 border-b border-slate-100 flex items-center justify-between gap-2 shrink-0">
            <div>
              <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-emerald-600" />
                <span>
                  Daily Assembly Register and  ({String(logs.length)} Day)
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Dateand Base Statement, Attendance'Signatures of the teacher in charge and Head of School's Approval
              </p>
            </div>

            <button
              type="button"
              onClick={async () => {
                try {
                  const ses = academicSessions.find((s) => s.id === selectedSessionId);
                  const sessionName =
                    ses?.name || selectedSessionId.replace('session-', '');

                  await generateDailyAssemblyLogBookPdf({
                    institution,
                    sessionName,
                    logs,
                    staff,
                  });
                  showMessage(
                    'success',
                    'Daily assembly log book PDF downloaded.'
                  );
                } catch (err: any) {
                  showMessage(
                    'error',
                    err?.message || 'The assembly log book PDF could not be created.'

                  );
                }
              }}
              className="ewc-btn ewc-btn-secondary ewc-btn-sm shrink-0"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Assembly log book PDF</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto min-h-0">
            <table className="ewc-table w-full text-left">
              <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                <tr>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Teacher in charge</th>
                  <th className="py-2.5 px-3">ReligionBook/Scripture and Oath Reader</th>
                  <th className="py-2.5 px-3">Attendance and Declaration</th>
                  <th className="py-2.5 px-3 text-right"> Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      No daily assembly records have been saved for this session yet.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                        {String(log.date)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-800">
                          Management: {log.conductorTeacherNameBn}
                        </div>
                        {log.ptInstructorTeacherNameBn && (
                          <div className="text-[11px] text-slate-500">
                            : {log.ptInstructorTeacherNameBn}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-slate-700">
                          ReligionBook/Scripture: {log.scriptureReaderStudentNameBn || '—'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Oath: {log.oathReaderStudentNameBn || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold text-[11px]">
                          <Users className="w-3 h-3" />
                          <span>{String(log.totalPresentStudents)} person(s)</span>
                        </div>
                        {log.specialAnnouncement && (
                          <div className="text-[11px] text-slate-600 mt-1 line-clamp-2 flex items-start gap-1">
                            <Megaphone className="w-3 h-3 text-amber-600 shrink-0 mt-0.5" />
                            <span>{log.specialAnnouncement}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {log.headmasterVerified ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Verified by Head of School</span>
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSelectLogForEdit(log)}
                                className="ewc-btn ewc-btn-outline ewc-btn-sm"
                                title="Edit record"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Revision/Amendment</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleVerifyLog(log.id)}
                                className="ewc-btn ewc-btn-primary ewc-btn-sm"
                                title="Verify as Head of School"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span></span>
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              const confirmed = window.confirm(
                                `Delete the assembly record of ${String(log.date)}?`
                              );
                              if (!confirmed) return;
                              try {
                                await ccaService.deleteDailyAssemblyLog(log.id);
                                if (editingId === log.id) {
                                  resetForm();
                                }
                                await loadLogs();
                                showMessage('success', 'Assembly record deleted successfully.');

                              } catch (err: any) {
                                showMessage('error', err?.message || 'The assembly record could not be deleted.');
                              }
                            }}
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                            title="Delete assembly record "
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
