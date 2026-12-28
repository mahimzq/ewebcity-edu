import React, { useState, useMemo } from 'react';
import { 
 CheckCircle2, Circle, Clock, ChevronDown, ChevronUp, 
 FileText, ShieldCheck, AlertCircle, Calendar, Star,
 ExternalLink, Printer, Check, Info, BookOpen, RefreshCw, 
 Lock, Unlock, ArrowRight, UserCheck, Vote, Award, 
 Upload, HelpCircle, Users, CheckSquare, Layers
} from 'lucide-react';
import { calculateUniqueGuardians, calculateEligibleTeachers } from '../../utils/committeeUtils';
import { Institution, ManagingCommitteeInfo } from '../../types';
import { useAppStore } from '../../store/useAppStore';

interface CommitteeElectionWorkflowProps {
 institution?: Institution | null;
 currentCommittee?: ManagingCommitteeInfo;
 onOpenPolicyGuide: (topicKey: string) => void;
 onActivateCommittee?: (activatedCommittee: ManagingCommitteeInfo) => void;
 onBackToOverview?: () => void;
}

type FormationStepKey = 
 | 'voters' 
 | 'officer' 
 | 'schedule' 
 | 'nomination' 
 | 'scrutiny' 
 | 'ballot' 
 | 'result' 
 | 'chairman' 
 | 'submission' 
 | 'approval' 
 | 'firstMeeting';

export const CommitteeElectionWorkflow: React.FC<CommitteeElectionWorkflowProps> = ({
 institution,
 currentCommittee,
 onOpenPolicyGuide,
 onActivateCommittee,
 onBackToOverview
}) => {
 const { students, staff, saveManagingCommitteeRecord } = useAppStore();

 const [committeeMode, setCommitteeMode] = useState<'regular' | 'adhoc'>('regular');
 const [viewMode, setViewMode] = useState<'interactive' | 'roadmap'>('interactive');
 const [currentStep, setCurrentStep] = useState<FormationStepKey>('voters');

 // STEP 1: Voters State
 const studentGuardiansCount = useMemo(() => calculateUniqueGuardians(students), [students]);
 const teachersCount = useMemo(() => calculateEligibleTeachers(staff), [staff]);
 const femaleGuardiansCount = 0;
 const donorEduCount = 0;
 const totalVotersCount = studentGuardiansCount + teachersCount + donorEduCount;

 const [isVoterListApproved, setIsVoterListApproved] = useState(false);
 const [toastMessage, setToastMessage] = useState<string | null>(null);

 // STEP 2: Presiding Officer Form State
 const [officerRecipient, setOfficerRecipient] = useState('');
 const [officerMemoNo, setOfficerMemoNo] = useState('');
 const [officerLetterDate, setOfficerLetterDate] = useState('');

 // STEP 3: Schedule State
 const [scheduleData, setScheduleData] = useState({
 nominationDistStart: '',

 nominationSubEnd: '',

 scrutinyDate: '',

 withdrawalEnd: '',

 finalCandidateListDate: '',

 electionDate: ''

 });

 // STEP 4: Nominations State
 const [nominationTab, setNominationTab] = useState<'dist' | 'rec'>('dist');
 const [nominationsList, setNominationsList] = useState<any[]>([]);

 // STEP 5: Scrutiny Criteria Check State
 const [scrutinyChecks, setScrutinyChecks] = useState({
 voterMatch: false,
 correctCategory: false,
 requiredAttachments: false,
 noDualCandidacy: false,
 legalEligibility: false
 });
 const [isScrutinySubmitted, setIsScrutinySubmitted] = useState(false);

 // STEP 7: Election Results State
 const [turnoutVotes, setTurnoutVotes] = useState<number>(0);
 const [invalidVotes, setInvalidVotes] = useState<number>(0);
 const [isResultLocked, setIsResultLocked] = useState(false);
 const [candidateVotes, setCandidateVotes] = useState<Record<string, number>>({});

 // STEP 8: Chairman Election State
 const [chairmanMeetingDate, setChairmanMeetingDate] = useState('');
 const [chairmanCandidateVotes, setChairmanCandidateVotes] = useState<{ name: string; votes: number }[]>([]);
 const [isChairmanResolutionCreated, setIsChairmanResolutionCreated] = useState(false);

 // STEP 9: Board Submission Checklist State
 const [submissionChecklist, setSubmissionChecklist] = useState({
 finalVoterList: true,
 scheduleAndResults: true,
 chairmanResolution: true,
 presidingOfficerCertUploaded: false
 });

 // STEP 10: Board Approval State
 const [boardSubmissionDate, setBoardSubmissionDate] = useState('');
 const [boardTrackingNo, setBoardTrackingNo] = useState('');
 const [boardApprovalDate, setBoardApprovalDate] = useState('2026-07-02');
 const [boardApprovalMemoNo, setBoardApprovalMemoNo] = useState('');
 const [boardAttachmentName, setBoardAttachmentName] = useState<string | null>(null);

 // STEP 11: First Meeting & Activation State
 const [firstMeetingDate, setFirstMeetingDate] = useState('2026-07-10');
 const [firstMeetingTime, setFirstMeetingTime] = useState('11:00');
 const [firstMeetingAttendees, setFirstMeetingAttendees] = useState(11);
 const [coOptedMemberName, setCoOptedMemberName] = useState('');
 const [isActivated, setIsActivated] = useState(false);

 // Overall Progress Percentage
 const progressPercent = useMemo(() => {
 let completedSteps = 0;
 if (isVoterListApproved) completedSteps++;
 if (officerRecipient) completedSteps++;
 if (scheduleData.electionDate) completedSteps++;
 if (nominationsList.some(n => n.status === 'submitted')) completedSteps++;
 if (isScrutinySubmitted) completedSteps++;
 completedSteps++; // Ballot
 if (isResultLocked) completedSteps++;
 if (isChairmanResolutionCreated) completedSteps++;
 if (submissionChecklist.finalVoterList && submissionChecklist.presidingOfficerCertUploaded) completedSteps++;
 if (boardApprovalMemoNo) completedSteps++;
 if (isActivated) completedSteps++;
 return Math.min(100, Math.round((completedSteps / 11) * 100));
 }, [
 isVoterListApproved, officerRecipient, scheduleData.electionDate,
 nominationsList, isScrutinySubmitted, isResultLocked,
 isChairmanResolutionCreated, submissionChecklist,
 boardApprovalMemoNo, isActivated
 ]);

 const showToast = (msg: string) => {
 setToastMessage(msg);
 setTimeout(() => setToastMessage(null), 3000);
 };

 const handleActivateNewCommittee = () => {
 const newYearTerm = '2026–2028';
 const newCommRecord: ManagingCommitteeInfo = {
 id: `mc_${Date.now()}`,
 title: `School Board (${newYearTerm})`,
 titleBn: `School Board (${newYearTerm})`,
 hasCommittee: true,
 year: newYearTerm,
 committeeType: 'regular',

 committeeTypeId: 'comm_managing',

 approvalResolutionNo: boardApprovalMemoNo,
 approvalDate: boardApprovalDate,
 firstMeetingDate,
 startDate: firstMeetingDate,
 endDate: '2028-07-09',

 electionDate: scheduleData.electionDate.split('T')[0],
 attachmentName: boardAttachmentName || undefined,
 remarks: 'Newly constituted School Board (approved).',

 status: 'active',

 members: currentCommittee?.members || []
 };

 setIsActivated(true);
 saveManagingCommitteeRecord(newCommRecord);
 if (onActivateCommittee) {
 onActivateCommittee(newCommRecord);
 }
 showToast('New Board activated. The previous Board has been archived.');
 };

 const stepsList: { key: FormationStepKey; stepNo: string; title: string; subtitle: string }[] = [
 { key: 'voters', stepNo: '1', title: 'Voters list', subtitle: 'Prepare and approve' },
 { key: 'officer', stepNo: '2', title: 'Election officer', subtitle: 'Appointment letter' },
 { key: 'schedule', stepNo: '3', title: 'Timetable', subtitle: 'Dates and venue' },
 { key: 'nomination', stepNo: '4', title: 'Nominations', subtitle: 'Issue, receive and record' },
 { key: 'scrutiny', stepNo: '5', title: 'Candidate list', subtitle: 'Check eligibility' },
 { key: 'ballot', stepNo: '6', title: 'Ballot papers', subtitle: 'By voter group' },
 { key: 'result', stepNo: '7', title: 'Voting & results', subtitle: 'Count and result sheet' },
 { key: 'chairman', stepNo: '8', title: 'Electing the chair', subtitle: 'Vote and resolution' },
 { key: 'submission', stepNo: '9', title: 'Board file', subtitle: 'Checklist and submission' },
 { key: 'approval', stepNo: '10', title: 'Approval', subtitle: 'Authority approval and date' },
 { key: 'firstMeeting', stepNo: '11', title: 'First meeting', subtitle: 'Activate the Board' },
 ];

 return (
 <div id="committee-election-workflow-root" className="space-y-6 ">
 
 {/* TOAST ALERT */}
 {toastMessage && (
 <div className="fixed bottom-6 right-6 z-50 bg-emerald-950 text-white px-4 py-3 rounded-2xl shadow-2xl border border-emerald-500/30 flex items-center gap-3 slide-in-from-bottom-5">
 <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
 <span className="text-xs font-bold">{toastMessage}</span>
 </div>
 )}

 {/* PAGE HEAD */}
 <div className="ewc-card flex flex-col md:flex-row md:items-center justify-between gap-4 p-6">
 <div>
 <div className="flex items-center gap-2">
 <span className="text-xs font-semibold text-slate-400">School governance</span>
 <span className="text-xs text-slate-300">›</span>
 <span className="text-xs font-bold text-emerald-800">Forming the School Board</span>
 </div>
 <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
 New School Board
 </h2>
 <p className="text-xs text-slate-500 mt-0.5">
 Run the election and approval step by step, following your regulator's rules
 </p>
 </div>

 <div className="flex items-center gap-2.5 flex-wrap">
 {/* POLICY GUIDELINE BUTTON */}
 <button
 type="button"
 onClick={() => onOpenPolicyGuide(currentStep)}
 className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer group"
 title="View the current government regulations and legal guidelines for Boards"
 >
 <BookOpen className="w-4 h-4 text-emerald-600 group-hover:scale-110 transition-transform" />
 <span>Governance guide</span>
 </button>

 {onBackToOverview && (
 <button
 type="button"
 onClick={onBackToOverview}
 className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
 >
 ← Current Committee
 </button>
 )}
 </div>
 </div>

 {/* COMMITTEE TYPE SELECTOR (REGULAR VS ADHOC) */}
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
 <button
 type="button"
 onClick={() => setCommitteeMode('regular')}
 className={`p-4 rounded-2xl border text-left transition-all flex items-center gap-3.5 cursor-pointer ${
 committeeMode === 'regular'

 ? 'bg-emerald-50/70 border-emerald-300 ring-2 ring-emerald-600/20 shadow-sm'
 : 'bg-white border-slate-200 hover:border-slate-300'
 }`}
 >
 <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
 committeeMode === 'regular' ? 'bg-emerald-800 text-white' : 'bg-slate-100 text-slate-600'

 }`}>
 ✓
 </div>
 <div>
 <strong className="text-sm font-black text-slate-900 block">Elected Board</strong>
 <span className="text-xs text-slate-500">Regular term (by election)</span>
 </div>
 </button>

 <button
 type="button"
 onClick={() => setCommitteeMode('adhoc')}
 className={`p-4 rounded-2xl border text-left transition-all flex items-center gap-3.5 cursor-pointer ${
 committeeMode === 'adhoc'

 ? 'bg-emerald-50/70 border-emerald-300 ring-2 ring-emerald-600/20 shadow-sm'
 : 'bg-white border-slate-200 hover:border-slate-300'
 }`}
 >
 <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
 committeeMode === 'adhoc' ? 'bg-emerald-800 text-white' : 'bg-slate-100 text-slate-600'

 }`}>
 <Clock className="w-5 h-5" />
 </div>
 <div>
 <strong className="text-sm font-black text-slate-900 block">Interim committee</strong>
 <span className="text-xs text-slate-500">Temporary, until an election is held</span>
 </div>
 </button>
 </div>

 {committeeMode === 'adhoc' ? (
 /* ADHOC COMMITTEE NOTICE / WORKFLOW */
 <div className="ewc-card p-8 text-center space-y-4">
 <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
 <Clock className="w-7 h-7" />
 </div>
 <div className="max-w-md mx-auto space-y-1">
 <h3 className="text-lg font-black text-slate-900">Forming an interim committee</h3>
 <p className="text-xs text-slate-600 leading-relaxed">
 Where an election cannot be held, many regulators allow a short-term interim committee (for example a chair, a secretary and three members) until a new Board is elected. Prepare the request for approval below.
 </p>
 </div>
 <div className="pt-2 flex justify-center gap-3">
 <button
 type="button"
 onClick={() => onOpenPolicyGuide('formation_general')}
 className="ewc-btn ewc-btn-secondary ewc-btn-sm"
 >
 Interim committee rules
 </button>
 <button
 type="button"
 onClick={() => setCommitteeMode('regular')}
 className="ewc-btn ewc-btn-primary ewc-btn-sm"
 >
  Election steps
 </button>
 </div>
 </div>
 ) : (
 /* REGULAR COMMITTEE 11-STEP INTERACTIVE EXECUTIVE PIPELINE */
 <div className="ewc-card overflow-hidden">
 
 {/* FLOW HEADER WITH PROGRESS BAR */}
 <div className="p-5 sm:p-6 border-b border-slate-200/90 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
 <div>
 <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
 Election in progress
 </span>
 <h3 className="text-lg font-black text-slate-900 mt-0.5">
  School Board election and approval • 2026
 </h3>
 <p className="text-xs text-slate-500 font-mono mt-0.5">
 Start: 12 May 2026 • Target: 30 June 2026
 </p>
 </div>

 <div className="sm:text-right space-y-1.5 min-w-[170px]">
 <div className="flex items-center justify-between sm:justify-end gap-2">
 <span className="text-xs text-slate-500 font-medium">Progress:</span>
 <span className="text-base font-black text-emerald-800 font-mono">
 {String(progressPercent)}%
 </span>
 </div>
 <div className="w-full sm:w-44 h-2 bg-slate-200 rounded-full overflow-hidden">
 <div 
 className="h-full bg-emerald-600 rounded-full transition-all " 
 style={{ width: `${progressPercent}%` }} 
 />
 </div>
 </div>
 </div>

 {/* TWO COLUMN INTERACTIVE BODY */}
 <div className="grid grid-cols-1 lg:grid-cols-12">
 
 {/* STEP BUTTONS SIDEBAR (11 STEPS) */}
 <aside className="lg:col-span-4 border-r border-slate-200/90 bg-slate-50/50 p-3 space-y-1 overflow-x-auto lg:overflow-x-visible flex lg:flex-col shrink-0">
 {stepsList.map((st) => {
 const isActive = currentStep === st.key;
 return (
 <button
 key={st.key}
 type="button"
 onClick={() => setCurrentStep(st.key)}
 className={`w-full text-left p-3 rounded-2xl text-xs font-bold transition-all flex items-center gap-3 cursor-pointer shrink-0 lg:shrink ${
 isActive
 ? 'bg-emerald-800 text-white shadow-md shadow-emerald-900/20'
 : 'text-slate-700 hover:bg-white hover:text-slate-900'
 }`}
 >
 <div className={`w-7 h-7 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
 isActive ? 'bg-emerald-700 text-emerald-100' : 'bg-slate-200 text-slate-700'

 }`}>
 {st.stepNo}
 </div>
 <div className="truncate">
 <strong className="block truncate">{st.title}</strong>
 <span className={`block text-[10px] font-normal truncate mt-0.5 ${isActive ? 'text-emerald-200' : 'text-slate-400'}`}>
 {st.subtitle}
 </span>
 </div>
 </button>
 );
 })}
 </aside>

 {/* STEP CONTENT PANE */}
 <main className="lg:col-span-8 p-6 sm:p-7 space-y-6">
 
 {/* STEP 1: VOTERS LIST */}
 {currentStep === 'voters' && (
 <div className="space-y-5 ">
 <div className="flex items-center justify-between border-b border-slate-100 pb-4">
 <div>
 <span className="text-[10px] font-bold uppercase text-emerald-700"> 1</span>
 <h3 className="text-lg font-black text-slate-900">Prepare the voters list</h3>
 <p className="text-xs text-slate-500">
 Build the list by voter group from the student and staff records
 </p>
 </div>

 <button
 type="button"
 onClick={() => showToast(`${String(totalVotersCount)} voter(s) taken from the database `)}
 className="ewc-btn ewc-btn-secondary ewc-btn-sm"
 >
 <RefreshCw className="w-3.5 h-3.5" />
 <span>↻ Refresh from records</span>
 </button>
 </div>

 {/* DATA SOURCE BADGE */}
 <div className="p-3.5 bg-emerald-50/70 border border-emerald-200/80 rounded-2xl flex items-center justify-between text-xs text-emerald-900">
 <div>
 <strong className="block font-black">Source:</strong>
 <span className="text-[11px] text-emerald-800">
  Current students' parents / guardians • teachers and staff • student representatives
 </span>
 </div>
 <span className="text-[10px] text-emerald-700 font-mono bg-white px-2 py-1 rounded-lg border border-emerald-200">
 Synced at {new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
 </span>
 </div>

 {/* VOTER CATEGORY TILES */}
 <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
 <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-1">
 <span className="text-[11px] text-slate-500 font-medium block">Parents / guardians</span>
 <div className="text-2xl font-black text-slate-900 font-mono">{String(studentGuardiansCount)}</div>
 <span className="text-[10px] text-emerald-700 font-bold block">✓ Prepared</span>
 </div>

 <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-1">
 <span className="text-[11px] text-slate-500 font-medium block">Teachers</span>
 <div className="text-2xl font-black text-slate-900 font-mono">{String(teachersCount)}</div>
 <span className="text-[10px] text-emerald-700 font-bold block">✓ Prepared</span>
 </div>

 <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-1">
 <span className="text-[11px] text-slate-500 font-medium block">Students</span>
 <div className="text-2xl font-black text-slate-900 font-mono">{String(femaleGuardiansCount)}</div>
 <span className="text-[10px] text-emerald-700 font-bold block">✓ Prepared</span>
 </div>

 <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-1">
 <span className="text-[11px] text-slate-500 font-medium block">Community / proprietor</span>
 <div className="text-2xl font-black text-slate-900 font-mono">{String(donorEduCount)}</div>
 <span className="text-[10px] text-amber-700 font-bold block">Needs checking</span>
 </div>
 </div>

 {/* DRAFT DOCUMENT ROW */}
 <div className="ewc-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
 <div className="flex items-center gap-3">
 <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
 <FileText className="w-5 h-5" />
 </div>
 <div>
 <strong className="text-xs font-black text-slate-900 block">Draft voters list</strong>
 <span className="text-[11px] text-slate-500">
 {String(totalVotersCount)} voters • created {new Date().toLocaleDateString('en-GB')}
 </span>
 </div>
 </div>

 <div className="flex items-center gap-2">
 <button
 type="button"
 onClick={() => showToast(' Voter List PDF Prepared')}
 className="ewc-btn ewc-btn-outline ewc-btn-sm"
 >
  PDF
 </button>
 <button
 type="button"
 onClick={() => {
 setIsVoterListApproved(true);
 showToast('Final voters list approved and locked');
 }}
 className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
 isVoterListApproved 
 ? 'bg-emerald-100 text-emerald-800' 
 : 'bg-emerald-800 hover:bg-emerald-900 text-white'
 }`}
 >
 {isVoterListApproved ? '✓ Approved' : 'Approve'}
 </button>
 </div>
 </div>

 {/* FINAL DOCUMENT ROW */}
 <div className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
 isVoterListApproved ? 'bg-white border-emerald-200' : 'bg-slate-50 border-slate-200 opacity-60'

 }`}>
 <div className="flex items-center gap-3">
 <div className="w-10 h-10 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center">
 {isVoterListApproved ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <Lock className="w-5 h-5" />}
 </div>
 <div>
 <strong className="text-xs font-black text-slate-900 block">Final voters list</strong>
 <span className="text-[11px] text-slate-500">
 {isVoterListApproved ? 'Approved • list locked' : 'Locked and downloadable after approval'}
 </span>
 </div>
 </div>

 <button
 type="button"
 disabled={!isVoterListApproved}
 onClick={() => showToast(' Voter List PDF Download ')}
 className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
 isVoterListApproved 
 ? 'bg-emerald-800 text-white hover:bg-emerald-900 shadow-md' 
 : 'bg-slate-200 text-slate-400 cursor-not-allowed'
 }`}
 >
  PDF ⇩
 </button>
 </div>
 </div>
 )}

 {/* STEP 2: PRESIDING OFFICER */}
 {currentStep === 'officer' && (
 <div className="space-y-5 ">
 <div className="border-b border-slate-100 pb-4">
 <span className="text-[10px] font-bold uppercase text-emerald-700">Step 2</span>
 <h3 className="text-lg font-black text-slate-900">Election officer</h3>
 <p className="text-xs text-slate-500">
 Letter on school letterhead asking the education office to appoint a neutral election officer
 </p>
 </div>

 <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
 {/* LETTERHEAD PREVIEW */}
 <div className="ewc-card md:col-span-7 p-6 space-y-3 font-serif">
 <div className="text-center border-b pb-2 border-slate-200">
 <h4 className="font-bold text-base text-slate-900">{institution?.nameBn || institution?.name || '-'}</h4>
 <p className="text-xs text-slate-500">Reg. No.: {institution?.registrationNo || '-'} • {institution?.address || '-'}</p>
 </div>

 <div className="text-xs space-y-2 text-slate-800 leading-relaxed pt-2">
 <p>Date: {officerLetterDate}</p>
 <p>Memorandum No.: {officerMemoNo}</p>
 <div className="pt-1">
 <strong>To,<br />{officerRecipient || 'The Education Officer'}</strong>
 </div>
 <p className="font-bold">
 Subject: Appointment of an election officer for the School Board election
 </p>
 <p>
 The term of the current School Board is ending. To hold a fair and neutral election in line with the regulations, we kindly request that you appoint an election officer.
 </p>
 <div className="pt-4 text-right">
 <p className="font-bold">Head of School and Member Secretary</p>
 <p>{institution?.nameBn || institution?.name || '-'}</p>
 </div>
 </div>
 </div>

 {/* LETTER INPUTS */}
 <div className="md:col-span-5 bg-slate-50 p-5 rounded-2xl border border-slate-200/80 space-y-3.5 self-start">
 <h4 className="text-xs font-bold uppercase text-slate-700">Letter details</h4>
 
 <div>
 <label className="block text-xs font-semibold text-slate-600 mb-1">Addressed to</label>
 <select
 value={officerRecipient}
 onChange={e => setOfficerRecipient(e.target.value)}
 className="ewc-input ewc-input-sm w-full"
 >
 <option value="Divisional / District Education Officer">Divisional / District Education Officer</option>
 <option value="Local Government Education Authority">Local Government Education Authority</option>
 <option value="Proprietor / Education Secretary">Proprietor / Education Secretary</option>
 </select>
 </div>

 <div>
 <label className="block text-xs font-semibold text-slate-600 mb-1">Reference No.</label>
 <input
 type="text"
 value={officerMemoNo}
 onChange={e => setOfficerMemoNo(e.target.value)}
 className="ewc-input ewc-input-sm w-full font-mono"
 />
 </div>

 <div>
 <label className="block text-xs font-semibold text-slate-600 mb-1">Letter date</label>
 <input
 type="date"
 value={officerLetterDate}
 onChange={e => setOfficerLetterDate(e.target.value)}
 className="ewc-input ewc-input-sm w-full"
 />
 </div>

 <button
 type="button"
 onClick={() => showToast('presiding Offices Application PDF Download ')}
 className="ewc-btn ewc-btn-primary ewc-btn-sm w-full"
 >
 Letter PDF ⇩
 </button>
 </div>
 </div>
 </div>
 )}

 {/* STEP 3: SCHEDULE */}
 {currentStep === 'schedule' && (
 <div className="space-y-5 ">
 <div className="border-b border-slate-100 pb-4">
 <span className="text-[10px] font-bold uppercase text-emerald-700"> 3</span>
 <h3 className="text-lg font-black text-slate-900">Election timetable</h3>
 <p className="text-xs text-slate-500">
 Set the dates; the timetable follows the order required by most regulators
 </p>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
 <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
 <label className="text-xs font-bold text-slate-700 block">Nomination forms issued from</label>
 <input
 type="datetime-local"
 value={scheduleData.nominationDistStart}
 onChange={e => setScheduleData({ ...scheduleData, nominationDistStart: e.target.value })}
 className="ewc-input ewc-input-sm w-full"
 />
 </div>

 <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
 <label className="text-xs font-bold text-slate-700 block">Last day to submit nominations</label>
 <input
 type="datetime-local"
 value={scheduleData.nominationSubEnd}
 onChange={e => setScheduleData({ ...scheduleData, nominationSubEnd: e.target.value })}
 className="ewc-input ewc-input-sm w-full"
 />
 </div>

 <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
 <label className="text-xs font-bold text-slate-700 block">Checking of nominations</label>
 <input
 type="datetime-local"
 value={scheduleData.scrutinyDate}
 onChange={e => setScheduleData({ ...scheduleData, scrutinyDate: e.target.value })}
 className="ewc-input ewc-input-sm w-full"
 />
 </div>

 <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
 <label className="text-xs font-bold text-slate-700 block">Last day to withdraw</label>
 <input
 type="datetime-local"
 value={scheduleData.withdrawalEnd}
 onChange={e => setScheduleData({ ...scheduleData, withdrawalEnd: e.target.value })}
 className="ewc-input ewc-input-sm w-full"
 />
 </div>

 <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
 <label className="text-xs font-bold text-slate-700 block">Final candidate list published</label>
 <input
 type="datetime-local"
 value={scheduleData.finalCandidateListDate}
 onChange={e => setScheduleData({ ...scheduleData, finalCandidateListDate: e.target.value })}
 className="ewc-input ewc-input-sm w-full"
 />
 </div>

 <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200 space-y-1">
 <label className="text-xs font-black text-emerald-900 block">Polling date & time</label>
 <input
 type="datetime-local"
 value={scheduleData.electionDate}
 onChange={e => setScheduleData({ ...scheduleData, electionDate: e.target.value })}
 className="ewc-input ewc-input-sm w-full"
 />
 </div>
 </div>

 <div className="flex items-center justify-between pt-2">
 <span className="text-xs text-slate-500 font-medium">
 ✓ Regulation which Date's  Rule interval Preserved 
 </span>

 <button
 type="button"
 onClick={() => showToast('Select Schedule Gazette Notification and PDF Prepared')}
 className="ewc-btn ewc-btn-primary ewc-btn-sm"
 >
 Create timetable PDF ⇩
 </button>
 </div>
 </div>
 )}

 {/* STEP 4: NOMINATIONS */}
 {currentStep === 'nomination' && (
 <div className="space-y-5 ">
 <div className="flex items-center justify-between border-b border-slate-100 pb-4">
 <div>
 <span className="text-[10px] font-bold uppercase text-emerald-700"> 4</span>
 <h3 className="text-lg font-black text-slate-900">Nomination register</h3>
 <p className="text-xs text-slate-500">
 Record every form issued and received
 </p>
 </div>

 <button
 type="button"
 onClick={() => showToast('New nomination recorded')}
 className="ewc-btn ewc-btn-primary ewc-btn-sm"
 >
 ＋ Document Distribution
 </button>
 </div>

 {/* MINI STATS */}
 <div className="grid grid-cols-4 gap-3">
 <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
 <strong className="text-lg font-black text-slate-900 block">24</strong>
 <span className="text-slate-500 text-[11px]">Issued</span>
 </div>
 <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
 <strong className="text-lg font-black text-slate-900 block">19</strong>
 <span className="text-slate-500 text-[11px]">Submitted</span>
 </div>
 <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs">
 <strong className="text-lg font-black text-emerald-800 block">16</strong>
 <span className="text-emerald-700 text-[11px]">Accepted</span>
 </div>
 <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs">
 <strong className="text-lg font-black text-amber-800 block">03</strong>
 <span className="text-amber-700 text-[11px]">To check</span>
 </div>
 </div>

 {/* CANDIDATES SMART LIST */}
 <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
 {nominationsList.map((nom) => (
 <div key={nom.id} className="p-3.5 bg-white flex items-center justify-between gap-3 text-xs">
 <div className="flex items-center gap-3">
 <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
 {nom.name.slice(0, 2)}
 </div>
 <div>
 <strong className="text-slate-900 block">{nom.name}</strong>
 <span className="text-slate-400 text-[11px]">{nom.category} •  {nom.formNo}</span>
 </div>
 </div>

 <div className="flex items-center gap-2">
 <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
 nom.status === 'submitted' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'

 }`}>
 {nom.status === 'submitted' ? 'Submitted' : 'Issued'}
 </span>
 <button
 type="button"
 onClick={() => showToast(` ${nom.formNo} PDF Prepared`)}
 className="ewc-btn ewc-btn-outline ewc-btn-sm"
 >
 PDF
 </button>
 </div>
 </div>
 ))}
 </div>

 <div className="flex justify-end gap-2 pt-1">
 <button
 type="button"
 onClick={() => showToast('Distribution Register PDF Prepared')}
 className="ewc-btn ewc-btn-outline ewc-btn-sm"
 >
 ⇩ Distribution Register
 </button>
 <button
 type="button"
 onClick={() => showToast('Submitted accept Register PDF Prepared')}
 className="ewc-btn ewc-btn-outline ewc-btn-sm"
 >
 ⇩ Submitted Register
 </button>
 </div>
 </div>
 )}

 {/* STEP 5: SCRUTINY */}
 {currentStep === 'scrutiny' && (
 <div className="space-y-5 ">
 <div className="border-b border-slate-100 pb-4">
 <span className="text-[10px] font-bold uppercase text-emerald-700"> 5</span>
 <h3 className="text-lg font-black text-slate-900">Checking nominations & candidate list</h3>
 <p className="text-xs text-slate-500">
 Check each candidate's eligibility and attachments against the rules
 </p>
 </div>

 {/* CRITERIA CHECKLIST */}
 <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-200/80 space-y-2">
 <span className="text-xs font-black text-emerald-900 uppercase tracking-wider block">
 Eligibility checklist
 </span>
 <div className="flex flex-wrap gap-2 text-xs">
 <span className="px-3 py-1 bg-white border border-emerald-200 rounded-full font-bold text-emerald-800">
 ✓ Voter List Valid included
 </span>
 <span className="px-3 py-1 bg-white border border-emerald-200 rounded-full font-bold text-emerald-800">
 ✓ specific Category match
 </span>
 <span className="px-3 py-1 bg-white border border-emerald-200 rounded-full font-bold text-emerald-800">
 ✓ Banner to standard and Attachment
 </span>
 <span className="px-3 py-1 bg-white border border-emerald-200 rounded-full font-bold text-emerald-800">
 ✓  Candidacy person(s)
 </span>
 <span className="px-3 py-1 bg-white border border-emerald-200 rounded-full font-bold text-emerald-800">
 ✓ loan defaulter No and's 
 </span>
 </div>
 </div>

 {/* CANDIDATE SCRUTINY LIST */}
 <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
 <div className="p-3.5 bg-white flex items-center justify-between text-xs">
 <div>
 <strong className="text-slate-900 block font-bold">s </strong>
 <span className="text-emerald-700 text-[11px]">5/5 checks passed</span>
 </div>
 <span className="px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full font-bold">
 Valid Candidate
 </span>
 </div>

 <div className="p-3.5 bg-white flex items-center justify-between text-xs">
 <div>
 <strong className="text-slate-900 block font-bold">Students</strong>
 <span className="text-emerald-700 text-[11px]">Student representative seat</span>
 </div>
 <span className="px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full font-bold">
 Valid Candidate
 </span>
 </div>
 </div>

 {/* MAKER CHECKER APPROVAL BAR */}
 <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between gap-3">
 <div>
 <strong className="text-xs font-black text-slate-900 block">Two-person approval</strong>
 <span className="text-[11px] text-slate-500">Checked by: teacher • Approved by: election officer</span>
 </div>

 <button
 type="button"
 onClick={() => {
 setIsScrutinySubmitted(true);
 showToast('Final candidate list approved');
 }}
 className="ewc-btn ewc-btn-primary ewc-btn-sm"
 >
 {isScrutinySubmitted ? '✓ Approved' : 'Send for approval →'}
 </button>
 </div>
 </div>
 )}

 {/* STEP 6: BALLOT GENERATOR */}
 {currentStep === 'ballot' && (
 <div className="space-y-5 ">
 <div className="flex items-center justify-between border-b border-slate-100 pb-4">
 <div>
 <span className="text-[10px] font-bold uppercase text-emerald-700"> 6</span>
 <h3 className="text-lg font-black text-slate-900">Symbols & ballot papers</h3>
 <p className="text-xs text-slate-500">
 Ballot papers are created for each voter group from the valid candidate list
 </p>
 </div>

 <button
 type="button"
 onClick={() => showToast('All Categorys Ballot Paper No ')}
 className="ewc-btn ewc-btn-primary ewc-btn-sm"
 >
 Create ballots
 </button>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
 <div className="ewc-card p-4 space-y-2">
 <span className="text-[10px] font-bold text-slate-400 uppercase">Parents seats</span>
 <strong className="text-sm font-black text-slate-900 block">8 candidates • 4 seats</strong>
 <span className="text-xs text-slate-500 block">Ballot No. 01–08</span>
 <button
 type="button"
 onClick={() => showToast('Guardian Ballot PDF Prepared')}
 className="ewc-btn ewc-btn-outline ewc-btn-sm w-full"
 >
 Preview / PDF
 </button>
 </div>

 <div className="ewc-card p-4 space-y-2">
 <span className="text-[10px] font-bold text-slate-400 uppercase">Teachers seats</span>
 <strong className="text-sm font-black text-slate-900 block">3 Candidate • 2 Position</strong>
 <span className="text-xs text-slate-500 block">Ballot No. 01–03</span>
 <button
 type="button"
 onClick={() => showToast('Teacher Ballot PDF Prepared')}
 className="ewc-btn ewc-btn-outline ewc-btn-sm w-full"
 >
 Preview / PDF
 </button>
 </div>

 <div className="ewc-card p-4 space-y-2">
 <span className="text-[10px] font-bold text-slate-400 uppercase">Student seat</span>
 <strong className="text-sm font-black text-slate-900 block">2 Candidate • 1 Position</strong>
 <span className="text-xs text-slate-500 block">Ballot No. 01–02</span>
 <button
 type="button"
 onClick={() => showToast('Ballot PDF prepared')}
 className="ewc-btn ewc-btn-outline ewc-btn-sm w-full"
 >
 Preview / PDF
 </button>
 </div>
 </div>
 </div>
 )}

 {/* STEP 7: RESULTS */}
 {currentStep === 'result' && (
 <div className="space-y-5 ">
 <div className="flex items-center justify-between border-b border-slate-100 pb-4">
 <div>
 <span className="text-[10px] font-bold uppercase text-emerald-700"> 7</span>
 <h3 className="text-lg font-black text-slate-900">Voting & results</h3>
 <p className="text-xs text-slate-500">
 Enter the votes for each candidate to produce the result by group
 </p>
 </div>

 <button
 type="button"
 onClick={() => showToast('Results Statement Sheet PDF Prepared')}
 className="ewc-btn ewc-btn-outline ewc-btn-sm"
 >
 Result sheet PDF
 </button>
 </div>

 {/* TURNOUT SUMMARY */}
 <div className="grid grid-cols-4 gap-3">
 <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
 <span className="text-slate-400 block font-medium">Registered voters</span>
 <strong className="text-lg font-black text-slate-900 font-mono">{String(studentGuardiansCount)}</strong>
 </div>
 <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
 <span className="text-slate-400 block font-medium">Votes cast</span>
 <strong className="text-lg font-black text-emerald-800 font-mono">{String(turnoutVotes)}</strong>
 </div>
 <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
 <span className="text-slate-400 block font-medium">Rejected</span>
 <strong className="text-lg font-black text-rose-700 font-mono">{String(invalidVotes)}</strong>
 </div>
 <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
 <span className="text-slate-400 block font-medium">Turnout</span>
 <strong className="text-lg font-black text-slate-900 font-mono">82.4%</strong>
 </div>
 </div>

 {/* CANDIDATES VOTE COUNT */}
 <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
 <div className="p-3.5 bg-white flex items-center justify-between text-xs">
 <div>
 <strong className="text-slate-900 block font-bold">s </strong>
 <span className="text-slate-400">Parents seats</span>
 </div>
 <div className="flex items-center gap-3">
 <div className="flex items-center gap-1">
 <span className="text-slate-500">Votes:</span>
 <input
 type="number"
 disabled={isResultLocked}
 value={candidateVotes['c_1']}
 onChange={e => setCandidateVotes({ ...candidateVotes, 'c_1': Number(e.target.value) })}
 className="ewc-input ewc-input-sm w-20 text-center font-mono"
 />
 </div>
 <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 font-bold rounded-lg">
 Elected
 </span>
 </div>
 </div>

 <div className="p-3.5 bg-white flex items-center justify-between text-xs">
 <div>
 <strong className="text-slate-900 block font-bold">Students</strong>
 <span className="text-slate-400">Student seat</span>
 </div>
 <div className="flex items-center gap-3">
 <div className="flex items-center gap-1">
 <span className="text-slate-500"> Vote:</span>
 <input
 type="number"
 disabled={isResultLocked}
 value={candidateVotes['c_2']}
 onChange={e => setCandidateVotes({ ...candidateVotes, 'c_2': Number(e.target.value) })}
 className="ewc-input ewc-input-sm w-20 text-center font-mono"
 />
 </div>
 <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 font-bold rounded-lg">
 Selected
 </span>
 </div>
 </div>
 </div>

 <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between gap-3">
 <div>
 <strong className="text-xs font-black text-slate-900 block">
 {isResultLocked ? 'Result locked' : 'Result not locked yet'}
 </strong>
 <span className="text-[11px] text-slate-500">
 {isResultLocked ? 'Result sealed by the election officer' : 'After locking, any change needs an audited approval'}
 </span>
 </div>

 <button
 type="button"
 onClick={() => {
 setIsResultLocked(true);
 showToast('Result sealed and locked');
 }}
 className="ewc-btn ewc-btn-primary ewc-btn-sm"
 >
 {isResultLocked ? '✓ Result locked' : 'Lock result'}
 </button>
 </div>
 </div>
 )}

 {/* STEP 8: CHAIRMAN ELECTION */}
 {currentStep === 'chairman' && (
 <div className="space-y-5 ">
 <div className="border-b border-slate-100 pb-4">
 <span className="text-[10px] font-bold uppercase text-emerald-700"> 8</span>
 <h3 className="text-lg font-black text-slate-900">Electing the chair</h3>
 <p className="text-xs text-slate-500">
 Special meeting of the elected members, presided over by the election officer
 </p>
 </div>

 <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
 <div>
 <label className="text-slate-600 block mb-1 font-semibold">Meeting date</label>
 <input
 type="date"
 value={chairmanMeetingDate}
 onChange={e => setChairmanMeetingDate(e.target.value)}
 className="ewc-input ewc-input-sm w-full"
 />
 </div>
 <div>
 <label className="text-slate-600 block mb-1 font-semibold"></label>
 <input
 type="time"
 defaultValue="11:00"
 className="ewc-input ewc-input-sm w-full"
 />
 </div>
 <div>
 <label className="text-slate-600 block mb-1 font-semibold">Venue</label>
 <input
 type="text"
 defaultValue="School meeting room"
 className="ewc-input ewc-input-sm w-full"
 />
 </div>
 <div>
 <label className="text-slate-600 block mb-1 font-semibold">Members present</label>
 <input
 type="number"
 defaultValue={11}
 className="ewc-input ewc-input-sm w-full"
 />
 </div>
 </div>

 {/* CANDIDATE VOTE COMPARISON */}
 <div className="space-y-2">
 <span className="text-xs font-bold text-slate-700 block">Candidates for chair & votes</span>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 {chairmanCandidateVotes.map((cand, idx) => (
 <div key={idx} className="ewc-card p-4 flex items-center justify-between">
 <div>
 <strong className="text-xs font-black text-slate-900 block">{cand.name}</strong>
 <span className="text-[11px] text-slate-400">Candidate for chair</span>
 </div>
 <div className="flex items-center gap-2">
 <span className="text-xs font-bold text-slate-500">Vote:</span>
 <span className="text-base font-black text-emerald-800 font-mono px-2 py-0.5 bg-emerald-50 rounded-lg">
 {String(cand.votes)}
 </span>
 </div>
 </div>
 ))}
 </div>
 </div>

 <div className="flex justify-end gap-2 pt-2">
 <button
 type="button"
 onClick={() => showToast('Chairman Select Meeting Notice PDF Prepared')}
 className="ewc-btn ewc-btn-outline ewc-btn-sm"
 >
 Meeting notice PDF
 </button>
 <button
 type="button"
 onClick={() => {
 setIsChairmanResolutionCreated(true);
 showToast('Resolution electing the chair saved');
 }}
 className="ewc-btn ewc-btn-primary ewc-btn-sm"
 >
 {isChairmanResolutionCreated ? '✓ Resolution created' : 'Create resolution'}
 </button>
 </div>
 </div>
 )}

 {/* STEP 9: BOARD SUBMISSION */}
 {currentStep === 'submission' && (
 <div className="space-y-5 ">
 <div className="flex items-center justify-between border-b border-slate-100 pb-4">
 <div>
 <span className="text-[10px] font-bold uppercase text-emerald-700"> 9</span>
 <h3 className="text-lg font-black text-slate-900">Board file check</h3>
 <p className="text-xs text-slate-500">
 Documents to send to the approving authority
 </p>
 </div>

 <button
 type="button"
 onClick={() => showToast('Board submission complete file Prepared')}
 className="ewc-btn ewc-btn-outline ewc-btn-sm"
 >
 Full file PDF ⇩
 </button>
 </div>

 <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100">
 <div className="p-3.5 flex items-center justify-between text-xs">
 <div className="flex items-center gap-2.5">
 <CheckCircle2 className="w-4 h-4 text-emerald-600" />
 <div>
 <strong className="text-slate-900 block font-bold">Final voters list</strong>
 <span className="text-slate-400 text-[11px]">System generated • verified</span>
 </div>
 </div>
 <span className="text-emerald-700 font-bold">Prepared</span>
 </div>

 <div className="p-3.5 flex items-center justify-between text-xs">
 <div className="flex items-center gap-2.5">
 <CheckCircle2 className="w-4 h-4 text-emerald-600" />
 <div>
 <strong className="text-slate-900 block font-bold">Timetable and result sheet</strong>
 <span className="text-slate-400 text-[11px]">Signed by presiding officer</span>
 </div>
 </div>
 <span className="text-emerald-700 font-bold">Prepared</span>
 </div>

 <div className="p-3.5 flex items-center justify-between text-xs">
 <div className="flex items-center gap-2.5">
 <CheckCircle2 className="w-4 h-4 text-emerald-600" />
 <div>
 <strong className="text-slate-900 block font-bold">Resolution electing the chair</strong>
 <span className="text-slate-400 text-[11px]">Approved & signed copy</span>
 </div>
 </div>
 <span className="text-emerald-700 font-bold">Prepared</span>
 </div>

 <div className="p-3.5 flex items-center justify-between text-xs">
 <div className="flex items-center gap-2.5">
 {submissionChecklist.presidingOfficerCertUploaded ? (
 <CheckCircle2 className="w-4 h-4 text-emerald-600" />
 ) : (
 <AlertCircle className="w-4 h-4 text-amber-600" />
 )}
 <div>
 <strong className="text-slate-900 block font-bold">Election officer's certificate</strong>
 <span className="text-slate-400 text-[11px]">
 {submissionChecklist.presidingOfficerCertUploaded ? 'Signed certificate uploaded' : 'Upload the signed certificate'}
 </span>
 </div>
 </div>
 <button
 type="button"
 onClick={() => {
 setSubmissionChecklist({ ...submissionChecklist, presidingOfficerCertUploaded: true });
 showToast("Election officer's certificate uploaded");
 }}
 className="ewc-btn ewc-btn-secondary ewc-btn-sm"
 >
 {submissionChecklist.presidingOfficerCertUploaded ? '✓ Uploaded' : 'Upload'}
 </button>
 </div>
 </div>

 <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between gap-3">
 <div>
 <strong className="text-xs font-black text-slate-900 block">4 / 4 documents ready</strong>
 <span className="text-[11px] text-slate-500">File ready for the approving authority</span>
 </div>

 <button
 type="button"
 disabled={!submissionChecklist.presidingOfficerCertUploaded}
 onClick={() => showToast('File submitted to the education authority successfully ')}
 className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all ${
 submissionChecklist.presidingOfficerCertUploaded
 ? 'bg-emerald-800 hover:bg-emerald-900 text-white shadow-md'
 : 'bg-slate-200 text-slate-400 cursor-not-allowed'
 }`}
 >
 Submit for approval →
 </button>
 </div>
 </div>
 )}

 {/* STEP 10: BOARD APPROVAL */}
 {currentStep === 'approval' && (
 <div className="space-y-5 ">
 <div className="border-b border-slate-100 pb-4">
 <span className="text-[10px] font-bold uppercase text-emerald-700"> 10</span>
 <h3 className="text-lg font-black text-slate-900">Approval of the Board</h3>
 <p className="text-xs text-slate-500">
 Record the approval date and reference from the supervising authority
 </p>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
 <div>
 <label className="text-slate-600 block mb-1 font-semibold">Date submitted</label>
 <input
 type="date"
 value={boardSubmissionDate}
 onChange={e => setBoardSubmissionDate(e.target.value)}
 className="ewc-input w-full"
 />
 </div>
 <div>
 <label className="text-slate-600 block mb-1 font-semibold">Tracking / reference no.</label>
 <input
 type="text"
 value={boardTrackingNo}
 onChange={e => setBoardTrackingNo(e.target.value)}
 className="ewc-input w-full font-mono"
 />
 </div>
 <div>
 <label className="text-slate-600 block mb-1 font-semibold">Approval date</label>
 <input
 type="date"
 value={boardApprovalDate}
 onChange={e => setBoardApprovalDate(e.target.value)}
 className="ewc-input w-full"
 />
 </div>
 <div>
 <label className="text-slate-600 block mb-1 font-semibold">Approval reference no.</label>
 <input
 type="text"
 value={boardApprovalMemoNo}
 onChange={e => setBoardApprovalMemoNo(e.target.value)}
 className="ewc-input w-full font-mono"
 />
 </div>
 </div>

 {/* UPLOAD BOX */}
 <div className="p-6 border-2 border-dashed border-slate-200 rounded-2xl text-center space-y-2 bg-slate-50/50">
 <Upload className="w-8 h-8 text-emerald-600 mx-auto" />
 <strong className="text-xs font-black text-slate-800 block">Upload the approval letter</strong>
 <p className="text-[11px] text-slate-400">PDF / JPG / PNG • stamped and signed copy</p>
 <button
 type="button"
 onClick={() => {
 setBoardAttachmentName('Board_Approval_Letter.pdf');
 showToast('Approval letter uploaded');
 }}
 className="ewc-btn ewc-btn-outline ewc-btn-sm"
 >
 {boardAttachmentName ? `✓ ${boardAttachmentName}` : 'Choose file'}
 </button>
 </div>

 <div className="flex items-center justify-between pt-1">
 <span className="text-xs text-slate-500 font-medium">
 The Board stays “Pending activation” until its first meeting
 </span>
 <button
 type="button"
 onClick={() => showToast('Board Approvals Information Preserved ')}
 className="ewc-btn ewc-btn-primary ewc-btn-sm"
 >
 Save approval
 </button>
 </div>
 </div>
 )}

 {/* STEP 11: FIRST MEETING & ACTIVATION */}
 {currentStep === 'firstMeeting' && (
 <div className="space-y-5 ">
 <div className="border-b border-slate-100 pb-4">
 <span className="text-[10px] font-bold uppercase text-emerald-700"> 11</span>
 <h3 className="text-lg font-black text-slate-900">First meeting & activation</h3>
 <p className="text-xs text-slate-500">
 The Board's term starts formally from its first meeting
 </p>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
 <div>
 <label className="text-slate-600 block mb-1 font-semibold">First meeting date</label>
 <input
 type="date"
 value={firstMeetingDate}
 onChange={e => setFirstMeetingDate(e.target.value)}
 className="ewc-input w-full"
 />
 </div>
 <div>
 <label className="text-slate-600 block mb-1 font-semibold">Meeting time</label>
 <input
 type="time"
 value={firstMeetingTime}
 onChange={e => setFirstMeetingTime(e.target.value)}
 className="ewc-input w-full"
 />
 </div>
 <div>
 <label className="text-slate-600 block mb-1 font-semibold">Members present (quorum)</label>
 <input
 type="number"
 value={firstMeetingAttendees}
 onChange={e => setFirstMeetingAttendees(Number(e.target.value))}
 className="ewc-input w-full"
 />
 </div>
 <div>
 <label className="text-slate-600 block mb-1 font-semibold">Co-opted member</label>
 <input
 type="text"
 value={coOptedMemberName}
 onChange={e => setCoOptedMemberName(e.target.value)}
 className="ewc-input w-full"
 />
 </div>
 </div>

 {/* ACTIVATION ACTION BOX */}
 <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
 <div className="flex items-start gap-3">
 <div className="w-10 h-10 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shrink-0 mt-0.5">
 <CheckCircle2 className="w-6 h-6" />
 </div>
 <div className="space-y-0.5">
 <strong className="text-sm font-black text-emerald-950 block">
  : New Committee processing and 
 </strong>
 <p className="text-xs text-emerald-800 leading-relaxed">
 Activating makes this the current Board and moves the previous Board to the archive.
 </p>
 </div>
 </div>

 <button
 type="button"
 onClick={handleActivateNewCommittee}
 className="px-6 py-3 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-black rounded-xl shadow-lg shadow-emerald-900/30 transition-all cursor-pointer shrink-0 self-start sm:self-center flex items-center gap-2"
 >
 <Star className="w-4 h-4" />
 <span>Activate Board</span>
 </button>
 </div>
 </div>
 )}
 </main>
 </div>
 </div>
 )}
 </div>
 );
};
