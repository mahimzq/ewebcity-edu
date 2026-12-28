import React, { useState, useMemo } from 'react';
import { 
  Users, UserCheck, Calendar, Award, ShieldCheck, 
  Phone, Mail, MapPin, Printer, Download, Edit3, 
  Trash2, Plus, CheckCircle2, Clock, FileText, 
  Search, Filter, AlertTriangle, Star, Upload, 
  User, Share2, BookOpen, ExternalLink, ShieldAlert
} from 'lucide-react';
import { ManagingCommitteeInfo, ManagingCommitteeMember, Institution } from '../../types';
import { calculateTenureDaysRemaining } from '../../utils/committeeUtils';
import { toast } from '../../utils/toast';

interface MainManagingCommitteeViewProps {
  committee: ManagingCommitteeInfo;
  institution?: Institution | null;
  onOpenInfoModal: () => void;
  onOpenAddMember: () => void;
  onEditMember: (member: ManagingCommitteeMember) => void;
  onDeleteMember: (memberId: string) => void;
  onOpenSocialCard?: (member: ManagingCommitteeMember) => void;
  onPrintSheet?: () => void;
}

export const MainManagingCommitteeView: React.FC<MainManagingCommitteeViewProps> = ({
  committee,
  institution,
  onOpenInfoModal,
  onOpenAddMember,
  onEditMember,
  onDeleteMember,
  onOpenSocialCard,
  onPrintSheet
}) => {
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Quick Call/SMS Modal
  const [contactModalMember, setContactModalMember] = useState<ManagingCommitteeMember | null>(null);

  const members = committee.members || [];

  // Tenure calculations
  const tenure = useMemo(() => {
    return calculateTenureDaysRemaining(committee.endDate);
  }, [committee.endDate]);

  // Tenure percentage
  const tenurePercentage = useMemo(() => {
    if (!committee.startDate || !committee.endDate) return 0;
    const start = new Date(committee.startDate).getTime();
    const end = new Date(committee.endDate).getTime();
    const now = new Date().getTime();
    if (isNaN(start) || isNaN(end) || end <= start) return 0;
    const elapsed = Math.max(0, now - start);
    const total = end - start;
    return Math.min(100, Math.round((elapsed / total) * 100));
  }, [committee.startDate, committee.endDate]);

  // Categorize members
  const filteredMembers = useMemo(() => {
    return members.filter(m => {
      if (roleFilter !== 'all') {
        if (roleFilter === 'teacher_rep' && !m.role.includes('teacher')) return false;
        if (roleFilter === 'guardian_rep' && !m.role.includes('guardian')) return false;
        if (roleFilter === 'officers' && m.role !== 'president' && m.role !== 'member_secretary') return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = (m.name && m.name.toLowerCase().includes(q)) || (m.nameBn && m.nameBn.includes(q));
        const matchPhone = m.mobile && m.mobile.includes(q);
        const matchNid = m.nid && m.nid.includes(q);
        return matchName || matchPhone || matchNid;
      }
      return true;
    });
  }, [members, roleFilter, searchQuery]);

  return (
    <div id="main-managing-committee-view" className="space-y-6">
      
      {/* 1. Top Header */}
      <div className="ewc-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">School governance</span>
            <span className="text-xs text-slate-300">›</span>
            <span className="text-xs font-bold text-emerald-800">Main School Board</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
            {committee.titleBn || committee.nameBn || 'Main School Board'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Education Board Approved School Board /   Profile and Member 
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {onPrintSheet && (
            <button
              type="button"
              onClick={onPrintSheet}
              className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>Board Statement Sheet Print</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenInfoModal}
            className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
          >
            <Edit3 className="w-4 h-4 text-emerald-700" />
            <span>Memorandum and term information changes</span>
          </button>

          <button
            type="button"
            onClick={onOpenAddMember}
            className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add new member</span>
          </button>
        </div>
      </div>

      {/* 2. Committee Profile & Tenure Tracker Hero Card */}
      <div className="ewc-card p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-5 border-b border-slate-100">
          
          {/* Status & Memo Profile */}
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className={`px-3 py-1 rounded-full text-xs font-black border ${
                committee.status === 'active'

                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300' 
                  : 'bg-amber-50 text-amber-800 border-amber-300'
              }`}>
                {committee.status === 'active' ? 'Current Board' : 'Dissolved / archived'}
              </span>

              <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800 border border-slate-200">
                {committee.committeeType === 'adhoc' ? 'add to Committee' : ' School Board (SMC)'}
              </span>

              <span className={`px-3 py-1 rounded-full text-xs font-black border ${
                tenure.isExpired 
                  ? 'bg-rose-50 text-rose-800 border-rose-300' 
                  : tenure.isNearExpiry 
                  ? 'bg-amber-50 text-amber-800 border-amber-300' 
                  : 'bg-sky-50 text-sky-800 border-sky-300'
              }`}>
                {tenure.formattedDaysBn}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs pt-2">
              <div>
                <span className="text-[11px] font-bold text-slate-400 block">Board Approval Memorandum No.:</span>
                <span className="font-bold text-slate-800 font-mono">
                  {committee.approvalResolutionNo || committee.resolutionNo || ' / prescribed'}
                </span>
              </div>
              <div>
                <span className="text-[11px] font-bold text-slate-400 block">Approval Date:</span>
                <span className="font-bold text-slate-800">{committee.approvalDate || '-'}</span>
              </div>
              <div>
                <span className="text-[11px] font-bold text-slate-400 block">Period Start:</span>
                <span className="font-bold text-slate-800">{committee.startDate || '-'}</span>
              </div>
              <div>
                <span className="text-[11px] font-bold text-slate-400 block">Term expiry date:</span>
                <span className="font-bold text-slate-800">{committee.endDate || '-'}</span>
              </div>
            </div>
          </div>

          {/* Official Board Letter PDF Slot */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 shrink-0 min-w-[240px] space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
              Board Approval Document (Attachment)
            </span>
            {committee.attachmentName || committee.attachmentUrl ? (
              <div className="ewc-card flex items-center justify-between gap-2 p-2.5 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span className="font-bold text-slate-800 truncate" title={committee.attachmentName}>
                    {committee.attachmentName || 'Approval_Letter.pdf'}
                  </span>
                </div>
                {committee.attachmentUrl && (
                  <a
                    href={committee.attachmentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1 text-slate-500 hover:text-emerald-700"
                    title="Download / View"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenInfoModal}
                className="ewc-btn ewc-btn-outline ewc-btn-sm w-full cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-slate-400" />
                <span>Upload PDF attachment</span>
              </button>
            )}
          </div>

        </div>

        {/* Tenure Progress Bar */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-600">Progress of the term:</span>
            <span className="font-bold text-slate-800 font-mono">
              {String(tenurePercentage)}% Complete ({String(tenure.days)} Day or)
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div 
              className={`h-full rounded-full transition-all duration-500 ${
                tenure.isExpired ? 'bg-rose-500' : tenure.isNearExpiry ? 'bg-amber-500' : 'bg-emerald-600'

              }`}
              style={{ width: `${tenurePercentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* 3. Member Directory Filter Bar */}
      <div className="ewc-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none text-xs">
          <button
            type="button"
            onClick={() => setRoleFilter('all')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
              roleFilter === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'

            }`}
          >
            All Member ({String(members.length)})
          </button>
          <button
            type="button"
            onClick={() => setRoleFilter('officers')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
              roleFilter === 'officers' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'

            }`}
          >
            Chairman and Member-Secretary
          </button>
          <button
            type="button"
            onClick={() => setRoleFilter('teacher_rep')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
              roleFilter === 'teacher_rep' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'

            }`}
          >
            Teacher EachFund
          </button>
          <button
            type="button"
            onClick={() => setRoleFilter('guardian_rep')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
              roleFilter === 'guardian_rep' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'

            }`}
          >
            Guardian EachFund
          </button>
        </div>

        <div className="relative min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Member name or mobile number..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="ewc-input ewc-input-sm w-full pl-9"
          />
        </div>
      </div>

      {/* 4. Categorized Member Directory Grid */}
      {filteredMembers.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Users className="w-7 h-7" />
          </div>
          <h3 className="text-base font-black text-slate-900">No members found</h3>
          <p className="text-xs text-slate-500">
            {searchQuery ? 'No member matches your search.' : 'No members have been added to the current Board yet.'}
          </p>
          <button
            type="button"
            onClick={onOpenAddMember}
            className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add member</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredMembers.map(m => {
            const isPresident = m.role === 'president';
            const isSecretary = m.role === 'member_secretary';

            return (
              <div
                key={m.id}
                className="ewc-card hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden"
              >
                <div className="p-5 space-y-4">
                  {/* Avatar and Role */}
                  <div className="flex items-start gap-3.5">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center text-slate-600 font-bold shrink-0 shadow-inner">
                      {m.photo ? (
                        <img src={m.photo} alt={m.nameBn} className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-7 h-7 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-black border inline-block mb-1 ${
                        isPresident 
                          ? 'bg-amber-100 text-amber-950 border-amber-300' 
                          : isSecretary 
                          ? 'bg-emerald-100 text-emerald-950 border-emerald-300' 
                          : 'bg-slate-100 text-slate-800 border-slate-200'
                      }`}>
                        {m.roleTitleBn || m.role}
                      </span>
                      <h4 className="text-sm font-black text-slate-900 truncate">
                        {m.nameBn || m.name}
                      </h4>
                      {m.name && m.nameBn && (
                        <p className="text-[11px] text-slate-400 uppercase font-sans truncate">
                          {m.name}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Details Grid */}
                  <div className="space-y-1.5 text-xs pt-1 border-t border-slate-100">
                    <div className="flex items-center justify-between text-slate-600">
                      <span className="text-[11px] text-slate-400">Mobile:</span>
                      <span className="font-mono font-bold text-slate-800">{m.mobile || m.phone || '-'}</span>
                    </div>
                    {m.nid && (
                      <div className="flex items-center justify-between text-slate-600">
                        <span className="text-[11px] text-slate-400">ID (NID):</span>
                        <span className="font-mono text-slate-700">{m.nid}</span>
                      </div>
                    )}
                    {m.profession && (
                      <div className="flex items-center justify-between text-slate-600">
                        <span className="text-[11px] text-slate-400">Profession:</span>
                        <span className="text-slate-700">{m.profession}</span>
                      </div>
                    )}
                    {m.gender && (
                      <div className="flex items-center justify-between text-slate-600">
                        <span className="text-[11px] text-slate-400">Gender:</span>
                        <span className="text-slate-700">{m.gender === 'Female' ? 'No' : 'Male'}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Actions Bottom */}
                <div className="p-3 border-t border-slate-100 bg-slate-50/70 rounded-b-3xl flex items-center justify-between gap-1.5">
                  {/* One-Click Call / SMS Action */}
                  <button
                    type="button"
                    onClick={() => setContactModalMember(m)}
                    className="ewc-btn ewc-btn-outline ewc-btn-sm flex-1 cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Communication / SMS</span>
                  </button>

                  {/* Social Profile Card (1080x1080) */}
                  {onOpenSocialCard && (
                    <button
                      type="button"
                      onClick={() => onOpenSocialCard(m)}
                      className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-all shadow-2xs cursor-pointer"
                      title="Download member profile card"
                    >
                      <Share2 className="w-3.5 h-3.5 text-slate-600" />
                    </button>
                  )}

                  {/* Edit Member */}
                  <button
                    type="button"
                    onClick={() => onEditMember(m)}
                    className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-all shadow-2xs cursor-pointer"
                    title="Edit member information"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-slate-600" />
                  </button>

                  {/* Delete Member */}
                  <button
                    type="button"
                    onClick={() => onDeleteMember(m.id)}
                    className="p-2 rounded-xl bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 hover:border-rose-200 transition-all shadow-2xs cursor-pointer"
                    title="Member Position Cancel"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. Quick Call / SMS Modal */}
      {contactModalMember && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="ewc-modal max-w-sm w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900">Quick contact with the member</h3>
              <button
                type="button"
                onClick={() => setContactModalMember(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <div className="text-center space-y-1">
              <p className="text-sm font-black text-slate-900">
                {contactModalMember.nameBn || contactModalMember.name}
              </p>
              <p className="text-xs text-slate-500 font-mono">
                {contactModalMember.mobile || contactModalMember.phone || 'No mobile number'}
              </p>
            </div>

            <div className="space-y-2 pt-2">
              {contactModalMember.mobile ? (
                <>
                  <a
                    href={`tel:${contactModalMember.mobile}`}
                    className="w-full py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-black flex items-center justify-center gap-2 shadow-md shadow-emerald-900/20"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Call ({contactModalMember.mobile})</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(contactModalMember.mobile || '');
                      toast.success('Number Board Copy ');
                    }}
                    className="ewc-btn ewc-btn-outline ewc-btn-sm w-full"
                  >
                    Copy number
                  </button>
                </>
              ) : (
                <p className="text-xs text-center text-rose-600">No mobile number</p>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
