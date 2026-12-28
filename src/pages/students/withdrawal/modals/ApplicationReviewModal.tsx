import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  FileCheck2,
  RotateCcw,
} from 'lucide-react';
import { Modal } from '../../../../components/common/Modal';
import { useAppStore } from '../../../../store/useAppStore';
import { checkPermission } from '../../../../security/guard';
import {
  TransferApplication,
  TransferCertificateRecord,
  WithdrawalModuleSettings,
} from '../../../../types/withdrawal';
import {
  APPLICANT_RELATION_LABELS_BN,
  APPLICATION_STATUS_LABELS_BN,
} from '../../../../services/withdrawalDefaults';
import {
  composeFinancialClearanceStatementBn,
  formatBengaliDobForTc,
  formatDateLongBn,
  resolveInstitutionHeadmaster,
  resolveStudentAddressParts,
} from '../../../../services/withdrawalResolvers';
import {
  issueTransferCertificate,
  recordFinancialClearanceDecision,
  refreshApplicationVerificationData,
  reverseStudentWithdrawal,
  transitionApplicationStatus,
} from '../../../../services/withdrawalService';
import { toast } from '../../../../utils/toast';

interface ApplicationReviewModalProps {
  application: TransferApplication | null;
  settings: WithdrawalModuleSettings;
  onClose: () => void;
  onUpdated: (app: TransferApplication) => void;
  onCertificateIssued: (cert: TransferCertificateRecord) => void;
  onOpenCertificate: (certificateId: string) => void;
}

export const ApplicationReviewModal: React.FC<ApplicationReviewModalProps> = ({
  application,
  settings,
  onClose,
  onUpdated,
  onCertificateIssued,
  onOpenCertificate,
}) => {
  const { students, staff, institution, examTerms, examResults, learnedLocations } = useAppStore();

  const [busy, setBusy] = useState(false);
  const [reviewNotes, setreviewtes] = useState(application?.reviewNotes || '');
  const [decisionReason, setDecisionReason] = useState('');
  const [activeDecisionPrompt, setActiveDecisionPrompt] = useState<
    null | 'correction_required' | 'rejected' | 'cancelled' | 'reverse_withdrawal'
  >(null);

  // Financial clearance form state (only used when accountant/admin explicitly clears)
  const [showFinanceForm, setShowFinanceForm] = useState(false);
  const [clearanceType, setClearanceType] = useState<'manual_verified' | 'authorized_waiver'>(
    'manual_verified'
  );
  const [paidUpToDate, setPaidUpToDate] = useState(
    application?.financialClearance?.paidUpToDate || new Date().toISOString().split('T')[0]
  );
  const [clearanceNote, setClearanceNote] = useState('');

  // Issuance options state (only shown when application is approved)
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [delegatedStaffId, setDelegatedStaffId] = useState('');
  const [includeDigitalSig, setIncludeDigitalSig] = useState(settings.includeDigitalSignatureOnTc);

  const student = useMemo(
    () => (application ? students.find((s) => s.id === application.studentId) : undefined),
    [application, students]
  );

  const address = useMemo(
    () => (student ? resolveStudentAddressParts(student, learnedLocations) : null),
    [student, learnedLocations]
  );

  const headmaster = useMemo(
    () => resolveInstitutionHeadmaster(institution, staff, delegatedStaffId || undefined),
    [institution, staff, delegatedStaffId]
  );

  const studentExamTerms = useMemo(() => {
    if (!student) return [];
    const rows = examResults.filter(
      (r) =>
        r.studentId === student.id ||
        r.studentDbId === student.id ||
        (student.studentId && r.studentId === student.studentId)
    );
    return examTerms.filter((t) => rows.some((r) => r.examId === t.id));
  }, [student, examResults, examTerms]);

  if (!application) return null;

  const canReview = checkPermission('withdrawal:review');
  const canApprove = checkPermission('withdrawal:approve');
  const canClearFinance = checkPermission('withdrawal:financial_clear');
  const canIssue = checkPermission('withdrawal:issue');
  const canRevoke = checkPermission('withdrawal:revoke_correct');
  const canCreate = checkPermission('withdrawal:create');

  const academic = application.academicAssessment;
  const finance = application.financialClearance;
  const reasonLabel =
    settings.withdrawalReasons.find((r) => r.id === application.reasonId)?.labelBn ||
    application.reasonId;

  const handleRefreshVerification = async (newTermId?: string) => {
    setBusy(true);
    try {
      const refreshed = await refreshApplicationVerificationData(
        application.id,
        newTermId ?? application.selectedExamTermId
      );
      onUpdated(refreshed);
      toast.success('Academic and financial information not found.');
    } catch (err: any) {
      toast.error(err?.message || 'Details could not be updated.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordFinance = async () => {
    setBusy(true);
    try {
      const updated = await recordFinancialClearanceDecision(application.id, {
        status: clearanceType,
        paidUpToDate,
        clearanceNote,
      });
      onUpdated(updated);
      setShowFinanceForm(false);
      setClearanceNote('');
      toast.success('Financial document saved.');
    } catch (err: any) {
      toast.error(err?.message || 'Financial document could not be saved.');
    } finally {
      setBusy(false);
    }
  };

  const handleTransition = async (
    target: TransferApplication['status'],
    reason?: string
  ) => {
    setBusy(true);
    try {
      const updated = await transitionApplicationStatus(application.id, target, {
        reason,
        reviewNotes,
      });
      onUpdated(updated);
      setActiveDecisionPrompt(null);
      setDecisionReason('');
      toast.success(`Application status changed to "${APPLICATION_STATUS_LABELS_BN[target]}".`);
    } catch (err: any) {
      toast.error(err?.message || 'Status could not be changed.');
    } finally {
      setBusy(false);
    }
  };

  const handleIssueCertificate = async () => {
    setBusy(true);
    try {
      const cert = await issueTransferCertificate(application.id, {
        issueDate,
        delegatedSignatoryStaffId: delegatedStaffId || undefined,
        includeDigitalSignature: includeDigitalSig,
      });
      toast.success(`Transfer certificate issued (no. ${cert.tcNumber})`);
      onCertificateIssued(cert);
    } catch (err: any) {
      toast.error(err?.message || 'Certificate could not be issued.');
    } finally {
      setBusy(false);
    }
  };

  const handleReverseWithdrawal = async () => {
    setBusy(true);
    try {
      await reverseStudentWithdrawal(application.id, decisionReason);
      toast.success('Student withdrawal reversed.');
      setActiveDecisionPrompt(null);
      setDecisionReason('');
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Withdrawal could not be cancelled.');
    } finally {
      setBusy(false);
    }
  };

  const isLocked =
    application.status === 'issued' ||
    application.status === 'delivered' ||
    application.status === 'completed' ||
    application.status === 'revoked';

  return (
    <Modal
      isOpen={Boolean(application)}
      onClose={onClose}
      title={`Application review — ${application.applicationNo}`}
      description={`Current Status: ${APPLICATION_STATUS_LABELS_BN[application.status]} • : ${
        application.source === 'public_website' ? 'Online and' : 'Internal Office'

      }`}
      maxWidth="4xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {!isLocked && canReview && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleRefreshVerification()}
                className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Information Verification
              </button>
            )}
            {application.withdrawalEffectiveAt &&
              !application.withdrawalReversedAt &&
              canRevoke && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setActiveDecisionPrompt('reverse_withdrawal')}
                  className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reverse withdrawal
                </button>
              )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Contextual Actions Strictly Based on Status & Permissions */}
            {application.status === 'draft' && canCreate && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setActiveDecisionPrompt('cancelled')}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleTransition('submitted')}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                >
                  Submitted Day
                </button>
              </>
            )}

            {application.status === 'submitted' && canReview && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTransition('under_review')}
                className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
              >
                Start review
              </button>
            )}

            {application.status === 'correction_required' && canCreate && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTransition('submitted')}
                className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
              >
                Deadline for submitting the correction
              </button>
            )}

            {application.status === 'under_review' && (
              <>
                {canReview && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setActiveDecisionPrompt('correction_required')}
                    className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer"
                  >
                    For correction
                  </button>
                )}
                {canApprove && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setActiveDecisionPrompt('rejected')}
                      className="ewc-btn ewc-btn-danger ewc-btn-sm cursor-pointer"
                    >
                      Name
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleTransition('approved')}
                      className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                    >
                      Approval
                    </button>
                  </>
                )}
              </>
            )}

            {application.status === 'rejected' && canReview && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTransition('under_review')}
                className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
              >
                Approve
              </button>
            )}

            {application.status === 'approved' && canIssue && (
              <button
                type="button"
                disabled={busy}
                onClick={handleIssueCertificate}
                className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                {busy ? 'Issuing...' : 'Issue transfer certificate'}
              </button>
            )}

            {application.certificateId && (
              <button
                type="button"
                onClick={() => onOpenCertificate(application.certificateId!)}
                className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
              >
                View certificate
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Inline Reason Prompt when returning/rejecting/cancelling/reversing */}
        {activeDecisionPrompt && (
          <div className="bg-amber-50 border border-amber-300 rounded-lg p-3.5 space-y-2.5">
            <div className="text-xs font-bold text-amber-900">
              {activeDecisionPrompt === 'correction_required' && 'Reason for sending back for correction '}
              {activeDecisionPrompt === 'rejected' && 'Application Names Dones Reason '}
              {activeDecisionPrompt === 'cancelled' && 'Application Cancels Reason '}
              {activeDecisionPrompt === 'reverse_withdrawal' && 'Reason for reversing the withdrawal'}
            </div>
            <textarea
              rows={2}
              value={decisionReason}
              onChange={(e) => setDecisionReason(e.target.value)}
              className="ewc-input w-full"
              placeholder="Enter the reason..."
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveDecisionPrompt(null);
                  setDecisionReason('');
                }}
                className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
              >
                excluded Day
              </button>
              <button
                type="button"
                disabled={busy || !decisionReason.trim()}
                onClick={() =>
                  activeDecisionPrompt === 'reverse_withdrawal'

                    ? handleReverseWithdrawal()
                    : handleTransition(activeDecisionPrompt, decisionReason)
                }
                className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer"
              >
                Confirm
              </button>
            </div>
          </div>
        )}

        {/* Group 1: Student Identity */}
        <section className="border border-slate-200 rounded-lg p-4 space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            1. Student after (Main Database From )
          </h4>
          {student ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block">Student name</span>
                <span className="font-semibold text-slate-900">
                  {student.nameBn || student.name}
                  {student.name && student.nameBn && ` (${student.name})`}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Father Name</span>
                <span className="font-semibold text-slate-900">
                  {student.fatherNameBn || student.fatherName || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Mother Name</span>
                <span className="font-semibold text-slate-900">
                  {student.motherNameBn || student.motherName || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Student ID and admission year</span>
                <span className="font-mono font-semibold text-slate-900">
                  {student.studentId}{' '}
                  {student.admissionYear || student.year
                    ? `(${String(student.admissionYear || student.year || '')})`
                    : ''}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Date of Birth (Admission )</span>
                <span className="font-semibold text-slate-900">
                  {formatBengaliDobForTc(student.dateOfBirth) || (
                    <span className="text-rose-600">Absent</span>
                  )}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Current Address</span>
                <span className="text-slate-800">{address?.formattedBn || '—'}</span>
              </div>
            </div>
          ) : (
            <div className="text-xs text-rose-600">Student record not found.</div>
          )}
        </section>

        {/* Group 2: Academic Verification */}
        <section className="border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              2. Academic Information and Exam's Results Verification
            </h4>
            {!isLocked && canReview && studentExamTerms.length > 0 && (
              <select
                value={application.selectedExamTermId || ''}
                onChange={(e) => handleRefreshVerification(e.target.value || undefined)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value=""> applicable Exam</option>
                {studentExamTerms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nameBn || t.name} ({String(t.year)})
                  </option>
                ))}
              </select>
            )}
          </div>

          {academic && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block">Session / Session</span>
                  <span className="font-semibold text-slate-900">
                    {String(academic.sessionName || '—')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Class, Section and Roll</span>
                  <span className="font-semibold text-slate-900">
                    {academic.classNameBn}
                    {academic.sectionNameBn ? ` (${academic.sectionNameBn})` : ''}, Roll{' '}
                    {String(academic.classRoll || '—')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Board stration</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {academic.boardRegistrationNo || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Results and Merit position</span>
                  <span className="font-semibold text-slate-900">
                    {academic.isResultFinalized
                      ? `${academic.isPassed ? 'Expired' : ''}${
                          academic.meritPosition
                            ? ` (Merit position: ${String(academic.meritPosition)})`
                            : ''
                        }${
                          academic.promotedToClassNameBn
                            ? ` → ${academic.promotedToClassNameBn}`
                            : ''
                        }`
                      : ' Results none'}
                  </span>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded p-2.5 text-xs text-slate-800 leading-relaxed">
                <span className="font-semibold text-slate-600 block mb-0.5">
                  Academic description shown on the certificate:
                </span>
                {academic.narrativeBn}
              </div>

              {academic.warningsBn.length > 0 && (
                <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <ul className="list-disc pl-4 space-y-0.5">
                    {academic.warningsBn.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </section>

        {/* Group 3: Financial Clearance */}
        <section className="border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              3. fee dues and Document Verification
            </h4>
            {!isLocked && canClearFinance && (
              <button
                type="button"
                onClick={() => setShowFinanceForm((v) => !v)}
                className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
              >
                {showFinanceForm ? 'Close form' : 'Record financial clearance'}
              </button>
            )}
          </div>

          {finance && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block">Status</span>
                {finance.status === 'verified_clear' || finance.status === 'manual_verified' ? (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {finance.status === 'verified_clear' ? 'Cleared in ledger' : 'Verified payment'}
                  </span>
                ) : finance.status === 'authorized_waiver' ? (
                  <span className="inline-flex items-center gap-1 font-bold text-sky-700">
                    <ShieldCheck className="w-3.5 h-3.5" /> Approved Document
                  </span>
                ) : finance.status === 'dues_outstanding' ? (
                  <span className="inline-flex items-center gap-1 font-bold text-rose-700">
                    <AlertTriangle className="w-3.5 h-3.5" />  to 
                  </span>
                ) : (
                  <span className="font-semibold text-amber-700">financial ledger Incomplete</span>
                )}
              </div>
              <div>
                <span className="text-slate-500 block">Total  / Payment</span>
                <span className="font-semibold text-slate-900">
                  {String((finance.totalBilledMinor / 100).toFixed(0))}  /{' '}
                  {String((finance.totalPaidMinor / 100).toFixed(0))} 
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">  to</span>
                <span
                  className={`font-bold ${
                    finance.netBalanceDueMinor > 0 ? 'text-rose-700' : 'text-emerald-700'

                  }`}
                >
                  {String((finance.netBalanceDueMinor / 100).toFixed(2))} 
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Final payment date</span>
                <span className="font-semibold text-slate-900">
                  {finance.paidUpToDate ? formatDateLongBn(finance.paidUpToDate) : '—'}
                </span>
              </div>
            </div>
          )}

          {finance && composeFinancialClearanceStatementBn(finance) && (
            <div className="text-xs bg-emerald-50/70 border border-emerald-200 rounded px-3 py-2 text-emerald-900">
              Certificate's financial : <strong>{composeFinancialClearanceStatementBn(finance)}</strong>
            </div>
          )}

          {finance?.clearanceNote && (
            <div className="text-xs text-slate-600">
              comment ({finance.clearedByName}): {finance.clearanceNote}
            </div>
          )}

          {showFinanceForm && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Document type
                  </label>
                  <select
                    value={clearanceType}
                    onChange={(e) =>
                      setClearanceType(e.target.value as 'manual_verified' | 'authorized_waiver')
                    }
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="manual_verified">
                      Verified and dues paid (offline / cash)
                    </option>
                    <option value="authorized_waiver">
                       by Approved financial and/Document
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Date up to which fees are paid
                  </label>
                  <input
                    type="date"
                    value={paidUpToDate}
                    onChange={(e) => setPaidUpToDate(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                   to /  Number and comment *
                </label>
                <input
                  type="text"
                  value={clearanceNote}
                  onChange={(e) => setClearanceNote(e.target.value)}
                  placeholder="e.g. Cash book page 42, receipt no. 1084 — all fees paid up to December 2025."
                  className="ewc-input ewc-input-sm w-full"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={busy || !clearanceNote.trim()}
                  onClick={handleRecordFinance}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                >
                  Document Save
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Group 4: Application Details, Review Notes & Issuance Options */}
        <section className="border border-slate-200 rounded-lg p-4 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            4. Application's Information and Decision
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <span className="text-slate-500 block">Applicant and </span>
              <span className="font-semibold text-slate-900">
                {application.applicantName} ({APPLICANT_RELATION_LABELS_BN[application.applicantRelation]})
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Mobile and application date</span>
              <span className="font-semibold text-slate-900">
                <span className="font-mono">{application.applicantMobile}</span> •{' '}
                {formatDateLongBn(application.applicationDate)}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Reason for withdrawal</span>
              <span className="font-semibold text-slate-900">
                {reasonLabel}
                {application.reasonCustomNote ? ` (${application.reasonCustomNote})` : ''}
              </span>
            </div>
          </div>

          {!isLocked && canReview && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                review comment (Internal)
              </label>
              <textarea
                rows={2}
                value={reviewNotes}
                onChange={(e) => setreviewtes(e.target.value)}
                className="ewc-input ewc-input-sm w-full"
                placeholder="Verification-Selection related to Internal Note..."
              />
            </div>
          )}

          {/* Issuance Options Panel when Approved */}
          {application.status === 'approved' && canIssue && (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3.5 space-y-3">
              <div className="text-xs font-bold text-emerald-900">
                Transfer Certificate (TC)  Prepared
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    SignatureDoer Institution Head / 
                  </label>
                  <select
                    value={delegatedStaffId}
                    onChange={(e) => setDelegatedStaffId(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="">
                      : {headmaster.nameBn || 'Head of school'} ({headmaster.designationBn})
                    </option>
                    {staff
                      .filter((s) => !s.status || s.status === 'active')
                      .map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.nameBn || st.name} — {st.designationBn || st.designation}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeDigitalSig}
                      onChange={(e) => setIncludeDigitalSig(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Approved Digital Signature Add
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Compact Audit Trail */}
          {application.auditTrail.length > 0 && (
            <div className="pt-2 border-t border-slate-100">
              <div className="text-[11px] font-bold text-slate-500 mb-1.5">Activity history</div>
              <div className="space-y-1 max-h-28 overflow-y-auto text-[11px] text-slate-600">
                {application.auditTrail.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-2">
                    <span>
                      <strong className="text-slate-800">{entry.actorName}</strong>: {entry.action}
                      {entry.note ? ` — ${entry.note}` : ''}
                    </span>
                    <span className="font-mono text-slate-400 shrink-0">
                      {new Date(entry.timestamp).toLocaleString('en-GB')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </Modal>
  );
};
