import React from 'react';
import { StaffMember } from '../../types';
import { AlertTriangle, CheckCircle2, Lock, ArrowRight, X, UserCheck, ShieldAlert } from 'lucide-react';

interface MandatoryProfileLockModalProps {
  isOpen: boolean;
  onClose: () => void;
  staff: StaffMember | null;
  onProceedToEdit: (staff: StaffMember) => void;
  actionTitle?: string;
}

export const MandatoryProfileLockModal: React.FC<MandatoryProfileLockModalProps> = ({
  isOpen,
  onClose,
  staff,
  onProceedToEdit,
  actionTitle = 'Leave application / transfer / release '

}) => {
  if (!isOpen || !staff) return null;

  const completion = staff.profileCompletion || 0;
  const isComplete = completion >= 100;

  // Find missing sections
  const missingItems: string[] = [];
  if (!staff.nid) missingItems.push('National ID (NID)');
  if (!staff.fatherName && !staff.fatherNameBn) missingItems.push('Father Name');
  if (!staff.motherName && !staff.motherNameBn) missingItems.push('Mother Name');
  if (!staff.bankAccountNumber) missingItems.push('Bank account number and bank name');
  if (!staff.basicSalary) missingItems.push('Basic Salary and - to Grade');
  if (!staff.educations || staff.educations.length === 0) missingItems.push('Education / qualifications');
  if (!staff.joiningDate) missingItems.push('Current Institution Joinings Date');
  if (!staff.photo) missingItems.push('Passport size photo');

  return (
    <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4 animate-fadeIn">
      <div className="ewc-modal max-w-lg w-full overflow-hidden transition-all transform scale-100">
        
        {/* Header */}
        <div className={`p-6 ${isComplete ? 'bg-emerald-600' : 'bg-amber-500'} text-white relative`}>
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-black/10 hover:bg-black/20 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="flex items-center gap-3">
            <div className="p-3 bg-white/20 rounded-xl backdrop-blur-md">
              {isComplete ? (
                <CheckCircle2 className="w-7 h-7 text-white" />
              ) : (
                <ShieldAlert className="w-7 h-7 text-white" />
              )}
            </div>
            <div>
              <h3 className="text-xl font-bold">
                {isComplete ? 'Profile complete' : 'Profile update required'}
              </h3>
              <p className="text-white/90 text-sm mt-0.5">
                {actionTitle}
              </p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <div className="flex items-center gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
            {staff.photo ? (
              <img src={staff.photo} alt={staff.name} className="w-12 h-12 rounded-full object-cover border border-slate-300" />
            ) : (
              <div className="w-12 h-12 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-lg">
                {staff.name.charAt(0)}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <h4 className="font-semibold text-slate-800 truncate">{staff.nameBn || staff.name}</h4>
              <p className="text-xs text-slate-500">
                ID: <span className="font-mono font-medium text-slate-700">{staff.customStaffId}</span> | Designation: {staff.designationBn || staff.designation}
              </p>
            </div>
            <div className="text-right">
              <div className={`text-sm font-bold ${completion >= 100 ? 'text-emerald-600' : 'text-amber-600'}`}>
                {completion}%
              </div>
              <span className="text-[10px] text-slate-400">Completethat</span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-600 font-medium">
              <span>Profile Information Completethat</span>
              <span>{completion}% / 100%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  completion >= 100
                    ? 'bg-emerald-500'
                    : completion >= 70
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
                }`}
                style={{ width: `${completion}%` }}
              />
            </div>
          </div>

          {!isComplete ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-slate-700 space-y-3">
              <div className="flex items-start gap-2 text-amber-800 font-medium text-sm">
                <Lock className="w-4 h-4 mt-0.5 text-amber-600 flex-shrink-0" />
                <span>
                   Before your Profile's financial, Education and Other Needed Informations 100% Complete.
                </span>
              </div>
              
              {missingItems.length > 0 && (
                <div className="pl-6 space-y-1">
                  <p className="text-xs text-slate-500 font-medium">Incomplete Informations:</p>
                  <ul className="text-xs text-slate-600 list-disc list-inside space-y-0.5">
                    {missingItems.slice(0, 4).map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                    {missingItems.length > 4 && (
                      <li className="text-slate-400">And and {missingItems.length - 4}  ...</li>
                    )}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-emerald-800 text-sm flex items-center gap-3">
              <UserCheck className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              <span>
                This staff profile is complete and can be used in all school and government processes.
              </span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="ewc-btn ewc-btn-ghost"
          >
            Close
          </button>
          
          {!isComplete ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onProceedToEdit(staff);
              }}
              className="ewc-btn ewc-btn-primary"
            >
              <span>Update profile</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="ewc-btn ewc-btn-primary"
            >
              Application  
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
