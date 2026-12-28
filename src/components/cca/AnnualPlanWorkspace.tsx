import React, { useState, useMemo } from 'react';
import toast from 'react-hot-toast';
import {
  Calendar,
  Plus,
  Edit3,
  Settings2,
  CheckCircle2,
  Clock,
  Layers,
  ListChecks,
  X,
  Search,
  FileDown,
  Trash2,
} from 'lucide-react';
import {
  AcademicClass,
  AcademicSession,
  StaffMember,
  CcaActivityCategory,
  CcaCompetitionGroup,
  CcaEventCalendar,
  CcaEventItemConfig,
  CcaEventLifecycleState,
  CcaEventType,
  CcaItemMaster,
  CcaScoringMethod,
} from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { ccaService } from '../../services/ccaService';
import { getOfficialCcaCategoryCounts } from '../../data/defaultCcaData';
import { generateAnnualCcaPlanPdf } from '../../utils/ccaPdfGenerator';

interface AnnualPlanWorkspaceProps {
  selectedSessionId: string;
  sessions: AcademicSession[];
  classes: AcademicClass[];
  staff: StaffMember[];
  events: CcaEventCalendar[];
  masterItems: CcaItemMaster[];
  competitionGroups: CcaCompetitionGroup[];
  onRefresh: () => Promise<void>;
}

const EVENT_TYPE_LABELS: Record<CcaEventType, string> = {
  ANNUAL_SPORTS: 'Annual competition',

  CULTURAL_COMPETITION: 'Cultural Competition',

  EDUCATION_WEEK: ' Education that',

  TALENT_HUNT: 'Ranked by merit',

  NATIONAL_DAY: ' day Celebration',

  CLUB_ACTIVITY: 'Club and Scout Activities',

  OTHER: 'Other Co-Education Activities',

};

const LIFECYCLE_LABELS: Record<
  CcaEventLifecycleState,
  { labelBn: string; badgeClass: string }
> = {
  PLANNED: { labelBn: 'call', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  REGISTRATION_OPEN: {
    labelBn: 'Registration Ongoing',

    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',

  },
  ONGOING: { labelBn: 'Ongoing', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  SCORING: {
    labelBn: 'Main/Originalwhich/Number Entry',

    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',

  },
  VERIFIED: { labelBn: 'VerifyDone', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200' },
  APPROVED: {
    labelBn: 'Approved',

    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',

  },
  PUBLISHED: {
    labelBn: ' Published',

    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',

  },
  COMPLETED: { labelBn: 'Complete', badgeClass: 'bg-slate-200 text-slate-800 border-slate-300' },
  CANCELLED: { labelBn: 'Cancel', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const CATEGORY_LABELS: Record<CcaActivityCategory, string> = {
  SPORTS: ' (Sports)',

  CO_CURRICULAR: 'Co-Curricular (Co-Curricular)',

  CULTURAL: 'Cultural (Cultural)',

  CREATIVE_TALENT: 'Person(s) Merit',

  NATIONAL_DAY: ' day',

};

const SCORING_METHOD_LABELS: Record<CcaScoringMethod, string> = {
  JUDGE_AVERAGE: 'Number of judges',

  JUDGE_SUM: 'Judges Total Number',

  POINTS: 'Marks received (maximum)',

  TIME_ASC: ' (OverallLower  )',

  DISTANCE_DESC: 'Distance / Higherthat (Highest Priority)',

  DIRECT_RANK: 'Direct Position Assignment (1st/2/3)',

  PARTICIPATION_ONLY: 'Participation (where applicable)',

};

export const AnnualPlanWorkspace: React.FC<AnnualPlanWorkspaceProps> = ({
  selectedSessionId,
  sessions,
  classes,
  staff,
  events,
  masterItems,
  competitionGroups,
  onRefresh,
}) => {
  const { institution } = useAppStore();
  const [selectedEventId, setSelectedEventId] = useState<string>(events[0]?.id || '');
  const [eventItems, setEventItems] = useState<CcaEventItemConfig[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'UPCOMING' | 'ONGOING' | 'COMPLETED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isMasterDrawerOpen, setIsMasterDrawerOpen] = useState(false);
  const [isAttachModalOpen, setIsAttachModalOpen] = useState(false);

  // Event Form State
  const [eventForm, setEventForm] = useState<{
    id?: string;
    titleBn: string;
    eventType: CcaEventType;
    startDate: string;
    endDate: string;
    venue: string;
    convenerTeacherId: string;
    chestNoPrefix: string;
    lifecycleState: CcaEventLifecycleState;
  }>({
    titleBn: '',

    eventType: 'ANNUAL_SPORTS',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    venue: 'Score ',

    convenerTeacherId: staff[0]?.id || '',

    chestNoPrefix: 'SP-',

    lifecycleState: 'PLANNED',

  });

  // Attach Activity to Event Form State
  const [attachForm, setAttachForm] = useState<{
    itemId: string;
    competitionGroupId: string;
    scoringMethod: CcaScoringMethod;
    allowTies: boolean;
    judgeTeacherIds: string[];
  }>({
    itemId: masterItems[0]?.id || '',

    competitionGroupId: competitionGroups[0]?.id || '',

    scoringMethod: 'JUDGE_AVERAGE',

    allowTies: false,
    judgeTeacherIds: [],
  });

  // Master Activity / Division Setup Tab inside Drawer
  const [masterTab, setMasterTab] = useState<'ITEMS' | 'DIVISIONS'>('ITEMS');
  const [masterCategoryFilter, setMasterCategoryFilter] = useState<CcaActivityCategory | 'ALL'>('ALL');
  const [customItemForm, setCustomItemForm] = useState<{
    id?: string;
    nameBn: string;
    nameEn: string;
    category: CcaActivityCategory;
    parentItemId: string;
    isTeamEvent: boolean;
    isCompetitive: boolean;
    defaultScoringMethod: CcaScoringMethod;
  }>({
    nameBn: '',

    nameEn: '',

    category: 'CO_CURRICULAR',

    parentItemId: '',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

  });

  const [divisionForm, setDivisionForm] = useState<{
    id?: string;
    code: string;
    nameBn: string;
    allowedClassIds: string[];
  }>({
    code: '',

    nameBn: '',

    allowedClassIds: [],
  });

  const activeEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) || events[0],
    [events, selectedEventId]
  );

  React.useEffect(() => {
    if (activeEvent?.id) {
      setSelectedEventId(activeEvent.id);
      ccaService.getEventItems(activeEvent.id).then(setEventItems).catch(() => {});
    } else {
      setEventItems([]);
    }
  }, [activeEvent?.id]);

  const officialSummary = useMemo(
    () => getOfficialCcaCategoryCounts(masterItems),
    [masterItems]
  );

  const staffMap = useMemo(() => new Map(staff.map((s) => [s.id, s])), [staff]);
  const itemMap = useMemo(() => new Map(masterItems.map((i) => [i.id, i])), [masterItems]);
  const groupMap = useMemo(
    () => new Map(competitionGroups.map((g) => [g.id, g])),
    [competitionGroups]
  );

  const filteredEvents = useMemo(() => {
    return events.filter((evt) => {
      if (statusFilter === 'UPCOMING' && evt.lifecycleState !== 'PLANNED' && evt.lifecycleState !== 'REGISTRATION_OPEN') {
        return false;
      }
      if (
        statusFilter === 'ONGOING' &&
        evt.lifecycleState !== 'ONGOING' &&
        evt.lifecycleState !== 'SCORING' &&
        evt.lifecycleState !== 'VERIFIED'

      ) {
        return false;
      }
      if (
        statusFilter === 'COMPLETED' &&
        evt.lifecycleState !== 'PUBLISHED' &&
        evt.lifecycleState !== 'COMPLETED' &&
        evt.lifecycleState !== 'APPROVED'

      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          evt.titleBn.toLowerCase().includes(q) ||
          (evt.venue || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [events, statusFilter, searchQuery]);

  const openCreateEventModal = () => {
    setEventForm({
      id: undefined,
      titleBn: '',

      eventType: 'ANNUAL_SPORTS',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date().toISOString().slice(0, 10),
      venue: 'Score ',

      convenerTeacherId: staff[0]?.id || '',

      chestNoPrefix: 'SP-',

      lifecycleState: 'PLANNED',

    });
    setIsEventModalOpen(true);
  };

  const openEditEventModal = (evt: CcaEventCalendar) => {
    setEventForm({
      id: evt.id,
      titleBn: evt.titleBn,
      eventType: evt.eventType,
      startDate: evt.startDate,
      endDate: evt.endDate,
      venue: evt.venue || '',

      convenerTeacherId: evt.convenerTeacherId,
      chestNoPrefix: evt.chestNoPrefix || '',

      lifecycleState: evt.lifecycleState,
    });
    setIsEventModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const saved = await ccaService.saveEventCalendar({
        ...eventForm,
        sessionId: selectedSessionId,
      });
      await onRefresh();
      setSelectedEventId(saved.id);
      setIsEventModalOpen(false);
      toast.success('Co-curricular event saved.');
    } catch (err: any) {
      toast.error(err?.message || 'The event could not be saved.');
    }
  };

  const handleAttachActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEvent) return;
    try {
      await ccaService.attachActivityToEvent({
        eventId: activeEvent.id,
        itemId: attachForm.itemId,
        competitionGroupId: attachForm.competitionGroupId,
        scoringMethod: attachForm.scoringMethod,
        allowTies: attachForm.allowTies,
        judgeTeacherIds: attachForm.judgeTeacherIds,
      });
      const updated = await ccaService.getEventItems(activeEvent.id);
      setEventItems(updated);
      setIsAttachModalOpen(false);
      toast.success('Activities and divisions linked to the event.');
    } catch (err: any) {
      toast.error(err?.message || 'The activities could not be linked.');
    }
  };

  const handleSaveCustomMasterItem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await ccaService.saveMasterItem({
        id: customItemForm.id,
        nameBn: customItemForm.nameBn,
        nameEn: customItemForm.nameEn,
        category: customItemForm.category,
        parentItemId: customItemForm.parentItemId || null,
        isTeamEvent: customItemForm.isTeamEvent,
        isCompetitive: customItemForm.isCompetitive,
        defaultScoringMethod: customItemForm.defaultScoringMethod,
      });
      await onRefresh();
      setCustomItemForm({
        id: undefined,
        nameBn: '',

        nameEn: '',

        category: 'CO_CURRICULAR',

        parentItemId: '',

        isTeamEvent: false,
        isCompetitive: true,
        defaultScoringMethod: 'JUDGE_AVERAGE',

      });
      toast.success('Co-curricular monthly list saved.');
    } catch (err: any) {
      toast.error(err?.message || 'Could not be saved.');
    }
  };

  const handleSaveDivision = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await ccaService.saveCompetitionGroup({
        id: divisionForm.id,
        sessionId: selectedSessionId,
        code: divisionForm.code || `GRP-${Date.now().toString().slice(-3)}`,
        nameBn: divisionForm.nameBn,
        allowedClassIds: divisionForm.allowedClassIds,
      });
      await onRefresh();
      setDivisionForm({ id: undefined, code: '', nameBn: '', allowedClassIds: [] });
      toast.success('Competition division saved.');
    } catch (err: any) {
      toast.error(err?.message || 'The division could not be saved.');
    }
  };

  const handleDownloadAnnualPlanPdf = async () => {
    try {
      const sessionObj = sessions.find((s) => s.id === selectedSessionId);
      const sessionName = sessionObj?.name || selectedSessionId.replace('session-', '');
      const eventItemsByEventId: Record<string, CcaEventItemConfig[]> = {};
      for (const ev of events) {
        eventItemsByEventId[ev.id] = await ccaService.getEventItems(ev.id);
      }
      await generateAnnualCcaPlanPdf({
        institution,
        sessionName,
        events,
        masterItems,
        competitionGroups,
        eventItemsByEventId,
        staff,
      });
      toast.success('Annual co-curricular calendar PDF downloaded.');
    } catch (err: any) {
      toast.error(err?.message || 'The calendar PDF could not be created.');
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white rounded-lg border border-slate-200 overflow-hidden">
      {/* Compact Workspace Action Bar */}
      <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Event or venue to search..."
              className="ewc-input ewc-input-sm pl-8 w-48"
            />
          </div>
          <div className="flex items-center bg-white border border-slate-200 rounded-md p-0.5 text-xs">
            {(
              [
                ['ALL', 'All'],
                ['UPCOMING', 'Seat'],
                ['ONGOING', 'Ongoing'],
                ['COMPLETED', 'Complete'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  statusFilter === key
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="hidden lg:inline-flex items-center gap-1.5 text-[11px] text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-md">
            <span>MAUSHI List (10 September 2026):</span>
            <strong className="text-indigo-700">
               {String(officialSummary.countsByCategory.SPORTS)} • Co-Education{' '}
              {String(officialSummary.countsByCategory.CO_CURRICULAR)} • Cultural{' '}
              {String(officialSummary.countsByCategory.CULTURAL)} (Total{' '}
              {String(officialSummary.totalOfficialRootItems)})
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadAnnualPlanPdf}
            className="ewc-btn ewc-btn-secondary ewc-btn-sm"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Annual callNo PDF</span>
          </button>
          <button
            type="button"
            onClick={() => setIsMasterDrawerOpen(true)}
            className="ewc-btn ewc-btn-outline ewc-btn-sm"
          >
            <Settings2 className="w-3.5 h-3.5 text-slate-500" />
            <span>Activities and Division Settings</span>
          </button>
          <button
            type="button"
            onClick={openCreateEventModal}
            className="ewc-btn ewc-btn-primary ewc-btn-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Event </span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace: Left Event List (42%) | Right Selected Event Activities & Divisions (58%) */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        {/* Left Column: Session Event Schedule */}
        <div className="lg:col-span-5 flex flex-col min-h-0">
          <div className="px-4 py-2 bg-slate-50/50 border-b border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-700 shrink-0">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-indigo-600" />
              Annual Co-Education Event List ({String(filteredEvents.length)})
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredEvents.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                <p>There are no co-curricular events in this session.</p>
                <button
                  type="button"
                  onClick={openCreateEventModal}
                  className="ewc-btn ewc-btn-secondary ewc-btn-sm"
                >
                  <Plus className="w-3.5 h-3.5" /> First Event Create
                </button>
              </div>
            ) : (
              filteredEvents.map((evt) => {
                const isSelected = activeEvent?.id === evt.id;
                const convener = staffMap.get(evt.convenerTeacherId);
                const lc = LIFECYCLE_LABELS[evt.lifecycleState] || LIFECYCLE_LABELS.PLANNED;
                return (
                  <div
                    key={evt.id}
                    onClick={() => setSelectedEventId(evt.id)}
                    className={`p-3.5 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-indigo-50/60 border-l-4 border-l-indigo-600'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {evt.titleBn}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {EVENT_TYPE_LABELS[evt.eventType]} • : {evt.venue || 'which'}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-medium border rounded-full shrink-0 ${lc.badgeClass}`}
                      >
                        {lc.labelBn}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {String(evt.startDate)} From {String(evt.endDate)}
                      </span>
                      <span>
                        or: {convener?.nameBn || convener?.name || 'Scheduled '}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Selected Event Details & Attached Activities */}
        <div className="lg:col-span-7 flex flex-col min-h-0 bg-white">
          {!activeEvent ? (
            <div className="flex-1 flex items-center justify-center p-8 text-xs text-slate-400">
              Select an event from the list on the left, or create a new event.
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/40 shrink-0">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{activeEvent.titleBn}</h3>
                  <p className="text-xs text-slate-500">
                    {EVENT_TYPE_LABELS[activeEvent.eventType]} • Chest Number Fee:{' '}
                    <code className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                      {activeEvent.chestNoPrefix || '0001'}
                    </code>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Change event date"
                    value={activeEvent.lifecycleState}
                    onChange={async (e) => {
                      try {
                        await ccaService.updateEventLifecycle(
                          activeEvent.id,
                          e.target.value as CcaEventLifecycleState
                        );
                        await onRefresh();
                        toast.success('The event status could not be changed.');
                      } catch (err: any) {
                        toast.error(err?.message || 'The change failed.');
                      }
                    }}
                    className="ewc-input ewc-input-sm ewc-input-auto"
                  >
                    {Object.entries(LIFECYCLE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        Status: {v.labelBn}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => openEditEventModal(activeEvent)}
                    className="ewc-btn ewc-btn-outline ewc-btn-sm"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const confirmed = window.confirm(
                        `Delete the event "${activeEvent.titleBn}"? Its activities and registrations will be removed.`
                      );
                      if (!confirmed) return;
                      try {
                        await ccaService.deleteEventCalendar(activeEvent.id, true);
                        setSelectedEventId(null);
                        await onRefresh();
                        toast.success('Event deleteed successfully.');
                      } catch (err: any) {
                        toast.error(err?.message || 'Event could not be deleteed.');
                      }
                    }}
                    className="ewc-btn ewc-btn-danger ewc-btn-sm"
                    title="complete Event Delete "
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAttachForm({
                        itemId: masterItems[0]?.id || '',

                        competitionGroupId: competitionGroups[0]?.id || '',

                        scoringMethod:
                          masterItems[0]?.defaultScoringMethod || 'JUDGE_AVERAGE',

                        allowTies: false,
                        judgeTeacherIds: [],
                      });
                      setIsAttachModalOpen(true);
                    }}
                    className="ewc-btn ewc-btn-primary ewc-btn-sm"
                  >
                    <Plus className="w-3.5 h-3.5" /> Event  Add
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto">
                <table className="ewc-table w-full text-left">
                  <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <tr>
                      <th className="py-2 px-3">Activities / </th>
                      <th className="py-2 px-3">Category and Type</th>
                      <th className="py-2 px-3">Competition Division</th>
                      <th className="py-2 px-3">Scoring method</th>
                      <th className="py-2 px-3">Scheduled </th>
                      <th className="py-2 px-3">Results Status</th>
                      <th className="py-2 px-3 w-16 text-right">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {eventItems.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-400">
                          No competitions or activities have been linked to this event yet.
                        </td>
                      </tr>
                    ) : (
                      eventItems.map((ei) => {
                        const item = itemMap.get(ei.itemId);
                        const grp = groupMap.get(ei.competitionGroupId);
                        const judges = (ei.judgeTeacherIds || [])
                          .map((jid) => staffMap.get(jid)?.nameBn || staffMap.get(jid)?.name)
                          .filter(Boolean);
                        return (
                          <tr key={ei.id} className="hover:bg-slate-50/80">
                            <td className="py-2.5 px-3 font-medium text-slate-900">
                              {item?.nameBn || ei.itemId}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 text-[10px]">
                                {item ? CATEGORY_LABELS[item.category] : ''}
                              </span>{' '}
                              <span className="text-[11px] text-slate-500">
                                ({ei.isTeamEvent ? 'team' : 'Single'})
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">
                              {grp?.nameBn || ei.competitionGroupId}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              {SCORING_METHOD_LABELS[ei.scoringMethod]}
                              {ei.allowTies ? ' (Joint Position Approved)' : ''}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              {judges.length > 0 ? judges.join(', ') : 'All Received Teacher'}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-700">
                                {ei.resultStatus}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={async () => {
                                  const confirmed = window.confirm(
                                    `Remove the activity "${item?.nameBn || ei.itemId}" from this event?`
                                  );
                                  if (!confirmed) return;
                                  try {
                                    await ccaService.deleteEventItem(ei.id);
                                    await onRefresh();
                                    toast.success('Activities deleteed successfully.');
                                  } catch (err: any) {
                                    toast.error(err?.message || 'Activities could not be deleteed.');
                                  }
                                }}
                                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                                title="Activities Delete "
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
            </>
          )}
        </div>
      </div>

      {/* Modal: Create / Edit Event Calendar */}
      {isEventModalOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="ewc-modal w-full max-w-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                {eventForm.id ? 'Co-Education Event Edit' : 'New Co-Education Event '}
              </h3>
              <button
                type="button"
                onClick={() => setIsEventModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEvent} className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Event or programme title *
                </label>
                <input
                  type="text"
                  required
                  value={eventForm.titleBn}
                  onChange={(e) => setEventForm({ ...eventForm, titleBn: e.target.value })}
                  placeholder="e.g. Annual Sports and Cultural Competition 2026"
                  className="ewc-input ewc-input-sm w-full"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Event type *</label>
                  <select
                    value={eventForm.eventType}
                    onChange={(e) =>
                      setEventForm({
                        ...eventForm,
                        eventType: e.target.value as CcaEventType,
                      })
                    }
                    className="ewc-input ewc-input-sm w-full"
                  >
                    {Object.entries(EVENT_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Teacher in charge *
                  </label>
                  <select
                    required
                    value={eventForm.convenerTeacherId}
                    onChange={(e) =>
                      setEventForm({ ...eventForm, convenerTeacherId: e.target.value })
                    }
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="">Select a teacher</option>
                    {staff.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.nameBn || st.name} ({st.designationBn || st.designation})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Start date *</label>
                  <input
                    type="date"
                    required
                    value={eventForm.startDate}
                    onChange={(e) =>
                      setEventForm({ ...eventForm, startDate: e.target.value })
                    }
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">End date *</label>
                  <input
                    type="date"
                    required
                    value={eventForm.endDate}
                    onChange={(e) =>
                      setEventForm({ ...eventForm, endDate: e.target.value })
                    }
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Position / </label>
                  <input
                    type="text"
                    value={eventForm.venue}
                    onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Chest Number Fee (Optional)
                  </label>
                  <input
                    type="text"
                    value={eventForm.chestNoPrefix}
                    onChange={(e) =>
                      setEventForm({ ...eventForm, chestNoPrefix: e.target.value })
                    }
                    placeholder="Such As: SP-"
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEventModalOpen(false)}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm"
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

      {/* Modal: Attach Activity & Division to Event */}
      {isAttachModalOpen && activeEvent && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="ewc-modal w-full max-w-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                Event Activities and Division Attached ({activeEvent.titleBn})
              </h3>
              <button
                type="button"
                onClick={() => setIsAttachModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAttachActivity} className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Select the activity or competition *
                </label>
                <select
                  required
                  value={attachForm.itemId}
                  onChange={(e) => {
                    const selected = itemMap.get(e.target.value);
                    setAttachForm({
                      ...attachForm,
                      itemId: e.target.value,
                      scoringMethod:
                        selected?.defaultScoringMethod ||
                        (selected?.isCompetitive ? 'JUDGE_AVERAGE' : 'PARTICIPATION_ONLY'),
                    });
                  }}
                  className="ewc-input ewc-input-sm w-full"
                >
                  {masterItems
                    .filter((i) => i.status === 'active')
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        [{CATEGORY_LABELS[item.category]}] {item.nameBn}{' '}
                        {item.parentItemId ? '(Vice-)' : ''}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Competition Division *
                  </label>
                  <select
                    required
                    value={attachForm.competitionGroupId}
                    onChange={(e) =>
                      setAttachForm({
                        ...attachForm,
                        competitionGroupId: e.target.value,
                      })
                    }
                    className="ewc-input ewc-input-sm w-full"
                  >
                    {competitionGroups.map((grp) => (
                      <option key={grp.id} value={grp.id}>
                        {grp.nameBn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Scoring and ranking method *
                  </label>
                  <select
                    value={attachForm.scoringMethod}
                    onChange={(e) =>
                      setAttachForm({
                        ...attachForm,
                        scoringMethod: e.target.value as CcaScoringMethod,
                      })
                    }
                    className="ewc-input ewc-input-sm w-full"
                  >
                    {Object.entries(SCORING_METHOD_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                   Select who is in charge (more than one teacher can be selected)
                </label>
                <div className="max-h-32 overflow-y-auto border border-slate-200 rounded-md p-2 grid grid-cols-2 gap-1.5 bg-slate-50/50">
                  {staff.map((st) => {
                    const checked = attachForm.judgeTeacherIds.includes(st.id);
                    return (
                      <label
                        key={st.id}
                        className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...attachForm.judgeTeacherIds, st.id]
                              : attachForm.judgeTeacherIds.filter((id) => id !== st.id);
                            setAttachForm({ ...attachForm, judgeTeacherIds: next });
                          }}
                        />
                        <span className="truncate">{st.nameBn || st.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={attachForm.allowTies}
                  onChange={(e) =>
                    setAttachForm({ ...attachForm, allowTies: e.target.checked })
                  }
                />
                <span>Joint Position (Tie Position) Approved</span>
              </label>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAttachModalOpen(false)}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  Add
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Slide-Over Drawer: Master Activity & Competition Division Settings */}
      {isMasterDrawerOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex justify-end">
          <div className="bg-white w-full max-w-3xl h-full flex flex-col shadow-2xl border-l border-slate-200">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
              <div className="flex items-center gap-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Co-curricular monthly list and competition division settings
                </h3>
                <div className="flex bg-white border border-slate-200 rounded-md p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setMasterTab('ITEMS')}
                    className={`px-2.5 py-1 rounded font-medium ${
                      masterTab === 'ITEMS'

                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Activities List ({String(masterItems.length)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMasterTab('DIVISIONS')}
                    className={`px-2.5 py-1 rounded font-medium ${
                      masterTab === 'DIVISIONS'

                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Competition Division ({String(competitionGroups.length)})
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMasterDrawerOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {masterTab === 'ITEMS' ? (
              <div className="flex-1 flex flex-col min-h-0 p-4 gap-4">
                <form
                  onSubmit={handleSaveCustomMasterItem}
                  className="bg-slate-50 p-3 rounded-lg border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-2.5 text-xs shrink-0"
                >
                  <input
                    type="text"
                    required
                    value={customItemForm.nameBn}
                    onChange={(e) =>
                      setCustomItemForm({ ...customItemForm, nameBn: e.target.value })
                    }
                    placeholder="New activity name *"
                    className="ewc-input ewc-input-sm ewc-input-auto"
                  />
                  <select
                    value={customItemForm.category}
                    onChange={(e) =>
                      setCustomItemForm({
                        ...customItemForm,
                        category: e.target.value as CcaActivityCategory,
                      })
                    }
                    className="ewc-input ewc-input-sm ewc-input-auto"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-3 px-2">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customItemForm.isTeamEvent}
                        onChange={(e) =>
                          setCustomItemForm({
                            ...customItemForm,
                            isTeamEvent: e.target.checked,
                          })
                        }
                      />
                      <span>team</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customItemForm.isCompetitive}
                        onChange={(e) =>
                          setCustomItemForm({
                            ...customItemForm,
                            isCompetitive: e.target.checked,
                          })
                        }
                      />
                      <span>CompetitionMain</span>
                    </label>
                  </div>
                  <button
                    type="submit"
                    className="ewc-btn ewc-btn-primary ewc-btn-sm"
                  >
                    {customItemForm.id ? 'Save' : '+ Activities Add'}
                  </button>
                </form>

                <div className="flex items-center gap-1.5 text-xs shrink-0">
                  {(['ALL', 'SPORTS', 'CO_CURRICULAR', 'CULTURAL', 'CREATIVE_TALENT', 'NATIONAL_DAY'] as const).map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setMasterCategoryFilter(cat)}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-medium ${
                          masterCategoryFilter === cat
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        {cat === 'ALL' ? 'All Category' : CATEGORY_LABELS[cat]}
                      </button>
                    )
                  )}
                </div>

                <div className="flex-1 overflow-y-auto border border-slate-200 rounded-lg">
                  <table className="ewc-table w-full text-left">
                    <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                      <tr>
                        <th className="py-2 px-3">Activity name</th>
                        <th className="py-2 px-3">Category</th>
                        <th className="py-2 px-3">Source</th>
                        <th className="py-2 px-3">Type</th>
                        <th className="py-2 px-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {masterItems
                        .filter(
                          (i) =>
                            masterCategoryFilter === 'ALL' ||
                            i.category === masterCategoryFilter
                        )
                        .map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-medium text-slate-900">
                              {item.parentItemId ? '↳ ' : ''}
                              {item.nameBn}
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {CATEGORY_LABELS[item.category]}
                            </td>
                            <td className="py-2 px-3">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                                  item.sourceType === 'OFFICIAL'

                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {item.sourceType === 'OFFICIAL'
                                  ? `Built-in catalogue`
                                  : 'Institution Scheduled'}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {item.isTeamEvent ? 'team' : 'Single'} •{' '}
                              {item.isCompetitive ? 'CompetitionMain' : 'Program'}
                            </td>
                            <td className="py-2 px-3">
                              <button
                                type="button"
                                onClick={() =>
                                  setCustomItemForm({
                                    id: item.id,
                                    nameBn: item.nameBn,
                                    nameEn: item.nameEn,
                                    category: item.category,
                                    parentItemId: item.parentItemId || '',

                                    isTeamEvent: item.isTeamEvent,
                                    isCompetitive: item.isCompetitive,
                                    defaultScoringMethod:
                                      item.defaultScoringMethod || 'JUDGE_AVERAGE',

                                  })
                                }
                                className="text-indigo-600 hover:underline text-[11px]"
                              >
                                Edit
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col min-h-0 p-4 gap-4 text-xs">
                <form
                  onSubmit={handleSaveDivision}
                  className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-2.5 shrink-0"
                >
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      required
                      value={divisionForm.nameBn}
                      onChange={(e) =>
                        setDivisionForm({ ...divisionForm, nameBn: e.target.value })
                      }
                      placeholder="Division name (e.g. Junior Division, Forms 1 to 3) *"
                      className="ewc-input ewc-input-sm ewc-input-auto"
                    />
                    <input
                      type="text"
                      value={divisionForm.code}
                      onChange={(e) =>
                        setDivisionForm({ ...divisionForm, code: e.target.value })
                      }
                      placeholder="Code (Such As: GROUP_KA)"
                      className="ewc-input ewc-input-sm ewc-input-auto"
                    />
                    <button
                      type="submit"
                      className="ewc-btn ewc-btn-primary ewc-btn-sm"
                    >
                      {divisionForm.id ? 'Division No' : '+ New Division Save/Preserve'}
                    </button>
                  </div>
                  <div>
                    <span className="block font-medium text-slate-700 mb-1">
                      Select the classes approved for this division *:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {classes.map((cls) => {
                        const checked = divisionForm.allowedClassIds.includes(cls.id);
                        return (
                          <label
                            key={cls.id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-md cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...divisionForm.allowedClassIds, cls.id]
                                  : divisionForm.allowedClassIds.filter(
                                      (id) => id !== cls.id
                                    );
                                setDivisionForm({
                                  ...divisionForm,
                                  allowedClassIds: next,
                                });
                              }}
                            />
                            <span>{cls.nameBn || cls.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </form>

                <div className="flex-1 overflow-y-auto border border-slate-200 rounded-lg">
                  <table className="ewc-table w-full text-left">
                    <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                      <tr>
                        <th className="py-2 px-3">Division name</th>
                        <th className="py-2 px-3">Code</th>
                        <th className="py-2 px-3">Approved Classs</th>
                        <th className="py-2 px-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {competitionGroups.map((grp) => (
                        <tr key={grp.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            {grp.nameBn}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500">{grp.code}</td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {grp.allowedClassIds
                              .map(
                                (cid) =>
                                  classes.find((c) => c.id === cid)?.nameBn ||
                                  classes.find((c) => c.id === cid)?.name ||
                                  cid
                              )
                              .join(', ')}
                          </td>
                          <td className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() =>
                                setDivisionForm({
                                  id: grp.id,
                                  code: grp.code,
                                  nameBn: grp.nameBn,
                                  allowedClassIds: grp.allowedClassIds,
                                })
                              }
                              className="text-indigo-600 hover:underline text-[11px]"
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
