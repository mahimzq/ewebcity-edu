import React, { useMemo } from 'react';
import { 
  Users, Calendar, Award, ShieldCheck, 
  ShieldAlert, Clock, Star, ArrowRight, 
  Phone, Mail, CheckCircle2, AlertTriangle, 
  FileText, Printer, Edit3, UserPlus, Eye, 
  User, BookOpen, Share2, Search, Trash2, 
  Plus, Check, MessageSquare, ChevronRight,
  TrendingUp, Shield, AlertCircle
} from 'lucide-react';
import { ManagingCommitteeInfo, ManagingCommitteeMember, SubCommittee, Institution } from '../../types';
import { 
  calculateTenureDaysRemaining, 
  calculateMandatoryCompliance 
} from '../../utils/committeeUtils';
import { 
  STANDARD_COMMITTEE_PRESETS, 
  SUB_COMMITTEE_CATEGORIES 
} from '../../data/defaultCommitteeData';

interface CommitteeDashboardProps {
  committee: ManagingCommitteeInfo;
  subCommittees?: SubCommittee[];
  institution?: Institution | null;
  academicYear: string;
  onNavigateTab: (tab: 'overview' | 'main_mc' | 'sub_committees' | 'meetings_resolutions' | 'inspection_docs' | 'archive' | 'formation') => void;
  onOpenInfoModal: () => void;
  onOpenAddMember: () => void;
  onActivatePresets: (year: string, keys: string[]) => void;
  onOpenQuickMeeting: () => void;
  onOpenPolicyGuide?: (topicKey: string) => void;
  onPrintChart?: () => void;
}

export const CommitteeDashboard: React.FC<CommitteeDashboardProps> = ({
  committee,
  subCommittees = [],
  institution,
  academicYear,
  onNavigateTab,
  onOpenInfoModal,
  onOpenAddMember,
  onActivatePresets,
  onOpenQuickMeeting,
  onOpenPolicyGuide,
  onPrintChart
}) => {
  // Current session sub-committees
  const sessionSubCommittees = useMemo(() => {
    return subCommittees.filter(c => c.academicYear === academicYear);
  }, [subCommittees, academicYear]);

  // Main MC members
  const mcMembers = committee.members || [];
  const president = mcMembers.find(m => m.role === 'president');
  const secretary = mcMembers.find(m => m.role === 'member_secretary');

  // Tenure countdown
  const tenure = useMemo(() => {
    return calculateTenureDaysRemaining(committee.endDate);
  }, [committee.endDate]);

  // Mandatory DSHE Compliance
  const compliance = useMemo(() => {
    return calculateMandatoryCompliance(sessionSubCommittees);
  }, [sessionSubCommittees]);

  // Count by categories
  const categoryCounts = useMemo(() => {
    const fin = sessionSubCommittees.filter(c => c.category === 'financial_admin').length;
    const prot = sessionSubCommittees.filter(c => c.category === 'mandatory_protection').length;
    const acad = sessionSubCommittees.filter(c => c.category === 'academic_internal').length;
    const custom = sessionSubCommittees.filter(c => c.category === 'custom').length;
    return { fin, prot, acad, custom, total: sessionSubCommittees.length };
  }, [sessionSubCommittees]);

  // Collect meetings across Main MC and Sub-Committees
  const allMeetings = useMemo(() => {
    const list: any[] = [];
    (committee.meetings || []).forEach(m => {
      list.push({ ...m, committeeName: committee.titleBn || 'Main School Board' });
    });
    sessionSubCommittees.forEach(sc => {
      (sc.meetings || []).forEach(m => {
        list.push({ ...m, committeeName: sc.nameBn });
      });
    });
    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [committee, sessionSubCommittees]);

  // Upcoming scheduled meeting
  const upcomingMeeting = useMemo(() => {
    return allMeetings.find(m => m.status === 'scheduled');
  }, [allMeetings]);

  return (
    <div id="committee-command-dashboard" className="space-y-5">
      {/* Compact Contextual Actions Bar (Module title & Policy Guide live in CommitteeModule header) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-semibold text-slate-600">
           Council and Sub-committee  Summary ({academicYear} Session)
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {onPrintChart && (
            <button
              type="button"
              onClick={onPrintChart}
              className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600" />
              <span>Print inspection chart</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenQuickMeeting}
            className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Call a new meeting</span>
          </button>
        </div>
      </div>

      {/* 2. Smart Alert & Action Banner */}
      {(tenure.isNearExpiry || tenure.isExpired || !compliance.isFullyCompliant) && (
        <div className="space-y-3">
          {/* Near Expiry / Expired Alert */}
          {(tenure.isNearExpiry || tenure.isExpired) && (
            <div className={`p-4 rounded-3xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              tenure.isExpired 
                ? 'bg-rose-50 border-rose-200 text-rose-950' 
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  tenure.isExpired ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'

                }`}>
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-black">
                    {tenure.isExpired ? "The Board's term has ended!" : "The Board's term ends soon"}
                  </h4>
                  <p className="text-[11px] opacity-80 mt-0.5">
                    {tenure.isExpired 
                      ? 'The current Board term has ended. Select a new Board or record the new composition.'
                      : `The current Board's term ends in ${tenure.formattedDaysBn}. Start preparing the election timetable.`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('formation')}
                className={`px-4 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer shadow-xs ${
                  tenure.isExpired ? 'bg-rose-800 text-white hover:bg-rose-900' : 'bg-amber-800 text-white hover:bg-amber-900'

                }`}
              >
                Election & formation steps
              </button>
            </div>
          )}

          {/* Mandatory Compliance Alert */}
          {!compliance.isFullyCompliant && (
            <div className="p-4 rounded-3xl border bg-rose-50/70 border-rose-200 text-rose-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-black">
                    Safeguarding alert: {String(compliance.missingCount)} required committee(s) not yet formed!
                  </h4>
                  <p className="text-[11px] text-rose-800 mt-0.5">
                     Anti-bullying, child protection, drug prevention and internal audit committees are expected by the ministry.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const missingKeys = compliance.items.filter(i => !i.isFormed).map(i => i.key);
                  onActivatePresets(academicYear, missingKeys);
                }}
                className="ewc-btn ewc-btn-danger ewc-btn-sm shrink-0 cursor-pointer"
              >
                1- to Required Committee Formation
              </button>
            </div>
          )}
        </div>
      )}

      {/* 3. 4 Clean KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* CARD 1: Main/Original School Board (Main MC) */}
        <div 
          onClick={() => onNavigateTab('main_mc')}
          className="ewc-card p-5 hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer flex flex-col justify-between space-y-4"
        >
          <div className="flex items-start justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
              Main School Board
            </span>
            <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-emerald-800 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-black text-slate-900 truncate">
                {committee.committeeType === 'adhoc' ? 'Interim committee' : 'School Board'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Chair: <strong>{president ? (president.nameBn || president.name) : 'not set'}</strong>
            </p>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">Term:</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
              tenure.isExpired 
                ? 'bg-rose-50 text-rose-800 border-rose-300' 
                : tenure.isNearExpiry 
                ? 'bg-amber-50 text-amber-800 border-amber-300' 
                : 'bg-emerald-50 text-emerald-800 border-emerald-300'
            }`}>
              {tenure.formattedDaysBn}
            </span>
          </div>
        </div>

        {/* CARD 2:  Sub-committee (Active Sub-Committees) */}
        <div 
          onClick={() => onNavigateTab('sub_committees')}
          className="ewc-card p-5 hover:shadow-md hover:border-blue-300 transition-all cursor-pointer flex flex-col justify-between space-y-4"
        >
          <div className="flex items-start justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
               Sub-committees
            </span>
            <div className="w-9 h-9 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-slate-900">
                {String(sessionSubCommittees.length)}
              </span>
              <span className="text-xs font-bold text-slate-400">
                / {String(STANDARD_COMMITTEE_PRESETS.length)} standard
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              financial ({String(categoryCounts.fin)}) • security ({String(categoryCounts.prot)}) • Academic ({String(categoryCounts.acad)})
            </p>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-blue-800 font-bold">
            <span>View sub-committees</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* CARD 3: Government  which (Mandatory Compliance Meter) */}
        <div 
          onClick={() => onNavigateTab('sub_committees')}
          className="ewc-card p-5 hover:shadow-md hover:border-rose-300 transition-all cursor-pointer flex flex-col justify-between space-y-4"
        >
          <div className="flex items-start justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
              Safeguarding
            </span>
            <div className={`w-9 h-9 rounded-2xl flex items-center justify-center ${
              compliance.isFullyCompliant ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'

            }`}>
              <Shield className="w-5 h-5" />
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-2">
              <span className={`text-2xl font-black ${
                compliance.percentage === 100 ? 'text-emerald-800' : 'text-rose-700'

              }`}>
                {String(compliance.percentage)}%
              </span>
              <span className="text-xs font-bold text-slate-500">
                ({String(compliance.score)}/{String(compliance.total)} Formed)
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {compliance.isFullyCompliant 
                ? 'All safeguarding committees formed'
                : `${String(compliance.missingCount)} required committee(s) still missing`}
            </p>
          </div>

          {/* Progress bar */}
          <div className="pt-2 border-t border-slate-100 space-y-1">
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div 
                className={`h-full rounded-full transition-all duration-500 ${
                  compliance.percentage === 100 ? 'bg-emerald-600' : 'bg-rose-500'

                }`}
                style={{ width: `${compliance.percentage}%` }}
              />
            </div>
          </div>
        </div>

        {/* CARD 4: Seat and Recent Meeting (Meetings & Resolutions) */}
        <div 
          onClick={() => onNavigateTab('meetings_resolutions')}
          className="ewc-card p-5 hover:shadow-md hover:border-purple-300 transition-all cursor-pointer flex flex-col justify-between space-y-4"
        >
          <div className="flex items-start justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
              Meetings
            </span>
            <div className="w-9 h-9 rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {String(allMeetings.length)}
              </span>
              <span className="text-xs font-bold text-slate-500">
                Meetings held and scheduled
              </span>
            </div>
            {upcomingMeeting ? (
              <p className="text-xs text-purple-800 font-bold mt-0.5 truncate">
                Seat: {upcomingMeeting.date} ({upcomingMeeting.title})
              </p>
            ) : (
              <p className="text-xs text-slate-500 mt-0.5">
                No meetings scheduled
              </p>
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-purple-800 font-bold">
            <span>View resolutions</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </div>

      </div>

      {/* 4. Mandatory Ministry Committees Quick Compliance Status Tracker */}
      <div className="ewc-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>Safeguarding & audit committees</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
               Inspectors usually check that these 4 committees are in place
            </p>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-black border ${
            compliance.isFullyCompliant 
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300' 
              : 'bg-rose-50 text-rose-800 border-rose-300'
          }`}>
            : {String(compliance.percentage)}%
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {compliance.items.map(item => (
            <div 
              key={item.key}
              className={`p-4 rounded-2xl border transition-all flex flex-col justify-between space-y-2 ${
                item.isFormed 
                  ? 'bg-slate-50/70 border-slate-200' 
                  : 'bg-rose-50/40 border-dashed border-rose-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-black text-slate-900 leading-snug">
                  {item.nameBn}
                </span>
                {item.isFormed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                )}
              </div>

              <div className="text-[11px] text-slate-500">
                {item.isFormed ? (
                  <span className="text-emerald-800 font-bold">
                     ({String(item.memberCount)} person(s) Member)
                  </span>
                ) : (
                  <span className="text-rose-700 font-medium">Not yet formed</span>
                )}
              </div>

              {item.hasRuleViolations && (
                <div className="p-1.5 bg-rose-100/70 text-rose-900 rounded-lg text-[10px] font-bold">
                  {item.ruleViolationMessage}
                </div>
              )}

              <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs">
                {item.isFormed ? (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('sub_committees')}
                    className="text-slate-600 hover:text-emerald-800 font-bold cursor-pointer"
                  >
                    Members
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onActivatePresets(academicYear, [item.key])}
                    className="text-rose-700 hover:text-rose-900 font-black flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Form committee</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Two-Column Live Overview: Active Sub-Committees & Upcoming Meetings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Left Column: Sub-Committees Live Status */}
        <div className="ewc-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-700" />
              <span> Sub-committee Summary ({String(sessionSubCommittees.length)})</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('sub_committees')}
              className="text-xs font-bold text-blue-800 hover:text-blue-900 flex items-center gap-1 cursor-pointer"
            >
              <span>View all</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {sessionSubCommittees.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
              No sub-committees yet. Load the standard set with one click.
            </div>
          ) : (
            <div className="space-y-2">
              {sessionSubCommittees.slice(0, 5).map(sc => {
                const convener = sc.members?.find(m => m.role === 'convener') || sc.members?.[0];
                return (
                  <div
                    key={sc.id}
                    className="p-3 rounded-2xl border border-slate-100 bg-slate-50/60 flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-black text-slate-900 truncate">{sc.nameBn}</p>
                      <p className="text-[11px] text-slate-500">
                        Convener: <span className="font-bold text-slate-700">{convener ? (convener.nameBn || convener.name) : 'not set'}</span>
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white text-slate-700 border border-slate-200 shrink-0">
                      {String(sc.members?.length || 0)} person(s)
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Recent & Upcoming Meetings */}
        <div className="ewc-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-purple-700" />
              <span>Recent and Seat Meeting ({String(allMeetings.length)})</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('meetings_resolutions')}
              className="text-xs font-bold text-purple-800 hover:text-purple-900 flex items-center gap-1 cursor-pointer"
            >
              <span>Resolutions</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {allMeetings.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
              No meetings recorded yet. Issue a meeting notice to get started.
            </div>
          ) : (
            <div className="space-y-2">
              {allMeetings.slice(0, 5).map(m => (
                <div
                  key={m.id}
                  className="p-3 rounded-2xl border border-slate-100 bg-slate-50/60 flex items-center justify-between text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-black text-slate-900 truncate">
                      {m.meetingNo}: {m.title}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {m.committeeName} • Date: {m.date}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                    m.status === 'completed' ? 'bg-slate-200 text-slate-700' : 'bg-amber-100 text-amber-900'

                  }`}>
                    {m.status === 'completed' ? 'Completed' : 'Scheduled'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

    </div>
  );
};
