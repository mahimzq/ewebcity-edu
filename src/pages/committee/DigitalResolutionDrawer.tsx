import React, { useState } from 'react';
import { 
  X, Check, Plus, Trash2, Printer, 
  CheckCircle2, Clock, AlertTriangle, Users, 
  FileText, Calendar, Edit3, ShieldCheck,
  Download, Loader2
} from 'lucide-react';
import { CommitteeMeeting, Institution } from '../../types';
import { toast } from '../../utils/toast';
import { CommitteeLetterhead } from '../../components/committee/CommitteeLetterhead';
import { exportCommitteeDocumentPdf } from '../../utils/committeePdfExporter';

interface MemberAttendeeItem {
  id: string;
  name: string;
  nameBn?: string;
  role: string;
  roleTitleBn: string;
  designation?: string;
}

interface DigitalResolutionDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  meeting: CommitteeMeeting | null;
  committeeName: string;
  institution?: Institution | null;
  membersList?: MemberAttendeeItem[];
  onSaveMeeting: (updatedMeeting: CommitteeMeeting) => void;
}

export const DigitalResolutionDrawer: React.FC<DigitalResolutionDrawerProps> = ({
  isOpen,
  onClose,
  meeting,
  committeeName,
  institution,
  membersList = [],
  onSaveMeeting
}) => {
  const [activeTab, setActiveTab] = useState<'resolution' | 'attendance' | 'print_preview'>('resolution');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Form states
  const [title, setTitle] = useState(meeting?.title || '');
  const [meetingNo, setMeetingNo] = useState(meeting?.meetingNo || '');
  const [date, setDate] = useState(meeting?.date || '');
  const [time, setTime] = useState(meeting?.time || '');
  const [place, setPlace] = useState(meeting?.place || 'School meeting room');
  const [presidedBy, setPresidedBy] = useState(meeting?.presidedBy || '');
  const [recordedBy, setRecordedBy] = useState(meeting?.recordedBy || '');
  const [resolutionNo, setResolutionNo] = useState(meeting?.resolutionNo || '');
  const [resolutionText, setResolutionText] = useState(meeting?.resolutionText || '');

  // Agenda list
  const [agendaList, setAgendaList] = useState<string[]>(meeting?.agenda || [
    'Confirmation of the minutes of the previous meeting',
    'Review of school activities and progress',
    ' No and Next Position'
  ]);
  const [newAgendaInput, setNewAgendaInput] = useState('');

  // Decisions list
  const [decisions, setDecisions] = useState(meeting?.decisionsList || []);
  const [newDecisionTitle, setNewDecisionTitle] = useState('');
  const [newDecisionDesc, setNewDecisionDesc] = useState('');
  const [newDecisionAssigned, setNewDecisionAssigned] = useState('');
  const [newDecisionDeadline, setNewDecisionDeadline] = useState('');

  // Attendance tracker (Member IDs present)
  const [attendeeIds, setAttendeeIds] = useState<string[]>(
    meeting?.attendeeMemberIds || membersList.map(m => m.id)
  );

  if (!isOpen || !meeting) return null;

  const handleAddAgenda = () => {
    if (!newAgendaInput.trim()) return;
    setAgendaList(prev => [...prev, newAgendaInput.trim()]);
    setNewAgendaInput('');
  };

  const handleRemoveAgenda = (idx: number) => {
    setAgendaList(prev => prev.filter((_, i) => i !== idx));
  };

  const handleAddDecision = () => {
    if (!newDecisionTitle.trim()) {
      toast.error('Enter a title for the decision');
      return;
    }

    const newDec = {
      id: `dec_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      decisionNo: String(decisions.length + 1),
      title: newDecisionTitle.trim(),
      description: newDecisionDesc.trim(),
      assignedTo: newDecisionAssigned.trim() || 'Head of School',

      deadline: newDecisionDeadline || date,
      progressPercent: 0,
      status: 'in_progress' as const
    };

    setDecisions(prev => [...prev, newDec]);
    setNewDecisionTitle('');
    setNewDecisionDesc('');
    setNewDecisionAssigned('');
    setNewDecisionDeadline('');
    toast.success('New Decision Attached ');
  };

  const handleRemoveDecision = (decId: string) => {
    setDecisions(prev => prev.filter(d => d.id !== decId));
  };

  const handleToggleAttendance = (memberId: string) => {
    setAttendeeIds(prev => 
      prev.includes(memberId) 
        ? prev.filter(id => id !== memberId) 
        : [...prev, memberId]
    );
  };

  const handleSave = () => {
    const updated: CommitteeMeeting = {
      ...meeting,
      title,
      meetingNo,
      date,
      time,
      place,
      presidedBy,
      recordedBy,
      resolutionNo,
      resolutionText,
      agenda: agendaList,
      decisionsList: decisions,
      attendeesCount: attendeeIds.length,
      attendeeMemberIds: attendeeIds,
      status: 'completed'

    };

    onSaveMeeting(updated);
    toast.success('Digital Resolution successfully Preserved ');
    onClose();
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    try {
      setIsExportingPdf(true);
      await exportCommitteeDocumentPdf({
        elementId: 'printable-resolution-register',

        fileName: `resolution-${meetingNo || 'minutes'}.pdf`,
        title: `${institution?.nameBn || institution?.name || 'School'} - ${committeeName} Resolution and Minutes`
      });
      toast.success('Resolution PDF downloaded successfully ');
    } catch (err) {
      console.error('Failed to export resolution PDF:', err);
      toast.error('PDF download failed. Please try again.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="ewc-modal-overlay fixed inset-0 z-50 overflow-hidden flex justify-end transition-opacity">
      <div className="w-full max-w-4xl bg-white h-full shadow-2xl flex flex-col">
        
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-4 print:hidden">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Digital Resolution </span>
              <span className="text-slate-300">•</span>
              <span className="text-xs font-bold text-emerald-800">{committeeName}</span>
            </div>
            <h2 className="text-lg font-black text-slate-900 mt-0.5">
              {meeting.meetingNo} Minutes and Decision 
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="ewc-card flex items-center gap-1 p-1 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab('resolution')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  activeTab === 'resolution' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'

                }`}
              >
                Resolution 
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('attendance')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  activeTab === 'attendance' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'

                }`}
              >
                Attendance ({String(attendeeIds.length)})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('print_preview')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1 ${
                  activeTab === 'print_preview' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'

                }`}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Preview</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Drawer Body Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* TAB 1: RESOLUTION MINUTES & DECISIONS */}
          {activeTab === 'resolution' && (
            <div className="space-y-6">
              
              {/* Meta Grid */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">Meeting number</label>
                  <input
                    type="text"
                    value={meetingNo}
                    onChange={e => setMeetingNo(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={e => setDate(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">Venue</label>
                  <input
                    type="text"
                    value={place}
                    onChange={e => setPlace(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">Chairman / Convener</label>
                  <input
                    type="text"
                    value={presidedBy}
                    onChange={e => setPresidedBy(e.target.value)}
                    placeholder="Name of the presiding officer"
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">Member-Secretary</label>
                  <input
                    type="text"
                    value={recordedBy}
                    onChange={e => setRecordedBy(e.target.value)}
                    placeholder="Member name"
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">Resolution / memorandum no.</label>
                  <input
                    type="text"
                    value={resolutionNo}
                    onChange={e => setResolutionNo(e.target.value)}
                    placeholder="Resolution No."
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>

              {/* Agenda Items Builder */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                    agenda (Agenda Items)
                  </h3>
                  <span className="text-[11px] text-slate-500 font-medium">
                    {String(agendaList.length)} 
                  </span>
                </div>

                <div className="space-y-1.5">
                  {agendaList.map((ag, i) => (
                    <div key={i} className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                      <span className="font-medium text-slate-800">
                        {String(i + 1)}. {ag}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveAgenda(i)}
                        className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="New agenda ..."
                    value={newAgendaInput}
                    onChange={e => setNewAgendaInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleAddAgenda())}
                    className="ewc-input ewc-input-sm flex-1"
                  />
                  <button
                    type="button"
                    onClick={handleAddAgenda}
                    className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Discussions & Meeting Minutes Body */}
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-900 block">
                  No and Details Minutes (Meeting Minutes)
                </label>
                <textarea
                  rows={5}
                  value={resolutionText}
                  onChange={e => setResolutionText(e.target.value)}
                  placeholder="Members present, discussion and decisions in detail..."
                  className="ewc-input ewc-input-sm w-full"
                />
              </div>

              {/* Decisions Taken Register */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                    Meeting Accepted Decisions (Decisions Taken)
                  </h3>
                  <span className="text-[11px] text-slate-500 font-medium">
                    {String(decisions.length)} Decision
                  </span>
                </div>

                {decisions.length > 0 && (
                  <div className="space-y-2">
                    {decisions.map(dec => (
                      <div
                        key={dec.id}
                        className="ewc-card p-3.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                            <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-[10px] font-black">
                              {dec.decisionNo}
                            </span>
                            <span>{dec.title}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveDecision(dec.id)}
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {dec.description && (
                          <p className="text-[11px] text-slate-600 leading-relaxed pl-6">
                            {dec.description}
                          </p>
                        )}
                        <div className="flex items-center gap-4 text-[11px] text-slate-500 pl-6 pt-1">
                          <span>oror: <strong className="text-slate-700">{dec.assignedTo}</strong></span>
                          <span>•</span>
                          <span>Time: <strong className="text-slate-700">{dec.deadline}</strong></span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add Decision Form */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <span className="text-xs font-bold text-slate-800 block">Add a decision:</span>
                  <input
                    type="text"
                    placeholder="Decision title (e.g. Approve new science equipment)"
                    value={newDecisionTitle}
                    onChange={e => setNewDecisionTitle(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                  <input
                    type="text"
                    placeholder="Describe the decision or approval in detail..."
                    value={newDecisionDesc}
                    onChange={e => setNewDecisionDesc(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="oror Responsibility person/Teacher"
                      value={newDecisionAssigned}
                      onChange={e => setNewDecisionAssigned(e.target.value)}
                      className="ewc-input ewc-input-sm ewc-input-auto"
                    />
                    <input
                      type="date"
                      value={newDecisionDeadline}
                      onChange={e => setNewDecisionDeadline(e.target.value)}
                      className="ewc-input ewc-input-sm ewc-input-auto"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddDecision}
                    className="ewc-btn ewc-btn-primary ewc-btn-sm w-full cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add decision</span>
                  </button>
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: ATTENDANCE TRACKER */}
          {activeTab === 'attendance' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                    Attendance check
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Meeting Present Members'  to Day. Present Number: {String(attendeeIds.length)} / {String(membersList.length)} person(s)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('print_preview')}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print attendance signature sheet</span>
                </button>
              </div>

              <div className="space-y-2">
                {membersList.map((m, idx) => {
                  const isPresent = attendeeIds.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      onClick={() => handleToggleAttendance(m.id)}
                      className={`p-3 rounded-2xl border text-xs cursor-pointer flex items-center justify-between transition-all ${
                        isPresent
                          ? 'bg-emerald-50/50 border-emerald-300 text-emerald-950 font-bold'
                          : 'bg-white border-slate-200 text-slate-500 opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-5 text-[11px] text-slate-400 font-mono">
                          {String(idx + 1)}.
                        </span>
                        <div>
                          <p className="font-black text-slate-900">{m.nameBn || m.name}</p>
                          <p className="text-[11px] text-slate-500">{m.roleTitleBn} • {m.designation || 'Member'}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          isPresent ? 'bg-emerald-800 text-white' : 'bg-slate-200 text-slate-600'

                        }`}>
                          {isPresent ? 'Present' : 'Absent'}
                        </span>
                        <div className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                          isPresent ? 'bg-emerald-800 border-emerald-800 text-white' : 'border-slate-300 bg-white'

                        }`}>
                          {isPresent && <Check className="w-3.5 h-3.5 stroke-3" />}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: A4 PRINTABLE RESOLUTION & ATTENDANCE SHEET */}
          {activeTab === 'print_preview' && (
            <div className="space-y-6">
              <div className="flex items-center justify-end gap-2 print:hidden">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isExportingPdf}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                  title="Download the resolution on school letterhead (PDF)"
                >
                  {isExportingPdf ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>{isExportingPdf ? 'PDF create ...' : 'Download PDF'}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span> A4 size Print</span>
                </button>
              </div>

              {/* Printable Resolution Sheet */}
              <div id="printable-resolution-register" className="p-8 sm:p-10 border border-slate-300 bg-white max-w-[210mm] mx-auto text-slate-900 space-y-6 print:border-none print:p-0">
                
                {/* Header */}
                <CommitteeLetterhead
                  institution={institution}
                  subTitle="Resolution and Meeting Minutes "
                  subTitleBadge={committeeName}
                  memoNo={resolutionNo || `Resolution-${String(meetingNo)}`}
                  date={date}
                />

                {/* Meta */}
                <div className="grid grid-cols-2 text-xs font-bold border-b border-slate-200 pb-2">
                  <div>
                    <p>Committee: {committeeName}</p>
                    <p>Meeting's Order: {meetingNo}</p>
                    <p>Venue: {place}</p>
                  </div>
                  <div className="text-right">
                    <p>Date: {date} AD.</p>
                    <p>Resolution Memorandum: {resolutionNo || '-'}</p>
                    <p>Present Member: {String(attendeeIds.length)} person(s)</p>
                  </div>
                </div>

                {/* Agenda */}
                <div className="space-y-1 text-xs">
                  <h3 className="font-bold underline">Accepted agenda:</h3>
                  <ol className="list-decimal pl-5 space-y-0.5">
                    {agendaList.map((ag, i) => (
                      <li key={i}>{ag}</li>
                    ))}
                  </ol>
                </div>

                {/* Meeting Minutes */}
                {resolutionText && (
                  <div className="space-y-1 text-xs leading-relaxed text-justify">
                    <h3 className="font-bold underline">Minutes and No:</h3>
                    <p className="whitespace-pre-line">{resolutionText}</p>
                  </div>
                )}

                {/* Decisions Table */}
                {decisions.length > 0 && (
                  <div className="space-y-2 text-xs pt-2">
                    <h3 className="font-bold underline">Decisions taken:</h3>
                    <table className="w-full border-collapse border border-slate-400 text-xs">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-400 p-2 text-center w-12">No.</th>
                          <th className="border border-slate-400 p-2 text-left">Decision and Description</th>
                          <th className="border border-slate-400 p-2 text-left w-36">oror</th>
                          <th className="border border-slate-400 p-2 text-center w-28">Time</th>
                        </tr>
                      </thead>
                      <tbody>
                        {decisions.map(d => (
                          <tr key={d.id}>
                            <td className="border border-slate-400 p-2 text-center font-bold">{d.decisionNo}</td>
                            <td className="border border-slate-400 p-2">
                              <strong>{d.title}</strong>
                              {d.description && <p className="text-[11px] text-slate-600 mt-0.5">{d.description}</p>}
                            </td>
                            <td className="border border-slate-400 p-2">{d.assignedTo}</td>
                            <td className="border border-slate-400 p-2 text-center font-mono">{d.deadline}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Attendees Signature Sheet Table */}
                <div className="space-y-2 text-xs pt-4">
                  <h3 className="font-bold underline">Present Members' Signature:</h3>
                  <table className="w-full border-collapse border border-slate-400 text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-400 p-1.5 text-center w-12">Order</th>
                        <th className="border border-slate-400 p-1.5 text-left">Member name</th>
                        <th className="border border-slate-400 p-1.5 text-left">Committee </th>
                        <th className="border border-slate-400 p-1.5 text-center w-36">Signature</th>
                      </tr>
                    </thead>
                    <tbody>
                      {membersList.map((m, idx) => {
                        const isPresent = attendeeIds.includes(m.id);
                        return (
                          <tr key={m.id}>
                            <td className="border border-slate-400 p-2 text-center font-bold">{String(idx + 1)}</td>
                            <td className="border border-slate-400 p-2 font-bold">{m.nameBn || m.name}</td>
                            <td className="border border-slate-400 p-2">{m.roleTitleBn}</td>
                            <td className="border border-slate-400 p-2 text-center">
                              {isPresent ? (
                                <span className="text-[11px] italic font-serif text-slate-800">Signature</span>
                              ) : (
                                <span className="text-[10px] text-slate-400">(Absent)</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Formal Sign-off */}
                <div className="pt-14 grid grid-cols-2 gap-8 text-center text-xs">
                  <div className="space-y-1">
                    <div className="h-10" />
                    <div className="border-t border-slate-900 w-44 mx-auto pt-1 font-bold">
                      {recordedBy || 'Member-Secretary'}
                    </div>
                    <p className="text-[11px] text-slate-600">Member-Secretary, {committeeName}</p>
                  </div>
                  <div className="space-y-1">
                    {institution?.headmasterSignature ? (
                      <div className="h-10 flex items-center justify-center">
                        <img 
                          src={institution.headmasterSignature} 
                          alt="Signature" 
                          className="max-h-9 max-w-[130px] object-contain mx-auto"
                        />
                      </div>
                    ) : (
                      <div className="h-10" />
                    )}
                    <div className="border-t border-slate-900 w-44 mx-auto pt-1 font-bold">
                      {presidedBy || institution?.headmasterNameBn || institution?.headmasterName || 'Chairperson'}
                    </div>
                    <p className="text-[11px] text-slate-600">
                      {presidedBy ? 'Chair' : 'Head of School'}
                    </p>
                    <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
                  </div>
                </div>

              </div>
            </div>
          )}

        </div>

        {/* Drawer Footer Actions */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between print:hidden">
          <p className="text-[11px] text-slate-500">
            Resolutions are stored offline in the archive.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="ewc-btn ewc-btn-ghost ewc-btn-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
            >
              Resolution Save
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
