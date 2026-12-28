import React, { useMemo, useState, useEffect } from 'react';
import { getActiveCountryProfile } from '../../../../constants/countryProfiles';
import { Search, UserCheck, AlertCircle, CheckCircle2, FileText } from 'lucide-react';
import { Modal } from '../../../../components/common/Modal';
import { useAppStore } from '../../../../store/useAppStore';
import {
  TransferApplicantRelation,
  TransferApplication,
  WithdrawalModuleSettings,
} from '../../../../types/withdrawal';
import { APPLICANT_RELATION_LABELS_BN } from '../../../../services/withdrawalDefaults';
import {
  resolveStudentAcademicAssessment,
  resolveStudentFinancialClearance,
  formatBengaliDobForTc,
} from '../../../../services/withdrawalResolvers';
import {
  attachSupportingDocumentToApplication,
  createTransferApplication,
} from '../../../../services/withdrawalService';
import { isActiveStudent } from '../../../../utils/studentStatus';
import { findClass, findSection } from '../../../../utils/academicRelations';
import { toast } from '../../../../utils/toast';

interface NewApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: WithdrawalModuleSettings;
  onCreated: (app: TransferApplication) => void;
}

export const NewApplicationModal: React.FC<NewApplicationModalProps> = ({
  isOpen,
  onClose,
  settings,
  onCreated,
}) => {
  const {
    students,
    examTerms,
    examResults,
    subjects,
    gradingRules,
    academicClasses,
    academicSections,
    academicGroups,
    academicSessions,
    masterReligions,
  } = useAppStore();

  const [query, setQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [applicationDate, setApplicationDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [applicantRelation, setApplicantRelation] = useState<TransferApplicantRelation>('father');
  const [applicantName, setApplicantName] = useState('');
  const [applicantMobile, setApplicantMobile] = useState('');
  const [reasonId, setReasonId] = useState(
    settings.withdrawalReasons.find((r) => r.isActive)?.id || 'reason_guardian_wish'

  );
  const [reasonCustomNote, setReasonCustomNote] = useState('');
  const [destinationInstitution, setDestinationInstitution] = useState('');
  const [selectedExamTermId, setSelectedExamTermId] = useState('');
  const [supportingFile, setSupportingFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [financePreview, setFinancePreview] = useState<{
    status: string;
    dueMinor: number;
  } | null>(null);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId),
    [students, selectedStudentId]
  );

  // Search students across name, studentId, fatherName, motherName, class, section, roll, board reg no
  const matchingStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = students.filter((s) => isActiveStudent(s));
    if (!q) return list.slice(0, 12);
    return list
      .filter((s) => {
        const cls = findClass(s.classId || s.class, academicClasses);
        const sec = findSection(s.sectionId || s.section, academicSections);
        const haystack = [
          s.name,
          s.nameBn,
          s.studentId,
          s.fatherName,
          s.fatherNameBn,
          s.motherName,
          s.motherNameBn,
          s.class,
          cls?.name,
          cls?.nameBn,
          s.section,
          sec?.name,
          sec?.nameBn,
          s.roll,
          s.registrationNo,
          s.boardRollNo,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .slice(0, 20);
  }, [students, query, academicClasses, academicSections]);

  // Auto-populate applicant name & contact from authoritative student/guardian record on student or relation change
  useEffect(() => {
    if (!selectedStudent) return;
    if (applicantRelation === 'father') {
      setApplicantName(selectedStudent.fatherNameBn || selectedStudent.fatherName || '');
      setApplicantMobile(
        selectedStudent.fatherMobile ||
          selectedStudent.guardianMobile ||
          selectedStudent.mobile ||
          ''
      );
    } else if (applicantRelation === 'mother') {
      setApplicantName(selectedStudent.motherNameBn || selectedStudent.motherName || '');
      setApplicantMobile(
        selectedStudent.motherMobile ||
          selectedStudent.guardianMobile ||
          selectedStudent.mobile ||
          ''
      );
    } else if (applicantRelation === 'guardian') {
      setApplicantName(
        selectedStudent.guardianName ||
          selectedStudent.fatherNameBn ||
          selectedStudent.fatherName ||
          ''
      );
      setApplicantMobile(
        selectedStudent.guardianMobile ||
          selectedStudent.fatherMobile ||
          selectedStudent.mobile ||
          ''
      );
    } else if (applicantRelation === 'self') {
      setApplicantName(selectedStudent.nameBn || selectedStudent.name || '');
      setApplicantMobile(
        selectedStudent.mobile ||
          selectedStudent.guardianMobile ||
          selectedStudent.fatherMobile ||
          ''
      );
    }
  }, [selectedStudent, applicantRelation]);

  // Live academic preview from authoritative exam records
  const academicPreview = useMemo(() => {
    if (!selectedStudent) return null;
    return resolveStudentAcademicAssessment({
      student: selectedStudent,
      allStudents: students,
      examTerms,
      examResults,
      subjects,
      gradingRules,
      academicClasses,
      academicSections,
      academicGroups,
      academicSessions,
      masterReligions,
      selectedExamTermId: selectedExamTermId || undefined,
    });
  }, [
    selectedStudent,
    students,
    examTerms,
    examResults,
    subjects,
    gradingRules,
    academicClasses,
    academicSections,
    academicGroups,
    academicSessions,
    masterReligions,
    selectedExamTermId,
  ]);

  // Live financial preview from authoritative finance ledgers
  useEffect(() => {
    let active = true;
    if (!selectedStudent) {
      setFinancePreview(null);
      return;
    }
    resolveStudentFinancialClearance(selectedStudent)
      .then((res) => {
        if (active) {
          setFinancePreview({ status: res.status, dueMinor: res.netBalanceDueMinor });
        }
      })
      .catch(() => {
        if (active) setFinancePreview(null);
      });
    return () => {
      active = false;
    };
  }, [selectedStudent]);

  const studentExamTerms = useMemo(() => {
    if (!selectedStudent) return [];
    const rows = examResults.filter(
      (r) =>
        r.studentId === selectedStudent.id ||
        r.studentDbId === selectedStudent.id ||
        (selectedStudent.studentId && r.studentId === selectedStudent.studentId)
    );
    return examTerms.filter((t) => rows.some((r) => r.examId === t.id));
  }, [selectedStudent, examResults, examTerms]);

  const activeReasons = useMemo(
    () => settings.withdrawalReasons.filter((r) => r.isActive),
    [settings.withdrawalReasons]
  );

  const resetForm = () => {
    setQuery('');
    setSelectedStudentId('');
    setApplicantRelation('father');
    setApplicantName('');
    setApplicantMobile('');
    setReasonCustomNote('');
    setDestinationInstitution('');
    setSelectedExamTermId('');
    setSupportingFile(null);
  };

  const handleSubmit = async (saveAsDraft: boolean) => {
    if (!selectedStudent) {
      toast.error('Select a student.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await createTransferApplication({
        studentId: selectedStudent.id,
        source: 'internal',

        applicationDate,
        applicantName,
        applicantRelation,
        applicantMobile,
        reasonId,
        reasonCustomNote,
        destinationInstitution,
        selectedExamTermId: selectedExamTermId || undefined,
        saveAsDraft,
      });

      if (supportingFile) {
        await attachSupportingDocumentToApplication(created.id, supportingFile);
      }

      toast.success(
        saveAsDraft
          ? `Application saved (${created.applicationNo})`
          : `Withdrawal application submitted (${created.applicationNo})`
      );
      resetForm();
      onCreated(created);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Application could not be created.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="New student withdrawal application"
      description="Select a student from the database to create a withdrawal / transfer certificate application."
      maxWidth="3xl"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting || !selectedStudent}
            onClick={() => handleSubmit(true)}
            className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
          >
             Save draft
          </button>
          <button
            type="button"
            disabled={submitting || !selectedStudent}
            onClick={() => handleSubmit(false)}
            className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
          >
            {submitting ? 'Saving...' : 'Submit application'}
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Step 1: Select Authoritative Student */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            Search and select a student (name, ID, father or mother name, class, roll or registration number)
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Such As: , 260701, rule Islam, Roll 11..."
              className="ewc-input w-full pl-9"
            />
          </div>

          {!selectedStudent ? (
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-52 overflow-y-auto">
              {matchingStudents.length === 0 ? (
                <div className="p-4 text-xs text-slate-500 text-center">
                  No students found.
                </div>
              ) : (
                matchingStudents.map((st) => {
                  const cls = findClass(st.classId || st.class, academicClasses);
                  const sec = findSection(st.sectionId || st.section, academicSections);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSelectedStudentId(st.id)}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-50/60 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {st.nameBn || st.name}
                          {st.name && st.nameBn && st.name !== st.nameBn && (
                            <span className="text-xs font-normal text-slate-500 ml-1.5">
                              ({st.name})
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-600 truncate">
                          Father: {st.fatherNameBn || st.fatherName || '—'} • Mother:{' '}
                          {st.motherNameBn || st.motherName || '—'}
                        </div>
                      </div>
                      <div className="text-right shrink-0 text-xs text-slate-700">
                        <div className="font-semibold">
                          {cls?.nameBn || st.class}
                          {sec?.nameBn ? ` (${sec.nameBn})` : ''} • Roll {String(st.roll || '—')}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">{st.studentId}</div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {selectedStudent.nameBn || selectedStudent.name}
                      {selectedStudent.name && selectedStudent.nameBn && (
                        <span className="font-normal text-slate-600 ml-1.5 text-xs">
                          ({selectedStudent.name})
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-600">
                      ID: <span className="font-mono">{selectedStudent.studentId}</span> • Father:{' '}
                      {selectedStudent.fatherNameBn || selectedStudent.fatherName || '—'} • Mother:{' '}
                      {selectedStudent.motherNameBn || selectedStudent.motherName || '—'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStudentId('')}
                  className="text-xs font-medium text-emerald-700 hover:underline shrink-0 cursor-pointer"
                >
                  Change
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500 block">Class and Roll</span>
                  <span className="font-semibold text-slate-800">
                    {academicPreview?.classNameBn || selectedStudent.class}, Roll{' '}
                    {String(selectedStudent.roll || '—')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Date of Birth</span>
                  <span className="font-semibold text-slate-800">
                    {formatBengaliDobForTc(selectedStudent.dateOfBirth) || 'Absent'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Board stration</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {selectedStudent.registrationNo || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">financial Status</span>
                  {financePreview?.status === 'verified_clear' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" /> dues Payment
                    </span>
                  ) : financePreview?.status === 'dues_outstanding' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                      <AlertCircle className="w-3.5 h-3.5" />  to{' '}
                      {String((financePreview.dueMinor / 100).toFixed(0))} 
                    </span>
                  ) : (
                    <span className="font-medium text-amber-700">ledger Verification person(s)</span>
                  )}
                </div>
              </div>

              {academicPreview && academicPreview.warningsBn.length > 0 && (
                <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                  {academicPreview.warningsBn[0]}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Step 2: Withdrawal-Specific Fields Only */}
        {selectedStudent && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-200">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Application date *
              </label>
              <input
                type="date"
                value={applicationDate}
                onChange={(e) => setApplicationDate(e.target.value)}
                className="ewc-input w-full"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Applicant's relationship *
              </label>
              <select
                value={applicantRelation}
                onChange={(e) =>
                  setApplicantRelation(e.target.value as TransferApplicantRelation)
                }
                className="ewc-input w-full"
              >
                {(Object.keys(APPLICANT_RELATION_LABELS_BN) as TransferApplicantRelation[]).map(
                  (rel) => (
                    <option key={rel} value={rel}>
                      {APPLICANT_RELATION_LABELS_BN[rel]}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Applicant name *
              </label>
              <input
                type="text"
                value={applicantName}
                onChange={(e) => setApplicantName(e.target.value)}
                className="ewc-input w-full"
                placeholder="Applicant's name"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contact mobile number *
              </label>
              <input
                type="text"
                value={applicantMobile}
                onChange={(e) => setApplicantMobile(e.target.value)}
                className="ewc-input w-full font-mono"
                placeholder={getActiveCountryProfile().phone.placeholder}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reason for withdrawal *
              </label>
              <select
                value={reasonId}
                onChange={(e) => setReasonId(e.target.value)}
                className="ewc-input w-full"
              >
                {activeReasons.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.labelBn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                 Institution (Optional)
              </label>
              <input
                type="text"
                value={destinationInstitution}
                onChange={(e) => setDestinationInstitution(e.target.value)}
                className="ewc-input w-full"
                placeholder=" Name of the new institution (if known)"
              />
            </div>

            {studentExamTerms.length > 0 && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Relevant exam (normally the last annual exam)
                </label>
                <select
                  value={selectedExamTermId}
                  onChange={(e) => setSelectedExamTermId(e.target.value)}
                  className="ewc-input w-full"
                >
                  <option value="">None (no examination)</option>
                  {studentExamTerms.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nameBn || t.name} ({String(t.year)}) — {t.status}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Additional Description / comment (Optional)
              </label>
              <textarea
                rows={2}
                value={reasonCustomNote}
                onChange={(e) => setReasonCustomNote(e.target.value)}
                className="ewc-input w-full"
                placeholder="person(s) documented comment..."
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Supporting attachment (optional; PDF, JPG or PNG, up to 10 MB)
              </label>
              <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-lg text-xs text-slate-600 hover:bg-slate-50 cursor-pointer">
                <FileText className="w-4 h-4 text-slate-400" />
                <span>{supportingFile ? supportingFile.name : 'Choose file...'}</span>
                <input
                  type="file"
                  accept=".pdf,image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => setSupportingFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
