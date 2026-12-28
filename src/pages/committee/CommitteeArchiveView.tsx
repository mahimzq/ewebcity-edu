import React, { useState, useMemo } from 'react';
import { 
  History, Calendar, Users, Award, FileText, ArrowLeft, 
  BookOpen, ChevronRight, CheckCircle2, ShieldCheck, 
  Search, Eye, Printer, X, Download, Edit3, Trash2, 
  Copy, Star, AlertCircle, Loader2
} from 'lucide-react';
import { ManagingCommitteeInfo, Institution, SubCommittee, AcademicSession } from '../../types';
import { toast } from '../../utils/toast';
import { CommitteeLetterhead } from '../../components/committee/CommitteeLetterhead';
import { exportCommitteeDocumentPdf } from '../../utils/committeePdfExporter';

interface CommitteeArchiveViewProps {
  currentCommittee: ManagingCommitteeInfo;
  archiveCommittees: ManagingCommitteeInfo[];
  subCommittees?: SubCommittee[];
  academicSessions?: AcademicSession[];
  onBackToCurrent: () => void;
  onOpenPolicyGuide: (topicKey: string) => void;
  institution?: Institution | null;
  onOpenDirectEntry?: () => void;
  onPrintArchive?: (committee: ManagingCommitteeInfo) => void;
  onEditArchive?: (committee: ManagingCommitteeInfo) => void;
  onDeleteArchive?: (id: string) => void;
  onCloneToNewSession?: (targetSession: string, sourceSession: string) => void;
}

export const CommitteeArchiveView: React.FC<CommitteeArchiveViewProps> = ({
  currentCommittee,
  archiveCommittees,
  subCommittees = [],
  academicSessions = [],
  onBackToCurrent,
  onOpenPolicyGuide,
  institution,
  onOpenDirectEntry,
  onPrintArchive,
  onEditArchive,
  onDeleteArchive,
  onCloneToNewSession
}) => {
  const [selectedCommittee, setSelectedCommittee] = useState<ManagingCommitteeInfo | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSessionFilter, setActiveSessionFilter] = useState<string>('all');

  // Clone to New Session Modal
  const [isCloneModalOpen, setIsCloneModalOpen] = useState(false);
  const [sourceSession, setSourceSession] = useState(currentCommittee.year || String(new Date().getFullYear()));
  const [targetSession, setTargetSession] = useState(String(new Date().getFullYear() + 1));
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const handleDownloadArchivePdf = async () => {
    try {
      setIsExportingPdf(true);
      await exportCommitteeDocumentPdf({
        elementId: 'printable-committee-archive',

        fileName: `committee-archive-${activeSessionFilter || 'all'}.pdf`,
        title: `${institution?.name || 'School'} - Committee and resolution archive `
      });
      toast.success(' Register Sheets PDF successfully Download ');
    } catch (err) {
      console.error('Failed to export archive PDF:', err);
      toast.error('PDF download failed. Please try again.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Deduplicate and filter past committees
  const pastList = useMemo(() => {
    return archiveCommittees.filter(c => {
      if (activeSessionFilter !== 'all' && c.year !== activeSessionFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          (c.year && c.year.toLowerCase().includes(q)) ||
          (c.titleBn && c.titleBn.toLowerCase().includes(q)) ||
          (c.approvalResolutionNo && c.approvalResolutionNo.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [archiveCommittees, activeSessionFilter, searchQuery]);

  // Unique session list
  const sessionList = useMemo(() => {
    const set = new Set<string>();
    archiveCommittees.forEach(c => {
      if (c.year) set.add(c.year);
    });
    subCommittees.forEach(sc => {
      if (sc.academicYear) set.add(sc.academicYear);
    });
    return Array.from(set).sort().reverse();
  }, [archiveCommittees, subCommittees]);

  const handleCloneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetSession.trim()) {
      toast.error('Enter the new session');
      return;
    }
    if (targetSession.trim() === sourceSession) {
      toast.error('The new session must be different from the source session');
      return;
    }

    onCloneToNewSession?.(targetSession.trim(), sourceSession);
    toast.success(`Committees and sub-committees copied from ${sourceSession} to session ${targetSession} successfully `);
    setIsCloneModalOpen(false);
  };

  return (
    <div id="committee-archive-view" className="space-y-6">
      
      {/* 1. Header */}
      <div className="ewc-card flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 print:hidden">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">Committee Management</span>
            <span className="text-xs text-slate-300">›</span>
            <span className="text-xs font-bold text-emerald-800"> Previous committees</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
            Committee and resolution archive 
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
             Session'All School Boards, sub-committees and approved resolutions's Protected Digital Register
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {onCloneToNewSession && (
            <button
              type="button"
              onClick={() => setIsCloneModalOpen(true)}
              className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer"
              title="Copy the committees of the current session to a new session"
            >
              <Copy className="w-4 h-4 text-purple-700" />
              <span>New session</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenPolicyGuide('archive')}
            className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer group"
          >
            <BookOpen className="w-4 h-4 text-emerald-600" />
            <span>Record Save/Preserve Rules</span>
          </button>

          <button
            type="button"
            onClick={onBackToCurrent}
            className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Current Dashboard </span>
          </button>
        </div>
      </div>

      {/* 2. Search & Filter Bar */}
      <div className="ewc-card p-4 flex flex-col sm:flex-row items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          {/* Session filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
            <span className="font-bold text-slate-400">Session:</span>
            <select
              value={activeSessionFilter}
              onChange={e => setActiveSessionFilter(e.target.value)}
              className="bg-transparent font-bold text-slate-800 focus:outline-none cursor-pointer"
            >
              <option value="all">All Session</option>
              {sessionList.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Title, memorandum or name..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="ewc-input ewc-input-sm w-full pl-9"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          <button
            type="button"
            onClick={handleDownloadArchivePdf}
            disabled={isExportingPdf}
            className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
            title="Download the archive register on school letterhead (PDF)"
          >
            {isExportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>{isExportingPdf ? 'PDF ...' : ' PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span> Print</span>
          </button>

          {onOpenDirectEntry && (
            <button
              type="button"
              onClick={onOpenDirectEntry}
              className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
            >
              + New Record
            </button>
          )}
        </div>
      </div>

      {/* 3. Archive Committee Table / Printable Area */}
      <div 
        id="printable-committee-archive" 
        className="ewc-card overflow-hidden p-0 print:p-8 print:border-none print:shadow-none"
      >
        {/* Printable Institutional Letterhead */}
        <div className="hidden print:block p-6 pb-2 border-b border-slate-200">
          <CommitteeLetterhead
            institution={institution}
            subTitle="Archived committees and resolutions"
            subTitleBadge={activeSessionFilter === 'all' ? 'All Session' : `Session: ${activeSessionFilter}`}
            memoNo={`-${new Date().getFullYear()}`}
            date={new Date().toLocaleDateString('en-GB')}
          />
        </div>

        <div className="overflow-x-auto">
          <table className="ewc-table w-full text-left">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200/70">
              <tr>
                <th className="px-4 py-3 text-center w-12">Order</th>
                <th className="px-4 py-3">Type and Session</th>
                <th className="px-4 py-3">Chairperson</th>
                <th className="px-4 py-3">Board Memorandum / Approval</th>
                <th className="px-4 py-3 text-center">Term member</th>
                <th className="px-4 py-3 text-center">Meeting Number</th>
                <th className="px-4 py-3 text-right pr-6 print:hidden">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {pastList.map((comm, index) => {
                const isCurrent = comm.id === currentCommittee.id || comm.year === currentCommittee.year;
                const president = comm.members?.find(m => m.role === 'president');
                const meetingCount = comm.meetings?.length || 0;

                return (
                  <tr key={comm.id || comm.year} className={`hover:bg-slate-50/60 transition-colors ${isCurrent ? 'bg-emerald-50/30' : ''}`}>
                    <td className="px-4 py-3 text-center text-slate-400 font-mono">
                      {String(index + 1)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[10px] font-bold">
                          {comm.committeeType === 'adhoc' ? 'add to Committee' : ' Council'}
                        </span>
                        {isCurrent && (
                          <span className="px-2 py-0.5 bg-emerald-800 text-white rounded-md text-[10px] font-bold">
                            Current Session
                          </span>
                        )}
                      </div>
                      <strong className="text-slate-900 text-xs">{comm.year || 'prescribed'} Session</strong>
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-800">
                      {president?.nameBn || president?.name || 'prescribed'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-700 font-mono">
                        {comm.approvalResolutionNo || comm.resolutionNo || '-'}
                      </div>
                      {comm.approvalDate && (
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Approval: {comm.approvalDate}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-slate-800">
                      {String(comm.members?.length || 0)} person(s)
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-slate-700">
                      {String(meetingCount)}
                    </td>
                    <td className="px-4 py-3 text-right pr-6 print:hidden">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedCommittee(comm)}
                          className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
                          title="Details Member and Resolution View"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {onPrintArchive && (
                          <button
                            type="button"
                            onClick={() => onPrintArchive(comm)}
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
                            title="Print"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        )}

                        {onEditArchive && (
                          <button
                            type="button"
                            onClick={() => onEditArchive(comm)}
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
                            title="Information "
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}

                        {onDeleteArchive && !isCurrent && (
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Delete the committee record for "${comm.year}"?`)) {
                                onDeleteArchive(comm.id || '');
                              }
                            }}
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
                            title="Delete "
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Print / PDF Official Signatures */}
        <div className="hidden print:grid grid-cols-2 gap-8 pt-16 p-6 text-center text-xs">
          <div className="space-y-1">
            <div className="h-10" />
            <div className="border-t border-slate-900 w-44 mx-auto pt-1 font-bold">
              {institution?.headmasterNameBn || institution?.headmasterName || 'Member-Secretary'}
            </div>
            <p className="text-[11px] text-slate-600">Head of School and Member-Secretary</p>
            <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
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
              {currentCommittee.members?.find(m => m.role === 'president')?.nameBn || currentCommittee.members?.find(m => m.role === 'president')?.name || 'Chairman'}
            </div>
            <p className="text-[11px] text-slate-600">Chairman, School Board</p>
            <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
          </div>
        </div>

        {/* Official Footer Note */}
        <div className="hidden print:flex mt-8 pt-3 border-t border-slate-300 items-center justify-between text-[10px] text-slate-400 p-6 pt-2">
          <span>eWebCity Edu governance system • archive register</span>
          <span>Print'Date: {new Date().toLocaleDateString('en-GB')}</span>
        </div>
      </div>

      {/* 4. Details Modal for Selected Archived Committee */}
      {selectedCommittee && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="ewc-modal max-w-2xl w-full p-6 space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  {selectedCommittee.titleBn || selectedCommittee.nameBn || 'Committee Statement'} ({selectedCommittee.year})
                </h3>
                <p className="text-xs text-slate-500">
                  Memorandum: {selectedCommittee.approvalResolutionNo || '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCommittee(null)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 text-xs">
              <h4 className="font-bold text-slate-800">
                Member List ({String(selectedCommittee.members?.length || 0)} person(s)):
              </h4>
              <div className="space-y-1.5">
                {(selectedCommittee.members || []).map((m, idx) => (
                  <div key={m.id} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900">{m.nameBn || m.name}</span>
                      <span className="text-[11px] text-slate-500 ml-2">({m.roleTitleBn || m.role})</span>
                    </div>
                    <span className="font-mono text-slate-600">{m.mobile || '-'}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedCommittee(null)}
                className="ewc-btn ewc-btn-outline ewc-btn-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Clone to New Session Wizard Modal */}
      {isCloneModalOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="ewc-modal max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center">
                  <Copy className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">New session</h3>
                  <p className="text-[11px] text-slate-500">Copy the previous committees into the new year</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCloneModalOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCloneSubmit} className="space-y-4 text-xs">
              <div className="p-3 rounded-2xl bg-purple-50/50 border border-purple-200 text-purple-900 leading-relaxed text-[11px]">
                <p>
                  Copies all management and sub-committees of the selected previous session (category, name, member list) into a new session in one step.
                </p>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                   Session (Source Session):
                </label>
                <select
                  value={sourceSession}
                  onChange={e => setSourceSession(e.target.value)}
                  className="ewc-input w-full cursor-pointer"
                >
                  {sessionList.map(s => (
                    <option key={s} value={s}>{s} Session</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  New lock Session (Target Academic Session) *:
                </label>
                <input
                  type="text"
                  placeholder="e.g. 2027 or 2026-2027"
                  value={targetSession}
                  onChange={e => setTargetSession(e.target.value)}
                  className="ewc-input w-full"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCloneModalOpen(false)}
                  className="ewc-btn ewc-btn-ghost"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ewc-btn ewc-btn-primary"
                >
                   Copy committees
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
