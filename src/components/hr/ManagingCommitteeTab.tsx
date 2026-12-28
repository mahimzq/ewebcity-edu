import React, { useState, useMemo } from 'react';
import { getActiveCountryProfile } from '../../constants/countryProfiles';
import { useAppStore } from '../../store/useAppStore';
import { generateReport } from '../../services/exportService';
import { ManagingCommitteeMember, ManagingCommitteeInfo } from '../../types';
import { 
 Users, UserPlus, Calendar, Award, 
 ShieldCheck, Phone, Mail, MapPin, 
 Printer, Download, Edit3, Trash2, 
 Plus, CheckCircle2, Clock, FileText, X, Upload, Camera
} from 'lucide-react';
import { toast } from '../../utils/toast';
import { uploadDocumentSecurely } from '../../utils/apiClient';

export const ManagingCommitteeTab: React.FC = () => {
 const { 
 managingCommittee, 
 updateManagingCommittee, 
 addCommitteeMember, 
 updateCommitteeMember, 
 deleteCommitteeMember,
 institution 
 } = useAppStore();

 const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
 const [isCommitteeInfoModalOpen, setIsCommitteeInfoModalOpen] = useState(false);
 const [editingMemberId, setEditingMemberId] = useState<string | null>(null);

 const [memberFormData, setMemberFormData] = useState<Partial<ManagingCommitteeMember>>({
 id: '',

 name: '',

 nameBn: '',

 role: 'guardian_representative',

 roleTitleBn: 'Guardian EachFund',

 roleTitleEn: 'Guardian Representative',

 mobile: '',

 email: '',

 nid: '',

 profession: '',

 gender: 'Male',

 address: '',

 status: 'active'

 });

 const [committeeInfoData, setCommitteeInfoData] = useState<Partial<ManagingCommitteeInfo>>({
 ...managingCommittee
 });

 const hasCommitteeData = Boolean(
   managingCommittee && (
     managingCommittee.hasCommittee ||
     managingCommittee.name || 
     managingCommittee.nameBn || 
     managingCommittee.startDate || 
     managingCommittee.resolutionNo ||
     (managingCommittee.members && managingCommittee.members.length > 0)
   )
 );

 const committee: ManagingCommitteeInfo = managingCommittee || {
   id: '',

   name: 'School Board',

   nameBn: 'School Management Committee ()',

   type: 'regular',

   approvalDate: '',

   resolutionNo: '',

   startDate: '',

   endDate: '',

   status: 'active',

   members: []
 };

 const members = committee.members || [];
 const maleCount = members.filter(m => m.gender === 'Male').length;
 const femaleCount = members.filter(m => m.gender === 'Female').length;

 const remainingDays = useMemo(() => {
   if (!committee.endDate) return null;
   const end = new Date(committee.endDate).getTime();
   if (isNaN(end)) return null;
   return Math.max(0, Math.round((end - Date.now()) / (1000 * 60 * 60 * 24)));
 }, [committee.endDate]);

 const handleOpenAddMember = () => {
 setEditingMemberId(null);
 setMemberFormData({
 id: `comm_${Date.now().toString().slice(-6)}`,
 name: '',

 nameBn: '',

 role: 'guardian_representative',

 roleTitleBn: 'Guardian EachFund',

 roleTitleEn: 'Guardian Representative',

 mobile: '',

 email: '',

 nid: '',

 profession: '',

 gender: 'Male',

 address: '',

 status: 'active'

 });
 setIsMemberModalOpen(true);
 };

 const handleOpenEditMember = (member: ManagingCommitteeMember) => {
 setEditingMemberId(member.id);
 setMemberFormData({ ...member });
 setIsMemberModalOpen(true);
 };

 const handleMemberPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
 const file = e.target.files?.[0];
 if (!file) return;

 const memberId = editingMemberId || memberFormData.id || 'Member_' + Date.now();
 try {
 const result = await uploadDocumentSecurely({
 file,
 type: 'committee',

 id: memberId,
 docType: 'Photo',

 });

 if (result.success && result.filepath) {
 setMemberFormData(prev => ({ ...prev, photo: result.filepath }));
 return;
 }
 } catch (err) {
 console.warn('Committee photo upload failed, fallback to base64', err);
 }

 const reader = new FileReader();
 reader.onloadend = () => {
 setMemberFormData(prev => ({ ...prev, photo: reader.result as string }));
 };
 reader.readAsDataURL(file);
 };

 const handleSaveMember = (e: React.FormEvent) => {
 e.preventDefault();
 if (!memberFormData.nameBn && !memberFormData.name) {
 toast.error('Members Name Required.');
 return;
 }

 if (editingMemberId) {
 updateCommitteeMember(editingMemberId, memberFormData);
 toast.success('Committee Members Information successfully Update ');
 } else {
 addCommitteeMember(memberFormData as ManagingCommitteeMember);
 toast.success('New Committee Member successfully Attached ');
 }
 setIsMemberModalOpen(false);
 };

 const handleDeleteMember = (id: string, nameBn: string) => {
 if (confirm(`Up  manner "${nameBn}" Member to Committee From Removal processing ?`)) {
 deleteCommitteeMember(id);
 toast.success(`"${nameBn}" Member to Committee From Removal Done `);
 }
 };

 const handleSaveCommitteeInfo = (e: React.FormEvent) => {
 e.preventDefault();
 updateManagingCommittee(committeeInfoData);
 toast.success('Committees General Information successfully Preserved ');
 setIsCommitteeInfoModalOpen(false);
 };

 const handlePrint = () => {
 window.print();
 };

 const handleExportCSV = () => {
 const headers = ['Order', 'Designation (Alternate)', 'Designation (English)', 'Name (Alternate)', 'Name (English)', 'Gender', 'Profession', 'Mobile', 'ID', 'Address'];
 const rows = members.map((m, idx) => [
 idx + 1,
 `"${m.roleTitleBn}"`,
 `"${m.roleTitleEn}"`,
 `"${(m.nameBn || m.name || '').replace(/"/g, '""')}"`,
 `"${(m.name || '').replace(/"/g, '""')}"`,
 `"${m.gender === 'Male' ? 'Male' : 'Female'}"`,
 `"${m.profession || ''}"`,
 `"${m.mobile || ''}"`,
 `"${m.nid || ''}"`,
 `"${(m.address || '').replace(/"/g, '""')}"`
 ]);

 const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
 const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
 const url = URL.createObjectURL(blob);
 const link = document.createElement('a');
 link.setAttribute('href', url);
 link.setAttribute('download', `Management_Committee_Member_List_${new Date().toISOString().split('T')[0]}.csv`);
 document.body.appendChild(link);
 link.click();
 document.body.removeChild(link);
 toast.success('Committee members list CSV downloaded');
 };

 return (
 <div className="space-y-6">
 
 {/* Committee Overview Banner Card */}
 <div className="ewc-card p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
 <div className="space-y-2">
 <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 uppercase tracking-wider">
 <Award className="w-4 h-4 text-indigo-500" />
 <span>School governance</span>
 <span className="text-slate-300">•</span>
 <span className="text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full font-bold border border-emerald-200">
 {committee.status === 'active' ? ' Council' : 'May'}
 </span>
 </div>

 <h2 className="text-2xl font-black text-slate-900 tracking-tight">
  {committee.nameBn || committee.name || 'School Board'}
 </h2>

 <div className="flex flex-wrap items-center gap-y-2 gap-x-4 text-xs text-slate-500">
  <div>
   Resolution No.: <strong className="text-slate-800 font-mono">{committee.resolutionNo || '—'}</strong>
  </div>
  <span className="text-slate-300">•</span>
  <div>
   Approval Date: <strong className="text-slate-800">{committee.approvalDate ? String(committee.approvalDate) : '—'}</strong>
  </div>
  <span className="text-slate-300">•</span>
  <div className="flex items-center gap-1">
   <Calendar className="w-3.5 h-3.5 text-indigo-500" />
   <span>May: <strong className="text-slate-800">{committee.startDate ? String(committee.startDate) : '—'}</strong> From <strong className="text-slate-800">{committee.endDate ? String(committee.endDate) : '—'}</strong></span>
  </div>
 </div>
 </div>

 <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
 <button
 onClick={() => {
 setCommitteeInfoData({ ...committee });
 setIsCommitteeInfoModalOpen(true);
 }}
 className="ewc-btn ewc-btn-outline ewc-btn-sm"
 >
 <Edit3 className="w-3.5 h-3.5 text-slate-500" />
 <span>Committee Information </span>
 </button>

 <button
 onClick={handlePrint}
 className="ewc-btn ewc-btn-outline ewc-btn-sm"
 >
 <Printer className="w-3.5 h-3.5 text-slate-500" />
 <span>List Print</span>
 </button>

 <button
 onClick={handleExportCSV}
 className="ewc-btn ewc-btn-outline ewc-btn-sm"
 >
 <Download className="w-3.5 h-3.5 text-indigo-600" />
 <span>CSV</span>
 </button>

 <button
 onClick={handleOpenAddMember}
 className="ewc-btn ewc-btn-primary ewc-btn-sm"
 >
 <UserPlus className="w-4 h-4" />
 <span>New Member Attached</span>
 </button>
 </div>
 </div>

 {/* Metrics Row */}
 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
 <div className="ewc-card p-4">
 <div className="text-xs font-bold text-slate-500">Total Council Member</div>
 <div className="text-2xl font-black text-slate-900 mt-2">{String(members.length)} <span className="text-xs font-normal text-slate-500">person(s)</span></div>
 <div className="text-[11px] text-slate-400 mt-1">complete Selected and Nominated Committee</div>
 </div>

 <div className="ewc-card p-4">
 <div className="text-xs font-bold text-slate-500">Male Member</div>
 <div className="text-2xl font-black text-indigo-600 mt-2">{String(maleCount)} <span className="text-xs font-normal text-slate-500">person(s)</span></div>
 <div className="text-[11px] text-slate-400 mt-1">Total Member's {members.length > 0 ? Math.round((maleCount / members.length) * 100) : 0}%</div>
 </div>

 <div className="ewc-card p-4">
 <div className="text-xs font-bold text-slate-500">Female EachFund</div>
 <div className="text-2xl font-black text-rose-600 mt-2">{String(femaleCount)} <span className="text-xs font-normal text-slate-500">person(s)</span></div>
 <div className="text-[11px] text-slate-400 mt-1">Preserved Female and Guardian EachFund</div>
 </div>

 <div className="ewc-card p-4">
 <div className="text-xs font-bold text-slate-500">May Expired From or</div>
 <div className="text-2xl font-black text-emerald-600 mt-2">{remainingDays !== null ? String(remainingDays) : '—'} <span className="text-xs font-normal text-slate-500">{remainingDays !== null ? 'Day' : ''}</span></div>
 <div className="text-[11px] text-slate-400 mt-1">{committee.endDate ? String(committee.endDate) + ' until May ' : 'May prescribed'}</div>
 </div>
 </div>

 {/* Members Grid & Table */}
 <div className="ewc-card overflow-hidden" id="printable-committee-area">
 
 {/* Print Header */}
 <div className="hidden print:block p-6 text-center border-b border-slate-400">
 <h1 className="text-2xl font-black text-slate-900">{institution?.nameBn || institution?.name || 'School'}</h1>
 <p className="text-xs text-slate-600">Reg. No.: {institution?.registrationNo || '105820'} | {institution?.district || 'Dhaka'}</p>
 <div className="mt-3 text-base font-bold text-slate-900 underline">{committee.nameBn || committee.name} - Member Statement</div>
 <p className="text-xs text-slate-500 mt-1">Approval Resolution: {committee.resolutionNo} | May: {committee.startDate} From {committee.endDate}</p>
 </div>

 <div className="p-5 border-b border-slate-100 flex items-center justify-between">
 <div className="flex items-center gap-2">
 <Users className="w-4 h-4 text-indigo-600" />
 <h3 className="font-black text-slate-900 text-sm">Council Members' Details Description</h3>
 </div>
 <span className="text-xs font-medium text-slate-500">OverallTotal {String(members.length)} person(s) Member</span>
 </div>

 <div className="overflow-x-auto">
 <table className="ewc-table w-full text-left">
 <thead>
 <tr className="bg-slate-50 text-[11px] font-bold text-slate-600 uppercase tracking-wider border-b border-slate-200">
 <th className="py-3 px-4 w-12 text-center">#</th>
 <th className="py-3 px-4">Committee's Designation and </th>
 <th className="py-3 px-4">Member name</th>
 <th className="py-3 px-4">Profession and Gender</th>
 <th className="py-3 px-4">Mobile and Communication</th>
 <th className="py-3 px-4">ID Number</th>
 <th className="py-3 px-4">Address</th>
 <th className="py-3 px-4 text-right print:hidden">Actions</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
 {members.length === 0 ? (
 <tr>
 <td colSpan={8} className="py-12 text-center text-slate-400">
 <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
 <p className="text-xs font-bold text-slate-600">No members yet</p>
 <p className="text-[11px] text-slate-400 mt-0.5">Click 'Add new member' to add the first member</p>
 </td>
 </tr>
 ) : (
 members.map((member, index) => {
 const isLeader = member.role === 'president' || member.role === 'member_secretary';
 return (
 <tr key={member.id} className="hover:bg-slate-50/70 transition-colors">
 <td className="py-3.5 px-4 text-center font-bold text-slate-400">
 {index + 1}
 </td>
 <td className="py-3.5 px-4">
 <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
 member.role === 'president'

 ? 'bg-amber-50 text-amber-900 border-amber-300'
 : member.role === 'member_secretary'
 ? 'bg-indigo-50 text-indigo-900 border-indigo-300'
 : 'bg-slate-100 text-slate-700 border-slate-200'
 }`}>
 {isLeader && <Award className="w-3 h-3 text-amber-500" />}
 <span>{member.roleTitleBn}</span>
 </span>
 <div className="text-[10px] text-slate-400 font-mono mt-0.5">{member.roleTitleEn}</div>
 </td>
 <td className="py-3.5 px-4">
 <div className="flex items-center gap-3">
 {member.photo ? (
 <img 
 src={member.photo} 
 alt={member.nameBn || member.name} 
 className="w-9 h-9 rounded-full object-cover border border-indigo-200 shadow-xs"
 />
 ) : (
 <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 font-bold text-xs border border-slate-200">
 {(member.nameBn || member.name || '')[0]}
 </div>
 )}
 <div>
 <div className="font-bold text-slate-900 text-sm">{member.nameBn || member.name}</div>
 <div className="text-[11px] text-slate-500 font-medium">{member.name}</div>
 </div>
 </div>
 </td>
 <td className="py-3.5 px-4">
 <div className="font-medium text-slate-800">{member.profession || '—'}</div>
 <div className="text-[11px] text-slate-400">{member.gender === 'Male' ? 'Male' : 'Female'}</div>
 </td>
 <td className="py-3.5 px-4 font-mono">
 <div className="flex items-center gap-1 text-slate-800 font-semibold">
 <Phone className="w-3 h-3 text-slate-400" />
 <span>{member.mobile || '—'}</span>
 </div>
 {member.email && (
 <div className="flex items-center gap-1 text-[11px] text-slate-500">
 <Mail className="w-3 h-3 text-slate-400" />
 <span>{member.email}</span>
 </div>
 )}
 </td>
 <td className="py-3.5 px-4 font-mono text-slate-600 text-xs">
 {member.nid || '—'}
 </td>
 <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate">
 {member.address || '—'}
 </td>
 <td className="py-3.5 px-4 text-right print:hidden">
 <div className="flex items-center justify-end gap-1">
 <button
 onClick={() => handleOpenEditMember(member)}
 className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
 title="Edit"
 >
 <Edit3 className="w-3.5 h-3.5" />
 </button>
 <button
 onClick={() => handleDeleteMember(member.id, member.nameBn)}
 className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
 title="Delete "
 >
 <Trash2 className="w-3.5 h-3.5" />
 </button>
 </div>
 </td>
 </tr>
 );
 }) )}
 </tbody>
 </table>
 </div>

 {/* Print Signatures */}
 <div className="hidden print:grid grid-cols-2 gap-16 p-12 mt-12 text-center text-xs">
 <div>
 <div className="border-t border-slate-400 pt-1.5 font-bold">Head of School and Member Secretary</div>
 <div className="text-[10px] text-slate-500">Signature and Institutional </div>
 </div>
 <div>
 <div className="border-t border-slate-400 pt-1.5 font-bold">Chairman, Management Committee</div>
 <div className="text-[10px] text-slate-500">Signature and </div>
 </div>
 </div>

 </div>

 {/* Member Add/Edit Modal */}
 {isMemberModalOpen && (
 <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
 <div className="ewc-modal w-full max-w-lg overflow-hidden">
 <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
 <h3 className="font-bold text-slate-900 text-sm">
 {editingMemberId ? 'Committee Member Information ' : 'New Committee Member Add'}
 </h3>
 <button
 onClick={() => setIsMemberModalOpen(false)}
 className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
 >
 <X className="w-4 h-4" />
 </button>
 </div>

 <form onSubmit={handleSaveMember} className="p-5 space-y-4">
 <div className="grid grid-cols-2 gap-3">
 <div>
 <label className="block text-xs font-semibold text-slate-700 mb-1">
 Committee Designation <span className="text-rose-500">*</span>
 </label>
 <select
 value={memberFormData.role || 'guardian_representative'}
 onChange={(e: any) => {
 const role = e.target.value;
 let roleTitleBn = 'Guardian EachFund';
 let roleTitleEn = 'Guardian Representative';
 if (role === 'president') {
 roleTitleBn = 'Chairman';
 roleTitleEn = 'President';
 } else if (role === 'member_secretary') {
 roleTitleBn = 'Member Secretary (Head of School)';
 roleTitleEn = 'Member Secretary';
 } else if (role === 'teacher_representative') {
 roleTitleBn = 'Teacher EachFund';
 roleTitleEn = 'Teacher Representative';
 } else if (role === 'donor_member') {
 roleTitleBn = 'that Member';
 roleTitleEn = 'Donor Member';
 } else if (role === 'enthusiast_member') {
 roleTitleBn = 'Electricity Member';
 roleTitleEn = 'Education Enthusiast Member';
 }
 setMemberFormData(prev => ({ ...prev, role, roleTitleBn, roleTitleEn }));
 }}
 className="ewc-input ewc-input-sm w-full"
 >
 <option value="president">Chairman (President)</option>
 <option value="member_secretary">Member Secretary (Member Secretary)</option>
 <option value="teacher_representative">Teacher EachFund (Teacher Representative)</option>
 <option value="guardian_representative">Guardian EachFund (Guardian Representative)</option>
 <option value="donor_member">that Member (Donor Member)</option>
 <option value="enthusiast_member">Electricity Member (Education Enthusiast)</option>
 <option value="founder_member">Eachthat Member (Founder Member)</option>
 </select>
 </div>

 <div>
 <label className="block text-xs font-semibold text-slate-700 mb-1">
 Designation description (alternate)
 </label>
 <input
 type="text"
 value={memberFormData.roleTitleBn || ''}
 onChange={(e) => setMemberFormData(prev => ({ ...prev, roleTitleBn: e.target.value }))}
 className="ewc-input ewc-input-sm w-full"
 />
 </div>
 </div>

 <div className="grid grid-cols-2 gap-3">
 <div>
 <label className="block text-xs font-semibold text-slate-700 mb-1">
 Member's Name (Alternate) <span className="text-rose-500">*</span>
 </label>
 <input
 type="text"
 required
 value={memberFormData.nameBn || ''}
 onChange={(e) => setMemberFormData(prev => ({ ...prev, nameBn: e.target.value }))}
 placeholder="e.g. :  Islam"
 className="ewc-input ewc-input-sm w-full"
 />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 mb-1">
 Member name (English)
 </label>
 <input
 type="text"
 value={memberFormData.name || ''}
 onChange={(e) => setMemberFormData(prev => ({ ...prev, name: e.target.value }))}
 placeholder="e.g. Md. Rafiqul Islam"
 className="ewc-input ewc-input-sm w-full"
 />
 </div>
 </div>

 <div className="grid grid-cols-2 gap-3">
 <div>
 <label className="block text-xs font-semibold text-slate-700 mb-1">
 Profession
 </label>
 <input
 type="text"
 value={memberFormData.profession || ''}
 onChange={(e) => setMemberFormData(prev => ({ ...prev, profession: e.target.value }))}
 placeholder="e.g. Social Studies to / Business"
 className="ewc-input ewc-input-sm w-full"
 />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 mb-1">
 Gender
 </label>
 <select
 value={memberFormData.gender || 'Male'}
 onChange={(e: any) => setMemberFormData(prev => ({ ...prev, gender: e.target.value }))}
 className="ewc-input ewc-input-sm w-full"
 >
 <option value="Male">Male</option>
 <option value="Female">Female</option>
 </select>
 </div>
 </div>

 <div className="grid grid-cols-2 gap-3">
 <div>
 <label className="block text-xs font-semibold text-slate-700 mb-1">
 Mobile Number <span className="text-rose-500">*</span>
 </label>
 <input
 type="text"
 required
 value={memberFormData.mobile || ''}
 onChange={(e) => setMemberFormData(prev => ({ ...prev, mobile: e.target.value }))}
 placeholder={getActiveCountryProfile().phone.placeholder}
 className="ewc-input ewc-input-sm w-full font-mono"
 />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 mb-1">
 National ID (NID)
 </label>
 <input
 type="text"
 value={memberFormData.nid || ''}
 onChange={(e) => setMemberFormData(prev => ({ ...prev, nid: e.target.value }))}
 placeholder="10 or 17s NID"
 className="ewc-input ewc-input-sm w-full font-mono"
 />
 </div>
 </div>

 <div>
 <label className="block text-xs font-semibold text-slate-700 mb-1">
 Address
 </label>
 <input
 type="text"
 value={memberFormData.address || ''}
 onChange={(e) => setMemberFormData(prev => ({ ...prev, address: e.target.value }))}
 placeholder="Village, Post Office, Subdivision, District"
 className="ewc-input ewc-input-sm w-full"
 />
 </div>

 {/* Photo Upload Section */}
 <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
 <label className="block text-xs font-semibold text-slate-700 mb-2">
 Member photo (Photo)
 </label>
 <div className="flex items-center gap-4">
 {memberFormData.photo ? (
 <img 
 src={memberFormData.photo} 
 alt="Member" 
 className="w-14 h-14 rounded-xl object-cover border border-indigo-200 shadow-sm"
 />
 ) : (
 <div className="w-14 h-14 rounded-xl bg-white border border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400">
 <Camera className="w-5 h-5" />
 </div>
 )}
 <div className="flex-1">
 <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg cursor-pointer transition-colors text-xs font-semibold">
 <Upload className="w-3.5 h-3.5" />
 <span>Upload photo</span>
 <input
 type="file"
 accept="image/png,image/jpeg,image/webp"
 className="hidden"
 onChange={handleMemberPhotoUpload}
 />
 </label>
 <p className="text-[10px] text-slate-500 mt-1">
 Photo Automatically Member's specific IDs's Preserved Base.
 </p>
 </div>
 </div>
 </div>

 <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
 <button
 type="button"
 onClick={() => setIsMemberModalOpen(false)}
 className="ewc-btn ewc-btn-ghost ewc-btn-sm"
 >
 Cancel
 </button>
 <button
 type="submit"
 className="ewc-btn ewc-btn-primary ewc-btn-sm"
 >
 Save
 </button>
 </div>
 </form>
 </div>
 </div>
 )}

 {/* Committee Info Settings Modal */}
 {isCommitteeInfoModalOpen && (
 <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
 <div className="ewc-modal w-full max-w-md overflow-hidden">
 <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
 <h3 className="font-bold text-slate-900 text-sm">Committee General Statement Change</h3>
 <button
 onClick={() => setIsCommitteeInfoModalOpen(false)}
 className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
 >
 <X className="w-4 h-4" />
 </button>
 </div>

 <form onSubmit={handleSaveCommitteeInfo} className="p-5 space-y-4">
 <div>
 <label className="block text-xs font-semibold text-slate-700 mb-1">Committee name (alternate)</label>
 <input
 type="text"
 required
 value={committeeInfoData.nameBn || ''}
 onChange={(e) => setCommitteeInfoData(prev => ({ ...prev, nameBn: e.target.value }))}
 className="ewc-input ewc-input-sm w-full"
 />
 </div>

 <div>
 <label className="block text-xs font-semibold text-slate-700 mb-1">Committee's </label>
 <select
 value={committeeInfoData.type || 'regular'}
 onChange={(e: any) => setCommitteeInfoData(prev => ({ ...prev, type: e.target.value }))}
 className="ewc-input ewc-input-sm w-full"
 >
 <option value="regular">Regular School Board (Regular SMC)</option>
 <option value="ad_hoc">add to Committee (Ad-hoc Committee)</option>
 <option value="governing_body">  (Governing Body)</option>
 </select>
 </div>

 <div className="grid grid-cols-2 gap-3">
 <div>
 <label className="block text-xs font-semibold text-slate-700 mb-1">Resolution / May No.</label>
 <input
 type="text"
 value={committeeInfoData.resolutionNo || ''}
 onChange={(e) => setCommitteeInfoData(prev => ({ ...prev, resolutionNo: e.target.value }))}
 className="ewc-input ewc-input-sm w-full font-mono"
 />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 mb-1">Approval date</label>
 <input
 type="date"
 value={committeeInfoData.approvalDate || ''}
 onChange={(e) => setCommitteeInfoData(prev => ({ ...prev, approvalDate: e.target.value }))}
 className="ewc-input ewc-input-sm w-full"
 />
 </div>
 </div>

 <div className="grid grid-cols-2 gap-3">
 <div>
 <label className="block text-xs font-semibold text-slate-700 mb-1">May Start date</label>
 <input
 type="date"
 value={committeeInfoData.startDate || ''}
 onChange={(e) => setCommitteeInfoData(prev => ({ ...prev, startDate: e.target.value }))}
 className="ewc-input ewc-input-sm w-full"
 />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 mb-1">May end's Date</label>
 <input
 type="date"
 value={committeeInfoData.endDate || ''}
 onChange={(e) => setCommitteeInfoData(prev => ({ ...prev, endDate: e.target.value }))}
 className="ewc-input ewc-input-sm w-full"
 />
 </div>
 </div>

 <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
 <button
 type="button"
 onClick={() => setIsCommitteeInfoModalOpen(false)}
 className="ewc-btn ewc-btn-ghost ewc-btn-sm"
 >
 Cancel
 </button>
 <button
 type="submit"
 className="ewc-btn ewc-btn-primary ewc-btn-sm"
 >
 Save
 </button>
 </div>
 </form>
 </div>
 </div>
 )}

 </div>
 );
};
