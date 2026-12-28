import React, { useState } from 'react';
import { 
  X, Calendar, Clock, MapPin, FileText, CheckCircle2, 
  Users, Printer, Send, Star 
} from 'lucide-react';
import { CommitteeMeeting, CommitteeDecision, Institution, ManagingCommitteeInfo } from '../../types';

interface CommitteeQuickActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  actionType: 'notice' | 'session' | 'register' | 'resolution' | null;
  onSaveMeeting: (meeting: CommitteeMeeting) => void;
  onSaveDecision?: (decision: CommitteeDecision) => void;
  institution?: Institution | null;
  committee?: ManagingCommitteeInfo;
}

export const CommitteeQuickActionModal: React.FC<CommitteeQuickActionModalProps> = ({
  isOpen,
  onClose,
  actionType,
  onSaveMeeting,
  institution,
  committee
}) => {
  const [meetingNo, setMeetingNo] = useState('9th meeting');
  const [meetingType, setMeetingType] = useState<'regular' | 'special' | 'urgent'>('regular');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState('11:00');
  const [place, setPlace] = useState('School meeting room');
  const [title, setTitle] = useState('Annual budget review');
  const [agendaText, setAgendaText] = useState('1. Confirmation of the previous minutes\n2. Annual budget allocation review\n3. New science laboratory equipment\n4. Any other business');
  const [attendeesCount, setAttendeesCount] = useState<number>(11);
  const [resolutionText, setResolutionText] = useState('All members present agreed to approve items 2 and 3. The Board Secretary will report on progress within 15 days.');

  if (!isOpen || !actionType) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const agendaArray = agendaText
      .split('\n')
      .map(item => item.trim())
      .filter(Boolean);

    const newMeeting: CommitteeMeeting = {
      id: `meet_${Date.now()}`,
      meetingNo,
      date,
      time,
      place,
      type: meetingType,
      title,
      agenda: agendaArray,
      attendeesCount: Number(attendeesCount) || 10,
      presidedBy: 'Chairman',

      recordedBy: 'Head of School and Board Secretary',

      resolutionNo: `//${new Date().getFullYear()}/${Math.floor(Math.random() * 90 + 10)}`,
      resolutionText: actionType === 'session' || actionType === 'resolution' ? resolutionText : undefined,
      status: actionType === 'notice' ? 'scheduled' : 'completed'

    };

    onSaveMeeting(newMeeting);
    onClose();
  };

  const getModalTitle = () => {
    switch (actionType) {
      case 'notice': return 'Meetings Notice create and Issue';
      case 'session': return 'Meeting minutes';
      case 'register': return 'Notice and Resolution Register Record';
      case 'resolution': return 'Approved Resolution create and Print';
      default: return ' to Actions';
    }
  };

  return (
    <div 
      className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div 
        className="ewc-modal w-full max-w-xl overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/70">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
              Committee Meeting and Decision Actions
            </span>
            <h3 className="text-base font-black text-slate-900 mt-0.5">
              {getModalTitle()}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="ewc-btn ewc-btn-outline ewc-btn-sm w-8 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* FORM BODY */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto max-h-[75vh]">
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Meeting order / type
              </label>
              <select
                value={meetingNo}
                onChange={e => setMeetingNo(e.target.value)}
                className="ewc-input ewc-input-sm w-full"
              >
                <option value="9th meeting">9th meeting</option>
                <option value="10th meeting">10th meeting</option>
                <option value="1st End Meeting">1st End Meeting</option>
                <option value="Emergency Meeting">Emergency Meeting</option>
                <option value="Budget Meeting">Budget meeting</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Meeting date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="ewc-input ewc-input-sm w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Meeting's 
              </label>
              <input
                type="time"
                required
                value={time}
                onChange={e => setTime(e.target.value)}
                className="ewc-input ewc-input-sm w-full"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Meeting venue
              </label>
              <input
                type="text"
                required
                value={place}
                onChange={e => setPlace(e.target.value)}
                className="ewc-input ewc-input-sm w-full"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Main  / Name
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Upgrading the science laboratory"
              className="ewc-input ewc-input-sm w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Agenda (one item per line)
            </label>
            <textarea
              rows={3}
              value={agendaText}
              onChange={e => setAgendaText(e.target.value)}
              className="ewc-input ewc-input-sm w-full font-mono"
            />
          </div>

          {(actionType === 'session' || actionType === 'resolution') && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Present Member Number (Quorum Verification)
                </label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={attendeesCount}
                  onChange={e => setAttendeesCount(Number(e.target.value))}
                  className="ewc-input ewc-input-sm w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Accepted Decision and Resolution Summary
                </label>
                <textarea
                  rows={3}
                  value={resolutionText}
                  onChange={e => setResolutionText(e.target.value)}
                  className="ewc-input ewc-input-sm w-full"
                />
              </div>
            </>
          )}

          {/* NOTIFICATION NOTE */}
          <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200/70 text-[11px] text-emerald-800 leading-relaxed">
            Board rules usually require written notice to every member at least 7 days before an ordinary meeting.
          </div>

          {/* FOOTER */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="ewc-btn ewc-btn-ghost ewc-btn-sm cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Save/Preserve and Register No</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
