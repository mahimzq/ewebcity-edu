/**
 * Transfer Certificate Acknowledgement of Receipt
 * (which abandonDocument/Letter  Document/Letter).
 *
 * Supports pre-delivery preparation (for physical signing) and confirmed post-delivery receipt
 * without ever fabricating signatures or receipt dates before delivery is confirmed.
 */

import React from 'react';
import { PremiumDocumentFrame } from '../../../../components/common/PremiumDocumentFrame';
import { TransferCertificateRecord, TransferDeliveryRecord } from '../../../../types/withdrawal';
import { formatDateLongBn } from '../../../../services/withdrawalResolvers';

interface AcknowledgementDocumentProps {
  certificate: TransferCertificateRecord;
  delivery?: TransferDeliveryRecord | null;
  draftRecipientName?: string;
  draftRecipientRelation?: string;
  draftRecipientMobile?: string;
}

export const AcknowledgementDocument: React.FC<AcknowledgementDocumentProps> = ({
  certificate,
  delivery,
  draftRecipientName,
  draftRecipientRelation,
  draftRecipientMobile,
}) => {
  const inst = certificate.snapshot.institution;
  const student = certificate.snapshot.student;
  const sig = certificate.snapshot.signatory;
  const isConfirmed = delivery?.confirmationStatus === 'confirmed';

  const recipientName = isConfirmed ? delivery.recipientName : draftRecipientName || '';
  const recipientRelation = isConfirmed ? delivery.recipientRelation : draftRecipientRelation || '';
  const recipientMobile = isConfirmed ? delivery.recipientMobile : draftRecipientMobile || '';

  return (
    <div
      className="relative bg-white text-black mx-auto flex flex-col justify-between overflow-hidden"
      style={{
        width: '794px',

        minHeight: '560px',

        padding: '40px 52px 36px 52px',

        fontFamily: "var(--font-bengali), 'Inter', serif",

        boxSizing: 'border-box',

      }}
    >
      <PremiumDocumentFrame tone="light" />
      <div>
        {/* Compact Institutional Header */}
        <div className="flex items-center justify-between gap-3 pb-2.5 border-b-2 border-black">
          <div className="w-[62px] h-[62px] shrink-0 flex items-center justify-center">
            {inst.logoUrl ? (
              <img
                src={inst.logoUrl}
                alt={inst.nameBn}
                className="w-[58px] h-[58px] object-contain"
                crossOrigin="anonymous"
              />
            ) : null}
          </div>

          <div className="flex-1 text-center">
            <h1 className="text-[22px] font-black leading-tight">{inst.nameBn}</h1>
            {inst.addressBn && <p className="text-[12.5px] mt-0.5">{inst.addressBn}</p>}
            {inst.registrationNo && (
              <p className="text-[11.5px] font-semibold">
                 (Reg. No.): {String(inst.registrationNo)}
                {inst.mobile ? ` • Mobile: ${inst.mobile}` : ''}
              </p>
            )}
          </div>

          <div className="w-[62px] shrink-0" />
        </div>

        {/* Title & Receipt Status Bar */}
        <div className="text-center mt-4 mb-4">
          <h2 className="text-[18px] font-bold underline underline-offset-4">
            Transfer certificate delivery receipt
          </h2>
          <p className="text-[12px] text-slate-600 mt-1">
            {isConfirmed
              ? `Receipt No.: ${delivery.acknowledgementNo} • Delivered`
              : ' Prepared for signature (not yet delivered)'}
          </p>
        </div>

        {/* Reference & Student Information Grid */}
        <table className="w-full border-collapse text-[13.5px] mb-4">
          <tbody>
            <tr>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5 w-[24%]">
                Student name
              </td>
              <td className="border border-slate-700 px-3 py-1.5 w-[32%] font-semibold">
                {student.nameBn}
              </td>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5 w-[20%]">
                Student ID
              </td>
              <td className="border border-slate-700 px-3 py-1.5 w-[24%] font-mono text-[12.5px]">
                {student.studentId}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5">
                Father Name
              </td>
              <td className="border border-slate-700 px-3 py-1.5">{student.fatherNameBn}</td>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5">
                Mother Name
              </td>
              <td className="border border-slate-700 px-3 py-1.5">{student.motherNameBn}</td>
            </tr>
            <tr>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5">
                Class and Roll
              </td>
              <td className="border border-slate-700 px-3 py-1.5">
                {student.classNameBn}
                {student.sectionNameBn ? ` (${student.sectionNameBn})` : ''}, Roll:{' '}
                {String(student.classRoll)}
              </td>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5">
                Application Reference
              </td>
              <td className="border border-slate-700 px-3 py-1.5 font-mono text-[12.5px]">
                {certificate.snapshot.withdrawal.applicationNo}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5">
                 Number and Memorandum
              </td>
              <td className="border border-slate-700 px-3 py-1.5">
                <span className="font-mono font-bold">{certificate.tcNumber}</span> ({certificate.memoNo})
              </td>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5">
                Certificates Date
              </td>
              <td className="border border-slate-700 px-3 py-1.5">
                {formatDateLongBn(certificate.issueDate)}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5">
                Recipient name and relationship 
              </td>
              <td className="border border-slate-700 px-3 py-1.5">
                {recipientName
                  ? `${recipientName}${recipientRelation ? ` (${recipientRelation})` : ''}`
                  : '....................................................'}
              </td>
              <td className="border border-slate-700 bg-slate-50 font-semibold px-3 py-1.5">
                Mobile and date received
              </td>
              <td className="border border-slate-700 px-3 py-1.5">
                {recipientMobile ? (
                  <span className="font-mono text-[12.5px]">{recipientMobile}</span>
                ) : (
                  '..........................'
                )}
                {' / '}
                {isConfirmed ? formatDateLongBn(delivery.deliveryDate) : '....../....../......'}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Declaration */}
        <p className="text-[14px] leading-relaxed text-justify mt-3">
           I, the undersigned, have today received the original document of the above student.
          Transfer Certificate ( Number: <strong className="font-mono">{certificate.tcNumber}</strong>)
           Status updated.
        </p>
      </div>

      {/* Signature Row */}
      <div className="grid grid-cols-3 gap-6 pt-16 text-center text-[13px]">
        <div>
          <div className="border-t border-black pt-1.5 font-semibold">Recipient signature and date</div>
          {recipientName && <div className="text-[12px] text-slate-700 mt-0.5">{recipientName}</div>}
        </div>
        <div>
          <div className="border-t border-black pt-1.5 font-semibold">DistributionDoer Officer</div>
          <div className="text-[12px] text-slate-700 mt-0.5">
            {isConfirmed ? delivery.deliveringOfficerName : 'Name and Signature'}
          </div>
        </div>
        <div>
          <div className="border-t border-black pt-1.5 font-semibold">Institution Head / Approved EachFund</div>
          <div className="text-[12px] text-slate-700 mt-0.5">{sig.nameBn}</div>
        </div>
      </div>
    </div>
  );
};
