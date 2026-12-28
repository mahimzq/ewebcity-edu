import React, { useState } from 'react';
import { StaffMember } from '../../types';
import { getCivilLabels, getEmploymentTypeLabel, getActiveCountryProfile } from '../../constants/countryProfiles';
import { useAppStore } from '../../store/useAppStore';
import { 
  X, Printer, User, Phone, Mail, MapPin, Building2, 
  GraduationCap, Briefcase, DollarSign, Award, FileText, 
  CheckCircle, Calendar, Shield, CreditCard, Star, Edit3, Lock
} from 'lucide-react';

interface StaffProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  staff: StaffMember | null;
  onEdit: (staff: StaffMember) => void;
}

export const StaffProfileModal: React.FC<StaffProfileModalProps> = ({
  isOpen,
  onClose,
  staff,
  onEdit
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'finance' | 'education' | 'employment' | 'documents'>('overview');
  const { institution, whiteLabel } = useAppStore();

  if (!isOpen || !staff) return null;

  const appName = whiteLabel?.enabled && whiteLabel.appName ? whiteLabel.appName : (institution?.name || 'eWebCity Edu');
  const completion = staff.profileCompletion || 0;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
      <div className="ewc-modal max-w-4xl w-full my-8 overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Modal Top Bar */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/20 text-indigo-400 rounded-lg">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">
                Teacher and Staff's complete Profile dataBase
              </h3>
              <p className="text-xs text-slate-400">
                ID: <span className="font-mono text-indigo-300 font-medium">{staff.customStaffId}</span>
                {staff.pdsId && <span> (PDS: {staff.pdsId})</span>}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-3.5 py-1.5 text-xs font-medium bg-white/10 hover:bg-white/20 text-white rounded-lg flex items-center gap-1.5 transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span> / Profile Print</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onEdit(staff);
              }}
              className="ewc-btn ewc-btn-primary ewc-btn-sm"
            >
              <Edit3 className="w-4 h-4" />
              <span>Edit</span>
            </button>
            <button
              onClick={onClose}
              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon ml-2"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Hero Card with Profile Overview */}
        <div className="bg-slate-900 text-white p-6 shrink-0 relative overflow-hidden border-b border-slate-800">
          <div className="absolute right-0 top-0 bottom-0 opacity-5 pointer-events-none flex items-center pr-10">
            <GraduationCap className="w-64 h-64 text-white" />
          </div>

          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 relative z-10">
            <div className="relative">
              {staff.photo ? (
                <img
                  src={staff.photo}
                  alt={staff.name}
                  className="w-28 h-28 rounded-2xl object-cover border-2 border-indigo-500/40 shadow-xl bg-slate-800"
                />
              ) : (
                <div className="w-28 h-28 rounded-2xl bg-slate-800 border-2 border-slate-700 flex items-center justify-center text-3xl font-bold text-white shadow-xl">
                  {staff.name.charAt(0)}
                </div>
              )}
              <span className={`absolute -bottom-2 -right-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold border-2 border-slate-900 ${
                staff.status === 'active' ? 'bg-emerald-500 text-white' : 'bg-amber-500 text-slate-900'

              }`}>
                {staff.status === 'active' ? 'Active' : 'Leave/Other'}
              </span>
            </div>

            <div className="flex-1 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                  {staff.staffType === 'teaching' ? 'Teacher (Teaching)' : 'Staff (Non-Teaching)'}
                </span>
                {staff.employmentType && (
                  <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                    {getEmploymentTypeLabel(staff.employmentType)}
                  </span>
                )}
                {staff.payCode && (
                  <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-400/30">
                    {staff.payCode}
                  </span>
                )}
              </div>

              <h2 className="text-2xl font-black text-white tracking-tight">
                {staff.nameBn || staff.name}
              </h2>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                {staff.name}
              </p>
              
              <div className="mt-2.5 flex flex-wrap items-center justify-center sm:justify-start gap-y-1 gap-x-4 text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-indigo-400" />
                  <strong className="text-white">{staff.designationBn || staff.designation}</strong>
                  {staff.subject && <span className="text-slate-400">({staff.subject})</span>}
                </span>
                {staff.mobile && (
                  <span className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-indigo-400" />
                    {staff.mobile}
                  </span>
                )}
                {staff.email && (
                  <span className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-indigo-400" />
                    {staff.email}
                  </span>
                )}
              </div>
            </div>

            {/* Profile Progress Box */}
            <div className="bg-slate-800/80 rounded-xl p-4 border border-slate-700 text-center min-w-[140px] shrink-0">
              <div className="text-2xl font-black text-white">
                {completion}%
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">Profile Completethat</p>
              <div className="w-full h-2 bg-slate-900 rounded-full mt-2 overflow-hidden border border-slate-700">
                <div
                  className={`h-full ${
                    completion >= 100 ? 'bg-emerald-400' : completion >= 70 ? 'bg-amber-400' : 'bg-rose-400'

                  }`}
                  style={{ width: `${completion}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-slate-100 border-b border-slate-200 px-6 flex items-center gap-2 overflow-x-auto shrink-0">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-3 text-sm font-medium border-b-2 flex items-center gap-2 whitespace-nowrap transition-colors ${
              activeTab === 'overview'

                ? 'border-indigo-600 text-indigo-700 bg-white shadow-sm'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <User className="w-4 h-4" />
            <span>1. person and About</span>
          </button>
          <button
            onClick={() => setActiveTab('finance')}
            className={`px-4 py-3 text-sm font-medium border-b-2 flex items-center gap-2 whitespace-nowrap transition-colors ${
              activeTab === 'finance'

                ? 'border-indigo-600 text-indigo-700 bg-white shadow-sm'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>2. financial and -Roll</span>
          </button>
          <button
            onClick={() => setActiveTab('education')}
            className={`px-4 py-3 text-sm font-medium border-b-2 flex items-center gap-2 whitespace-nowrap transition-colors ${
              activeTab === 'education'

                ? 'border-indigo-600 text-indigo-700 bg-white shadow-sm'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>3. Education and Training</span>
          </button>
          <button
            onClick={() => setActiveTab('employment')}
            className={`px-4 py-3 text-sm font-medium border-b-2 flex items-center gap-2 whitespace-nowrap transition-colors ${
              activeTab === 'employment'

                ? 'border-indigo-600 text-indigo-700 bg-white shadow-sm'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>4. Employment</span>
          </button>
          <button
            onClick={() => setActiveTab('documents')}
            className={`px-4 py-3 text-sm font-medium border-b-2 flex items-center gap-2 whitespace-nowrap transition-colors ${
              activeTab === 'documents'

                ? 'border-indigo-600 text-indigo-700 bg-white shadow-sm'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>5. Documents and Attachment</span>
          </button>
        </div>

        {/* Tab Content Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6 bg-slate-50/50">
          
          {/* TAB 1: OVERVIEW & PERSONAL */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Basic Demographics */}
              <div className="ewc-card p-5 space-y-4">
                <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2 pb-2 border-b border-slate-100">
                  <User className="w-4 h-4 text-indigo-600" />
                  <span>person About and or</span>
                </h4>
                
                <div className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs">
                  <div>
                    <span className="text-slate-400 block">{getActiveCountryProfile().identity.parentNationalId}:</span>
                    <span className="font-mono font-semibold text-slate-800">{staff.nid || 'Not provided'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">BirthDate:</span>
                    <span className="font-medium text-slate-800">{staff.dateOfBirth || 'Information none'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Father Name:</span>
                    <span className="font-medium text-slate-800">{staff.fatherNameBn || staff.fatherName || 'Information none'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Mother Name:</span>
                    <span className="font-medium text-slate-800">{staff.motherNameBn || staff.motherName || 'Information none'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">left/'s Name:</span>
                    <span className="font-medium text-slate-800">{staff.spouseNameBn || staff.spouseName || 'applicable '}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Gender:</span>
                    <span className="font-medium text-slate-800">{staff.gender === 'Female' ? 'Female' : 'Male'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Religion:</span>
                    <span className="font-medium text-slate-800">{staff.religion || 'Islam'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Blood Group:</span>
                    <span className="font-bold text-rose-600">{staff.bloodGroup || 'Information none'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Marital status:</span>
                    <span className="font-medium text-slate-800">{staff.maritalStatus || 'Married'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Nationality:</span>
                    <span className="font-medium text-slate-800">{staff.nationality || getCivilLabels().nationality}</span>
                  </div>
                </div>
              </div>

              {/* Address & Emergency Contact */}
              <div className="ewc-card p-5 space-y-4">
                <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2 pb-2 border-b border-slate-100">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  <span>Address and Emergency Communication</span>
                </h4>

                <div className="space-y-3 text-xs">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-semibold block">Permanent Address:</span>
                      {staff.isAddressSame && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                          Current and Permanent 
                        </span>
                      )}
                    </div>
                    <p className="font-medium text-slate-800 mt-0.5 leading-relaxed">
                      {[staff.houseNo, staff.quarter, staff.village, staff.locality, staff.postOffice, staff.subdivision, staff.district].filter(Boolean).join(', ') || 'Address Not set'}
                    </p>
                  </div>

                  {(!staff.isAddressSame && (staff.presentVillage || staff.presentDistrict || staff.presentSubdivision)) && (
                    <div className="pt-2 border-t border-slate-100">
                      <span className="text-slate-400 font-semibold block">Current Address:</span>
                      <p className="font-medium text-slate-800 mt-0.5 leading-relaxed">
                        {[staff.presentHouseNo, staff.presentQuarter, staff.presentVillage, staff.presentLocality, staff.presentPostOffice, staff.presentSubdivision, staff.presentDistrict].filter(Boolean).join(', ')}
                      </p>
                    </div>
                  )}

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-2 mt-2">
                    <span className="text-[11px] font-bold text-slate-600 block uppercase tracking-wider">Emergency Communication person</span>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-slate-400 block">Name:</span>
                        <span className="font-semibold text-slate-800">{staff.emergencyContactName || 'Information none'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">:</span>
                        <span className="font-medium text-slate-800">{staff.emergencyContactRelation || 'Information none'}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-slate-400 block">Emergency Mobile Number:</span>
                        <span className="font-mono font-medium text-slate-800">{staff.emergencyContactPhone || 'Information none'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FINANCIAL & PAYROLL */}
          {activeTab === 'finance' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="ewc-card p-5">
                  <span className="text-xs text-slate-400 font-medium">Basic Salary (Basic Salary)</span>
                  <div className="text-2xl font-bold text-slate-800 mt-1">
                    {Number(staff.basicSalary || 0).toLocaleString()}
                  </div>
                  <span className="text-[11px] text-indigo-600 font-semibold">{staff.payCode || 'Salary scale'}</span>
                </div>

                <div className="ewc-card p-5">
                  <span className="text-xs text-slate-400 font-medium">Total Month to Allowance (Allowances)</span>
                  <div className="text-2xl font-bold text-emerald-600 mt-1">
                    {(Number(staff.houseRent || 1000) + Number(staff.medicalAllowance || 500) + Number(staff.specialAllowance || 0)).toLocaleString()}
                  </div>
                  <span className="text-[11px] text-slate-500">House  +  + End</span>
                </div>

                <div className="ewc-card p-5">
                  <span className="text-xs text-slate-400 font-medium">Monthly deductions</span>
                  <div className="text-2xl font-bold text-rose-600 mt-1">
                    {(Number(staff.gpfDeduction || 0) + Number(staff.welfareDeduction || 0) + Number(staff.otherDeductions || 0)).toLocaleString()}
                  </div>
                  <span className="text-[11px] text-slate-500">GPA + Welfare and Retirement Fund</span>
                </div>
              </div>

              {/* Bank Account Details */}
              <div className="ewc-card p-6 space-y-4">
                <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2 pb-2 border-b border-slate-100">
                  <CreditCard className="w-4 h-4 text-indigo-600" />
                  <span>Bank / mobile money details</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <span className="text-slate-400 block">Account name:</span>
                    <span className="font-semibold text-slate-800 text-sm">{staff.bankAccountName || staff.name}</span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <span className="text-slate-400 block">Account Number (Account No):</span>
                    <span className="font-mono font-bold text-slate-800 text-sm">{staff.bankAccountNumber || 'Not set'}</span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <span className="text-slate-400 block">Bank & branch:</span>
                    <span className="font-semibold text-slate-800">{staff.bankName || 'No bank'} ({staff.bankBranch || 'Main branch'})</span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <span className="text-slate-400 block"> Number (Routing No):</span>
                    <span className="font-mono font-medium text-slate-800">{staff.routingNumber || 'Information none'}</span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <span className="text-slate-400 block"> Number (TIN):</span>
                    <span className="font-mono font-medium text-slate-800">{staff.tinNumber || 'Information none'}</span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <span className="text-slate-400 block">Mobile money:</span>
                    <span className="font-mono font-medium text-slate-800">{staff.mobileBankingNumber || 'Information none'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: EDUCATION & TRAININGS */}
          {activeTab === 'education' && (
            <div className="space-y-6">
              {/* Academic Educations */}
              <div className="ewc-card p-5 space-y-4">
                <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2 pb-2 border-b border-slate-100">
                  <GraduationCap className="w-4 h-4 text-indigo-600" />
                  <span>Education (qualifications)</span>
                </h4>

                {staff.educations && staff.educations.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="ewc-table w-full text-left">
                      <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                        <tr>
                          <th className="p-2.5"> / Exam name</th>
                          <th className="p-2.5">read </th>
                          <th className="p-2.5">Institution / exam body</th>
                          <th className="p-2.5">'s </th>
                          <th className="p-2.5">Results / GPA</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {staff.educations.map((edu, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/80">
                            <td className="p-2.5 font-bold text-slate-800">{edu.degree}</td>
                            <td className="p-2.5 text-slate-600">{edu.major || '-'}</td>
                            <td className="p-2.5 text-slate-700">{edu.boardUniversity}</td>
                            <td className="p-2.5 font-mono text-slate-600">{edu.passingYear}</td>
                            <td className="p-2.5 font-semibold text-emerald-600">{edu.result}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 py-3 text-center">No qualifications recorded.</p>
                )}
              </div>

              {/* Professional Degrees & Trainings */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="ewc-card p-5 space-y-3">
                  <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2 pb-2 border-b border-slate-100">
                    <Award className="w-4 h-4 text-amber-600" />
                    <span>Professional training (e.g. teacher training, B.Ed)</span>
                  </h4>
                  {staff.professionalDegrees && staff.professionalDegrees.length > 0 ? (
                    <ul className="divide-y divide-slate-100 text-xs">
                      {staff.professionalDegrees.map((p, i) => (
                        <li key={i} className="py-2.5 flex justify-between items-center">
                          <div>
                            <span className="font-bold text-slate-800">{p.degreeName}</span>
                            <span className="text-[11px] text-slate-500 block">{p.institution}</span>
                          </div>
                          <span className="font-mono text-xs px-2 py-0.5 bg-slate-100 rounded text-slate-700">{p.passingYear}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-400 py-2">No professional training recorded.</p>
                  )}
                </div>

                <div className="ewc-card p-5 space-y-3">
                  <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2 pb-2 border-b border-slate-100">
                    <Briefcase className="w-4 h-4 text-emerald-600" />
                    <span>Trainings (Trainings)</span>
                  </h4>
                  {staff.trainings && staff.trainings.length > 0 ? (
                    <ul className="divide-y divide-slate-100 text-xs">
                      {staff.trainings.map((t, i) => (
                        <li key={i} className="py-2.5 flex justify-between items-center">
                          <div>
                            <span className="font-bold text-slate-800">{t.title}</span>
                            <span className="text-[11px] text-slate-500 block">{t.institute} ({t.duration})</span>
                          </div>
                          <span className="font-mono text-xs px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded font-semibold">{t.year}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-400 py-2">any Training description none.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: EMPLOYMENT */}
          {activeTab === 'employment' && (
            <div className="ewc-card p-6 space-y-6">
              <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2 pb-2 border-b border-slate-100">
                <Shield className="w-4 h-4 text-indigo-600" />
                <span>Employment details</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 block">Job's :</span>
                  <span className="font-bold text-slate-800 text-sm">
                    {getEmploymentTypeLabel(staff.employmentType)}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 block">{getCivilLabels().govtPayrollNo}:</span>
                  <span className="font-mono font-bold text-indigo-700 text-sm">{staff.mpoIndexNo || staff.pdsId || 'applicable '}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 block">Current Institution Joining date:</span>
                  <span className="font-semibold text-slate-800 text-sm">{staff.joiningDate || 'Information none'}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 block"> Teacherthat Joining date:</span>
                  <span className="font-medium text-slate-800">{staff.firstJoiningDate || staff.joiningDate || 'Information none'}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 block">On government payroll since:</span>
                  <span className="font-medium text-slate-800">{staff.mpoEnlistedDate || '—'}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 block">Board Resolution Number:</span>
                  <span className="font-medium text-slate-800">{staff.smcResolutionNo || 'Information none'}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 block">Teaching council registration:</span>
                  <span className="font-medium text-slate-800">{staff.isNtrcaRegistered ? 'Registered' : 'Not registered'}</span>
                </div>
                {staff.isNtrcaRegistered && (
                  <>
                    <div className="p-3 bg-slate-50 rounded-xl">
                      <span className="text-slate-400 block">{getActiveCountryProfile().identity.teacherRegistration}:</span>
                      <span className="font-mono font-medium text-slate-800">{staff.ntrcaRoll || '-'}</span>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl">
                      <span className="text-slate-400 block">Year registered:</span>
                      <span className="font-medium text-slate-800">{staff.ntrcaBatch || '-'}</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: DOCUMENTS & ATTACHMENTS */}
          {activeTab === 'documents' && (
            <div className="ewc-card p-6 space-y-4">
              <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2 pb-2 border-b border-slate-100">
                <FileText className="w-4 h-4 text-indigo-600" />
                <span>Attached Documents and Certificate copy</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                <div className="border border-slate-200 p-4 rounded-xl flex items-center gap-3">
                  <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-lg">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-800 block">Passport size photo</span>
                    <span className="text-[11px] text-emerald-600 font-medium">
                      {staff.photo ? 'Attached Exists' : 'Attached none'}
                    </span>
                  </div>
                </div>

                <div className="border border-slate-200 p-4 rounded-xl flex items-center gap-3">
                  <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-lg">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-800 block">National ID scan</span>
                    <span className="text-[11px] text-slate-500">
                      {staff.nidAttachment ? 'Attached Exists' : 'Attached none'}
                    </span>
                  </div>
                </div>

                <div className="border border-slate-200 p-4 rounded-xl flex items-center gap-3">
                  <div className="p-2.5 bg-amber-50 text-amber-600 rounded-lg">
                    <Briefcase className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-800 block"> and Joining Letter</span>
                    <span className="text-[11px] text-slate-500">
                      {staff.joiningLetterAttachment ? 'Attached Exists' : 'Attached none'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-white border-t border-slate-200 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-500">
            Institution: <strong className="text-slate-700">{appName}</strong>
          </div>
          <button
            onClick={onClose}
            className="ewc-btn ewc-btn-outline ewc-btn-sm"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
