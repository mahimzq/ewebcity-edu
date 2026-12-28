import React, { useState } from 'react';
import { getActiveCountryProfile } from '../../constants/countryProfiles';
import { ManagingCommitteeMember } from '../../types';
import { 
  X, Check, Camera, Upload, User, Phone, Mail, 
  MapPin, ShieldAlert, Award, AlertCircle, FileText 
} from 'lucide-react';
import { toast } from '../../utils/toast';
import { useAppStore } from '../../store/useAppStore';

interface CommitteeMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: Partial<ManagingCommitteeMember> | null;
  onSave: (member: ManagingCommitteeMember) => void;
}

const COMMITTEE_ROLES = [
  { role: 'president', roleTitleBn: 'Chairman', roleTitleEn: 'President' },
  { role: 'vice_president', roleTitleBn: 'Co--Chairman', roleTitleEn: 'Vice President' },
  { role: 'member_secretary', roleTitleBn: 'Member Secretary (Head of School)', roleTitleEn: 'Member Secretary' },
  { role: 'teacher_representative', roleTitleBn: 'Teacher EachFund', roleTitleEn: 'Teacher Representative' },
  { role: 'teacher_representative_female', roleTitleBn: 'Teacher EachFund (Preserved Female)', roleTitleEn: 'Teacher Representative (Reserved Female)' },
  { role: 'guardian_representative', roleTitleBn: 'Guardian EachFund', roleTitleEn: 'Guardian Representative' },
  { role: 'guardian_representative_female', roleTitleBn: 'Guardian EachFund (Preserved Female)', roleTitleEn: 'Guardian Representative (Reserved Female)' },
  { role: 'donor_member', roleTitleBn: 'that Member', roleTitleEn: 'Donor Member' },
  { role: 'founder_member', roleTitleBn: 'Eachthat Member', roleTitleEn: 'Founder Member' },
  { role: 'education_enthusiast', roleTitleBn: 'Education Patron Member', roleTitleEn: 'Education Enthusiast Member' },
  { role: 'patron_member', roleTitleBn: ' to Member', roleTitleEn: 'Patron Member' },
  { role: 'general_member', roleTitleBn: 'General Member', roleTitleEn: 'General Member' }
];

export const CommitteeMemberModal: React.FC<CommitteeMemberModalProps> = ({
  isOpen,
  onClose,
  initialData,
  onSave
}) => {
  const isEditing = Boolean(initialData?.id);
  
  const { staff, students } = useAppStore();
  const [selectionMode, setSelectionMode] = useState<'manual' | 'system'>('manual');
  const [selectedSystemId, setSelectedSystemId] = useState<string>('');

  const [formData, setFormData] = useState<Partial<ManagingCommitteeMember>>({
    id: initialData?.id || `mcm_${Date.now().toString().slice(-6)}`,
    name: initialData?.name || '',

    nameBn: initialData?.nameBn || '',

    photo: initialData?.photo || '',

    role: initialData?.role || 'guardian_representative',

    roleTitleBn: initialData?.roleTitleBn || 'Guardian EachFund',

    roleTitleEn: initialData?.roleTitleEn || 'Guardian Representative',

    gender: initialData?.gender || 'Male',

    mobile: initialData?.mobile || '',

    phone: initialData?.phone || initialData?.mobile || '',

    email: initialData?.email || '',

    nid: initialData?.nid || '',

    educationalQualification: initialData?.educationalQualification || '',

    profession: initialData?.profession || '',

    joiningDate: initialData?.joiningDate || '',

    expiryDate: initialData?.expiryDate || '',

    trainingsCount: initialData?.trainingsCount ?? 0,
    isResigned: initialData?.isResigned ?? false,
    exitDate: initialData?.exitDate || '',

    resignationReason: initialData?.resignationReason || '',

    address: initialData?.address || '',

    status: initialData?.status || 'active'

  });

  if (!isOpen) return null;

  const handleRoleChange = (roleKey: string) => {
    const selected = COMMITTEE_ROLES.find(r => r.role === roleKey);
    if (selected) {
      setFormData(prev => ({
        ...prev,
        role: selected.role,
        roleBn: selected.roleTitleBn,
        roleTitleBn: selected.roleTitleBn,
        roleTitleEn: selected.roleTitleEn
      }));
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Photo must be smaller than 2 MB');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setFormData(prev => ({ ...prev, photo: reader.result as string }));
    };
    reader.readAsDataURL(file);
    toast.success('Photo selected successfully');
  };

  const handleSystemSelection = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    setSelectedSystemId(id);
    
    if (!id) return;
    
    // For staff (Teacher Rep, Member Secretary)
    if (['member_secretary', 'teacher_representative', 'teacher_representative_female'].includes(formData.role || '')) {
      const selectedStaff = staff?.find(s => s.id === id);
      if (selectedStaff) {
        setFormData(prev => ({
          ...prev,
          name: selectedStaff.name || '',

          nameBn: selectedStaff.nameBn || selectedStaff.name || '',

          photo: selectedStaff.photo || prev.photo,
          gender: selectedStaff.gender || 'Male',

          mobile: selectedStaff.mobile || selectedStaff.contact || '',

          phone: selectedStaff.mobile || selectedStaff.contact || '',

          email: selectedStaff.email || '',

          nid: selectedStaff.nid || '',

          profession: 'Teacherthat',

          educationalQualification: (selectedStaff as any).highestEducation || '', // Keeping as string if undefined
          address: (selectedStaff as any).presentAddress || '' // Keeping as string if undefined
        }));
        toast.success('Details filled from the teacher profile.');
      }
    } 
    // For guardian (Guardian Rep)
    else if (['guardian_representative', 'guardian_representative_female'].includes(formData.role || '')) {
      const selectedStudent = students?.find(s => s.id === id);
      if (selectedStudent) {
        setFormData(prev => ({
          ...prev,
          name: selectedStudent.fatherName || '',

          nameBn: selectedStudent.fatherNameBn || selectedStudent.fatherName || '',

          gender: 'Male', // Default to male for father, user can change if mother
          mobile: selectedStudent.fatherMobile || '',

          phone: selectedStudent.fatherMobile || '',

          profession: selectedStudent.fatherProfession || '',

          address: selectedStudent.presentAddress || selectedStudent.village || ''

        }));
        toast.success("Details filled from the student's guardian profile.");
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nameBn && !formData.name) {
      toast.error('Members Name Required');
      return;
    }

    // Force English name to UPPERCASE as required
    const sanitizedNameEn = (formData.name || '').toUpperCase().trim();

    const finalMember: ManagingCommitteeMember = {
      id: formData.id || `mcm_${Date.now()}`,
      name: sanitizedNameEn,
      nameBn: formData.nameBn?.trim() || sanitizedNameEn,
      photo: formData.photo,
      role: formData.role || 'guardian_representative',

      roleBn: formData.roleBn || formData.roleTitleBn || 'Guardian EachFund',

      roleTitleBn: formData.roleTitleBn || 'Guardian EachFund',

      roleTitleEn: formData.roleTitleEn || 'Guardian Representative',

      gender: formData.gender || 'Male',

      mobile: formData.mobile?.trim() || '',

      phone: formData.phone?.trim() || formData.mobile?.trim() || '',

      email: formData.email?.trim() || '',

      nid: formData.nid?.trim() || '',

      educationalQualification: formData.educationalQualification?.trim() || '',

      profession: formData.profession?.trim() || '',

      joiningDate: formData.joiningDate || '',

      expiryDate: formData.expiryDate || '',

      trainingsCount: Number(formData.trainingsCount) || 0,
      isResigned: Boolean(formData.isResigned),
      exitDate: formData.exitDate || '',

      resignationReason: formData.resignationReason || '',

      address: formData.address?.trim() || '',

      status: formData.isResigned ? 'resigned' : (formData.status || 'active')
    };

    onSave(finalMember);
    onClose();
  };

  return (
    <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div 
        id="committee-member-modal-container"
        className="ewc-modal max-w-2xl w-full overflow-hidden my-8"
      >
        {/* Modal Header */}
        <div className="bg-slate-900 text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/20 border border-amber-500/30 rounded-xl text-amber-400">
              <User className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight">
                {isEditing ? 'Edit Board member' : 'New School Board member'}
              </h3>
              <p className="text-xs text-slate-300 font-medium">School Board / committee member details</p>
            </div>
          </div>
          <button
            id="btn-close-member-modal"
            type="button"
            onClick={onClose}
            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[calc(85vh-120px)] overflow-y-auto">
          
          {/* Photo and Core Identity */}
          <div className="flex flex-col sm:flex-row items-center gap-5 p-4 bg-slate-50 rounded-2xl border border-slate-200/80">
            <div className="relative group shrink-0">
              <div className="w-24 h-24 rounded-2xl bg-white border-2 border-dashed border-slate-300 overflow-hidden flex items-center justify-center shadow-inner">
                {formData.photo ? (
                  <img 
                    src={formData.photo} 
                    alt="Member preview" 
                    className="w-full h-full object-cover" 
                  />
                ) : (
                  <div className="text-center p-2 text-slate-400">
                    <User className="w-8 h-8 mx-auto stroke-1" />
                    <span className="text-[10px] block mt-1">Photo Upload</span>
                  </div>
                )}
              </div>
              <label className="absolute -bottom-2 -right-2 p-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-md cursor-pointer transition-colors">
                <Camera className="w-3.5 h-3.5" />
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={handlePhotoUpload} 
                  className="hidden" 
                />
              </label>
            </div>

            <div className="flex-1 w-full space-y-2">
              <div className="text-xs font-bold text-slate-600">Photo Upload related to Information:</div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Member'Passport size's Recent Photo Select (Maximum 2 MB). Resolution Copy and ID card This Photo  Base.
              </p>
            </div>
          </div>

          {/* Role / Designation in Committee */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Committee Positionwhich (Role in Committee) <span className="text-rose-500">*</span>
              </label>
              <select
                id="select-member-role"
                value={formData.role || ''}
                onChange={(e) => handleRoleChange(e.target.value)}
                className="ewc-input w-full"
              >
                {COMMITTEE_ROLES.map(r => (
                  <option key={r.role} value={r.role}>
                    {r.roleTitleBn} ({r.roleTitleEn})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Committee Designation ( title)
              </label>
              <input
                id="input-member-custom-title-bn"
                type="text"
                value={formData.roleTitleBn || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, roleTitleBn: e.target.value }))}
                placeholder="Such As: Chairman"
                className="ewc-input w-full"
              />
            </div>
          </div>

          {/* Data Source Selection */}
          {!isEditing && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-4">
              <div className="flex flex-col sm:flex-row gap-4 sm:items-center">
                <label className="text-xs font-bold text-slate-700 shrink-0">Information status:</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input 
                      type="radio" 
                      name="selectionMode" 
                      value="manual"
                      checked={selectionMode === 'manual'}
                      onChange={() => setSelectionMode('manual')}
                      className="text-amber-600 focus:ring-amber-500"
                    />
                    <span>Linked record</span>
                  </label>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input 
                      type="radio" 
                      name="selectionMode" 
                      value="system"
                      checked={selectionMode === 'system'}
                      onChange={() => setSelectionMode('system')}
                      className="text-amber-600 focus:ring-amber-500"
                    />
                    <span>system From Select</span>
                  </label>
                </div>
              </div>

              {selectionMode === 'system' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    {['member_secretary', 'teacher_representative', 'teacher_representative_female'].includes(formData.role || '') 
                      ? 'Select teacher / staff member'
                      : ['guardian_representative', 'guardian_representative_female'].includes(formData.role || '')
                      ? "Select student (fills in the guardian's details)"
                      : 'No linked record for this seat. Enter the details manually.'}
                  </label>
                  
                  {['member_secretary', 'teacher_representative', 'teacher_representative_female'].includes(formData.role || '') && (
                    <select
                      value={selectedSystemId}
                      onChange={handleSystemSelection}
                      className="ewc-input w-full"
                    >
                      <option value="">-- Select --</option>
                      {staff?.map(s => (
                        <option key={s.id} value={s.id}>
                          {s.nameBn || s.name} ({s.designationBn || s.designation})
                        </option>
                      ))}
                    </select>
                  )}

                  {['guardian_representative', 'guardian_representative_female'].includes(formData.role || '') && (
                    <select
                      value={selectedSystemId}
                      onChange={handleSystemSelection}
                      className="ewc-input w-full"
                    >
                      <option value="">-- Select a student --</option>
                      {students?.map(s => (
                        <option key={s.id} value={s.id}>
                          {s.nameBn || s.name} (Father: {s.fatherNameBn || s.fatherName}) - Class: {s.class}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Names: English (Capital Letters) & Bengali */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Member's Name (Alternate) <span className="text-rose-500">*</span>
              </label>
              <input
                id="input-member-name-bn"
                type="text"
                value={formData.nameBn || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, nameBn: e.target.value }))}
                placeholder="Such As:  :  Islam"
                className="ewc-input w-full"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                <span>Member name (English)</span>
                <span className="text-[10px] text-amber-600 uppercase font-mono">CAPITAL LETTERS</span>
              </label>
              <input
                id="input-member-name-en"
                type="text"
                value={formData.name || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value.toUpperCase() }))}
                placeholder="ALHAJ MD. RAFIQUL ISLAM"
                className="ewc-input w-full font-mono uppercase"
                required
              />
            </div>
          </div>

          {/* Gender & NID */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Gender (Gender)
              </label>
              <select
                id="select-member-gender"
                value={formData.gender || 'Male'}
                onChange={(e) => setFormData(prev => ({ ...prev, gender: e.target.value as any }))}
                className="ewc-input w-full"
              >
                <option value="Male">Male (Male)</option>
                <option value="Female">Female (Female)</option>
                <option value="Other">Other (Other)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                 National ID Number
              </label>
              <input
                id="input-member-nid"
                type="text"
                value={formData.nid || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, nid: e.target.value }))}
                placeholder="Such As: 19802692510000000"
                className="ewc-input w-full font-mono"
              />
            </div>
          </div>

          {/* Contacts: Mobile & Email */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Mobile Number <span className="text-rose-500">*</span>
              </label>
              <input
                id="input-member-mobile"
                type="tel"
                value={formData.mobile || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, mobile: e.target.value, phone: e.target.value }))}
                placeholder={getActiveCountryProfile().phone.placeholder}
                className="ewc-input w-full font-mono"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Email add
              </label>
              <input
                id="input-member-email"
                type="email"
                value={formData.email || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                placeholder="member@example.com"
                className="ewc-input w-full"
              />
            </div>
          </div>

          {/* Qualification & Profession */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Education eligiblethat
              </label>
              <input
                id="input-member-qualification"
                type="text"
                value={formData.educationalQualification || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, educationalQualification: e.target.value }))}
                placeholder="Such As: No's /  / this"
                className="ewc-input w-full"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Profession / Current 
              </label>
              <input
                id="input-member-profession"
                type="text"
                value={formData.profession || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, profession: e.target.value }))}
                placeholder="Such As: Retirement Government Officer / Business"
                className="ewc-input w-full"
              />
            </div>
          </div>

          {/* Joining Date, Expiry Date & Trainings */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Joining date
              </label>
              <input
                id="input-member-joining-date"
                type="date"
                value={formData.joiningDate || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, joiningDate: e.target.value }))}
                className="ewc-input ewc-input-sm w-full"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Term expiry date
              </label>
              <input
                id="input-member-expiry-date"
                type="date"
                value={formData.expiryDate || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, expiryDate: e.target.value }))}
                className="ewc-input ewc-input-sm w-full"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Number of trainings
              </label>
              <input
                id="input-member-trainings-count"
                type="number"
                min="0"
                value={formData.trainingsCount ?? 0}
                onChange={(e) => setFormData(prev => ({ ...prev, trainingsCount: parseInt(e.target.value) || 0 }))}
                className="ewc-input ewc-input-sm w-full font-mono"
              />
            </div>
          </div>

          {/* Resignation Status Section */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">Resignation details:</span>
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={formData.isResigned || false}
                  onChange={(e) => setFormData(prev => ({ 
                    ...prev, 
                    isResigned: e.target.checked,
                    status: e.target.checked ? 'resigned' : 'active'

                  }))}
                  className="rounded text-amber-600 focus:ring-amber-500 h-4 w-4"
                />
                <span>Has the member resigned?</span>
              </label>
            </div>

            {formData.isResigned && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 animate-in fade-in">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">Resignation date</label>
                  <input
                    type="date"
                    value={formData.exitDate || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, exitDate: e.target.value }))}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">Reason for resignation</label>
                  <input
                    type="text"
                    value={formData.resignationReason || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, resignationReason: e.target.value }))}
                    placeholder="Such As: person Reason /  Change"
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Address */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700"> / Current Address</label>
            <input
              id="input-member-address"
              type="text"
              value={formData.address || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
              placeholder="Village/, Post Office, Subdivision, District"
              className="ewc-input w-full"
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
              id="btn-save-member"
              type="submit"
              className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{isEditing ? 'Information Update' : 'Member Save'}</span>
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};
