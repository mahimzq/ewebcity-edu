import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Trophy,
  Users,
  Search,
  Plus,
  Trash2,
  FileDown,
  Award,
  CheckCircle2,
  Filter,
  UserPlus,
  Printer,
  ChevronRight,
  Star,
  Layers,
  Calendar,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import {
  ccaService,
  HydratedCcaParticipant,
} from '../../services/ccaService';
import {
  CcaActivityCategory,
  CcaCompetitionGroup,
  CcaEventCalendar,
  CcaItemMaster,
  AcademicClass,
  AcademicSection,
  Student,
  StaffMember,
} from '../../types';
import {
  generateSportParticipantListPdf,
  generateEventParticipantCallSheetPdf,
  generateFinalResultPrizeRegisterPdf,
  generateCertificatesPdf,
} from '../../utils/ccaPdfGenerator';
import { CcaStudentSearchSelect } from './CcaStudentSearchSelect';
import { toast } from '../../utils/toast';

interface ActivityCategoryWorkspaceProps {
  selectedSessionId: string;
  category: 'SPORTS' | 'CULTURAL';
  classes: AcademicClass[];
  sections: AcademicSection[];
  students: Student[];
  staff: StaffMember[];
  onRefresh?: () => Promise<void>;
}

type ActivitySubTab = 'PARTICIPANTS' | 'REPORTS' | 'RESULTS';

export const ActivityCategoryWorkspace: React.FC<ActivityCategoryWorkspaceProps> = ({
  selectedSessionId,
  category,
  classes,
  sections,
  students,
  staff,
}) => {
  const { institution, academicSessions } = useAppStore();

  const [loading, setLoading] = useState(true);
  const [activeEvent, setActiveEvent] = useState<CcaEventCalendar | null>(null);
  const [items, setItems] = useState<CcaItemMaster[]>([]);
  const [groups, setCompetitionGroups] = useState<CcaCompetitionGroup[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [subTab, setSubTab] = useState<ActivitySubTab>('PARTICIPANTS');

  // Participants State
  const [participants, setParticipants] = useState<HydratedCcaParticipant[]>([]);
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Quick Add Student Form State
  const [addClassId, setAddClassId] = useState<string>('');
  const [addSectionId, setAddSectionId] = useState<string>('');
  const [selectedStudentIdsToAdd, setSelectedStudentIdsToAdd] = useState<string[]>([]);
  const [addCustomChestNo, setAddCustomChestNo] = useState<string>('');
  const [addGroupId, setAddGroupId] = useState<string>('');

  // Results Draft State: participantId -> rank (1, 2, 3 or null)
  const [rankDrafts, setRankDrafts] = useState<Record<string, number | null>>({});

  const sessionName = useMemo(() => {
    const s = academicSessions.find((x) => x.id === selectedSessionId);
    return s?.name || selectedSessionId.replace('session-', '');
  }, [academicSessions, selectedSessionId]);

  // Load category items, groups, and ensure default event for session
  const initializeWorkspace = useCallback(async () => {
    if (!selectedSessionId) return;
    setLoading(true);
    try {
      await ccaService.ensureInitialized(selectedSessionId);
      const [ev, allItems, allGroups] = await Promise.all([
        ccaService.ensureEventForCategory(selectedSessionId, category),
        ccaService.getMasterItems({ category }),
        ccaService.getCompetitionGroups(selectedSessionId),
      ]);

      setActiveEvent(ev);
      setItems(allItems);
      setCompetitionGroups(allGroups);

      if (allGroups.length > 0 && !addGroupId) {
        setAddGroupId(allGroups[0].id);
      }

      if (allItems.length > 0 && !selectedItemId) {
        setSelectedItemId(allItems[0].id);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Activities could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [selectedSessionId, category, addGroupId, selectedItemId]);

  useEffect(() => {
    initializeWorkspace();
  }, [initializeWorkspace]);

  // Load participants for the active item
  const loadParticipants = useCallback(async () => {
    if (!activeEvent || !selectedItemId) {
      setParticipants([]);
      return;
    }
    try {
      const list = await ccaService.getEventParticipantsHydrated(activeEvent.id, {
        itemId: selectedItemId,
        competitionGroupId: selectedGroupId !== 'ALL' ? selectedGroupId : undefined,
      });
      setParticipants(list);
      setSelectedParticipantIds([]);

      // Initialize results ranks
      const initialRanks: Record<string, number | null> = {};
      list.forEach((p) => {
        initialRanks[p.id] = p.rank ?? p.provisionalRank ?? null;
      });
      setRankDrafts(initialRanks);
    } catch (err: any) {
      toast.error(err?.message || 'The competitor list could not be loaded.');
    }
  }, [activeEvent, selectedItemId, selectedGroupId]);

  useEffect(() => {
    loadParticipants();
  }, [loadParticipants]);

  const activeItem = useMemo(() => {
    return items.find((i) => i.id === selectedItemId);
  }, [items, selectedItemId]);

  // Filtered items on left sidebar
  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return items;
    const q = searchQuery.toLowerCase().trim();
    return items.filter(
      (i) =>
        i.nameBn.toLowerCase().includes(q) ||
        (i.nameEn && i.nameEn.toLowerCase().includes(q))
    );
  }, [items, searchQuery]);

  // Filtered eligible students for quick addition
  const eligibleStudents = useMemo(() => {
    let pool = students.filter((s) => !s.status || s.status === 'active');
    if (addClassId) {
      pool = pool.filter((s) => s.classId === addClassId);
    }
    if (addSectionId) {
      pool = pool.filter((s) => s.sectionId === addSectionId);
    }
    // Exclude already added students in this item
    const existingStudentIds = new Set(participants.map((p) => p.studentId));
    return pool.filter((s) => !existingStudentIds.has(s.id));
  }, [students, addClassId, addSectionId, participants]);

  // Handle Quick / Batch Add Students
  const handleAddParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEvent || !selectedItemId) {
      toast.error('Select an activity first.');
      return;
    }
    if (selectedStudentIdsToAdd.length === 0) {
      toast.error('Select at least one student.');
      return;
    }

    const targetGroupId = addGroupId || groups[0]?.id;
    if (!targetGroupId) {
      toast.error('Competition division not found.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await ccaService.registerParticipantsBulk({
        eventId: activeEvent.id,
        itemId: selectedItemId,
        competitionGroupId: targetGroupId,
        studentIds: selectedStudentIdsToAdd,
      });

      if (res.errors && res.errors.length > 0 && res.registered.length === 0) {
        toast.error(res.errors[0].message || 'The competitor could not be processed.');
      } else {
        toast.success(
          `${String(res.registered.length)} competitor(s) added to the list successfully.`
        );
        setSelectedStudentIdsToAdd([]);
        setAddCustomChestNo('');
        await loadParticipants();
      }
    } catch (err: any) {
      toast.error(err?.message || 'The competitor could not be processed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Delete Single Participant
  const handleDeleteParticipant = async (participantId: string, name: string) => {
    const confirmed = window.confirm(`Remove "${name}" from the competitor list?`);
    if (!confirmed) return;
    try {
      await ccaService.removeParticipant(participantId);
      toast.success('Competitor removed from the list.');
      await loadParticipants();
    } catch (err: any) {
      toast.error(err?.message || 'Competitor could not be deleteed.');
    }
  };

  // Handle Bulk Delete Participants
  const handleBulkDelete = async () => {
    if (selectedParticipantIds.length === 0) return;
    const confirmed = window.confirm(
      `Delete the ${String(selectedParticipantIds.length)} selected competitor(s)?`
    );
    if (!confirmed) return;
    try {
      await ccaService.removeParticipantsBulk(selectedParticipantIds);
      toast.success(`${String(selectedParticipantIds.length)} competitor(s) deleted.`);
      await loadParticipants();
    } catch (err: any) {
      toast.error(err?.message || 'Bulk delete failed.');
    }
  };

  // Handle Select All Checkbox
  const handleToggleSelectAll = () => {
    if (selectedParticipantIds.length === participants.length) {
      setSelectedParticipantIds([]);
    } else {
      setSelectedParticipantIds(participants.map((p) => p.id));
    }
  };

  // Save Results Draft
  const handleSaveResults = async () => {
    if (!activeEvent || !selectedItemId) return;
    setIsSubmitting(true);
    try {
      const targetGroupId = selectedGroupId !== 'ALL' ? selectedGroupId : (groups[0]?.id || 'default_group');
      const entries = Object.entries(rankDrafts).map(([pid, rank]) => ({
        participantId: pid,
        attendance: 'PRESENT' as const,
        directRank: rank,
        prizeStatus: rank && rank <= 3 ? ('AWARDED' as const) : ('NONE' as const),
      }));

      await ccaService.saveScoresAndCalculateProvisionalRanks({
        eventId: activeEvent.id,
        itemId: selectedItemId,
        competitionGroupId: targetGroupId,
        scoringMethod: 'DIRECT_RANK',

        allowTies: true,
        entries,
      });

      toast.success('Competition results and positions saved successfully.');
      await loadParticipants();
    } catch (err: any) {
      toast.error(err?.message || 'Results could not be saved.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // PDF Generators
  const handleDownloadRosterPdf = async () => {
    if (!activeItem || !activeEvent) return;
    try {
      const grp = groups.find((g) => g.id === selectedGroupId);
      await generateSportParticipantListPdf({
        institution,
        sessionName,
        event: activeEvent,
        item: activeItem,
        group: grp,
        participants,
      });
      toast.success('Competitor list PDF created successfully.');
    } catch (err: any) {
      toast.error(err?.message || 'The PDF could not be created.');
    }
  };

  const handleDownloadCallSheetPdf = async () => {
    if (!activeItem || !activeEvent) return;
    try {
      const grp = groups.find((g) => g.id === selectedGroupId);
      await generateEventParticipantCallSheetPdf({
        institution,
        sessionName,
        event: activeEvent,
        item: activeItem,
        group: grp,
        participants,
        staff,
      });
      toast.success('Call sheet PDF created successfully.');
    } catch (err: any) {
      toast.error(err?.message || 'The PDF could not be created.');
    }
  };

  const handleDownloadResultsPdf = async () => {
    if (!activeItem || !activeEvent) return;
    try {
      const grp = groups.find((g) => g.id === selectedGroupId);
      await generateFinalResultPrizeRegisterPdf({
        institution,
        sessionName,
        event: activeEvent,
        item: activeItem,
        group: grp,
        participants,
        staff,
      });
      toast.success('Results register PDF downloaded.');
    } catch (err: any) {
      toast.error(err?.message || 'The results PDF could not be created.');
    }
  };

  const handleDownloadCertificatesPdf = async () => {
    if (!activeItem || !activeEvent) return;
    try {
      const grp = groups.find((g) => g.id === selectedGroupId);
      await generateCertificatesPdf({
        institution,
        sessionName,
        event: activeEvent,
        item: activeItem,
        group: grp,
        participants,
        staff,
      });
      toast.success(' Certificate PDF downloaded.');
    } catch (err: any) {
      toast.error(err?.message || 'The certificate PDF could not be created.');
    }
  };

  return (
    <div className="flex-1 flex min-h-0 bg-slate-100 overflow-hidden">
      {/* LEFT SIDEBAR: Activity List (Clean & Searchable) */}
      <aside className="w-80 bg-white border-r border-slate-200 flex flex-col shrink-0 min-h-0 shadow-2xs">
        {/* Search Bar */}
        <div className="p-3 border-b border-slate-100 space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={
                category === 'SPORTS'

                  ? ' June (Such As: football, )...'
                  : 'Cultural Event June...'
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="ewc-input ewc-input-sm w-full pl-9"
            />
          </div>

          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 px-0.5">
            <span>
              {category === 'SPORTS' ? 'Gamess List' : 'Cultural Activities'} ({String(filteredItems.length)})
            </span>
            <span className="text-emerald-700 font-bold">Session: {String(sessionName)}</span>
          </div>
        </div>

        {/* Activity Items List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {loading ? (
            <div className="p-6 text-center text-xs text-slate-400">Activities Loading...</div>
          ) : filteredItems.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">No activities found.</div>
          ) : (
            filteredItems.map((item) => {
              const isSelected = item.id === selectedItemId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedItemId(item.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all flex items-center justify-between group ${
                    isSelected
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950 shadow-xs'
                      : 'bg-white border-slate-200/80 hover:bg-slate-50 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200'
                      }`}
                    >
                      {category === 'SPORTS' ? (
                        <Trophy className="w-3.5 h-3.5" />
                      ) : (
                        <Star className="w-3.5 h-3.5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{item.nameBn}</div>
                      {item.nameEn && (
                        <div className="text-[10px] text-slate-400 truncate">{item.nameEn}</div>
                      )}
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 shrink-0 transition-transform ${
                      isSelected ? 'text-emerald-600 translate-x-0.5' : 'text-slate-300'

                    }`}
                  />
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* RIGHT WORKSPACE: Selected Activity Details & Actions */}
      <main className="flex-1 flex flex-col min-h-0 bg-slate-50/70 overflow-hidden">
        {!activeItem ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
            <Trophy className="w-12 h-12 stroke-[1.2] mb-2 text-slate-300" />
            <p className="text-xs font-medium">Select an activity from the list on the left</p>
          </div>
        ) : (
          <>
            {/* Activity Header Bar */}
            <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-2xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                  {category === 'SPORTS' ? (
                    <Trophy className="w-5 h-5" />
                  ) : (
                    <Star className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900">{activeItem.nameBn}</h2>
                    {activeItem.isTeamEvent ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        team Event
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                        Single Competition
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-0.5">
                    <span>Total Competitor: <b className="text-slate-800 font-bold">{String(participants.length)} Person(s)</b></span>
                    <span>•</span>
                    <span>Session: <b>{String(sessionName)}</b></span>
                  </div>
                </div>
              </div>

              {/* Group Selector & Report Action Buttons */}
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
                  <Filter className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-[11px] font-semibold text-slate-600">group:</span>
                  <select
                    value={selectedGroupId}
                    onChange={(e) => setSelectedGroupId(e.target.value)}
                    className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">All group</option>
                    {groups.map((grp) => (
                      <option key={grp.id} value={grp.id}>
                        {grp.nameBn}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadRosterPdf}
                  className="ewc-btn ewc-btn-secondary ewc-btn-sm"
                  title="Download the official participant register (PDF)"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>RegistrationStar PDF</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadCallSheetPdf}
                  className="ewc-btn ewc-btn-secondary ewc-btn-sm"
                  title="Participant and teacher call sheet (PDF)"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Call Sheet PDF</span>
                </button>
              </div>
            </div>

            {/* Sub-Navigation Tabs: Participants | Reports | Results */}
            <div className="bg-white border-b border-slate-200 px-4 py-1.5 flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSubTab('PARTICIPANTS')}
                className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  subTab === 'PARTICIPANTS'

                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Competitor's List and Included ({String(participants.length)})</span>
              </button>

              <button
                type="button"
                onClick={() => setSubTab('RESULTS')}
                className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  subTab === 'RESULTS'

                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Award className="w-3.5 h-3.5" />
                <span>Results and Merit Position</span>
              </button>

              <button
                type="button"
                onClick={() => setSubTab('REPORTS')}
                className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  subTab === 'REPORTS'

                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Officeial Reports and Certificate</span>
              </button>
            </div>

            {/* TAB CONTENT */}
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden p-3 space-y-3">
              {/* 1. PARTICIPANTS TAB */}
              {subTab === 'PARTICIPANTS' && (
                <>
                  {/* Rapid Add Student Bar */}
                  <form
                    onSubmit={handleAddParticipant}
                    className="ewc-card p-2.5 flex flex-wrap items-center gap-2 shrink-0"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 shrink-0 mr-1">
                      <UserPlus className="w-4 h-4 text-emerald-600" />
                      <span>quick Competitor :</span>
                    </div>

                    {/* Class Filter */}
                    <select
                      value={addClassId}
                      onChange={(e) => {
                        setAddClassId(e.target.value);
                        setSelectedStudentIdsToAdd([]);
                      }}
                      className="ewc-input ewc-input-sm ewc-input-auto"
                    >
                      <option value="">All Class</option>
                      {classes.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.nameBn || cls.name}
                        </option>
                      ))}
                    </select>

                    {/* Section Filter */}
                    <select
                      value={addSectionId}
                      onChange={(e) => {
                        setAddSectionId(e.target.value);
                        setSelectedStudentIdsToAdd([]);
                      }}
                      className="ewc-input ewc-input-sm ewc-input-auto"
                    >
                      <option value="">All Section</option>
                      {sections
                        .filter((s) => !addClassId || s.classId === addClassId)
                        .map((sec) => (
                          <option key={sec.id} value={sec.id}>
                            {sec.nameBn || sec.name}
                          </option>
                        ))}
                    </select>

                    {/* Search & Multi-Select Student Picker */}
                    <div className="flex-1 min-w-[240px]">
                      <CcaStudentSearchSelect
                        students={students}
                        classes={classes}
                        sections={sections}
                        selectedClassId={addClassId}
                        selectedSectionId={addSectionId}
                        selectedStudentIds={selectedStudentIdsToAdd}
                        onSelectStudentIds={setSelectedStudentIdsToAdd}
                        excludeStudentIds={new Set(participants.map((p) => p.studentId))}
                        multiple={true}
                        placeholder="Search or select students (search and add one at a time)..."
                      />
                    </div>

                    {/* Group Selection */}
                    <select
                      value={addGroupId}
                      onChange={(e) => setAddGroupId(e.target.value)}
                      className="ewc-input ewc-input-sm ewc-input-auto"
                    >
                      {groups.map((grp) => (
                        <option key={grp.id} value={grp.id}>
                          {grp.nameBn}
                        </option>
                      ))}
                    </select>

                    <button
                      type="submit"
                      disabled={isSubmitting || selectedStudentIdsToAdd.length === 0}
                      className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        {selectedStudentIdsToAdd.length > 1
                          ? `Add ${String(selectedStudentIdsToAdd.length)} student(s)`
                          : 'Add'}
                      </span>
                    </button>
                  </form>

                  {/* Bulk Action Header & Roster Table */}
                  <div className="ewc-card flex-1 flex flex-col min-h-0 overflow-hidden">
                    {/* Top Action Bar */}
                    <div className="px-3 py-2 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-slate-50/50">
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
                          <input
                            type="checkbox"
                            checked={
                              participants.length > 0 &&
                              selectedParticipantIds.length === participants.length
                            }
                            onChange={handleToggleSelectAll}
                            className="rounded text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
                          />
                          <span>All Select ({String(selectedParticipantIds.length)} Person(s))</span>
                        </label>
                      </div>

                      {selectedParticipantIds.length > 0 && (
                        <button
                          type="button"
                          onClick={handleBulkDelete}
                          className="ewc-btn ewc-btn-danger ewc-btn-sm"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete ({String(selectedParticipantIds.length)})</span>
                        </button>
                      )}
                    </div>

                    {/* Table View */}
                    <div className="flex-1 overflow-y-auto min-h-0">
                      <table className="ewc-table w-full text-left">
                        <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                          <tr>
                            <th className="py-2 px-3 w-10 text-center">#</th>
                            <th className="py-2 px-3 w-12 text-center">Serial</th>
                            <th className="py-2 px-3 w-24">Chest No.</th>
                            <th className="py-2 px-3">Student name</th>
                            <th className="py-2 px-3">Class and Section</th>
                            <th className="py-2 px-3 text-center w-16">Roll</th>
                            <th className="py-2 px-3">Competition group</th>
                            <th className="py-2 px-3 text-right w-16">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {participants.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="py-12 text-center text-slate-400">
                                No competitors have been added to this activity yet. Use the form above to add students.
                              </td>
                            </tr>
                          ) : (
                            participants.map((p, idx) => {
                              const isChecked = selectedParticipantIds.includes(p.id);
                              return (
                                <tr
                                  key={p.id}
                                  className={`hover:bg-slate-50/80 transition-colors ${
                                    isChecked ? 'bg-emerald-50/40' : ''

                                  }`}
                                >
                                  <td className="py-2 px-3 text-center">
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={() => {
                                        if (isChecked) {
                                          setSelectedParticipantIds((prev) =>
                                            prev.filter((id) => id !== p.id)
                                          );
                                        } else {
                                          setSelectedParticipantIds((prev) => [...prev, p.id]);
                                        }
                                      }}
                                      className="rounded text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
                                    />
                                  </td>
                                  <td className="py-2 px-3 text-center font-bold text-slate-400">
                                    {String(idx + 1)}
                                  </td>
                                  <td className="py-2 px-3">
                                    <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-bold text-[11px] border border-slate-200">
                                      #{String(p.chestNo)}
                                    </span>
                                  </td>
                                  <td className="py-2 px-3 font-bold text-slate-800">
                                    {p.studentNameBn || p.studentName}
                                  </td>
                                  <td className="py-2 px-3 text-slate-600">
                                    {p.historicalClassNameBn}
                                    {p.historicalSectionNameBn && ` (${p.historicalSectionNameBn})`}
                                  </td>
                                  <td className="py-2 px-3 text-center font-bold text-slate-700">
                                    {String(p.historicalRoll)}
                                  </td>
                                  <td className="py-2 px-3">
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                      {p.groupNameBn || 'General group'}
                                    </span>
                                  </td>
                                  <td className="py-2 px-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteParticipant(
                                          p.id,
                                          p.studentNameBn || p.studentName
                                        )
                                      }
                                      className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                                      title="Competitor List From Delete "
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}

              {/* 2. RESULTS TAB (Simple 1st, 2nd, 3rd Selection) */}
              {subTab === 'RESULTS' && (
                <div className="ewc-card flex-1 flex flex-col min-h-0 overflow-hidden">
                  <div className="p-3 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/50">
                    <div>
                      <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-amber-500" />
                        <span>Position and Results determination — {activeItem.nameBn}</span>
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Select the competitors in 1st, 2nd and 3rd position, then save.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSaveResults}
                        disabled={isSubmitting || participants.length === 0}
                        className="ewc-btn ewc-btn-primary ewc-btn-sm"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Results Save</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadResultsPdf}
                        className="ewc-btn ewc-btn-outline ewc-btn-sm"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>Results Sheet PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadCertificatesPdf}
                        className="ewc-btn ewc-btn-secondary ewc-btn-sm"
                      >
                        <Award className="w-3.5 h-3.5 text-amber-600" />
                        <span>Certificate PDF</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto min-h-0">
                    <table className="ewc-table w-full text-left">
                      <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                        <tr>
                          <th className="py-2.5 px-3 w-16 text-center">Chest No.</th>
                          <th className="py-2.5 px-3">Competitor name</th>
                          <th className="py-2.5 px-3">Class and Section</th>
                          <th className="py-2.5 px-3 text-center w-16">Roll</th>
                          <th className="py-2.5 px-3">group</th>
                          <th className="py-2.5 px-3 text-right w-44">Position Achieved (Rank)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {participants.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-12 text-center text-slate-400">
                              No competitors are registered, so results cannot be decided.
                            </td>
                          </tr>
                        ) : (
                          participants.map((p) => {
                            const curRank = rankDrafts[p.id] ?? null;
                            return (
                              <tr key={p.id} className="hover:bg-slate-50/80">
                                <td className="py-2.5 px-3 text-center">
                                  <span className="font-bold text-slate-800">
                                    #{String(p.chestNo)}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 font-bold text-slate-800">
                                  {p.studentNameBn || p.studentName}
                                </td>
                                <td className="py-2.5 px-3 text-slate-600">
                                  {p.historicalClassNameBn}
                                  {p.historicalSectionNameBn && ` (${p.historicalSectionNameBn})`}
                                </td>
                                <td className="py-2.5 px-3 text-center font-bold text-slate-700">
                                  {String(p.historicalRoll)}
                                </td>
                                <td className="py-2.5 px-3">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                    {p.groupNameBn || 'General group'}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  <select
                                    value={curRank !== null ? String(curRank) : ''}
                                    onChange={(e) => {
                                      const val = e.target.value ? parseInt(e.target.value, 10) : null;
                                      setRankDrafts((prev) => ({
                                        ...prev,
                                        [p.id]: val,
                                      }));
                                    }}
                                    className={`px-2.5 py-1 rounded-lg border text-xs font-bold focus:outline-none cursor-pointer ${
                                      curRank === 1
                                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                                        : curRank === 2
                                        ? 'bg-slate-200 text-slate-900 border-slate-300'
                                        : curRank === 3
                                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                                        : 'bg-white text-slate-700 border-slate-200'
                                    }`}
                                  >
                                    <option value="">— General Participation —</option>
                                    <option value="1">1st position (winner)</option>
                                    <option value="2">2nd position (runner-up)</option>
                                    <option value="3">3rd Position</option>
                                  </select>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 3. REPORTS TAB (Visual PDF Options) */}
              {subTab === 'REPORTS' && (
                <div className="ewc-card flex-1 p-6 flex flex-col justify-center items-center text-center">
                  <div className="max-w-md space-y-4">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                      <FileDown className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {activeItem.nameBn} — Institutional Reports and Print
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        Download the official report with registration numbers and signature lines as a PDF.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2 text-left">
                      <div className="p-3 rounded-xl border border-slate-200 hover:border-emerald-300 transition-colors bg-slate-50/50">
                        <h4 className="text-xs font-bold text-slate-800">Participant RegistrationStar</h4>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          All Competitor'Full name, roll and class's List.
                        </p>
                        <button
                          type="button"
                          onClick={handleDownloadRosterPdf}
                          className="ewc-btn ewc-btn-primary ewc-btn-sm mt-3 w-full"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          <span>RegistrationStar PDF</span>
                        </button>
                      </div>

                      <div className="p-3 rounded-xl border border-slate-200 hover:border-blue-300 transition-colors bg-slate-50/50">
                        <h4 className="text-xs font-bold text-slate-800">Call sheet</h4>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          With chest numbers and space for the judges to sign.
                        </p>
                        <button
                          type="button"
                          onClick={handleDownloadCallSheetPdf}
                          className="ewc-btn ewc-btn-primary ewc-btn-sm mt-3 w-full"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Call Sheet PDF</span>
                        </button>
                      </div>

                      <div className="p-3 rounded-xl border border-slate-200 hover:border-amber-300 transition-colors bg-slate-50/50">
                        <h4 className="text-xs font-bold text-slate-800">Results and Merit List</h4>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          1st, 2nd and 3rd Position Winners' Officeial Description.
                        </p>
                        <button
                          type="button"
                          onClick={handleDownloadResultsPdf}
                          className="ewc-btn ewc-btn-primary ewc-btn-sm mt-3 w-full"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          <span>Results Sheet PDF</span>
                        </button>
                      </div>

                      <div className="p-3 rounded-xl border border-slate-200 hover:border-amber-300 transition-colors bg-slate-50/50">
                        <h4 className="text-xs font-bold text-slate-800"> Certificate</h4>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Competitors' Merit and Participation Certificate.
                        </p>
                        <button
                          type="button"
                          onClick={handleDownloadCertificatesPdf}
                          className="ewc-btn ewc-btn-secondary ewc-btn-sm mt-3 w-full"
                        >
                          <Award className="w-3.5 h-3.5" />
                          <span>Certificate PDF</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
};
