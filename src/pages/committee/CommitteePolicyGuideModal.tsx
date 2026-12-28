import React from 'react';
import { 
 X, BookOpen, Scale, AlertCircle, CheckCircle2, Clock, 
 FileText, ShieldCheck, ChevronRight, ExternalLink 
} from 'lucide-react';

export interface PolicyGuideTopic {
 id: string;
 title: string;

 category: string;

 regulatoryRef: string;

 summary: string;

 keyPoints: string[];
 deadlines?: string;
 requiredDocs?: string[];
 penaltiesOrRisks?: string;
}

const REF =
  'Cameroon: Decree 2001/041 (School Board / Conseil d\'établissement) · Nigeria: UBEC SBMC guidelines · Ghana: Education Act 2008 (Act 778), GES SMC/PTA guidelines · Kenya: Basic Education Act 2013 (Board of Management)';

const topic = (t: PolicyGuideTopic): PolicyGuideTopic => t;

export const COMMITTEE_POLICY_TOPICS: Record<string, PolicyGuideTopic> = {
  overview: topic({
    id: 'overview',
    title: 'School Board: purpose and legal basis',
    category: 'Governance',
    regulatoryRef: REF,
    summary:
      'Every school is overseen by a governing body — a School Board, School-Based Management Committee, School Management Committee or Board of Management, depending on the country. It approves the budget, monitors spending and supports the head of school. Check the current rules of your ministry or proprietor; this guide gives common good practice.',
    keyPoints: [
      'Membership normally includes the head of school (as secretary), parent representatives, teacher representatives, community or proprietor representatives and, in secondary schools, a student representative.',
      'The term of office is set by the regulator — commonly two to three years.',
      'Decisions are valid only when a quorum is present; record attendance at every meeting.',
      'Members who miss several meetings in a row without apology may be replaced under the Board rules.',
    ],
    deadlines: 'Hold the first meeting soon after the Board is constituted, and start renewing it before the term ends.',
    requiredDocs: ['Letter or decision constituting the Board', 'Signed attendance and minutes of the first meeting', 'Resolution naming bank signatories'],
    penaltiesOrRisks: 'Spending or decisions not approved by a properly constituted Board can be challenged at inspection or audit.',
  }),
  meetings: topic({
    id: 'meetings',
    title: 'Meetings, notices and minutes',
    category: 'Meetings',
    regulatoryRef: REF,
    summary: 'Call meetings with written notice and an agenda, and keep signed minutes of every decision.',
    keyPoints: [
      'Send written notice with the agenda about a week before an ordinary meeting.',
      'Emergency meetings may be called at shorter notice; record the reason.',
      'Confirm the previous minutes as the first item of each meeting.',
      'Record every resolution with the names of members present.',
    ],
    deadlines: 'Meet at least once a term; many regulators expect three or more meetings a year.',
    requiredDocs: ['Notice register signed by members', 'Signed minutes and resolutions', 'Quotations and vouchers for approved spending'],
  }),
  formation_general: topic({
    id: 'formation_general',
    title: 'Forming or renewing the Board',
    category: 'Formation',
    regulatoryRef: REF,
    summary: 'Seats on the Board are filled by election (parents, teachers, students) or by appointment (proprietor, community, local authority) as the rules require.',
    keyPoints: [
      'List every seat, who fills it and whether it is elected or appointed.',
      'Agree the timetable for elections and appointments.',
      'Make sure women and parents are fairly represented.',
      'Submit the final list to the supervising authority where required.',
    ],
  }),
  voters: topic({
    id: 'voters',
    title: 'Voters list',
    category: 'Elections',
    regulatoryRef: REF,
    summary: 'Prepare separate voters lists for each group that elects representatives (parents/guardians, teachers, students).',
    keyPoints: [
      'One vote per family for the parents seat, unless the rules say otherwise.',
      'Publish the draft list and allow a few days for corrections.',
      'Freeze the final list before nominations close.',
    ],
    requiredDocs: ['Draft voters list', 'Corrections register', 'Final signed voters list'],
  }),
  officer: topic({
    id: 'officer',
    title: 'Election officer',
    category: 'Elections',
    regulatoryRef: REF,
    summary: 'Appoint a neutral returning officer and assistants who are not candidates.',
    keyPoints: [
      'The officer runs nominations, voting and counting.',
      'The officer must not stand as a candidate or campaign.',
      'Record the appointment in writing.',
    ],
  }),
  schedule: topic({
    id: 'schedule',
    title: 'Election timetable',
    category: 'Elections',
    regulatoryRef: REF,
    summary: 'Publish dates for nominations, withdrawals, the final candidate list, polling and results.',
    keyPoints: [
      'Give parents enough time to learn about the election and stand.',
      'Display the timetable on the notice board and send it to parents.',
    ],
  }),
  nomination: topic({
    id: 'nomination',
    title: 'Nominations',
    category: 'Elections',
    regulatoryRef: REF,
    summary: 'Candidates submit a nomination form with a proposer and seconder from the same voter group.',
    keyPoints: [
      'Issue and receive forms only within the published dates.',
      'Give each candidate a receipt for the form.',
    ],
    requiredDocs: ['Nomination forms', 'Receipt register'],
  }),
  scrutiny: topic({
    id: 'scrutiny',
    title: 'Checking nominations',
    category: 'Elections',
    regulatoryRef: REF,
    summary: 'The election officer checks each nomination against the voters list and the eligibility rules.',
    keyPoints: [
      'Record the reason for any rejected nomination.',
      'Publish the list of valid candidates.',
      'If only one valid candidate stands for a seat, declare them elected unopposed.',
    ],
  }),
  ballot: topic({
    id: 'ballot',
    title: 'Voting',
    category: 'Elections',
    regulatoryRef: REF,
    summary: 'Hold a secret ballot (or a show of hands where the rules allow) supervised by the election officer.',
    keyPoints: [
      'Check each voter against the list before issuing a ballot.',
      'Candidates may appoint agents to observe voting and counting.',
    ],
  }),
  result: topic({
    id: 'result',
    title: 'Counting and results',
    category: 'Elections',
    regulatoryRef: REF,
    summary: 'Count openly, record the votes for each candidate and announce the winners.',
    keyPoints: [
      'Sign the result sheet with the agents present.',
      'Handle ties as the rules require (for example a re-run or drawing lots).',
    ],
    requiredDocs: ['Signed result sheet'],
  }),
  chairman: topic({
    id: 'chairman',
    title: 'Electing the chair',
    category: 'Formation',
    regulatoryRef: REF,
    summary: 'At its first meeting the Board elects or confirms its chair (and vice-chair) as the rules require.',
    keyPoints: [
      'The head of school usually serves as secretary and cannot be chair.',
      'Record the vote in the minutes.',
    ],
  }),
  submission: topic({
    id: 'submission',
    title: 'Submitting the Board list',
    category: 'Approval',
    regulatoryRef: REF,
    summary: 'Send the list of members to the supervising authority (ministry office, proprietor or county) where approval is required.',
    keyPoints: [
      'Attach the election result sheets and appointment letters.',
      'Keep a copy of the submission and any reference number.',
    ],
  }),
  approval: topic({
    id: 'approval',
    title: 'Approval and handover',
    category: 'Approval',
    regulatoryRef: REF,
    summary: 'Once approved, the outgoing Board hands over records, bank mandates and assets to the new Board.',
    keyPoints: [
      'Update bank signatories by resolution.',
      'Hand over minutes, accounts and asset registers with a signed list.',
    ],
  }),
  archive: topic({
    id: 'archive',
    title: 'Keeping records',
    category: 'Records',
    regulatoryRef: REF,
    summary: 'Keep Board records safely so inspectors and future Boards can rely on them.',
    keyPoints: [
      'Keep minutes, resolutions, election papers and accounts for the period your regulator requires.',
      'Store a digital copy as well as the signed paper originals.',
    ],
  }),
};



interface CommitteePolicyGuideModalProps {
 isOpen: boolean;
 onClose: () => void;
 topicKey?: string;
}

export const CommitteePolicyGuideModal: React.FC<CommitteePolicyGuideModalProps> = ({
 isOpen,
 onClose,
 topicKey = 'overview'

}) => {
 const [selectedKey, setSelectedKey] = React.useState<string>(topicKey);

 React.useEffect(() => {
 if (topicKey && COMMITTEE_POLICY_TOPICS[topicKey]) {
 setSelectedKey(topicKey);
 }
 }, [topicKey, isOpen]);

 if (!isOpen) return null;

 const currentTopic = COMMITTEE_POLICY_TOPICS[selectedKey] || COMMITTEE_POLICY_TOPICS.overview;

 return (
 <div 
 className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
 onClick={onClose}
 >
 <div 
 className="ewc-modal w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
 onClick={e => e.stopPropagation()}
 >
 {/* MODAL HEADER */}
 <div className="px-6 py-5 bg-emerald-900 text-white flex items-center justify-between shrink-0">
 <div className="flex items-center gap-3">
 <div className="w-10 h-10 rounded-2xl bg-emerald-700/60 border border-emerald-500/40 flex items-center justify-center text-emerald-200 shadow-inner">
 <Scale className="w-5 h-5 text-emerald-300" />
 </div>
 <div>
 <div className="flex items-center gap-2">
 <span className="text-[10px] font-bold tracking-widest text-emerald-300 uppercase">
 Governance guide
 </span>
 <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-800 text-emerald-200 font-mono">
 School Board & PTA
 </span>
 </div>
 <h2 className="text-lg sm:text-xl font-black tracking-tight text-white mt-0.5">
 Forming and running the School Board
 </h2>
 </div>
 </div>

 <button
 type="button"
 onClick={onClose}
 className="w-9 h-9 rounded-xl bg-emerald-800/80 hover:bg-emerald-700 text-emerald-100 flex items-center justify-center transition-all cursor-pointer"
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 {/* MODAL BODY (TWO COLUMN: TOPIC SELECTOR & DETAILS) */}
 <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-100">
 
 {/* SIDEBAR NAVIGATION TOPICS */}
 <div className="md:col-span-4 bg-slate-50/70 p-3 space-y-1.5 overflow-y-auto max-h-60 md:max-h-full">
 <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 block py-1">
 Topics
 </span>

 {Object.values(COMMITTEE_POLICY_TOPICS).map((topic) => {
 const isActive = selectedKey === topic.id;
 return (
 <button
 key={topic.id}
 type="button"
 onClick={() => setSelectedKey(topic.id)}
 className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-between gap-2 ${
 isActive
 ? 'bg-emerald-800 text-white shadow-md shadow-emerald-900/20'
 : 'text-slate-600 hover:bg-white hover:text-slate-900'
 }`}
 >
 <div className="truncate">
 <span className={`block text-[10px] uppercase font-mono ${isActive ? 'text-emerald-200' : 'text-slate-400'}`}>
 {topic.category}
 </span>
 <span className="truncate block mt-0.5">{topic.title}</span>
 </div>
 <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-emerald-300' : 'text-slate-300'}`} />
 </button>
 );
 })}
 </div>

 {/* TOPIC DETAILS */}
 <div className="md:col-span-8 p-5 sm:p-6 space-y-5 overflow-y-auto">
 <div>
 <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-700">{currentTopic.category}</span>
 <h3 className="text-lg font-black text-slate-900 mt-1">{currentTopic.title}</h3>
 <p className="flex items-start gap-2 text-xs text-slate-500 mt-2">
 <BookOpen className="w-4 h-4 shrink-0 text-emerald-600" />
 <span>{currentTopic.regulatoryRef}</span>
 </p>
 </div>
 <p className="text-sm text-slate-700 leading-relaxed">{currentTopic.summary}</p>
 <ul className="space-y-2">
 {currentTopic.keyPoints.map((pt, i) => (
 <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
 <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
 <span>{pt}</span>
 </li>
 ))}
 </ul>
 {currentTopic.deadlines && (
 <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
 <Clock className="w-4 h-4 shrink-0" />
 <span>{currentTopic.deadlines}</span>
 </div>
 )}
 {currentTopic.requiredDocs && currentTopic.requiredDocs.length > 0 && (
 <div>
 <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
 <FileText className="w-4 h-4" /> Required documents
 </h4>
 <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700">
 {currentTopic.requiredDocs.map((d, i) => <li key={i}>{d}</li>)}
 </ul>
 </div>
 )}
 {currentTopic.penaltiesOrRisks && (
 <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900">
 <AlertCircle className="w-4 h-4 shrink-0" />
 <span>{currentTopic.penaltiesOrRisks}</span>
 </div>
 )}
 <div className="flex justify-end pt-2">
 <button
 type="button"
 onClick={onClose}
 className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
 >
 Close
 </button>
 </div>
 </div>
 </div>
 </div>
 </div>
 );
};
