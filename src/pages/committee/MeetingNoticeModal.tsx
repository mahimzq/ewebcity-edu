import React, { useState } from 'react';
import { 
  X, Printer, Copy, Check, MessageSquare, 
  Calendar, Clock, MapPin, Send, AlertCircle, 
  FileText, ShieldCheck, Download, Loader2
} from 'lucide-react';
import { CommitteeMeeting, Institution } from '../../types';
import { toast } from '../../utils/toast';
import { CommitteeLetterhead } from '../../components/committee/CommitteeLetterhead';
import { exportCommitteeDocumentPdf } from '../../utils/committeePdfExporter';

interface MeetingNoticeModalProps {
  isOpen: boolean;
  onClose: () => void;
  meeting: CommitteeMeeting | null;
  committeeName: string;
  institution?: Institution | null;
  attendeePhones?: { name: string; phone: string; role: string }[];
}

export const MeetingNoticeModal: React.FC<MeetingNoticeModalProps> = ({
  isOpen,
  onClose,
  meeting,
  committeeName,
  institution,
  attendeePhones = []
}) => {
  const [activeTab, setActiveTab] = useState<'notice' | 'sms'>('notice');
  const [copiedSms, setCopiedSms] = useState(false);
  const [copiedPhones, setCopiedPhones] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  if (!isOpen || !meeting) return null;

  const validPhones = attendeePhones.filter(p => p.phone && p.phone.trim().length >= 10);

  // Auto-generate SMS text
  const smsText = ` Dear member, a meeting of ${committeeName} of ${institution?.name || 'the school'} will be held on ${meeting.date}${meeting.time ? ' at ' + meeting.time : ''} at ${meeting.place || 'the school'}. Your attendance is requested. - Head of School`;

  const handleCopySms = () => {
    navigator.clipboard.writeText(smsText);
    setCopiedSms(true);
    toast.success('SMS text Copy ');
    setTimeout(() => setCopiedSms(false), 2000);
  };

  const handleCopyPhoneNumbers = () => {
    const list = validPhones.map(p => p.phone).join(', ');
    navigator.clipboard.writeText(list);
    setCopiedPhones(true);
    toast.success('Members phone number list copied');
    setTimeout(() => setCopiedPhones(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    try {
      setIsExportingPdf(true);
      await exportCommitteeDocumentPdf({
        elementId: 'printable-meeting-notice',

        fileName: `meeting-notice-${meeting.meetingNo || 'notice'}.pdf`,
        title: `${institution?.name || 'School'} - Notice of ${committeeName} meeting`
      });
      toast.success('Meetings Notices PDF successfully Download ');
    } catch (err) {
      console.error('PDF export error:', err);
      toast.error('PDF download failed. Please try again.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="ewc-modal-overlay fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-3 sm:p-6 print:p-0 print:bg-white">
      <div className="ewc-modal max-w-3xl w-full overflow-hidden flex flex-col max-h-[92vh] print:max-h-none print:shadow-none print:border-none print:rounded-none">
        
        {/* Modal Top Control Bar (Hidden on print) */}
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('notice')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'notice'

                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
              }`}
            >
              Official meeting notice
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sms')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'sms'

                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>SMS Note to</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 text-slate-800">
                {String(validPhones.length)}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === 'notice' && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isExportingPdf}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                  title="Download the notice on school letterhead (PDF)"
                >
                  {isExportingPdf ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>{isExportingPdf ? 'PDF ...' : 'Download PDF'}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8">
          
          {/* TAB 1: FORMAL PRINTABLE NOTICE */}
          {activeTab === 'notice' && (
            <div id="printable-meeting-notice" className="space-y-6 max-w-[210mm] mx-auto text-slate-900 bg-white p-4 sm:p-6 print:p-0">
              
              {/* Institution Letterhead Header */}
              <CommitteeLetterhead
                institution={institution}
                subTitle="Formal notice of meeting"
                subTitleBadge={committeeName}
                memoNo={meeting.resolutionNo || `/${new Date().getFullYear()}/Meeting-${String(meeting.meetingNo)}`}
                date={meeting.date}
              />

              {/* Notice Title */}
              <div className="text-center space-y-1 py-3">
                <h2 className="text-base sm:text-lg font-black underline underline-offset-4 tracking-wide text-slate-900">
                  Meeting notice
                </h2>
                <p className="text-xs font-bold text-slate-700">
                  {committeeName}-'s {meeting.meetingNo}
                </p>
              </div>

              {/* Notice Body */}
              <div className="space-y-4 text-xs leading-relaxed text-justify">
                <p>
                  All members of <strong>{committeeName}</strong> are informed that a meeting will be held on <strong>{meeting.date}</strong>{meeting.time ? ` at ${meeting.time}` : ''} in <strong>{meeting.place || 'the school meeting room'}</strong>.
                </p>

                <p>
                   All members are kindly requested to attend and take part in the discussion and decisions.
                </p>

                {/* Agenda Box */}
                <div className="p-4 rounded-xl border border-slate-300 bg-slate-50/50 space-y-2 mt-4">
                  <h3 className="font-black text-xs text-slate-900 underline underline-offset-2">
                    agenda (Agenda):
                  </h3>
                  {meeting.agenda && meeting.agenda.length > 0 ? (
                    <ol className="list-decimal pl-5 space-y-1 text-xs text-slate-800">
                      {meeting.agenda.map((ag, i) => (
                        <li key={i}>{ag}</li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs text-slate-500 italic">
                      1.  Meeting Minutes  and Approval.<br />
                      2. {meeting.title || 'Review of committee activities and decisions.'}<br />
                      3. .
                    </p>
                  )}
                </div>
              </div>

              {/* Signatures */}
              <div className="pt-14 grid grid-cols-2 gap-8 text-center text-xs">
                <div className="space-y-1">
                  <div className="h-10" />
                  <div className="border-t border-slate-900 w-44 mx-auto pt-1 font-bold text-slate-900">
                    {meeting.recordedBy || 'Member-Secretary'}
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
                  <div className="border-t border-slate-900 w-44 mx-auto pt-1 font-bold text-slate-900">
                    {meeting.presidedBy || institution?.headmasterNameBn || institution?.headmasterName || 'Chairperson'}
                  </div>
                  <p className="text-[11px] text-slate-600">
                    {meeting.presidedBy ? 'Chair' : 'Head of School and Board Secretary'}
                  </p>
                  <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
                </div>
              </div>

              {/* Distribution & CC */}
              <div className="pt-8 text-[10px] text-slate-500 space-y-0.5 border-t border-slate-200 mt-6">
                <p className="font-bold text-slate-700">Copy for information and action:</p>
                <p>1. Chair, School Board / relevant sub-committee.</p>
                <p>2. All  Member, {committeeName}.</p>
                <p>3. Notice board and office file.</p>
              </div>

            </div>
          )}

          {/* TAB 2: SMS NOTIFICATION PREVIEW & PHONE LIST */}
          {activeTab === 'sms' && (
            <div className="space-y-6">
              <div className="p-5 rounded-3xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-emerald-700" />
                    <span> SMS </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleCopySms}
                    className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
                  >
                    {copiedSms ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSms ? 'Copied' : 'Copy text'}</span>
                  </button>
                </div>

                <div className="ewc-card p-3 text-xs text-slate-800 leading-relaxed font-sans">
                  {smsText}
                </div>
                <p className="text-[11px] text-slate-400">
                 s Number: {smsText.length} • Minimum 1 standard Bengali SMS
                </p>
              </div>

              {/* Members Phone Number Directory for Bulk SMS */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-black text-slate-900">
                      Members' Mobile Number List ({String(validPhones.length)} person(s))
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Prepared for pasting into any bulk SMS service or modem software.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyPhoneNumbers}
                    disabled={validPhones.length === 0}
                    className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                  >
                    {copiedPhones ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedPhones ? 'Copy ' : 'All Number Copy'}</span>
                  </button>
                </div>

                {validPhones.length === 0 ? (
                  <div className="p-6 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                    No member has a mobile number recorded.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {validPhones.map((p, idx) => (
                      <div
                        key={idx}
                        className="ewc-card p-2.5 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-800">{p.name}</p>
                          <p className="text-[11px] text-slate-400">{p.role}</p>
                        </div>
                        <span className="font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                          {p.phone}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          )}

        </div>

      </div>
    </div>
  );
};
