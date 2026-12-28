import React, { useRef, useState } from 'react';
import {
  Download,
  Printer,
  Send,
  FileText,
  Receipt,
  ShieldAlert,
  Upload,
  CheckCircle2,
  Copy,
  RefreshCcw,
} from 'lucide-react';
import { Modal } from '../../../../components/common/Modal';
import { useAppStore } from '../../../../store/useAppStore';
import { checkPermission } from '../../../../security/guard';
import {
  TransferApplication,
  TransferCertificateRecord,
  TransferCopyType,
  TransferDeliveryRecord,
} from '../../../../types/withdrawal';
import { COPY_TYPE_LABELS_BN } from '../../../../services/withdrawalDefaults';
import {
  attachSignedAcknowledgementReceipt,
  generateOfficialTransferLetter,
  recordCertificateReprint,
  reissueCorrectedCertificate,
  revokeTransferCertificate,
} from '../../../../services/withdrawalService';
import { TransferCertificateDocument } from '../documents/TransferCertificateDocument';
import { OfficialLetterDocument } from '../documents/OfficialLetterDocument';
import { AcknowledgementDocument } from '../documents/AcknowledgementDocument';
import {
  downloadAcknowledgementPdf,
  downloadOfficialLetterPdf,
  downloadTransferCertificatePdf,
  triggerIsolatedPrint,
} from '../utils/withdrawalPdfExporter';
import { toast } from '../../../../utils/toast';

interface CertificateArchiveModalProps {
  certificate: TransferCertificateRecord | null;
  application?: TransferApplication | null;
  delivery?: TransferDeliveryRecord | null;
  onClose: () => void;
  onCertificateUpdated: (cert: TransferCertificateRecord) => void;
  onDeliveryUpdated: (del: TransferDeliveryRecord) => void;
  onRequestDeliver: (cert: TransferCertificateRecord) => void;
}

type ArchiveTab = 'tc' | 'letter' | 'acknowledgement' | 'controls';

export const CertificateArchiveModal: React.FC<CertificateArchiveModalProps> = ({
  certificate,
  application,
  delivery,
  onClose,
  onCertificateUpdated,
  onDeliveryUpdated,
  onRequestDeliver,
}) => {
  const { institution } = useAppStore();
  const [activeTab, setActiveTab] = useState<ArchiveTab>('tc');
  const [selectedCopyType, setSelectedCopyType] = useState<TransferCopyType>('original');
  const [reprintReason, setReprintReason] = useState('');
  const [busy, setBusy] = useState(false);

  // Official Letter form state (recipient is derived from application or explicitly entered — never invented)
  const [recipientTitleBn, setRecipientTitleBn] = useState(
    certificate?.officialLetter?.recipientTitleBn || 'Head of School / Principal'

  );
  const [recipientNameBn, setRecipientNameBn] = useState(
    certificate?.officialLetter?.recipientNameBn || ''

  );
  const [recipientInstitutionBn, setRecipientInstitutionBn] = useState(
    certificate?.officialLetter?.recipientInstitutionBn ||
      application?.destinationInstitution ||
      ''
  );
  const [recipientAddressBn, setRecipientAddressBn] = useState(
    certificate?.officialLetter?.recipientAddressBn || ''

  );
  const [letterCustomBody, setLetterCustomBody] = useState('');

  // Revocation / Correction form state
  const [actionReason, setActionReason] = useState('');
  const [alsoReverseStudent, setAlsoReverseStudent] = useState(false);

  const printContainerRef = useRef<HTMLDivElement>(null);

  if (!certificate) return null;

  const canDeliver = checkPermission('withdrawal:deliver');
  const canIssue = checkPermission('withdrawal:issue');
  const canRevoke = checkPermission('withdrawal:revoke_correct');
  const isRevoked = certificate.status === 'revoked';
  const isSuperseded = certificate.status === 'superseded';

  const effectiveCopy: TransferCopyType = isRevoked
    ? 'revoked'
    : selectedCopyType === 'original'
      ? certificate.copyType
      : selectedCopyType;

  const handleDownloadTcPdf = async () => {
    setBusy(true);
    try {
      if (selectedCopyType !== 'original' && !isRevoked) {
        const updated = await recordCertificateReprint(
          certificate.id,
          selectedCopyType,
          reprintReason || `${COPY_TYPE_LABELS_BN[selectedCopyType]} PDF Download`
        );
        onCertificateUpdated(updated);
      }
      await downloadTransferCertificatePdf(certificate, {
        copyTypeOverride: effectiveCopy,
      });
      toast.success('Transfer certificate PDF downloaded.');
    } catch (err: any) {
      toast.error(err?.message || 'PDF could not be created.');
    } finally {
      setBusy(false);
    }
  };

  const handlePrintCurrent = async () => {
    if (!printContainerRef.current) return;
    if (activeTab === 'tc' && selectedCopyType !== 'original' && !isRevoked) {
      try {
        const updated = await recordCertificateReprint(
          certificate.id,
          selectedCopyType,
          reprintReason || `${COPY_TYPE_LABELS_BN[selectedCopyType]} Print`
        );
        onCertificateUpdated(updated);
      } catch {
        // Non-blocking
      }
    }
    const title =
      activeTab === 'tc'

        ? `Transfer Certificate - ${certificate.tcNumber}`
        : activeTab === 'letter'
          ? `Official Letter - ${certificate.tcNumber}`
          : `Acknowledgement - ${certificate.tcNumber}`;
    triggerIsolatedPrint(printContainerRef.current, title, 'portrait', 'a4');

  };

  const handleGenerateLetter = async () => {
    setBusy(true);
    try {
      const updated = await generateOfficialTransferLetter(certificate.id, {
        recipientTitleBn,
        recipientNameBn,
        recipientInstitutionBn,
        recipientAddressBn,
        customBodyBn: letterCustomBody,
      });
      onCertificateUpdated(updated);
      toast.success('Official document saved and prepared.');
    } catch (err: any) {
      toast.error(err?.message || 'Official letter could not be created.');
    } finally {
      setBusy(false);
    }
  };

  const handleAttachSignedReceipt = async (file: File) => {
    if (!delivery) return;
    setBusy(true);
    try {
      const updated = await attachSignedAcknowledgementReceipt(delivery.id, file);
      onDeliveryUpdated(updated);
      toast.success('Signed letter attached.');
    } catch (err: any) {
      toast.error(err?.message || 'File could not be attached.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    setBusy(true);
    try {
      const updated = await revokeTransferCertificate(
        certificate.id,
        actionReason,
        alsoReverseStudent
      );
      onCertificateUpdated(updated);
      setActionReason('');
      toast.success('Certificate revoked and recorded.');
    } catch (err: any) {
      toast.error(err?.message || 'Certificate could not be revoked.');
    } finally {
      setBusy(false);
    }
  };

  const handleCorrectReissue = async () => {
    setBusy(true);
    try {
      const reissued = await reissueCorrectedCertificate(certificate.id, actionReason);
      onCertificateUpdated(reissued);
      setActionReason('');
      setActiveTab('tc');
      toast.success(`Amended certificate issued (no. ${reissued.tcNumber})`);
    } catch (err: any) {
      toast.error(err?.message || 'Corrected certificate could not be issued.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(certificate)}
      onClose={onClose}
      title={`Certificate saved. No.: ${certificate.tcNumber}`}
      description={`${certificate.snapshot.student.nameBn} • Memorandum: ${certificate.memoNo} • Version: ${certificate.version}`}
      maxWidth="5xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-slate-500 font-mono">
            Verify Token: {certificate.verificationToken}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {certificate.status === 'issued' && !delivery && canDeliver && (
              <button
                type="button"
                onClick={() => onRequestDeliver(certificate)}
                className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Mark certificate delivered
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
      <div className="space-y-4">
        {/* Document Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'tc' as const, label: 'Transfer Certificate (TC)', icon: FileText },
              { id: 'letter' as const, label: 'official Document', icon: Copy },
              { id: 'acknowledgement' as const, label: ' Document', icon: Receipt },
              { id: 'controls' as const, label: 'Revision/Amendment / Cancel and audit', icon: ShieldAlert },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Contextual Print / Download Toolbar */}
          {activeTab !== 'controls' && (
            <div className="flex items-center gap-2">
              {activeTab === 'tc' && !isRevoked && (
                <select
                  value={selectedCopyType}
                  onChange={(e) => setSelectedCopyType(e.target.value as TransferCopyType)}
                  className="ewc-input ewc-input-sm ewc-input-auto"
                  title="Select copy type"
                >
                  <option value="original">{COPY_TYPE_LABELS_BN[certificate.copyType]}</option>
                  <option value="office_copy">Office Copy</option>
                  <option value="reprint"> Copy</option>
                </select>
              )}

              <button
                type="button"
                disabled={busy || (activeTab === 'letter' && !certificate.officialLetter)}
                onClick={handlePrintCurrent}
                className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>

              <button
                type="button"
                disabled={busy || (activeTab === 'letter' && !certificate.officialLetter)}
                onClick={async () => {
                  if (activeTab === 'tc') {
                    await handleDownloadTcPdf();
                  } else if (activeTab === 'letter') {
                    setBusy(true);
                    try {
                      await downloadOfficialLetterPdf(institution, certificate);
                      toast.success('Official document (PDF) downloaded.');
                    } finally {
                      setBusy(false);
                    }
                  } else if (activeTab === 'acknowledgement') {
                    setBusy(true);
                    try {
                      await downloadAcknowledgementPdf(certificate, delivery, {
                        name: application?.applicantName,
                        mobile: application?.applicantMobile,
                      });
                      toast.success(' Document (PDF) downloaded.');
                    } finally {
                      setBusy(false);
                    }
                  }
                }}
                className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                PDF Download
              </button>
            </div>
          )}
        </div>

        {/* Reprint reason bar if non-original selected */}
        {activeTab === 'tc' && selectedCopyType !== 'original' && !isRevoked && (
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs">
            <span className="font-semibold text-slate-700 shrink-0">Reason for printing:</span>
            <input
              type="text"
              value={reprintReason}
              onChange={(e) => setReprintReason(e.target.value)}
              placeholder="Print an office copy or the original..."
              className="ewc-input ewc-input-sm flex-1"
            />
          </div>
        )}

        {/* TAB 1: Transfer Certificate Preview */}
        {activeTab === 'tc' && (
          <div className="bg-slate-100 border border-slate-200 rounded-lg p-4 overflow-x-auto">
            <div ref={printContainerRef} className="shadow-sm mx-auto w-fit bg-white">
              <TransferCertificateDocument
                certificate={certificate}
                copyTypeOverride={effectiveCopy}
              />
            </div>
          </div>
        )}

        {/* TAB 2: Official Institutional Letter */}
        {activeTab === 'letter' && (
          <div className="space-y-4">
            {canIssue && !isRevoked && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3 text-xs">
                <div className="font-bold text-slate-800">
                  {certificate.officialLetter
                    ? 'Re-create official letter'
                    : 'Prepare official letter (transfer certificate notice)'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                     Designation *
                    </label>
                    <input
                      type="text"
                      value={recipientTitleBn}
                      onChange={(e) => setRecipientTitleBn(e.target.value)}
                      className="ewc-input ewc-input-sm w-full"
                      placeholder="Such As: Head of School / Guardian"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                     Name (optional)
                    </label>
                    <input
                      type="text"
                      value={recipientNameBn}
                      onChange={(e) => setRecipientNameBn(e.target.value)}
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                       to Institution (If applicable )
                    </label>
                    <input
                      type="text"
                      value={recipientInstitutionBn}
                      onChange={(e) => setRecipientInstitutionBn(e.target.value)}
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                     Address (optional)
                    </label>
                    <input
                      type="text"
                      value={recipientAddressBn}
                      onChange={(e) => setRecipientAddressBn(e.target.value)}
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Additional official  (Optional)
                    </label>
                    <input
                      type="text"
                      value={letterCustomBody}
                      onChange={(e) => setLetterCustomBody(e.target.value)}
                      className="ewc-input ewc-input-sm w-full"
                      placeholder="Leave blank to use the standard text"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={busy || !recipientTitleBn.trim()}
                    onClick={handleGenerateLetter}
                    className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                  >
                    {certificate.officialLetter ? 'Re-create letter' : 'Create official letter'}
                  </button>
                </div>
              </div>
            )}

            {certificate.officialLetter && (
              <div className="bg-slate-100 border border-slate-200 rounded-lg p-4 overflow-x-auto">
                <div ref={printContainerRef} className="shadow-sm mx-auto w-fit bg-white">
                  <OfficialLetterDocument institution={institution} certificate={certificate} />
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Acknowledgement of Receipt */}
        {activeTab === 'acknowledgement' && (
          <div className="space-y-3">
            {delivery && delivery.confirmationStatus === 'confirmed' && (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2 text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>
                    Distribution Done •  No.:{' '}
                    <strong className="font-mono">{delivery.acknowledgementNo}</strong> • that:{' '}
                    <strong>{delivery.recipientName}</strong>
                  </span>
                </div>
                {canDeliver && (
                  <label className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-emerald-300 text-emerald-800 font-semibold rounded hover:bg-emerald-50 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {delivery.signedReceiptDocumentId
                      ? 'Signature Copy Attached (Change)'
                      : 'Attach signed copy'}
                    <input
                      type="file"
                      accept=".pdf,image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleAttachSignedReceipt(f);
                      }}
                    />
                  </label>
                )}
              </div>
            )}

            <div className="bg-slate-100 border border-slate-200 rounded-lg p-4 overflow-x-auto">
              <div ref={printContainerRef} className="shadow-sm mx-auto w-fit bg-white">
                <AcknowledgementDocument
                  certificate={certificate}
                  delivery={delivery}
                  draftRecipientName={application?.applicantName}
                  draftRecipientMobile={application?.applicantMobile}
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Governance, Integrity Hash, Reprint Log, Correction & Revocation */}
        {activeTab === 'controls' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border border-slate-200 rounded-lg p-3.5 bg-slate-50">
              <div>
                <span className="text-slate-500 block">Snapshot SHA-256 fingerprint</span>
                <span className="font-mono text-[11px] break-all text-slate-900">
                  {certificate.snapshotHash}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Issued by and </span>
                <span className="font-semibold text-slate-900">
                  {certificate.issuedByName} •{' '}
                  {new Date(certificate.issuedAt).toLocaleString('en-GB')}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Public verification link</span>
                <span className="font-mono text-slate-900">{certificate.verificationToken}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Current status of the certificate</span>
                <span className="font-bold text-slate-900 uppercase">{certificate.status}</span>
                {certificate.revocationReason && (
                  <span className="block text-rose-700 mt-0.5">
                    Cancel's Reason: {certificate.revocationReason}
                  </span>
                )}
              </div>
            </div>

            {/* Reprint History */}
            <div className="border border-slate-200 rounded-lg p-3.5 space-y-2">
              <div className="font-bold text-slate-700">
                Print's History ({certificate.reprintHistory?.length || 0})
              </div>
              {!certificate.reprintHistory || certificate.reprintHistory.length === 0 ? (
                <div className="text-slate-500">No print records found.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {certificate.reprintHistory.map((ev) => (
                    <div key={ev.id} className="py-1.5 flex items-center justify-between gap-2">
                      <span>
                        <strong>{COPY_TYPE_LABELS_BN[ev.copyType]}</strong> — {ev.reason} (
                        {ev.actorName})
                      </span>
                      <span className="font-mono text-slate-500">
                        {new Date(ev.printedAt).toLocaleString('en-GB')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Authorized Correction / Revocation Panel */}
            {canRevoke && !isRevoked && !isSuperseded && (
              <div className="border border-rose-200 bg-rose-50/50 rounded-lg p-4 space-y-3">
                <div className="font-bold text-rose-900">
                  Approved correction or certificate cancellation (revocation)
                </div>
                <p className="text-slate-700">
                  Done Certificate  deleted  No. Main Information Error Correction's s New Version Base{' '}
                  <strong>Amended Copy</strong>  processing can Or {' '}
                  <strong>Cancel (Revoke)</strong> Base  processing can.
                </p>
                <textarea
                  rows={2}
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="Official reason for the correction or revocation (required)..."
                  className="ewc-input w-full"
                />
                <label className="inline-flex items-center gap-2 text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoReverseStudent}
                    onChange={(e) => setAlsoReverseStudent(e.target.checked)}
                  />
                  Cancel'with the student's Withdrawal Stable or ()  bring
                </label>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={busy || !actionReason.trim()}
                    onClick={handleCorrectReissue}
                    className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer"
                  >
                    <RefreshCcw className="w-3.5 h-3.5" />
                    Issue corrected copy
                  </button>
                  <button
                    type="button"
                    disabled={busy || !actionReason.trim()}
                    onClick={handleRevoke}
                    className="ewc-btn ewc-btn-danger ewc-btn-sm cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Cancel (revoke) certificate
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
