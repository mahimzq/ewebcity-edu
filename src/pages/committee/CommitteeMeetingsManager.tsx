import React, { useState } from 'react';
import { 
 Calendar, Clock, MapPin, Users, CheckCircle2, AlertTriangle, 
 FileText, Plus, Printer, BookOpen, ChevronRight, Check, 
 HelpCircle, ArrowRight, ShieldCheck, Filter, Search 
} from 'lucide-react';
import { CommitteeMeeting, CommitteeDecision, ManagingCommitteeInfo } from '../../types';

interface CommitteeMeetingsManagerProps {
 committee: ManagingCommitteeInfo;
 onOpenQuickAction?: (action: 'notice' | 'session' | 'register' | 'resolution') => void;
 onOpenPolicyGuide?: (topicKey: string) => void;
 onUpdateCommittee?: (updatedFields: Partial<ManagingCommitteeInfo>) => void;
 onUpdateDecisionProgress?: (decisionId: string, progress: number, status: 'implemented' | 'in_progress' | 'delayed') => void;
 onPrintResolution?: (meeting: CommitteeMeeting) => void;
}

export const CommitteeMeetingsManager: React.FC<CommitteeMeetingsManagerProps> = ({
 committee,
 onOpenQuickAction,
 onOpenPolicyGuide,
 onUpdateCommittee,
 onUpdateDecisionProgress,
 onPrintResolution
}) => {
 const [filterType, setFilterType] = useState<'all' | 'completed' | 'scheduled'>('all');
 const [searchQuery, setSearchQuery] = useState('');

 const meetings = committee.meetings || [];
 const decisions = committee.decisions || [];

 // Metrics
 const totalMeetings = meetings.length;
 const completedMeetings = meetings.filter(m => m.status === 'completed').length;
 const scheduledMeetings = meetings.filter(m => m.status === 'scheduled').length;

 const totalDecisions = decisions.length;
 const implementedCount = decisions.filter(d => d.status === 'implemented').length;
 const inProgressCount = decisions.filter(d => d.status === 'in_progress').length;
 const delayedCount = decisions.filter(d => d.status === 'delayed').length;

 const filteredMeetings = meetings.filter(m => {
 if (filterType === 'completed' && m.status !== 'completed') return false;
 if (filterType === 'scheduled' && m.status !== 'scheduled') return false;
 if (searchQuery) {
 const q = searchQuery.toLowerCase();
 return (
 m.meetingNo.toLowerCase().includes(q) ||
 m.title.toLowerCase().includes(q) ||
 (m.place && m.place.toLowerCase().includes(q))
 );
 }
 return true;
 });

 return (
 <div id="committee-meetings-manager" className="space-y-6 ">
 
 {/* PAGE HEADER WITH BREADCRUMB & POLICY GUIDELINE BUTTON */}
 <div className="ewc-card flex flex-col md:flex-row md:items-center justify-between gap-4 p-6">
 <div>
 <div className="flex items-center gap-2">
 <span className="text-xs font-semibold text-slate-400">School governance</span>
 <span className="text-xs text-slate-300">›</span>
 <span className="text-xs font-bold text-emerald-800">Meeting and Decision oror</span>
 </div>
 <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
 School Board meetings & decisions register
 </h2>
 <p className="text-xs text-slate-500 mt-0.5">
 Notice issue, minutes, attendance quorum, resolutions and decision follow-up
 </p>
 </div>

 <div className="flex items-center flex-wrap gap-2.5">
 {/* POLICY GUIDELINE BUTTON (Requested in prompt) */}
 <button
 type="button"
 onClick={() => onOpenPolicyGuide?.('meetings')}
 className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer group"
 title="Meeting rules from the governance guide"
 >
 <BookOpen className="w-4 h-4 text-emerald-600 group-hover:scale-110 transition-transform" />
 <span>Meeting rules</span>
 </button>

 <button
 type="button"
 onClick={() => onOpenQuickAction?.('notice')}
 className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
 >
 <Plus className="w-4 h-4 text-emerald-700" />
 <span>Create meeting notice</span>
 </button>

 <button
 type="button"
 onClick={() => onOpenQuickAction?.('session')}
 className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
 >
 <CheckCircle2 className="w-4 h-4" />
 <span>Scheduled</span>
 </button>
 </div>
 </div>

 {/* STATS TILES (DECISIONS & MEETINGS OVERVIEW) */}
 <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
 <div className="ewc-card p-4 space-y-1">
 <span className="text-[11px] font-bold text-slate-400 block uppercase">Total Meeting Held</span>
 <div className="text-2xl font-black text-slate-900">{String(totalMeetings)}</div>
 <span className="text-[10px] text-slate-500 font-medium">Recorded</span>
 </div>

 <div className="ewc-card p-4 space-y-1">
 <span className="text-[11px] font-bold text-slate-400 block uppercase">Seat Meeting</span>
 <div className="text-2xl font-black text-sky-700">{String(scheduledMeetings)}</div>
 <span className="text-[10px] text-sky-600 font-medium">Notice issued</span>
 </div>

 <div className="ewc-card p-4 space-y-1">
 <span className="text-[11px] font-bold text-slate-400 block uppercase">Accepted Total Decision</span>
 <div className="text-2xl font-black text-slate-900">{String(totalDecisions)}</div>
 <span className="text-[10px] text-slate-500 font-medium">Resolution </span>
 </div>

 <div className="ewc-card p-4 border-emerald-200/80 bg-emerald-50/40 space-y-1">
 <span className="text-[11px] font-bold text-emerald-800 block uppercase">oror</span>
 <div className="text-2xl font-black text-emerald-700">{String(implementedCount)}</div>
 <span className="text-[10px] text-emerald-700 font-medium">100% Complete</span>
 </div>

 <div className="ewc-card p-4 border-amber-200/80 bg-amber-50/40 space-y-1">
 <span className="text-[11px] font-bold text-amber-800 block uppercase">Pending</span>
 <div className="text-2xl font-black text-amber-700">{String(inProgressCount)}</div>
 <span className="text-[10px] text-amber-700 font-medium"> Ongoing </span>
 </div>

 <div className="ewc-card p-4 border-rose-200/80 bg-rose-50/40 space-y-1">
 <span className="text-[11px] font-bold text-rose-800 block uppercase">bill</span>
 <div className="text-2xl font-black text-rose-700">{String(delayedCount)}</div>
 <span className="text-[10px] text-rose-700 font-medium">Needs review</span>
 </div>
 </div>

 {/* DECISION IMPLEMENTATION TRACKER MATRIX */}
 <div className="ewc-card p-6 space-y-5">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
 <div>
 <h3 className="text-base font-black text-slate-900">
 Progress on accepted decisions 
 </h3>
 <p className="text-xs text-slate-500">
 Committee'Meetings, approved resolutions and sub-committees's oror Report
 </p>
 </div>

 <button
 type="button"
 onClick={() => onOpenQuickAction?.('register')}
 className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer self-start sm:self-center"
 >
 <Printer className="w-3.5 h-3.5" />
 <span>Decision oror Reports PDF</span>
 </button>
 </div>

 <div className="space-y-3">
 {decisions.map((dec) => {
 const isCompleted = dec.status === 'implemented';
 const isDelayed = dec.status === 'delayed';

 return (
 <div 
 key={dec.id}
 className={`p-4 rounded-2xl border transition-all ${
 isCompleted 
 ? 'bg-slate-50/60 border-slate-200' 
 : isDelayed
 ? 'bg-rose-50/30 border-rose-200'
 : 'bg-white border-amber-200/80 shadow-sm'
 }`}
 >
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
 <div className="space-y-1">
 <div className="flex items-center gap-2 flex-wrap">
 <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-slate-100 text-slate-700 font-mono">
 {dec.meetingNo || 'Meeting'} • Decision No. {dec.decisionNo}
 </span>
 
 <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
 isCompleted
 ? 'bg-emerald-100 text-emerald-800'
 : isDelayed
 ? 'bg-rose-100 text-rose-800'
 : 'bg-amber-100 text-amber-900'
 }`}>
 {isCompleted ? '● oror' : isDelayed ? '● bill' : '● Ongoing'}
 </span>

 <span className="text-xs text-slate-400 font-mono">Date: {dec.date}</span>
 </div>

 <h4 className="text-sm font-black text-slate-900">{dec.title}</h4>
 {dec.description && (
 <p className="text-xs text-slate-600 leading-relaxed">{dec.description}</p>
 )}
 </div>

 {/* PROGRESS BAR & STATS */}
 <div className="sm:text-right min-w-[180px] space-y-1.5 shrink-0 pt-2 sm:pt-0">
 <div className="flex items-center justify-between text-xs">
 <span className="text-slate-500 font-medium">Progress:</span>
 <span className="font-bold text-slate-900 font-mono">{String(dec.progressPercent)}%</span>
 </div>

 <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
 <div 
 className={`h-full rounded-full transition-all ${
 isCompleted ? 'bg-emerald-600' : isDelayed ? 'bg-rose-500' : 'bg-amber-500'

 }`}
 style={{ width: `${dec.progressPercent}%` }}
 />
 </div>

 <span className="text-[11px] text-slate-500 block truncate">
 : <strong className="text-slate-700">{dec.assignedTo || '-'}</strong>
 </span>
 </div>
 </div>
 </div>
 );
 })}
 </div>
 </div>

 {/* MEETINGS SITTINGS DIRECTORY */}
 <div className="ewc-card p-6 space-y-5">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
 <div className="space-y-1">
 <h3 className="text-base font-black text-slate-900">
 Full statement of meetings and list of resolutions
 </h3>
 <p className="text-xs text-slate-500">
 Legal Quorum, Notice and Minutes Register
 </p>
 </div>

 <div className="flex items-center gap-2">
 <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-bold text-slate-600">
 <button
 type="button"
 onClick={() => setFilterType('all')}
 className={`px-3 py-1 rounded-lg transition-all ${filterType === 'all' ? 'bg-white text-emerald-800 shadow-sm' : ''}`}
 >
 All Meeting
 </button>
 <button
 type="button"
 onClick={() => setFilterType('completed')}
 className={`px-3 py-1 rounded-lg transition-all ${filterType === 'completed' ? 'bg-white text-emerald-800 shadow-sm' : ''}`}
 >
 Held
 </button>
 <button
 type="button"
 onClick={() => setFilterType('scheduled')}
 className={`px-3 py-1 rounded-lg transition-all ${filterType === 'scheduled' ? 'bg-white text-emerald-800 shadow-sm' : ''}`}
 >
 Seat
 </button>
 </div>
 </div>
 </div>

 <div className="space-y-4">
 {filteredMeetings.map((m) => (
 <div 
 key={m.id}
 className="p-5 rounded-2xl border border-slate-200/90 hover:border-emerald-300 transition-all bg-slate-50/50 space-y-4"
 >
 <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
 <div className="space-y-1.5">
 <div className="flex items-center gap-2 flex-wrap">
 <span className="px-3 py-1 rounded-xl text-xs font-black bg-emerald-800 text-white">
 {m.meetingNo}
 </span>
 <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
 m.status === 'completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800'

 }`}>
 {m.status === 'completed' ? '✓ Complete' : '⏳ prescribed'}
 </span>
 <span className="text-xs text-slate-500 font-mono">Memorandum: {m.resolutionNo || '/'}</span>
 </div>

 <h4 className="text-base font-black text-slate-900 mt-1">{m.title}</h4>

 <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap pt-1">
 <span className="flex items-center gap-1.5 font-medium">
 <Calendar className="w-3.5 h-3.5 text-slate-400" />
 {m.date}
 </span>
 <span className="flex items-center gap-1.5 font-medium">
 <Clock className="w-3.5 h-3.5 text-slate-400" />
 {m.time || '11:00'}
 </span>
 <span className="flex items-center gap-1.5 font-medium">
 <MapPin className="w-3.5 h-3.5 text-slate-400" />
 {m.place || 'School meeting room'}
 </span>
 <span className="flex items-center gap-1.5 font-medium text-emerald-800 font-semibold">
 <Users className="w-3.5 h-3.5 text-emerald-600" />
 Attendance: {String(m.attendeesCount || 11)} person(s) (Quorum )
 </span>
 </div>
 </div>

 <div className="flex items-center gap-2 self-start">
 <button
 type="button"
 onClick={() => {
 if (onPrintResolution) {
 onPrintResolution(m);
 } else {
 onOpenQuickAction?.('resolution');
 }
 }}
 className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
 >
 <Printer className="w-3.5 h-3.5 text-emerald-700" />
 <span>Resolution Print</span>
 </button>
 </div>
 </div>

 {/* AGENDAS */}
 {m.agenda && m.agenda.length > 0 && (
 <div className="pt-2 border-t border-slate-200/60">
 <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
 Accepted agenda (Agendas)
 </span>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
 {m.agenda.map((ag, idx) => (
 <div key={idx} className="ewc-card text-xs text-slate-700 p-2 flex items-start gap-2">
 <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0 mt-1.5" />
 <span>{ag}</span>
 </div>
 ))}
 </div>
 </div>
 )}
 </div>
 ))}
 </div>
 </div>
 </div>
 );
};
