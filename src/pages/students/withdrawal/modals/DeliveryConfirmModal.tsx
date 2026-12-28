import React, { useState, useEffect } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Modal } from '../../../../components/common/Modal';
import {
  TransferApplication,
  TransferCertificateRecord,
  TransferDeliveryRecord,
} from '../../../../types/withdrawal';
import { APPLICANT_RELATION_LABELS_BN } from '../../../../services/withdrawalDefaults';
import { confirmCertificateDelivery } from '../../../../services/withdrawalService';
import { toast } from '../../../../utils/toast';

interface DeliveryConfirmModalProps {
  certificate: TransferCertificateRecord | null;
  application?: TransferApplication | null;
  onClose: () => void;
  onDelivered: (delivery: TransferDeliveryRecord) => void;
}

export const DeliveryConfirmModal: React.FC<DeliveryConfirmModalProps> = ({
  certificate,
  application,
  onClose,
  onDelivered,
}) => {
  const [deliveryDate, setDeliveryDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [deliveryMethod, setDeliveryMethod] = useState<
    'physical_in_person' | 'authorized_representative'
  >('physical_in_person');
  const [recipientName, setRecipientName] = useState('');
  const [recipientRelation, setRecipientRelation] = useState('');
  const [recipientMobile, setRecipientMobile] = useState('');
  const [recipientIdNote, setRecipientIdNote] = useState('');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!certificate) return;
    setRecipientName(application?.applicantName || certificate.snapshot.student.fatherNameBn || '');
    setRecipientRelation(
      application ? APPLICANT_RELATION_LABELS_BN[application.applicantRelation] : 'Father'

    );
    setRecipientMobile(
      application?.applicantMobile || certificate.snapshot.student.guardianMobile || ''

    );
  }, [certificate, application]);

  if (!certificate) return null;

  const handleConfirm = async () => {
    setSaving(true);
    try {
      const rec = await confirmCertificateDelivery(certificate.id, {
        deliveryDate,
        deliveryMethod,
        recipientName,
        recipientRelation,
        recipientMobile,
        recipientIdNote,
        remarks,
      });
      toast.success(`Certificate Distribution   ( No.: ${rec.acknowledgementNo})`);
      onDelivered(rec);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Delivery could not be recorded.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(certificate)}
      onClose={onClose}
      title={`Certificate Distribution  —  No.: ${certificate.tcNumber}`}
      description={`Student: ${certificate.snapshot.student.nameBn} (${certificate.snapshot.student.classNameBn})`}
      maxWidth="xl"
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleConfirm}
            className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {saving ? 'Save/Preserve ...' : 'Distribution Confirm and Register Add'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
          Confirming adds this certificate to the{' '}
          <strong>transfer certificate delivery register</strong> and the
          receipt number is saved.
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Distribution date *
            </label>
            <input
              type="date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              className="ewc-input w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Delivery date *
            </label>
            <select
              value={deliveryMethod}
              onChange={(e) =>
                setDeliveryMethod(
                  e.target.value as 'physical_in_person' | 'authorized_representative'

                )
              }
              className="ewc-input w-full"
            >
              <option value="physical_in_person">Received by (guardian / student)</option>
              <option value="authorized_representative">Received through an authorised person</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Recipient's name *
            </label>
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              className="ewc-input w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Relationship to the student *
            </label>
            <input
              type="text"
              value={recipientRelation}
              onChange={(e) => setRecipientRelation(e.target.value)}
              className="ewc-input w-full"
              placeholder="Father / Mother / Guardian"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Recipient mobile number *
            </label>
            <input
              type="text"
              value={recipientMobile}
              onChange={(e) => setRecipientMobile(e.target.value)}
              className="ewc-input w-full font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Document description (optional)
            </label>
            <input
              type="text"
              value={recipientIdNote}
              onChange={(e) => setRecipientIdNote(e.target.value)}
              className="ewc-input w-full"
              placeholder="ID verified / guardian card"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              comment (Optional)
            </label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="ewc-input w-full"
              placeholder="Any additional official comment..."
            />
          </div>
        </div>
      </div>
    </Modal>
  );
};
