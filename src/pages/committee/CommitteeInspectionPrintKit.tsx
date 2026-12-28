import React, { useState } from 'react';
import { 
  Printer, ArrowLeft, Download, Loader2 
} from 'lucide-react';
import { SubCommittee, ManagingCommitteeInfo, Institution } from '../../types';
import { SUB_COMMITTEE_CATEGORIES } from '../../data/defaultCommitteeData';
import { CommitteeLetterhead } from '../../components/committee/CommitteeLetterhead';
import { exportCommitteeDocumentPdf } from '../../utils/committeePdfExporter';

interface CommitteeInspectionPrintKitProps {
  committee: ManagingCommitteeInfo;
  subCommittees: SubCommittee[];
  institution?: Institution | null;
  onBack: () => void;
  initialTemplate?: 'office_order' | 'wall_chart' | 'board_gazette';
  initialSubCommitteeId?: string;
}

export const CommitteeInspectionPrintKit: React.FC<CommitteeInspectionPrintKitProps> = ({
  committee,
  subCommittees = [],
  institution,
  onBack,
  initialTemplate = 'office_order',

  initialSubCommitteeId
}) => {
  const [selectedTemplate, setSelectedTemplate] = useState<'office_order' | 'wall_chart' | 'board_gazette'>(initialTemplate);
  const [selectedSubCommId, setSelectedSubCommId] = useState<string>(
    initialSubCommitteeId || (subCommittees[0]?.id || '')
  );
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const selectedSubCommittee = subCommittees.find(s => s.id === selectedSubCommId) || subCommittees[0];

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    try {
      const el = document.getElementById('printable-inspection-canvas');
      let filename = 'Committee_Office_Order.pdf';
      const year = committee.year || new Date().getFullYear();
      if (selectedTemplate === 'wall_chart') {
        filename = `Committee_List_and_Inspection_Chart_${year}.pdf`;
      } else if (selectedTemplate === 'board_gazette') {
        filename = `Board_Approved_Management_Committee_${year}.pdf`;
      } else if (selectedSubCommittee) {
        filename = `Office_Order_${selectedSubCommittee.nameBn.replace(/\s+/g, '_')}_${selectedSubCommittee.academicYear}.pdf`;
      }
      await exportCommitteeDocumentPdf(el, { filename, orientation: 'portrait' });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const todayBn = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',

    month: 'long',

    year: 'numeric'

  });

  const president = committee.members?.find(m => m.role === 'president');
  const headmasterName = institution?.headmasterNameBn || institution?.headmasterName || 'Head of School';
  const headmasterSignature = institution?.headmasterSignature;

  return (
    <div className="space-y-6">
      
      {/* Control Bar (Hidden when printing) */}
      <div className="print:hidden bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Committee Dashboard Back</span>
          </button>
          
          <div className="h-4 w-px bg-slate-200" />

          {/* Template Selector Tabs */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs">
            <button
              type="button"
              onClick={() => setSelectedTemplate('office_order')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                selectedTemplate === 'office_order' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'

              }`}
            >
              Sub-committee Office Order
            </button>
            <button
              type="button"
              onClick={() => setSelectedTemplate('wall_chart')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                selectedTemplate === 'wall_chart' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'

              }`}
            >
              Inspection file and chart (A4)
            </button>
            <button
              type="button"
              onClick={() => setSelectedTemplate('board_gazette')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                selectedTemplate === 'board_gazette' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'

              }`}
            >
              Board Committee Full Sheet
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Sub-Committee Selector if Office Order is selected */}
          {selectedTemplate === 'office_order' && subCommittees.length > 0 && (
            <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
              <span className="font-bold text-slate-500">Sub-committee:</span>
              <select
                value={selectedSubCommId}
                onChange={e => setSelectedSubCommId(e.target.value)}
                className="bg-transparent font-bold text-slate-800 focus:outline-none cursor-pointer max-w-[200px]"
              >
                {subCommittees.map(sc => (
                  <option key={sc.id} value={sc.id}>{sc.nameBn}</option>
                ))}
              </select>
            </div>
          )}

          {/* Action 1: Download High-Res PDF on School Pad */}
          <button
            type="button"
            disabled={isExportingPdf}
            onClick={handleDownloadPdf}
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

          {/* Action 2: Standard A4 Print */}
          <button
            type="button"
            onClick={handlePrint}
            className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
          >
            <Printer className="w-4 h-4 text-slate-600" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Printable Sheet Canvas Container */}
      <div 
        id="printable-inspection-canvas"
        className="bg-white mx-auto max-w-[210mm] min-h-[297mm] p-10 sm:p-14 border border-slate-300 shadow-lg print:shadow-none print:border-none print:m-0 print:p-8 text-slate-900"
      >
        {/* ========================================================= */}
        {/* TEMPLATE 1: SUB-COMMITTEE FORMATION OFFICE ORDER */}
        {/* ========================================================= */}
        {selectedTemplate === 'office_order' && (
          selectedSubCommittee ? (
            <div className="space-y-6 text-xs leading-relaxed text-slate-900">
              
              {/* Institutional Official Letterhead with Logo */}
              <CommitteeLetterhead 
                institution={institution}
                subTitle={`: Office order on the formation of ${selectedSubCommittee.nameBn}`}
                subTitleBadge="Office Order"
                memoNo={selectedSubCommittee.orderNo || `/${selectedSubCommittee.academicYear}/-01`}
                date={selectedSubCommittee.formationDate || todayBn}
              />

              {/* Subject & Reference */}
              <div className="pt-2 pb-1 space-y-1">
                <p className="text-slate-700">
                  <strong>Basis / reference:</strong> {selectedSubCommittee.formationBasisBn || "Head of school's order under the school rules."}
                </p>
              </div>

              {/* Office Order Body Text */}
              <div className="space-y-3 text-justify leading-relaxed">
                <p>
                 s whichs Overall Education and Administration to Discipline manner Management And Government and Education Boards Policy  orors lock Lowerwritten standard Teacher, Officer and persons  <strong>{selectedSubCommittee.academicYear}</strong> Sessions For <strong>'{selectedSubCommittee.nameBn}'</strong> Formation Done is:
                </p>

                {/* Committee Members Table */}
                <table className="w-full border-collapse border border-slate-400 text-xs my-4">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-400 p-2 text-center w-12">Order</th>
                      <th className="border border-slate-400 p-2 text-left">Name</th>
                      <th className="border border-slate-400 p-2 text-left">Main Designation / About</th>
                      <th className="border border-slate-400 p-2 text-left w-36">Committee </th>
                      <th className="border border-slate-400 p-2 text-center w-32">Mobile Number</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedSubCommittee.members || []).map((m, idx) => (
                      <tr key={m.id}>
                        <td className="border border-slate-400 p-2 text-center font-bold">
                          {String(idx + 1)}
                        </td>
                        <td className="border border-slate-400 p-2 font-bold">
                          {m.nameBn || m.name}
                        </td>
                        <td className="border border-slate-400 p-2">
                          {m.designation || (m.isExternal ? 'previous EachFund' : 'Teacher')}
                        </td>
                        <td className="border border-slate-400 p-2 font-bold text-slate-900">
                          {m.roleTitleBn}
                        </td>
                        <td className="border border-slate-400 p-2 text-center font-mono">
                          {m.mobile || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Terms of Reference () */}
                <div className="p-4 rounded-xl border border-slate-300 bg-slate-50/50 space-y-2 mt-4">
                  <h3 className="font-bold text-xs underline">Terms of reference:</h3>
                  <div className="space-y-1 text-slate-800 pl-2">
                    {selectedSubCommittee.remarks ? (
                      <p className="whitespace-pre-line leading-relaxed">{selectedSubCommittee.remarks}</p>
                    ) : (
                      <ul className="list-disc pl-4 space-y-1">
                        <li>The committee carries out its work according to government and school rules.</li>
                        <li>The committee meets at least once every three months and reports progress to the Head of School.</li>
                        <li>In an emergency the committee must meet and keep minutes in the same way.</li>
                      </ul>
                    )}
                  </div>
                </div>

                <p className="pt-2">
                   This order takes effect immediately and remains in force until further notice.
                </p>
              </div>

              {/* Signatures & Seal */}
              <div className="pt-16 grid grid-cols-2 gap-8 text-center text-xs">
                <div className="space-y-1">
                  {headmasterSignature ? (
                    <img 
                      src={headmasterSignature} 
                      alt="Headmaster Signature" 
                      className="h-10 mx-auto object-contain mb-1"
                      crossOrigin="anonymous"
                    />
                  ) : (
                    <div className="h-10" />
                  )}
                  <div className="border-t border-slate-900 w-48 mx-auto pt-1 font-bold">
                    Head of School / Principal
                  </div>
                  <p className="text-[11px] font-bold text-slate-800">{headmasterName}</p>
                  <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
                </div>

                <div className="space-y-1">
                  <div className="h-10" />
                  <div className="border-t border-slate-900 w-48 mx-auto pt-1 font-bold">
                    Chairman
                  </div>
                  <p className="text-[11px] font-bold text-slate-800">
                    {president ? (president.nameBn || president.name) : 'School Board / School Board'}
                  </p>
                  <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
                </div>
              </div>

              {/* Distribution & CC */}
              <div className="pt-8 text-[10px] text-slate-600 space-y-0.5 border-t border-slate-200 mt-6">
                <p className="font-bold text-slate-800">Copy for information and action:</p>
                <p>1. Subdivision Secondary Education Officer, Concerned Subdivision.</p>
                <p>2. Chairman, School Board / School Board.</p>
                <p>3. Convener and all members of the committee.</p>
                <p>4. School notice board and office file.</p>
              </div>

            </div>
          ) : (
            <div className="p-12 text-center text-slate-400">
              No sub-committee selected.
            </div>
          )
        )}

        {/* ========================================================= */}
        {/* TEMPLATE 2: WALL CHART & INSPECTION FILE A4 TABLE */}
        {/* ========================================================= */}
        {selectedTemplate === 'wall_chart' && (
          <div className="space-y-6 text-xs text-slate-900">
            
            {/* Header with Pad */}
            <CommitteeLetterhead 
              institution={institution}
              subTitle={`List and chart of the management and sub-committees (${String(committee.year || new Date().getFullYear())} Session)`}
              subTitleBadge="Inspection Chart"
            />
            
            <p className="text-center text-[11px] text-slate-500 -mt-2">
              (Head of School's whichs Board and Education /Board Inspections For call)
            </p>

            {/* Master Table of All Committees */}
            <table className="w-full border-collapse border border-slate-400 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 p-2 text-center w-10">Order</th>
                  <th className="border border-slate-400 p-2 text-left">Committee name</th>
                  <th className="border border-slate-400 p-2 text-left">Category</th>
                  <th className="border border-slate-400 p-2 text-left">Convener / Chair</th>
                  <th className="border border-slate-400 p-2 text-left">Member-Secretary</th>
                  <th className="border border-slate-400 p-2 text-center w-14">Member</th>
                  <th className="border border-slate-400 p-2 text-left">Formation's </th>
                </tr>
              </thead>
              <tbody>
                {/* Row 1: Main MC */}
                <tr className="bg-emerald-50/40 font-semibold">
                  <td className="border border-slate-400 p-2 text-center font-bold">01</td>
                  <td className="border border-slate-400 p-2 font-bold text-slate-900">
                    {committee.titleBn || committee.nameBn || 'Main School Board'}
                  </td>
                  <td className="border border-slate-400 p-2">Main School Board</td>
                  <td className="border border-slate-400 p-2 font-bold">
                    {president ? (president.nameBn || president.name) : 'Chairman'}
                  </td>
                  <td className="border border-slate-400 p-2">
                    {headmasterName}
                  </td>
                  <td className="border border-slate-400 p-2 text-center font-bold">
                    {String(committee.members?.length || 0)}
                  </td>
                  <td className="border border-slate-400 p-2">Education Board Approval</td>
                </tr>

                {/* Sub Committees Rows */}
                {subCommittees.map((sc, idx) => {
                  const convener = sc.members?.find(m => m.role === 'convener') || sc.members?.[0];
                  const secretary = sc.members?.find(m => m.role === 'member_secretary');
                  const cat = SUB_COMMITTEE_CATEGORIES.find(c => c.id === sc.category);

                  return (
                    <tr key={sc.id}>
                      <td className="border border-slate-400 p-2 text-center font-bold">
                        {String(idx + 2)}
                      </td>
                      <td className="border border-slate-400 p-2 font-bold text-slate-900">
                        {sc.nameBn}
                        {sc.isMandatoryProtection && (
                          <span className="text-[9px] text-rose-700 ml-1 font-sans">( security)</span>
                        )}
                      </td>
                      <td className="border border-slate-400 p-2 text-slate-600">
                        {cat?.nameBn || 'Sub-committee'}
                      </td>
                      <td className="border border-slate-400 p-2 font-bold">
                        {convener ? (convener.nameBn || convener.name) : '-'}
                      </td>
                      <td className="border border-slate-400 p-2">
                        {secretary ? (secretary.nameBn || secretary.name) : '-'}
                      </td>
                      <td className="border border-slate-400 p-2 text-center font-bold">
                        {String(sc.members?.length || 0)}
                      </td>
                      <td className="border border-slate-400 p-2 text-slate-600">
                        {sc.formationBasisBn || 'Office Order'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Official Sign-off Bottom */}
            <div className="pt-16 grid grid-cols-2 gap-8 text-center text-xs">
              <div className="space-y-1">
                {headmasterSignature ? (
                  <img 
                    src={headmasterSignature} 
                    alt="Headmaster Signature" 
                    className="h-10 mx-auto object-contain mb-1"
                    crossOrigin="anonymous"
                  />
                ) : (
                  <div className="h-10" />
                )}
                <div className="border-t border-slate-900 w-48 mx-auto pt-1 font-bold">
                  Head of School / Principal
                </div>
                <p className="text-[11px] font-bold text-slate-800">{headmasterName}</p>
                <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
              </div>

              <div className="space-y-1">
                <div className="h-10" />
                <div className="border-t border-slate-900 w-48 mx-auto pt-1 font-bold">
                  Chairman
                </div>
                <p className="text-[11px] font-bold text-slate-800">
                  {president ? (president.nameBn || president.name) : 'School Board / School Board'}
                </p>
                <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
              </div>
            </div>

          </div>
        )}

        {/* ========================================================= */}
        {/* TEMPLATE 3: BOARD GAZETTE ROSTER SHEET */}
        {/* ========================================================= */}
        {selectedTemplate === 'board_gazette' && (
          <div className="space-y-6 text-xs text-slate-900">
            
            {/* Header with Pad */}
            <CommitteeLetterhead 
              institution={institution}
              subTitle={`Statement of the School Board approved by the education authority (${String(committee.year || new Date().getFullYear())})`}
              subTitleBadge="Board Approval Statement"
              memoNo={committee.approvalResolutionNo || committee.resolutionNo}
              date={committee.approvalDate}
            />

            {/* Board Memo Meta */}
            <div className="grid grid-cols-2 text-xs font-bold border-b border-slate-200 pb-2">
              <div>
                <p>Committee type: {committee.committeeType === 'adhoc' ? 'add to Committee' : ' School Board'}</p>
                <p>Board Approval Memorandum: {committee.approvalResolutionNo || committee.resolutionNo || '-'}</p>
              </div>
              <div className="text-right">
                <p>Approval Date: {committee.approvalDate || '-'}</p>
                <p>MayPeriod: {committee.startDate || '-'} From {committee.endDate || '-'}</p>
              </div>
            </div>

            {/* Members Roster Table */}
            <table className="w-full border-collapse border border-slate-400 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 p-2 text-center w-10">Order</th>
                  <th className="border border-slate-400 p-2 text-left">Member name</th>
                  <th className="border border-slate-400 p-2 text-left">Committee Designation</th>
                  <th className="border border-slate-400 p-2 text-center w-28">Mobile Number</th>
                  <th className="border border-slate-400 p-2 text-center w-32"> National ID</th>
                  <th className="border border-slate-400 p-2 text-left">Occupation & qualification</th>
                </tr>
              </thead>
              <tbody>
                {(committee.members || []).map((m, idx) => (
                  <tr key={m.id}>
                    <td className="border border-slate-400 p-2 text-center font-bold">
                      {String(idx + 1)}
                    </td>
                    <td className="border border-slate-400 p-2 font-bold">
                      {m.nameBn || m.name}
                    </td>
                    <td className="border border-slate-400 p-2 font-bold text-slate-800">
                      {m.roleTitleBn || m.role}
                    </td>
                    <td className="border border-slate-400 p-2 text-center font-mono">
                      {m.mobile || m.phone || '-'}
                    </td>
                    <td className="border border-slate-400 p-2 text-center font-mono">
                      {m.nid || '-'}
                    </td>
                    <td className="border border-slate-400 p-2">
                      {m.profession || m.educationalQualification || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Bottom Signatures */}
            <div className="pt-16 grid grid-cols-2 gap-8 text-center text-xs">
              <div className="space-y-1">
                {headmasterSignature ? (
                  <img 
                    src={headmasterSignature} 
                    alt="Headmaster Signature" 
                    className="h-10 mx-auto object-contain mb-1"
                    crossOrigin="anonymous"
                  />
                ) : (
                  <div className="h-10" />
                )}
                <div className="border-t border-slate-900 w-48 mx-auto pt-1 font-bold">
                  Member-Secretary and Head of School
                </div>
                <p className="text-[11px] font-bold text-slate-800">{headmasterName}</p>
                <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
              </div>

              <div className="space-y-1">
                <div className="h-10" />
                <div className="border-t border-slate-900 w-48 mx-auto pt-1 font-bold">
                  Chairman
                </div>
                <p className="text-[11px] font-bold text-slate-800">
                  {president ? (president.nameBn || president.name) : 'School Board / School Board'}
                </p>
                <p className="text-[10px] text-slate-500">{institution?.nameBn || institution?.name}</p>
              </div>
            </div>

          </div>
        )}

      </div>

    </div>
  );
};
