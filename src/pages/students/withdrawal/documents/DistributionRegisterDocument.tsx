/**
 * Transfer Certificate Distribution Register Document
 * (which abandonDocument/Letter ('s Certificate) Distribution Register).
 *
 * Strictly preserves the 8-column layout, institutional header, stacked cell structure,
 * physical signature columns, and dynamic page badge of `which abandonDocument/Letter .pdf`.
 */

import React from 'react';
import { Institution } from '../../../../types';
import { RegisterPaperSize } from '../../../../types/withdrawal';
import {
  DistributionRegisterPage,
  REGISTER_COLUMN_WIDTH_PERCENT,
  REGISTER_PAPER_METRICS,
} from '../utils/registerPagination';
import { resolveInstitutionAddressLineBn } from '../../../../services/withdrawalResolvers';

interface DistributionRegisterDocumentProps {
  institution: Institution | null | undefined;
  pages: DistributionRegisterPage[];
  paperSize?: RegisterPaperSize;
}

export const DistributionRegisterDocument: React.FC<DistributionRegisterDocumentProps> = ({
  institution,
  pages,
  paperSize = 'a4',

}) => {
  const metrics = REGISTER_PAPER_METRICS[paperSize];
  const instNameBn = institution?.nameBn || institution?.name || 'Institutions Name';
  const addressLine = resolveInstitutionAddressLineBn(institution);
  const registrationNoBn = institution?.registrationNo ? String(institution.registrationNo) : '';
  const logoUrl = institution?.logoUrl || institution?.logo;

  const subHeaderParts: string[] = [];
  if (addressLine) subHeaderParts.push(addressLine);
  if (registrationNoBn) subHeaderParts.push(` (Reg. No.): ${registrationNoBn}`);
  const subHeaderText = subHeaderParts.join(' • ');

  return (
    <div className="official-register-root space-y-6">
      {pages.map((page) => (
        <section
          key={`tc-reg-page-${page.pageNumber}`}
          className="tc-register-page-sheet register-page-sheet bg-white text-black mx-auto flex flex-col justify-between overflow-hidden"
          style={{
            width: `${metrics.pageWidthPx}px`,
            height: `${metrics.pageHeightPx}px`,
            paddingTop: `${metrics.marginTopPx}px`,
            paddingBottom: `${metrics.marginBottomPx}px`,
            paddingLeft: `${metrics.marginLeftPx}px`,
            paddingRight: `${metrics.marginRightPx}px`,
            fontFamily: "var(--font-bengali), 'Inter', serif",

            boxSizing: 'border-box',

            pageBreakAfter: page.pageNumber < page.totalPages ? 'always' : 'auto',

          }}
        >
          {/* Top Block: Institution Header + Register Title + 8-Column Table */}
          <div className="flex-1 flex flex-col min-h-0">
            {/* Institutional Header matching reference register */}
            <header className="flex items-center justify-between gap-3 pb-1.5">
              <div className="w-[62px] h-[62px] shrink-0 flex items-center justify-center">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={instNameBn}
                    className="w-[58px] h-[58px] object-contain"
                    crossOrigin="anonymous"
                  />
                ) : null}
              </div>

              <div className="flex-1 text-center">
                <h1
                  className="font-bold text-black leading-tight"
                  style={{ fontSize: '24px' }}
                >
                  {instNameBn}
                </h1>
                {subHeaderText && (
                  <p className="text-[13.5px] font-medium text-black mt-0.5 leading-snug">
                    {subHeaderText}
                  </p>
                )}
              </div>

              {/* Symmetry spacer */}
              <div className="w-[62px] shrink-0" />
            </header>

            {/* Bold Horizontal Rule */}
            <div className="w-full border-b-[2.5px] border-black mb-2" />

            {/* Register Title */}
            <div className="text-center mb-2.5">
              <h2 className="font-bold text-black leading-tight" style={{ fontSize: '19px' }}>
                Transfer certificate distribution register
              </h2>
            </div>

            {/* 8-Column Table */}
            <table
              className="w-full border-collapse table-fixed text-black"
              style={{ border: '1px solid #000000' }}
            >
              <colgroup>
                <col style={{ width: `${REGISTER_COLUMN_WIDTH_PERCENT.serial}%` }} />
                <col style={{ width: `${REGISTER_COLUMN_WIDTH_PERCENT.identity}%` }} />
                <col style={{ width: `${REGISTER_COLUMN_WIDTH_PERCENT.academic}%` }} />
                <col style={{ width: `${REGISTER_COLUMN_WIDTH_PERCENT.address}%` }} />
                <col style={{ width: `${REGISTER_COLUMN_WIDTH_PERCENT.applicationReg}%` }} />
                <col style={{ width: `${REGISTER_COLUMN_WIDTH_PERCENT.tcDeliveryContact}%` }} />
                <col style={{ width: `${REGISTER_COLUMN_WIDTH_PERCENT.recipientSignature}%` }} />
                <col style={{ width: `${REGISTER_COLUMN_WIDTH_PERCENT.headmasterSignature}%` }} />
              </colgroup>
              <thead>
                <tr className="bg-white text-center font-bold" style={{ fontSize: '13.5px' }}>
                  <th className="border border-black px-1.5 py-2 align-middle leading-snug">
                    Order
                  </th>
                  <th className="border border-black px-2 py-2 align-middle leading-snug">
                    <div>Student name</div>
                    <div>Father Name</div>
                    <div>Mother Name</div>
                  </th>
                  <th className="border border-black px-1.5 py-2 align-middle leading-snug">
                    <div>Class, Section/Division</div>
                    <div>Roll and Date of Birth</div>
                  </th>
                  <th className="border border-black px-1.5 py-2 align-middle leading-snug">
                    <div>Current Address</div>
                    <div className="font-normal text-[12.5px]">
                      (Village, Post Office, Subdivision, District)
                    </div>
                  </th>
                  <th className="border border-black px-1.5 py-2 align-middle leading-snug">
                    <div> Application date</div>
                    <div>Board stration Number</div>
                  </th>
                  <th className="border border-black px-1.5 py-2 align-middle leading-snug">
                    <div> Number</div>
                    <div>Date received</div>
                    <div>Mobile Number</div>
                  </th>
                  <th className="border border-black px-1.5 py-2 align-middle leading-snug">
                    Recipient signature
                  </th>
                  <th className="border border-black px-1.5 py-2 align-middle leading-snug">
                    <div>Head of school</div>
                    <div>Signature</div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {page.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="border border-black py-12 text-center text-[14px] text-slate-600"
                    >
                      No certificate deliveries recorded.
                    </td>
                  </tr>
                ) : (
                  page.rows.map((row) => {
                    const snap = row.record.registerSnapshot;
                    return (
                      <tr
                        key={row.deliveryId}
                        className="text-center align-middle"
                        style={{
                          fontSize: '13px',

                          lineHeight: 1.38,
                          height: `${row.estimatedHeightPx}px`,
                        }}
                      >
                        {/* 1. Serial */}
                        <td className="border border-black px-1 py-1.5 font-medium">
                          {row.serialBn}
                        </td>

                        {/* 2. Identity: Student, Father, Mother */}
                        <td className="border border-black px-2 py-1.5 break-words">
                          <div className="font-semibold">{snap.studentNameBn}</div>
                          <div>{snap.fatherNameBn}</div>
                          <div>{snap.motherNameBn}</div>
                        </td>

                        {/* 3. Academic: Class/Section, Roll, DOB */}
                        <td className="border border-black px-1.5 py-1.5 break-words">
                          <div>{snap.classSectionGroupBn || '—'}</div>
                          <div>{snap.rollBn}</div>
                          <div>{snap.dobBn}</div>
                        </td>

                        {/* 4. Present Address */}
                        <td className="border border-black px-1.5 py-1.5 break-words">
                          <div>{snap.villageBn}</div>
                          <div>{snap.postOfficeBn}</div>
                          <div>{snap.subdivisionDistrictBn}</div>
                        </td>

                        {/* 5. Application Date & Board Reg No */}
                        <td className="border border-black px-1.5 py-1.5 break-words">
                          <div>{snap.applicationDateBn}</div>
                          <div
                            style={{ fontFamily: "var(--font-english), 'Inter', sans-serif" }}
                            className="text-[12.5px] mt-0.5"
                          >
                            {snap.boardRegistrationNo}
                          </div>
                        </td>

                        {/* 6. TC No, Delivery Date, Mobile */}
                        <td className="border border-black px-1.5 py-1.5 break-words">
                          <div
                            style={{ fontFamily: "var(--font-english), 'Inter', sans-serif" }}
                            className="font-semibold text-[12.5px]"
                          >
                            {snap.tcNumber}
                          </div>
                          <div>{snap.deliveryDateBn}</div>
                          <div
                            style={{ fontFamily: "var(--font-english), 'Inter', sans-serif" }}
                            className="text-[12.5px]"
                          >
                            {snap.contactMobile}
                          </div>
                        </td>

                        {/* 7. Recipient Physical Signature Space */}
                        <td className="border border-black px-2 py-1.5" />

                        {/* 8. Headmaster Physical Signature Space */}
                        <td className="border border-black px-2 py-1.5" />
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Bottom Centered Page Number Pill (Reference: "that: 03s 01") */}
          <footer className="flex items-center justify-center pt-2 shrink-0">
            <div className="inline-flex items-center justify-center px-3.5 py-1 rounded border border-black text-[13px] font-medium text-black">
              {page.pageBadgeBn}
            </div>
          </footer>
        </section>
      ))}
    </div>
  );
};
