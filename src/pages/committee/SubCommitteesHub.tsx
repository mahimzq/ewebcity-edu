import React, { useState, useMemo } from 'react';
import { 
  Users, Plus, Search, Filter, ShieldCheck, 
  AlertTriangle, CheckCircle2, FileText, Printer, 
  Trash2, Edit3, Star, BookOpen, Clock, 
  Calendar, ArrowRight, UserCheck, Phone, Check, X
} from 'lucide-react';
import { SubCommittee, SubCommitteeCategory, StaffMember, ManagingCommitteeMember } from '../../types';
import { 
  STANDARD_COMMITTEE_PRESETS, 
  SUB_COMMITTEE_CATEGORIES,
  MANDATORY_DSHE_PRESET_KEYS 
} from '../../data/defaultCommitteeData';
import { 
  validateSexualHarassmentCommittee, 
  calculateTenureDaysRemaining 
} from '../../utils/committeeUtils';
import { SubCommitteeMemberDrawer } from './SubCommitteeMemberDrawer';
import { toast } from '../../utils/toast';

interface SubCommitteesHubProps {
  subCommittees: SubCommittee[];
  staff: StaffMember[];
  mcMembers: ManagingCommitteeMember[];
  academicYear: string;
  onAddSubCommittee: (subComm: SubCommittee) => void;
  onUpdateSubCommittee: (id: string, data: Partial<SubCommittee>) => void;
  onDeleteSubCommittee: (id: string) => void;
  onActivatePresets: (year: string, keys: string[]) => void;
  onScheduleMeeting: (subCommittee: SubCommittee) => void;
  onPrintOfficeOrder: (subCommittee: SubCommittee) => void;
}

export const SubCommitteesHub: React.FC<SubCommitteesHubProps> = ({
  subCommittees = [],
  staff = [],
  mcMembers = [],
  academicYear,
  onAddSubCommittee,
  onUpdateSubCommittee,
  onDeleteSubCommittee,
  onActivatePresets,
  onScheduleMeeting,
  onPrintOfficeOrder
}) => {
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Drawer state for members
  const [activeDrawerSubCommittee, setActiveDrawerSubCommittee] = useState<SubCommittee | null>(null);
  const [isMemberDrawerOpen, setIsMemberDrawerOpen] = useState(false);

  // Custom Committee Modal state
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [editingCommittee, setEditingCommittee] = useState<SubCommittee | null>(null);

  // Custom form fields
  const [customNameBn, setCustomNameBn] = useState('');
  const [customNameEn, setCustomNameEn] = useState('');
  const [customCategory, setCustomCategory] = useState<SubCommitteeCategory>('academic_internal');
  const [customDescriptionBn, setCustomDescriptionBn] = useState('');
  const [customOrderNo, setCustomOrderNo] = useState(`/${academicYear}/-`);
  const [customFormationBasis, setCustomFormationBasis] = useState<SubCommittee['formationBasis']>('headmaster_order');

  // Filter committees for current academic year
  const sessionCommittees = useMemo(() => {
    return subCommittees.filter(c => c.academicYear === academicYear);
  }, [subCommittees, academicYear]);

  // Which presets are formed vs missing for current session
  const presetStatus = useMemo(() => {
    const formedKeys = new Set(sessionCommittees.map(c => c.presetKey || c.code));
    const missingPresets = STANDARD_COMMITTEE_PRESETS.filter(p => !formedKeys.has(p.presetKey));
    return {
      formedCount: sessionCommittees.length,
      totalPresets: STANDARD_COMMITTEE_PRESETS.length,
      missingPresets
    };
  }, [sessionCommittees]);

  // Filtered committees display
  const filteredCommittees = useMemo(() => {
    return sessionCommittees.filter(c => {
      if (activeCategoryFilter !== 'all' && c.category !== activeCategoryFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const convener = c.members?.find(m => m.role === 'convener');
        const matchTitle = (c.nameBn && c.nameBn.includes(q)) || (c.name && c.name.toLowerCase().includes(q));
        const matchConvener = convener && ((convener.nameBn && convener.nameBn.includes(q)) || (convener.name && convener.name.toLowerCase().includes(q)));
        return matchTitle || matchConvener;
      }
      return true;
    });
  }, [sessionCommittees, activeCategoryFilter, searchQuery]);

  // Handle 1-click activate preset
  const handleActivateSinglePreset = (presetKey: string) => {
    onActivatePresets(academicYear, [presetKey]);
    const preset = STANDARD_COMMITTEE_PRESETS.find(p => p.presetKey === presetKey);
    toast.success(`"${preset?.nameBn || presetKey}" added successfully `);
  };

  const handleActivateAllPresets = () => {
    const missingKeys = presetStatus.missingPresets.map(p => p.presetKey);
    if (missingKeys.length === 0) {
      toast.info('All standard sub-committees are already formed');
      return;
    }
    onActivatePresets(academicYear, missingKeys);
    toast.success(`All (${String(missingKeys.length)}) standard sub-committees added `);
  };

  // Open member drawer
  const handleOpenMembers = (committee: SubCommittee) => {
    setActiveDrawerSubCommittee(committee);
    setIsMemberDrawerOpen(true);
  };

  // Open custom modal
  const handleOpenCustomModal = (commToEdit?: SubCommittee) => {
    if (commToEdit) {
      setEditingCommittee(commToEdit);
      setCustomNameBn(commToEdit.nameBn);
      setCustomNameEn(commToEdit.name);
      setCustomCategory(commToEdit.category);
      setCustomDescriptionBn(commToEdit.descriptionBn || '');
      setCustomOrderNo(commToEdit.orderNo || '');
      setCustomFormationBasis(commToEdit.formationBasis);
    } else {
      setEditingCommittee(null);
      setCustomNameBn('');
      setCustomNameEn('');
      setCustomCategory('academic_internal');
      setCustomDescriptionBn('');
      setCustomOrderNo(`/${academicYear}/-`);
      setCustomFormationBasis('headmaster_order');
    }
    setIsCustomModalOpen(true);
  };

  const handleSaveCustomCommittee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customNameBn.trim()) {
      toast.error('Committees Alternate Name Required');
      return;
    }

    const nowStr = new Date().toISOString().split('T')[0];

    if (editingCommittee) {
      onUpdateSubCommittee(editingCommittee.id, {
        nameBn: customNameBn.trim(),
        name: customNameEn.trim() || customNameBn.trim(),
        category: customCategory,
        descriptionBn: customDescriptionBn.trim(),
        orderNo: customOrderNo.trim(),
        formationBasis: customFormationBasis
      });
      toast.success('Committee information saved successfully ');
    } else {
      const newSub: SubCommittee = {
        id: `sub_custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        category: customCategory,
        name: customNameEn.trim() || customNameBn.trim(),
        nameBn: customNameBn.trim(),
        descriptionBn: customDescriptionBn.trim(),
        formationDate: nowStr,
        orderNo: customOrderNo.trim(),
        formationBasis: customFormationBasis,
        formationBasisBn: customFormationBasis === 'mc_resolution'

          ? 'School Board resolution'
          : customFormationBasis === 'dshe_circular' 
          ? ' Document thatBase' 
          : "Head of school's order",
        status: 'active',

        academicYear: academicYear,
        members: []
      };
      onAddSubCommittee(newSub);
      toast.success(`"${newSub.nameBn}" successfully create `);
    }

    setIsCustomModalOpen(false);
  };

  const handleDeleteCommittee = (commId: string, nameBn: string) => {
    if (confirm(`Delete the sub-committee "${nameBn}"?`)) {
      onDeleteSubCommittee(commId);
      toast.success('Sub-committee deleted');
    }
  };

  return (
    <div id="sub-committees-hub-root" className="space-y-6">
      
      {/* 1. Header & Controls */}
      <div className="ewc-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">School governance</span>
            <span className="text-xs text-slate-300">›</span>
            <span className="text-xs font-bold text-emerald-800">Sub-committees & special committees</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
            Sub-committee and End Committee Administration ({String(sessionCommittees.length)} )
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
             Document and Education Board  financial, security and Internal Committee oror  ({academicYear} Session)
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {presetStatus.missingPresets.length > 0 && (
            <button
              type="button"
              onClick={handleActivateAllPresets}
              className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer"
              title="Create all standard sub-committees in one click"
            >
              <Star className="w-4 h-4 text-emerald-600" />
              <span>standard Reset  </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleOpenCustomModal()}
            className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create sub-committee</span>
          </button>
        </div>
      </div>

      {/* 2. 1-Click Smart Preset Recommendation Banner (If any missing) */}
      {presetStatus.missingPresets.length > 0 && (
        <div className="ewc-card p-5 border-amber-200/90 space-y-3 bg-amber-50/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
              <h3 className="text-xs font-black text-amber-950 uppercase tracking-wide">
                1- to Reset:  standard Committee ({String(presetStatus.missingPresets.length)} or)
              </h3>
            </div>
            <span className="text-[11px] text-amber-800 font-medium">
               Create a committee directly
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {presetStatus.missingPresets.slice(0, 6).map(preset => (
              <button
                key={preset.presetKey}
                type="button"
                onClick={() => handleActivateSinglePreset(preset.presetKey)}
                className="ewc-btn ewc-btn-outline ewc-btn-sm shrink-0 cursor-pointer group"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-700 group-hover:scale-110 transition-transform" />
                <span>{preset.nameBn}</span>
                {preset.isMandatoryProtection && (
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" title="Government Required" />
                )}
              </button>
            ))}
            {presetStatus.missingPresets.length > 6 && (
              <button
                type="button"
                onClick={handleActivateAllPresets}
                className="ewc-btn ewc-btn-primary ewc-btn-sm shrink-0 cursor-pointer"
              >
                + and {String(presetStatus.missingPresets.length - 6)} or
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3. Category Filter Tabs & Search Bar */}
      <div className="ewc-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3">
        
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveCategoryFilter('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
              activeCategoryFilter === 'all'

                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            All Committee ({String(sessionCommittees.length)})
          </button>

          {SUB_COMMITTEE_CATEGORIES.map(cat => {
            const count = sessionCommittees.filter(c => c.category === cat.id).length;
            const isActive = activeCategoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategoryFilter(cat.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span>{cat.nameBn}</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                  isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'

                }`}>
                  {String(count)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Bar */}
        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search committee name or convener..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="ewc-input ewc-input-sm w-full pl-9"
          />
        </div>
      </div>

      {/* 4. Sub-Committee Cards Grid */}
      {filteredCommittees.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Users className="w-8 h-8" />
          </div>
          <div className="max-w-sm mx-auto space-y-1">
            <h3 className="text-base font-black text-slate-900">No sub-committees found</h3>
            <p className="text-xs text-slate-500">
              {searchQuery ? 'No sub-committee matches your search.' : 'No sub-committee in this category yet.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleActivateAllPresets}
            className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
          >
            <Star className="w-4 h-4" />
            <span>Load standard set</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCommittees.map(comm => {
            const members = comm.members || [];
            const convener = members.find(m => m.role === 'convener') || members[0];
            const secretary = members.find(m => m.role === 'member_secretary');
            const counselor = members.find(m => m.role === 'counselor_focal');

            // Category style
            const catMeta = SUB_COMMITTEE_CATEGORIES.find(c => c.id === comm.category) || SUB_COMMITTEE_CATEGORIES[0];

            // Special Sexual Harassment validation
            const isSexualHarassment = comm.presetKey === 'sub_comm_sexual_harassment';
            const shValidation = isSexualHarassment ? validateSexualHarassmentCommittee(members) : null;

            return (
              <div
                key={comm.id}
                className={`bg-white rounded-3xl border border-slate-200/90 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden border-t-4 ${
                  comm.isMandatoryProtection ? 'border-t-rose-500' : 'border-t-emerald-700'

                }`}
              >
                {/* Card Top */}
                <div className="p-5 space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${catMeta.badgeColor}`}>
                      {catMeta.nameBn}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {comm.isMandatoryProtection && (
                        <span className="px-2 py-0.5 rounded-md text-[9px] font-black bg-rose-100 text-rose-800 border border-rose-200">
                          Required
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-slate-100 text-slate-700">
                        {String(members.length)} person(s) Member
                      </span>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-black text-slate-900 tracking-tight leading-snug">
                      {comm.nameBn}
                    </h3>
                    {comm.descriptionBn && (
                      <p className="text-[11px] text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                        {comm.descriptionBn}
                      </p>
                    )}
                  </div>

                  {/* Sexual Harassment Prevention Rule Status Alert */}
                  {isSexualHarassment && (
                    <div className={`p-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-2 ${
                      shValidation?.isValid 
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900' 
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}>
                      {shValidation?.isValid ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                      <span className="truncate">
                        {shValidation?.isValid ? 'Safeguarding rule met' : 'Warning: a female chair or female majority is required'}
                      </span>
                    </div>
                  )}

                  {/* Key Officers Preview */}
                  <div className="space-y-2 pt-1 border-t border-slate-100">
                    {/* Convener */}
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[11px] font-bold text-slate-400">or:</span>
                      <span className="font-bold text-slate-800 truncate max-w-[170px]">
                        {convener ? (convener.nameBn || convener.name) : 'prescribed '}
                      </span>
                    </div>

                    {/* Member Secretary */}
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[11px] font-bold text-slate-400">Member-Secretary:</span>
                      <span className="font-bold text-slate-800 truncate max-w-[170px]">
                        {secretary ? (secretary.nameBn || secretary.name) : 'prescribed '}
                      </span>
                    </div>

                    {/* Counselor Tag if applicable */}
                    {counselor && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[11px] font-bold text-purple-600">:</span>
                        <span className="font-bold text-purple-900 truncate max-w-[170px]">
                          {counselor.nameBn || counselor.name}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Order / Memo No */}
                  <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1">
                    <span>Memorandum: {comm.orderNo || '-'}</span>
                    <span>Formation: {comm.formationDate || '-'}</span>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="p-3 border-t border-slate-100 bg-slate-50/70 rounded-b-3xl flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenMembers(comm)}
                    className="ewc-btn ewc-btn-outline ewc-btn-sm flex-1 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Member List</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onScheduleMeeting(comm)}
                    className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-all shadow-2xs cursor-pointer"
                    title="Issue a meeting notice for this committee"
                  >
                    <FileText className="w-3.5 h-3.5 text-slate-600" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onPrintOfficeOrder(comm)}
                    className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-all shadow-2xs cursor-pointer"
                    title="Print office order for committee formation"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-600" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenCustomModal(comm)}
                    className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-all shadow-2xs cursor-pointer"
                    title="Edit committee details"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-slate-600" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteCommittee(comm.id, comm.nameBn)}
                    className="p-2 rounded-xl bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 hover:border-rose-200 transition-all shadow-2xs cursor-pointer"
                    title="Delete committee"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* Member Management Slide-over Drawer */}
      {isMemberDrawerOpen && activeDrawerSubCommittee && (
        <SubCommitteeMemberDrawer
          isOpen={isMemberDrawerOpen}
          onClose={() => {
            setIsMemberDrawerOpen(false);
            setActiveDrawerSubCommittee(null);
          }}
          subCommittee={
            subCommittees.find(c => c.id === activeDrawerSubCommittee.id) || activeDrawerSubCommittee
          }
          onAddMember={(member) => {
            const current = subCommittees.find(c => c.id === activeDrawerSubCommittee.id) || activeDrawerSubCommittee;
            const updatedMembers = [...(current.members || []), member];
            onUpdateSubCommittee(current.id, { members: updatedMembers });
            setActiveDrawerSubCommittee({ ...current, members: updatedMembers });
          }}
          onUpdateMember={(memberId, data) => {
            const current = subCommittees.find(c => c.id === activeDrawerSubCommittee.id) || activeDrawerSubCommittee;
            const updatedMembers = (current.members || []).map(m => m.id === memberId ? { ...m, ...data } : m);
            onUpdateSubCommittee(current.id, { members: updatedMembers });
            setActiveDrawerSubCommittee({ ...current, members: updatedMembers });
          }}
          onDeleteMember={(memberId) => {
            const current = subCommittees.find(c => c.id === activeDrawerSubCommittee.id) || activeDrawerSubCommittee;
            const updatedMembers = (current.members || []).filter(m => m.id !== memberId);
            onUpdateSubCommittee(current.id, { members: updatedMembers });
            setActiveDrawerSubCommittee({ ...current, members: updatedMembers });
          }}
          staff={staff}
          mcMembers={mcMembers}
        />
      )}

      {/* Custom Committee Creator / Editor Modal */}
      {isCustomModalOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="ewc-modal max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">
                {editingCommittee ? 'Edit sub-committee' : 'New special sub-committee'}
              </h3>
              <button
                type="button"
                onClick={() => setIsCustomModalOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomCommittee} className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Committee name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Science Fair Committee"
                  value={customNameBn}
                  onChange={e => setCustomNameBn(e.target.value)}
                  className="ewc-input ewc-input-sm w-full"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Category *
                  </label>
                  <select
                    value={customCategory}
                    onChange={e => setCustomCategory(e.target.value as SubCommitteeCategory)}
                    className="ewc-input ewc-input-sm w-full cursor-pointer"
                  >
                    {SUB_COMMITTEE_CATEGORIES.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.nameBn}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Formation date *
                  </label>
                  <select
                    value={customFormationBasis}
                    onChange={e => setCustomFormationBasis(e.target.value as any)}
                    className="ewc-input ewc-input-sm w-full cursor-pointer"
                  >
                    <option value="headmaster_order">Head of school's order</option>
                    <option value="mc_resolution">School Board resolution</option>
                    <option value="dshe_circular"> /  Document</option>
                    <option value="general">General Meeting Decision</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Office Order / Memorandum No.
                </label>
                <input
                  type="text"
                  placeholder="/2026/-01"
                  value={customOrderNo}
                  onChange={e => setCustomOrderNo(e.target.value)}
                  className="ewc-input ewc-input-sm w-full"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Committee term and remarks
                </label>
                <textarea
                  rows={3}
                  placeholder="Main responsibilities of the committee..."
                  value={customDescriptionBn}
                  onChange={e => setCustomDescriptionBn(e.target.value)}
                  className="ewc-input ewc-input-sm w-full"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCustomModalOpen(false)}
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
