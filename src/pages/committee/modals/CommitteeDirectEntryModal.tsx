import React, { useState } from 'react';
import { 
  X, Check, Upload, ShieldCheck, 
  Info
} from 'lucide-react';
import { ManagingCommitteeInfo } from '../../../types';
import { toast } from '../../../utils/toast';

interface CommitteeDirectEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (committee: Partial<ManagingCommitteeInfo>) => void;
  initialData?: ManagingCommitteeInfo | null;
}

export const CommitteeDirectEntryModal: React.FC<CommitteeDirectEntryModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData
}) => {
  const [formData, setFormData] = useState<Partial<ManagingCommitteeInfo>>({
    committeeType: 'regular',

    hasCommittee: true,
    status: 'active',

  });

  React.useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setFormData(initialData);
      } else {
        setFormData({
          committeeType: 'regular',

          hasCommittee: true,
          status: 'active',

        });
      }
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.year || !formData.titleBn) {
      toast.error('Enter the committee name and term.');
      return;
    }
    
    // Preserve existing ID or create new
    const committeeId = initialData?.id || formData.id || `comm_${formData.year?.replace('-', '_')}_${Date.now().toString().slice(-4)}`;
    
    onSave({
      ...formData,
      id: committeeId,
      members: initialData?.members || formData.members || [],
      meetings: initialData?.meetings || formData.meetings || [],
      decisions: initialData?.decisions || formData.decisions || []
    });
    
    toast.success('Committee details saved.');
    onClose();
  };

  return (
    <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="ewc-modal max-w-2xl w-full overflow-hidden my-8">
        
        {/* Header */}
        <div className="bg-emerald-900 text-white px-6 py-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-800 rounded-xl text-emerald-300">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight">directly Committee Entry</h3>
              <p className="text-xs text-emerald-200/80 font-medium">Add a new or previous committee directly</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          
          <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 flex gap-3 text-emerald-800">
            <Info className="w-5 h-5 shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed font-medium">
              Use this to record an already-approved committee without running the election steps. After saving, add its members from the main dashboard.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-slate-700">Committee name *</label>
              <input
                type="text"
                required
                value={formData.titleBn || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, titleBn: e.target.value, title: e.target.value }))}
                placeholder="Such As: Regular Management Committee 2026-2028"
                className="ewc-input w-full"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Committee type *</label>
              <select
                required
                value={formData.committeeType || 'regular'}
                onChange={(e) => setFormData(prev => ({ ...prev, committeeType: e.target.value as any }))}
                className="ewc-input w-full"
              >
                <option value="regular">Regular Management Committee (SMC)</option>
                <option value="adhoc">add to Committee (Adhoc)</option>
                <option value="special">End Committee (Special)</option>
                <option value="governing_body">  (GB)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">MayPeriod (Term) *</label>
              <input
                type="text"
                required
                value={formData.year || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, year: e.target.value }))}
                placeholder="Such As: 2026-2028"
                className="ewc-input w-full font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Board approval memorandum no.</label>
              <input
                type="text"
                value={formData.approvalResolutionNo || formData.resolutionNo || ''}
                onChange={(e) => setFormData(prev => ({ 
                  ...prev, 
                  approvalResolutionNo: e.target.value,
                  resolutionNo: e.target.value
                }))}
                placeholder="Such As: exam board/ADM/2026/102"
                className="ewc-input w-full font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Approval date</label>
              <input
                type="date"
                value={formData.approvalDate || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, approvalDate: e.target.value }))}
                className="ewc-input w-full"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Period start date</label>
              <input
                type="date"
                value={formData.startDate || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
                className="ewc-input w-full"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Term expiry date</label>
              <input
                type="date"
                value={formData.endDate || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
                className="ewc-input w-full"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2 mt-2 border-t border-slate-100 pt-4">
              <label className="text-xs font-bold text-slate-700 block mb-2">Board approval document / attachment</label>
              <div className="w-full p-4 border-2 border-dashed border-slate-300 rounded-2xl flex flex-col items-center justify-center gap-2 hover:bg-slate-50 transition-colors cursor-pointer group">
                <div className="p-2.5 bg-slate-100 rounded-full group-hover:bg-emerald-100 group-hover:text-emerald-700 transition-colors">
                  <Upload className="w-5 h-5 text-slate-400 group-hover:text-emerald-600" />
                </div>
                <div className="text-center">
                  <span className="text-xs font-bold text-slate-700 block">Upload approval file</span>
                  <span className="text-[10px] text-slate-500">PDF, JPG, PNG (Max 5MB)</span>
                </div>
              </div>
            </div>
            
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-slate-700">comment / End Note</label>
              <input
                type="text"
                value={formData.remarks || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
                placeholder="e.g. not yet formed"
                className="ewc-input w-full"
              />
            </div>
          </div>

          <div className="pt-4 mt-2 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="ewc-btn ewc-btn-ghost ewc-btn-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Committee Save</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
