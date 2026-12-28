import React, { useState } from 'react';
import { ManagingCommitteeInfo } from '../../types';
import { useMasterData } from '../../hooks/useMasterData';
import { 
 X, Check, Calendar, Award, FileText, Upload, 
 Clock, ShieldCheck, AlertCircle 
} from 'lucide-react';
import { toast } from '../../utils/toast';

interface CommitteeInfoModalProps {
 isOpen: boolean;
 onClose: () => void;
 initialData: ManagingCommitteeInfo;
 onSave: (data: Partial<ManagingCommitteeInfo>) => void;
}

export const CommitteeInfoModal: React.FC<CommitteeInfoModalProps> = ({
 isOpen,
 onClose,
 initialData,
 onSave,
}) => {
 const { categoryMap } = useMasterData();
 const committeeTypes = categoryMap.committeeType || [];

 const [formData, setFormData] = useState<Partial<ManagingCommitteeInfo>>({
 ...initialData,
 hasCommittee: initialData.hasCommittee ?? true,
 committeeTypeId: initialData.committeeTypeId || (committeeTypes[0]?.id || 'comm_managing'),
 year: initialData.year || '',

 approvalResolutionNo: initialData.approvalResolutionNo || initialData.resolutionNo || '',

 status: initialData.status && initialData.status !== 'none' ? initialData.status : 'active',

 });

 const [isUploading, setIsUploading] = useState(false);

 if (!isOpen) return null;

 const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
 const file = e.target.files?.[0];
 if (!file) return;

 if (file.size > 5 * 1024 * 1024) {
 toast.error('File must be smaller than 5 MB');
 return;
 }

 setIsUploading(true);
 setFormData(prev => ({
 ...prev,
 attachmentName: file.name,
 attachmentSizeKb: Math.round(file.size / 1024),
 attachmentUrl: URL.createObjectURL(file)
 }));
 setIsUploading(false);
 toast.success(`"${file.name}" attached successfully `);
 };

 const handleSubmit = (e: React.FormEvent) => {
 e.preventDefault();
 if (!formData.titleBn && !formData.title) {
 toast.error('Committees Name Required');
 return;
 }

 const selectedType = committeeTypes.find(t => t.id === formData.committeeTypeId);

 onSave({
 ...formData,
 committeeType: selectedType?.code?.toLowerCase() || 'regular',

 type: selectedType?.code?.toLowerCase() || 'regular',

 resolutionNo: formData.approvalResolutionNo,
 });
 toast.success('Committees General Information successfully Preserved ');
 onClose();
 };

 return (
 <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
 <div 
 id="committee-info-modal-container"
 className="ewc-modal max-w-2xl w-full overflow-hidden my-8"
 >
 {/* Header */}
 <div className="bg-slate-900 text-white px-6 py-5 flex items-center justify-between">
 <div className="flex items-center gap-3">
 <div className="p-2.5 bg-amber-500/20 border border-amber-500/30 rounded-xl text-amber-400">
 <ShieldCheck className="w-6 h-6" />
 </div>
 <div>
 <h3 className="text-lg font-black tracking-tight">General information and approval settings of the committee</h3>
 <p className="text-xs text-slate-300 font-medium">Details of the School Board approved by the education authority</p>
 </div>
 </div>
 <button
 id="btn-close-committee-info-modal"
 type="button"
 onClick={onClose}
 className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 {/* Form Body */}
 <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[calc(85vh-120px)] overflow-y-auto">
 
 {/* Has Committee Toggle */}
 <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80 flex items-center justify-between gap-4">
 <div>
 <span className="text-xs font-bold text-amber-900 block">No governing committee?</span>
 <p className="text-[11px] text-amber-700">Tick this if the school currently has no Board or committee</p>
 </div>
 <div className="flex items-center gap-2">
 <button
 type="button"
 onClick={() => setFormData(prev => ({ ...prev, hasCommittee: true }))}
 className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
 formData.hasCommittee 
 ? 'bg-amber-600 text-white shadow-sm' 
 : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
 }`}
 >
 Yes (applicable)
 </button>
 <button
 type="button"
 onClick={() => setFormData(prev => ({ ...prev, hasCommittee: false }))}
 className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
 !formData.hasCommittee 
 ? 'bg-slate-800 text-white shadow-sm' 
 : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
 }`}
 >
 applicable Not
 </button>
 </div>
 </div>

 {/* Committee Title & Academic Year */}
 <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
 <div className="md:col-span-2 space-y-1.5">
 <label className="text-xs font-bold text-slate-700">
 Committee's Name (Alternate) <span className="text-rose-500">*</span>
 </label>
 <input
 id="input-committee-title-bn"
 type="text"
 value={formData.titleBn || formData.title || ''}
 onChange={(e) => setFormData(prev => ({ ...prev, titleBn: e.target.value, title: e.target.value }))}
 placeholder="e.g. School Board (2025–2027)"
 className="ewc-input w-full"
 required
 />
 </div>

 <div className="space-y-1.5">
 <label className="text-xs font-bold text-slate-700">
 TenurePeriod /  <span className="text-rose-500">*</span>
 </label>
 <input
 id="input-committee-year"
 type="text"
 value={formData.year || ''}
 onChange={(e) => setFormData(prev => ({ ...prev, year: e.target.value }))}
 placeholder="Such As: 2025-2027"
 className="ewc-input w-full font-mono"
 required
 />
 </div>
 </div>

 {/* Committee Type & Status */}
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 <div className="space-y-1.5">
 <label className="text-xs font-bold text-slate-700">
 Committee's  (Committee Type) <span className="text-rose-500">*</span>
 </label>
 <select
 id="select-committee-type"
 value={formData.committeeTypeId || ''}
 onChange={(e) => setFormData(prev => ({ ...prev, committeeTypeId: e.target.value }))}
 className="ewc-input w-full"
 >
 {committeeTypes.map(ct => (
 <option key={ct.id} value={ct.id}>
 {ct.nameBn} ({ct.name})
 </option>
 ))}
 </select>
 </div>

 <div className="space-y-1.5">
 <label className="text-xs font-bold text-slate-700">
 Current status of the committee
 </label>
 <select
 id="select-committee-status"
 value={formData.status || 'active'}
 onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as any }))}
 className="ewc-input w-full"
 >
 <option value="active">Active Council (Active)</option>
 <option value="in_election">Select / Formation Ongoing (In Formation)</option>
 <option value="expired">Expired (Expired)</option>
 <option value="dissolved">bill /  (Dissolved)</option>
 </select>
 </div>
 </div>

 {/* Board Approval & Resolution */}
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 <div className="space-y-1.5">
 <label className="text-xs font-bold text-slate-700">
 Board Approval Memorandum / Resolution Number
 </label>
 <input
 id="input-committee-resolution"
 type="text"
 value={formData.approvalResolutionNo || ''}
 onChange={(e) => setFormData(prev => ({ ...prev, approvalResolutionNo: e.target.value, resolutionNo: e.target.value }))}
 placeholder="Such As: exam board/ADM/2025/482"
 className="ewc-input w-full font-mono"
 />
 </div>

 <div className="space-y-1.5">
 <label className="text-xs font-bold text-slate-700">
 Board approval date
 </label>
 <input
 id="input-committee-approval-date"
 type="date"
 value={formData.approvalDate || ''}
 onChange={(e) => setFormData(prev => ({ ...prev, approvalDate: e.target.value }))}
 className="ewc-input w-full"
 />
 </div>
 </div>

 {/* Important Dates */}
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
 <div className="space-y-1.5">
 <label className="text-xs font-bold text-slate-700">
 Selection date
 </label>
 <input
 id="input-committee-election-date"
 type="date"
 value={formData.electionDate || ''}
 onChange={(e) => setFormData(prev => ({ ...prev, electionDate: e.target.value }))}
 className="ewc-input w-full"
 />
 </div>

 <div className="space-y-1.5">
 <label className="text-xs font-bold text-slate-700">
 Date of first meeting 
 </label>
 <input
 id="input-committee-first-meeting-date"
 type="date"
 value={formData.firstMeetingDate || formData.startDate || ''}
 onChange={(e) => setFormData(prev => ({ ...prev, firstMeetingDate: e.target.value, startDate: e.target.value }))}
 className="ewc-input w-full"
 />
 </div>

 <div className="space-y-1.5">
 <label className="text-xs font-bold text-slate-700">
 Tenure end date
 </label>
 <input
 id="input-committee-end-date"
 type="date"
 value={formData.endDate || ''}
 onChange={(e) => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
 className="ewc-input w-full"
 />
 </div>
 </div>

 {/* Attachment Upload */}
 <div className="space-y-1.5">
 <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
 <span>Approval document / copy of resolution (PDF or image)</span>
 {formData.attachmentName && (
 <span className="text-emerald-600 text-[11px] font-semibold flex items-center gap-1">
 <Check className="w-3.5 h-3.5" /> File Preserved ({formData.attachmentSizeKb} KB)
 </span>
 )}
 </label>
 <div className="p-4 border-2 border-dashed border-slate-300 rounded-2xl text-center bg-slate-50 hover:bg-slate-100/80 transition-colors relative">
 <input
 type="file"
 accept=".pdf,.jpg,.jpeg,.png"
 onChange={handleFileUpload}
 className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
 />
 <div className="flex flex-col items-center justify-center gap-1.5 text-slate-600">
 <Upload className="w-6 h-6 text-slate-400" />
 <span className="text-xs font-bold">
 {formData.attachmentName ? formData.attachmentName : 'Attach the approval letter / document'}
 </span>
 <span className="text-[11px] text-slate-400">Maximum 5 Mayor (PDF, JPG, PNG)</span>
 </div>
 </div>
 </div>

 {/* Remarks */}
 <div className="space-y-1.5">
 <label className="text-xs font-bold text-slate-700">Comment or closing note</label>
 <textarea
 id="textarea-committee-remarks"
 rows={2}
 value={formData.remarks || ''}
 onChange={(e) => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
 placeholder="Any note about forming the committee or the Board..."
 className="ewc-input resize-none w-full"
 />
 </div>

 {/* Footer Actions */}
 <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
 <button
 type="button"
 onClick={onClose}
 className="ewc-btn ewc-btn-ghost ewc-btn-sm cursor-pointer"
 >
 Cancel
 </button>
 <button
 id="btn-save-committee-info"
 type="submit"
 className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer"
 >
 <Check className="w-4 h-4" />
 <span>Information Save</span>
 </button>
 </div>

 </form>
 </div>
 </div>
 );
};
