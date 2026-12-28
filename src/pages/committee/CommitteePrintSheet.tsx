import React, { useState } from 'react';
import { getCivilLabels } from '../../constants/countryProfiles';
import { ManagingCommitteeInfo, Institution } from '../../types';
import { Printer, Download, ArrowLeft, Loader2 } from 'lucide-react';
import { toast } from '../../utils/toast';
import { CommitteeLetterhead } from '../../components/committee/CommitteeLetterhead';
import { exportCommitteeDocumentPdf } from '../../utils/committeePdfExporter';

interface CommitteePrintSheetProps {
  committee: ManagingCommitteeInfo;
  institution: Institution | null;
  onBack: () => void;
}

export const CommitteePrintSheet: React.FC<CommitteePrintSheetProps> = ({
  committee,
  institution,
  onBack,
}) => {
  const [sheetType, setSheetType] = useState<'gazette' | 'resolution_signatures'>('gazette');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const members = committee.members || [];
  const resolutionNo = committee.approvalResolutionNo || committee.resolutionNo || '-';
  const approvalDate = committee.approvalDate || '-';
  const termPeriod = committee.year || '-';

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    try {
      setIsExportingPdf(true);
      await exportCommitteeDocumentPdf({
        elementId: 'printable-committee-sheet',

        fileName: `committee-${sheetType}-${committee.year || 'roster'}.pdf`,
        title: `${institution?.nameBn || institution?.name || 'School'} - School Board Statement Sheet`
      });
      toast.success('Committee Statement Sheets PDF successfully Download ');
    } catch (err) {
      console.error('Failed to export committee sheet PDF:', err);
      toast.error('PDF download failed. Please try again.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Control Bar (Hidden when printing) */}
      <div className="print:hidden bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to School Board</span>
          </button>
          
          <div className="h-4 w-px bg-slate-200" />

          {/* Sheet Selector Tabs */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setSheetType('gazette')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                sheetType === 'gazette'

                  ? 'bg-white text-slate-900 shadow-sm' 
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Full statement of the Board and its committees
            </button>
            <button
              type="button"
              onClick={() => setSheetType('resolution_signatures')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                sheetType === 'resolution_signatures'

                  ? 'bg-white text-slate-900 shadow-sm' 
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Meeting Minutes and Joint Signature Sheet
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isExportingPdf}
            className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
            title="Download on school letterhead (PDF)"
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
            <span>A4 size Print</span>
          </button>
        </div>
      </div>

      {/* Printable Sheet Canvas */}
      <div 
        id="printable-committee-sheet"
        className="bg-white mx-auto max-w-[210mm] min-h-[297mm] p-10 sm:p-14 border border-slate-300 shadow-lg print:shadow-none print:border-none print:m-0 print:p-8 text-slate-900"
      >
        {/* Institutional Letterhead */}
        <CommitteeLetterhead
          institution={institution}
          subTitle={sheetType === 'gazette' ? 'School Board membership list' : 'School Board meeting minutes and attendance register'}
          subTitleBadge={committee.titleBn || committee.nameBn || 'School Management Committee ()'}
          memoNo={resolutionNo}
          date={approvalDate !== '-' ? approvalDate : undefined}
        />

        {/* Document Meta Banner */}
        <div className="text-center my-6 space-y-1.5">
          <h3 className="text-lg sm:text-xl font-black text-slate-900">
            {committee.titleBn || committee.nameBn || 'School Management Committee ()'}
          </h3>
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-700 pt-1">
            <span><strong>TenurePeriod:</strong> {termPeriod}</span>
            <span>•</span>
            <span><strong>Approval Memorandum Number:</strong> {resolutionNo}</span>
            <span>•</span>
            <span><strong>Approval date:</strong> {approvalDate}</span>
          </div>
        </div>

        {/* Specific Sheet Views */}
        {sheetType === 'gazette' ? (
          /* GAZETTE TABLE */
          <div className="space-y-6">
            <table className="w-full text-left border-collapse border border-slate-800 text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-900 border-b border-slate-800 text-[11px] font-bold">
                  <th className="border border-slate-800 p-2 text-center w-10">:</th>
                  <th className="border border-slate-800 p-2">Member name and details</th>
                  <th className="border border-slate-800 p-2">Committee Designation</th>
                  <th className="border border-slate-800 p-2">Occupation & qualification</th>
                  <th className="border border-slate-800 p-2">Mobile Number</th>
                  <th className="border border-slate-800 p-2 text-center">ID</th>
                  <th className="border border-slate-800 p-2 text-center w-24">Signature</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m, idx) => (
                  <tr key={m.id} className="border-b border-slate-400">
                    <td className="border border-slate-800 p-2 text-center font-mono font-bold">
                      {String(idx + 1)}
                    </td>
                    <td className="border border-slate-800 p-2">
                      <div className="font-bold text-slate-900">{m.nameBn || m.name}</div>
                      <div className="text-[10px] text-slate-600 font-mono uppercase">{m.name}</div>
                    </td>
                    <td className="border border-slate-800 p-2 font-bold text-slate-800">
                      {m.roleTitleBn}
                    </td>
                    <td className="border border-slate-800 p-2">
                      <div className="text-[11px]">{m.profession || '-'}</div>
                      <div className="text-[10px] text-slate-500">{m.educationalQualification || '-'}</div>
                    </td>
                    <td className="border border-slate-800 p-2 font-mono text-[11px]">
                      {m.mobile || m.phone || '-'}
                    </td>
                    <td className="border border-slate-800 p-2 text-center font-mono text-[10px]">
                      {m.nid || '-'}
                    </td>
                    <td className="border border-slate-800 p-2 text-center">
                      <div className="h-8"></div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Note / Declaration */}
            <div className="text-xs text-slate-700 leading-relaxed border-l-2 border-slate-800 pl-3">
              <p>
                <strong>Attestation Document:</strong> By Attestation Is Being Done , the following All Member Secondary and HigherSecondary Education Board Regulations And Government Rule thatBase to School Management Committee () Base Validmanner Responsibility observance .
              </p>
            </div>
          </div>
        ) : (
          /* RESOLUTION & SIGNATURE SHEET */
          <div className="space-y-6">
            {/* Meeting Agenda & Date Placeholders */}
            <div className="p-4 border border-slate-400 rounded-lg text-xs space-y-2 bg-slate-50/50">
              <div className="grid grid-cols-2 gap-4">
                <div><strong>Venue:</strong> Head of School's office / staff room</div>
                <div><strong>Meeting date and time:</strong> .....................................</div>
                <div><strong>Chair:</strong> Chair, School Board</div>
                <div><strong>Resolution No.:</strong> .....................................</div>
              </div>
              <div className="pt-2 border-t border-slate-200">
                <strong>Main agenda of the meeting:</strong>
                <ol className="list-decimal pl-5 pt-1 space-y-0.5 text-[11px] text-slate-700">
                  <li>Confirmation of the minutes of the previous meeting.</li>
                  <li>Review of the school's academic progress and development.</li>
                  <li>Finance: accounts and budget approval.</li>
                  <li> Decisions were recorded and the Chairperson closed the meeting.</li>
                </ol>
              </div>
            </div>

            {/* Members Attendance & Resolution Signatures Table */}
            <table className="w-full text-left border-collapse border border-slate-800 text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-900 border-b border-slate-800 text-[11px] font-bold">
                  <th className="border border-slate-800 p-2 text-center w-10">:</th>
                  <th className="border border-slate-800 p-2">Member name</th>
                  <th className="border border-slate-800 p-2">Committee Designation</th>
                  <th className="border border-slate-800 p-2">Mobile</th>
                  <th className="border border-slate-800 p-2 text-center w-36">Attendance Signature</th>
                  <th className="border border-slate-800 p-2 text-center w-36">comment / Decision</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m, idx) => (
                  <tr key={m.id} className="border-b border-slate-400">
                    <td className="border border-slate-800 p-2 text-center font-mono font-bold">
                      {String(idx + 1)}
                    </td>
                    <td className="border border-slate-800 p-2">
                      <div className="font-bold text-slate-900">{m.nameBn || m.name}</div>
                    </td>
                    <td className="border border-slate-800 p-2 font-bold text-slate-800">
                      {m.roleTitleBn}
                    </td>
                    <td className="border border-slate-800 p-2 font-mono text-[11px]">
                      {m.mobile || '-'}
                    </td>
                    <td className="border border-slate-800 p-2 text-center">
                      <div className="h-9"></div>
                    </td>
                    <td className="border border-slate-800 p-2 text-center">
                      <div className="h-9"></div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Bottom Signatures */}
        <div className="grid grid-cols-3 gap-8 pt-16 mt-10 text-center text-xs">
          <div className="space-y-1">
            {institution?.headmasterSignature ? (
              <div className="h-10 flex items-center justify-center">
                <img 
                  src={institution.headmasterSignature} 
                  alt="Head of School's signature"
                  className="max-h-9 max-w-[130px] object-contain mx-auto"
                />
              </div>
            ) : (
              <div className="h-10" />
            )}
            <div className="border-t border-slate-900 pt-1 font-bold">
              {institution?.headmasterNameBn || institution?.headmasterName || 'Member Secretary'}
            </div>
            <div className="text-[11px] text-slate-600">Head of School and Board Secretary</div>
            <div className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</div>
          </div>
          
          <div className="space-y-1">
            <div className="h-10" />
            <div className="border-t border-slate-900 pt-1 font-bold">
              {committee.members?.find(m => m.role === 'president')?.nameBn || committee.members?.find(m => m.role === 'president')?.name || 'Chairman'}
            </div>
            <div className="text-[11px] text-slate-600">Chair, School Board</div>
            <div className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</div>
          </div>

          <div className="space-y-1">
            <div className="h-10" />
            <div className="border-t border-slate-900 pt-1 font-bold">Subdivision Secondary Education Office</div>
            <div className="text-[11px] text-slate-600">Secondary and Higher Education </div>
            <div className="text-[10px] text-slate-500">{getCivilLabels().stateName}</div>
          </div>
        </div>

        {/* Official Footer Note */}
        <div className="mt-10 pt-3 border-t border-slate-300 flex items-center justify-between text-[10px] text-slate-400">
          <span>Prepared with eWebCity Edu school management system</span>
          <span>Print'Date: {new Date().toLocaleDateString('en-GB')}</span>
        </div>
      </div>
    </div>
  );
};
