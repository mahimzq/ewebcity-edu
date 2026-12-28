import React, { useState, useMemo } from 'react';
import { 
  Calendar, Clock, MapPin, Users, CheckCircle2, 
  AlertTriangle, FileText, Plus, Printer, BookOpen, 
  ChevronRight, Check, HelpCircle, ArrowRight, 
  ShieldCheck, Filter, Search, MessageSquare, Edit3, Trash2, X
} from 'lucide-react';
import { CommitteeMeeting, ManagingCommitteeInfo, SubCommittee, Institution } from '../../types';
import { MeetingNoticeModal } from './MeetingNoticeModal';
import { DigitalResolutionDrawer } from './DigitalResolutionDrawer';
import { toast } from '../../utils/toast';

interface MeetingsResolutionsManagerProps {
  committee: ManagingCommitteeInfo;
  subCommittees?: SubCommittee[];
  institution?: Institution | null;
  onUpdateCommittee?: (updatedFields: Partial<ManagingCommitteeInfo>) => void;
  onUpdateSubCommittee?: (id: string, data: Partial<SubCommittee>) => void;
  onOpenPolicyGuide?: (topicKey: string) => void;
}

export const MeetingsResolutionsManager: React.FC<MeetingsResolutionsManagerProps> = ({
  committee,
  subCommittees = [],
  institution,
  onUpdateCommittee,
  onUpdateSubCommittee,
  onOpenPolicyGuide
}) => {
  const [selectedCommitteeFilter, setSelectedCommitteeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'scheduled'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Meeting Schedule Modal state
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [scheduleTargetCommId, setScheduleTargetCommId] = useState<string>('main');
  const [scheduleMeetingNo, setScheduleMeetingNo] = useState('');
  const [scheduleTitle, setScheduleTitle] = useState('');
  const [scheduleDate, setScheduleDate] = useState(new Date().toISOString().split('T')[0]);
  const [scheduleTime, setScheduleTime] = useState('11:00');
  const [schedulePlace, setSchedulePlace] = useState('School meeting room');
  const [schedulePresidedBy, setSchedulePresidedBy] = useState('');
  const [scheduleRecordedBy, setScheduleRecordedBy] = useState('');

  // Notice & SMS Modal state
  const [isNoticeModalOpen, setIsNoticeModalOpen] = useState(false);
  const [activeNoticeMeeting, setActiveNoticeMeeting] = useState<CommitteeMeeting | null>(null);
  const [activeNoticeCommName, setActiveNoticeCommName] = useState('');

  // Digital Resolution Drawer state
  const [isResolutionDrawerOpen, setIsResolutionDrawerOpen] = useState(false);
  const [activeResolutionMeeting, setActiveResolutionMeeting] = useState<CommitteeMeeting | null>(null);
  const [activeResolutionCommName, setActiveResolutionCommName] = useState('');

  // Collect all meetings across Main MC and SubCommittees
  const allMeetings = useMemo(() => {
    const list: (CommitteeMeeting & { parentCommitteeId: string; parentCommitteeName: string })[] = [];

    // 1. From Main MC
    const mcMeetings = committee.meetings || [];
    mcMeetings.forEach(m => {
      list.push({
        ...m,
        committeeType: 'main',

        parentCommitteeId: 'main',

        parentCommitteeName: committee.titleBn || committee.nameBn || 'Main School Board'

      });
    });

    // 2. From Sub-Committees
    subCommittees.forEach(sc => {
      const scMeetings = sc.meetings || [];
      scMeetings.forEach(m => {
        list.push({
          ...m,
          committeeType: 'sub',

          parentCommitteeId: sc.id,
          parentCommitteeName: sc.nameBn
        });
      });
    });

    // Sort by date descending
    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [committee, subCommittees]);

  // Compute metrics
  const totalMeetings = allMeetings.length;
  const completedMeetings = allMeetings.filter(m => m.status === 'completed').length;
  const scheduledMeetings = allMeetings.filter(m => m.status === 'scheduled').length;
  
  // Total decisions count
  const totalDecisions = allMeetings.reduce((acc, m) => acc + (m.decisionsList?.length || 0), 0);

  // Filtered list
  const filteredMeetings = useMemo(() => {
    return allMeetings.filter(m => {
      if (selectedCommitteeFilter !== 'all') {
        if (selectedCommitteeFilter === 'main' && m.parentCommitteeId !== 'main') return false;
        if (selectedCommitteeFilter !== 'main' && m.parentCommitteeId !== selectedCommitteeFilter) return false;
      }
      if (statusFilter === 'completed' && m.status !== 'completed') return false;
      if (statusFilter === 'scheduled' && m.status !== 'scheduled') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = (m.title && m.title.toLowerCase().includes(q)) || (m.meetingNo && m.meetingNo.toLowerCase().includes(q));
        const matchResolution = m.resolutionText && m.resolutionText.toLowerCase().includes(q);
        const matchDecisions = m.decisionsList?.some(d => d.title.toLowerCase().includes(q) || (d.description && d.description.toLowerCase().includes(q)));
        return matchTitle || matchResolution || matchDecisions;
      }
      return true;
    });
  }, [allMeetings, selectedCommitteeFilter, statusFilter, searchQuery]);

  // Handle open schedule meeting
  const handleOpenScheduleModal = (preselectedCommId?: string) => {
    setScheduleTargetCommId(preselectedCommId || 'main');
    setScheduleMeetingNo(`0${allMeetings.length + 1} Meeting`);
    setScheduleTitle('Review of school activities and decisions');
    setScheduleDate(new Date().toISOString().split('T')[0]);
    setScheduleTime('11:00');
    setSchedulePlace('School meeting room');
    setIsScheduleModalOpen(true);
  };

  const handleSaveScheduledMeeting = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleMeetingNo.trim() || !scheduleTitle.trim()) {
      toast.error('Meetings Number and Name Required');
      return;
    }

    const newMeeting: CommitteeMeeting = {
      id: `meet_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      meetingNo: scheduleMeetingNo.trim(),
      title: scheduleTitle.trim(),
      date: scheduleDate,
      time: scheduleTime,
      place: schedulePlace,
      presidedBy: schedulePresidedBy.trim() || 'Chairperson',

      recordedBy: scheduleRecordedBy.trim() || 'Member-Secretary',

      status: 'scheduled',

      agenda: [
        'Confirmation of the minutes of the previous meeting',
        scheduleTitle.trim(),
        ' No'
      ],
      decisionsList: []
    };

    if (scheduleTargetCommId === 'main') {
      const updatedMeetings = [newMeeting, ...(committee.meetings || [])];
      onUpdateCommittee?.({ meetings: updatedMeetings });
      toast.success('Board meeting scheduled');
    } else {
      const targetSub = subCommittees.find(sc => sc.id === scheduleTargetCommId);
      if (targetSub) {
        const updatedMeetings = [newMeeting, ...(targetSub.meetings || [])];
        onUpdateSubCommittee?.(targetSub.id, { meetings: updatedMeetings });
        toast.success(`Meeting of "${targetSub.nameBn}" convened successfully `);
      }
    }

    setIsScheduleModalOpen(false);
  };

  // Open Notice Modal
  const handleOpenNotice = (meeting: CommitteeMeeting, commName: string) => {
    setActiveNoticeMeeting(meeting);
    setActiveNoticeCommName(commName);
    setIsNoticeModalOpen(true);
  };

  // Open Resolution Drawer
  const handleOpenResolutionDrawer = (meeting: CommitteeMeeting, commName: string) => {
    setActiveResolutionMeeting(meeting);
    setActiveResolutionCommName(commName);
    setIsResolutionDrawerOpen(true);
  };

  // Save Resolution update
  const handleSaveResolution = (updatedMeeting: CommitteeMeeting) => {
    const parentId = (updatedMeeting as any).parentCommitteeId || 'main';
    if (parentId === 'main') {
      const updatedList = (committee.meetings || []).map(m => m.id === updatedMeeting.id ? updatedMeeting : m);
      onUpdateCommittee?.({ meetings: updatedList });
    } else {
      const targetSub = subCommittees.find(sc => sc.id === parentId);
      if (targetSub) {
        const updatedList = (targetSub.meetings || []).map(m => m.id === updatedMeeting.id ? updatedMeeting : m);
        onUpdateSubCommittee?.(targetSub.id, { meetings: updatedList });
      }
    }
  };

  // Get attendee list for a meeting
  const getMeetingAttendeesList = (meeting: any) => {
    if (meeting.parentCommitteeId === 'main') {
      return (committee.members || []).map(m => ({
        id: m.id,
        name: m.name,
        nameBn: m.nameBn,
        role: m.role,
        roleTitleBn: m.roleTitleBn || m.role,
        designation: m.designation,
        phone: m.mobile || m.phone || ''

      }));
    }
    const sub = subCommittees.find(sc => sc.id === meeting.parentCommitteeId);
    if (sub) {
      return (sub.members || []).map(m => ({
        id: m.id,
        name: m.name,
        nameBn: m.nameBn,
        role: m.role,
        roleTitleBn: m.roleTitleBn || m.role,
        designation: m.designation,
        phone: m.mobile || ''

      }));
    }
    return [];
  };

  return (
    <div id="committee-meetings-manager-root" className="space-y-6">
      
      {/* 1. Page Header */}
      <div className="ewc-card flex flex-col md:flex-row md:items-center justify-between gap-4 p-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">School governance</span>
            <span className="text-xs text-slate-300">›</span>
            <span className="text-xs font-bold text-emerald-800">Meeting, Notice and Resolution </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
            School Board & sub-committee resolutions
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Notice issue, attendance signature sheet, minutes and decision follow-up register
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {onOpenPolicyGuide && (
            <button
              type="button"
              onClick={() => onOpenPolicyGuide('meetings')}
              className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer group"
            >
              <BookOpen className="w-4 h-4 text-emerald-600" />
              <span>Meeting rules</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleOpenScheduleModal()}
            className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Call a new meeting</span>
          </button>
        </div>
      </div>

      {/* 2. 4 Mini Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="ewc-card p-4">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">Total meetings</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{String(totalMeetings)}</p>
          <span className="text-[11px] text-slate-500"> All meetings in the session</span>
        </div>

        <div className="ewc-card p-4">
          <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wide">Completed</span>
          <p className="text-2xl font-black text-emerald-800 mt-1">{String(completedMeetings)}</p>
          <span className="text-[11px] text-emerald-600">Resolution Preserved</span>
        </div>

        <div className="ewc-card p-4">
          <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wide">Seat or position</span>
          <p className="text-2xl font-black text-amber-800 mt-1">{String(scheduledMeetings)}</p>
          <span className="text-[11px] text-amber-600">Meetings with notice issued</span>
        </div>

        <div className="ewc-card p-4">
          <span className="text-[11px] font-bold text-purple-700 uppercase tracking-wide">Accepted Decision</span>
          <p className="text-2xl font-black text-purple-800 mt-1">{String(totalDecisions)}</p>
          <span className="text-[11px] text-purple-600">oror In Progress</span>
        </div>
      </div>

      {/* 3. Filters & Search Bar */}
      <div className="ewc-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Committee Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
            <span className="font-bold text-slate-500">Committee:</span>
            <select
              value={selectedCommitteeFilter}
              onChange={e => setSelectedCommitteeFilter(e.target.value)}
              className="bg-transparent font-bold text-slate-800 focus:outline-none cursor-pointer max-w-[200px]"
            >
              <option value="all">All Committee ({String(allMeetings.length)})</option>
              <option value="main">Main School Board</option>
              {subCommittees.map(sc => (
                <option key={sc.id} value={sc.id}>{sc.nameBn}</option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1 rounded-lg font-bold transition-all ${
                statusFilter === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'

              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('completed')}
              className={`px-3 py-1 rounded-lg font-bold transition-all ${
                statusFilter === 'completed' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'

              }`}
            >
              Complete
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('scheduled')}
              className={`px-3 py-1 rounded-lg font-bold transition-all ${
                statusFilter === 'scheduled' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'

              }`}
            >
              Seat
            </button>
          </div>
        </div>

        {/* Keyword Search (Budget, Appointment, etc.) */}
        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Resolution June (Such As: Budget, , Repair)..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="ewc-input ewc-input-sm w-full pl-9"
          />
        </div>
      </div>

      {/* 4. Meetings Card List */}
      {filteredMeetings.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <FileText className="w-7 h-7" />
          </div>
          <h3 className="text-base font-black text-slate-900">No meetings recorded</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {searchQuery ? 'No resolution matches your search.' : 'Issue a meeting notice with "Call a new meeting" to get started.'}
          </p>
          <button
            type="button"
            onClick={() => handleOpenScheduleModal()}
            className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Call a meeting</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredMeetings.map(meeting => {
            const isCompleted = meeting.status === 'completed';
            const attendees = getMeetingAttendeesList(meeting);

            return (
              <div
                key={meeting.id}
                className="ewc-card p-5 hover:border-slate-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                {/* Left Meeting Info */}
                <div className="space-y-2 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-900 border border-emerald-200">
                      {meeting.parentCommitteeName}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                      isCompleted ? 'bg-slate-100 text-slate-800 border-slate-300' : 'bg-amber-50 text-amber-900 border-amber-300'

                    }`}>
                      {isCompleted ? 'Resolution Complete' : 'Seat Meeting'}
                    </span>
                    {meeting.resolutionNo && (
                      <span className="text-[11px] text-slate-400 font-mono">
                        Memorandum: {meeting.resolutionNo}
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <span>{meeting.meetingNo}:</span>
                      <span className="font-bold text-slate-800">{meeting.title}</span>
                    </h3>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{meeting.date}</span>
                    </span>
                    {meeting.time && (
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{meeting.time}</span>
                      </span>
                    )}
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>{meeting.place || 'Meeting room'}</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>Attendance: {String(meeting.attendeesCount || 0)} person(s)</span>
                    </span>
                    {meeting.decisionsList && meeting.decisionsList.length > 0 && (
                      <span className="font-bold text-emerald-800 bg-emerald-50 px-2 py-0.2 rounded-md">
                        {String(meeting.decisionsList.length)} Decision Accepted
                      </span>
                    )}
                  </div>
                </div>

                {/* Right Actions */}
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleOpenNotice(meeting, meeting.parentCommitteeName)}
                    className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-600" />
                    <span>Notice and SMS</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenResolutionDrawer(meeting, meeting.parentCommitteeName)}
                    className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{isCompleted ? 'Resolution View' : 'Resolution '}</span>
                  </button>
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* 5. Schedule Meeting Modal */}
      {isScheduleModalOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="ewc-modal max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">
                New Meeting Convening and Notice Prepared
              </h3>
              <button
                type="button"
                onClick={() => setIsScheduleModalOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveScheduledMeeting} className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Which committee is meeting? *
                </label>
                <select
                  value={scheduleTargetCommId}
                  onChange={e => setScheduleTargetCommId(e.target.value)}
                  className="ewc-input ewc-input-sm w-full cursor-pointer"
                >
                  <option value="main">Main School Board / add to Committee</option>
                  {subCommittees.map(sc => (
                    <option key={sc.id} value={sc.id}>{sc.nameBn}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Meeting number *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 4th meeting"
                    value={scheduleMeetingNo}
                    onChange={e => setScheduleMeetingNo(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    value={scheduleDate}
                    onChange={e => setScheduleDate(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    
                  </label>
                  <input
                    type="time"
                    value={scheduleTime}
                    onChange={e => setScheduleTime(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Venue
                  </label>
                  <input
                    type="text"
                    value={schedulePlace}
                    onChange={e => setSchedulePlace(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Main agenda item *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Annual examination results and preparations"
                  value={scheduleTitle}
                  onChange={e => setScheduleTitle(e.target.value)}
                  className="ewc-input ewc-input-sm w-full"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsScheduleModalOpen(false)}
                  className="ewc-btn ewc-btn-ghost ewc-btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  Schedule meeting
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Notice & SMS Generator Modal */}
      {isNoticeModalOpen && activeNoticeMeeting && (
        <MeetingNoticeModal
          isOpen={isNoticeModalOpen}
          onClose={() => {
            setIsNoticeModalOpen(false);
            setActiveNoticeMeeting(null);
          }}
          meeting={activeNoticeMeeting}
          committeeName={activeNoticeCommName}
          institution={institution}
          attendeePhones={getMeetingAttendeesList(activeNoticeMeeting)}
        />
      )}

      {/* 7. Digital Resolution Drawer */}
      {isResolutionDrawerOpen && activeResolutionMeeting && (
        <DigitalResolutionDrawer
          isOpen={isResolutionDrawerOpen}
          onClose={() => {
            setIsResolutionDrawerOpen(false);
            setActiveResolutionMeeting(null);
          }}
          meeting={activeResolutionMeeting}
          committeeName={activeResolutionCommName}
          institution={institution}
          membersList={getMeetingAttendeesList(activeResolutionMeeting)}
          onSaveMeeting={handleSaveResolution}
        />
      )}

    </div>
  );
};
