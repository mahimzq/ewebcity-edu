import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '../../../../components/common/Modal';
import {
  EffectiveWithdrawalPolicy,
  RegisterPaperSize,
  WithdrawalModuleSettings,
  WithdrawalReasonItem,
} from '../../../../types/withdrawal';
import {
  EFFECTIVE_POLICY_LABELS_BN,
  saveWithdrawalSettings,
} from '../../../../services/withdrawalDefaults';
import { assertPermission } from '../../../../security/guard';
import { toast } from '../../../../utils/toast';

interface WithdrawalSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: WithdrawalModuleSettings;
  onSaved: (settings: WithdrawalModuleSettings) => void;
}

export const WithdrawalSettingsModal: React.FC<WithdrawalSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaved,
}) => {
  const [draft, setDraft] = useState<WithdrawalModuleSettings>(settings);
  const [newReasonBn, setNewReasonBn] = useState('');
  const [newReasonEn, setNewReasonEn] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAddReason = () => {
    if (!newReasonBn.trim()) return;
    const item: WithdrawalReasonItem = {
      id: `reason_custom_${Date.now()}`,
      labelBn: newReasonBn.trim(),
      labelEn: newReasonEn.trim() || newReasonBn.trim(),
      narrativePhraseBn: `${newReasonBn.trim()} Reason  which From abandon By/Does.`,
      showOnCertificateCheckbox: false,
      isSystem: false,
      isActive: true,
    };
    setDraft((prev) => ({
      ...prev,
      withdrawalReasons: [...prev.withdrawalReasons, item],
    }));
    setNewReasonBn('');
    setNewReasonEn('');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      assertPermission('withdrawal:manage_settings', 'Update Withdrawal Module Settings');

      const saved = await saveWithdrawalSettings(draft);
      onSaved(saved);
      toast.success('Withdrawal policy and settings saved.');
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Settings could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Withdrawal & transfer certificate settings"
      description="Set the withdrawal policy, numbering, registers and reasons for leaving."
      maxWidth="2xl"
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
            onClick={handleSave}
            className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
          >
            {saving ? 'Save/Preserve ...' : 'Save'}
          </button>
        </div>
      }
    >
      <div className="space-y-5 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Withdrawal policy in force
            </label>
            <select
              value={draft.effectiveWithdrawalPolicy}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  effectiveWithdrawalPolicy: e.target.value as EffectiveWithdrawalPolicy,
                })
              }
              className="ewc-input w-full"
            >
              {(Object.keys(EFFECTIVE_POLICY_LABELS_BN) as EffectiveWithdrawalPolicy[]).map((k) => (
                <option key={k} value={k}>
                  {EFFECTIVE_POLICY_LABELS_BN[k]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Distribution Register'ss  (Landscape)
            </label>
            <select
              value={draft.registerPaperSize}
              onChange={(e) =>
                setDraft({ ...draft, registerPaperSize: e.target.value as RegisterPaperSize })
              }
              className="ewc-input w-full"
            >
              <option value="a4">A4 Landscape (297 × 210 mm)</option>
              <option value="letter">Letter Landscape (11 × 8.5 in)</option>
              <option value="legal">Legal Landscape (14 × 8.5 in)</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
               Number  (Optional; empty  Year+Order)
            </label>
            <input
              type="text"
              value={draft.tcNumberPrefix || ''}
              onChange={(e) => setDraft({ ...draft, tcNumberPrefix: e.target.value })}
              className="ewc-input w-full font-mono"
              placeholder="Leave blank, e.g. 260001"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Memorandum  (Optional; empty  Institution's brief Name)
            </label>
            <input
              type="text"
              value={draft.memoPrefix || ''}
              onChange={(e) => setDraft({ ...draft, memoPrefix: e.target.value })}
              className="ewc-input w-full"
              placeholder="Leave blank for the school's short name"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">
              Public certificate verification URL (optional; leave empty if not online)
            </label>
            <input
              type="url"
              value={draft.publicVerificationBaseUrl || ''}
              onChange={(e) => setDraft({ ...draft, publicVerificationBaseUrl: e.target.value })}
              className="ewc-input w-full font-mono"
              placeholder="https://your-institution-portal.edu.bd"
            />
          </div>
        </div>

        <div className="space-y-2 border-t border-slate-200 pt-3">
          <label className="flex items-center gap-2 text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.allowApprovalWithOutstandingDues}
              onChange={(e) =>
                setDraft({ ...draft, allowApprovalWithOutstandingDues: e.target.checked })
              }
            />
            Allow approval even when dues are outstanding (needs a recorded decision)
          </label>

          <label className="flex items-center gap-2 text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.includeDigitalSignatureOnTc}
              onChange={(e) =>
                setDraft({ ...draft, includeDigitalSignatureOnTc: e.target.checked })
              }
            />
             Certificate Approved Digital Signature (If HR- Upload remains) defaultmanner 
          </label>
        </div>

        {/* Canonical Withdrawal Reasons */}
        <div className="border-t border-slate-200 pt-3 space-y-2.5">
          <div className="font-bold text-slate-700">Approved reasons for withdrawal</div>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {draft.withdrawalReasons.map((reason) => (
              <div key={reason.id} className="flex items-center justify-between px-3 py-2 gap-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reason.isActive}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        withdrawalReasons: prev.withdrawalReasons.map((r) =>
                          r.id === reason.id ? { ...r, isActive: e.target.checked } : r
                        ),
                      }))
                    }
                  />
                  <span className="font-medium text-slate-900">{reason.labelBn}</span>
                  <span className="text-slate-500">({reason.labelEn})</span>
                </label>
                {!reason.isSystem && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        withdrawalReasons: prev.withdrawalReasons.filter((r) => r.id !== reason.id),
                      }))
                    }
                    className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon ewc-btn-ghost-danger cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newReasonBn}
              onChange={(e) => setNewReasonBn(e.target.value)}
              placeholder="New Reason (Alternate)"
              className="ewc-input ewc-input-sm flex-1"
            />
            <input
              type="text"
              value={newReasonEn}
              onChange={(e) => setNewReasonEn(e.target.value)}
              placeholder="English label"
              className="ewc-input ewc-input-sm flex-1"
            />
            <button
              type="button"
              onClick={handleAddReason}
              className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> 
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
