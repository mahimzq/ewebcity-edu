/**
 * Official Transfer Certificate (which abandonDocument/Letter) Renderer.
 * Reconstructed dynamically to match the structural layout and typographic hierarchy of `TC Out.pdf`
 * using live verified snapshot data — zero static background images or hardcoded institutional text.
 */

import React from 'react';
import { PremiumDocumentFrame, initialsOf } from '../../../../components/common/PremiumDocumentFrame';
import { QRCodeSVG } from 'qrcode.react';
import { TransferCertificateRecord, TransferCopyType } from '../../../../types/withdrawal';
import { COPY_TYPE_LABELS_BN } from '../../../../services/withdrawalDefaults';
import { formatDateLongBn } from '../../../../services/withdrawalResolvers';

interface TransferCertificateDocumentProps {
  certificate: TransferCertificateRecord;
  copyTypeOverride?: TransferCopyType;
  includeDigitalSignatureOverride?: boolean;
}

export const TransferCertificateDocument: React.FC<TransferCertificateDocumentProps> = ({
  certificate,
  copyTypeOverride,
  includeDigitalSignatureOverride,
}) => {
  const snap = certificate.snapshot;
  const inst = snap.institution;
  const student = snap.student;
  const sig = snap.signatory;

  const effectiveCopyType: TransferCopyType =
    certificate.status === 'revoked'

      ? 'revoked'
      : copyTypeOverride || certificate.copyType || 'original';

  const copyBadgeLabel = COPY_TYPE_LABELS_BN[effectiveCopyType] || 'Original';
  const showDigitalSignature =
    includeDigitalSignatureOverride !== undefined
      ? includeDigitalSignatureOverride
      : snap.includeDigitalSignature;

  const isRevoked = certificate.status === 'revoked' || effectiveCopyType === 'revoked';

  // Assemble institutional code line dynamically (omits missing optional codes cleanly)
  const codeSegments: string[] = [];
  if (inst.establishedYear) {
    codeSegments.push(`Est. ${String(inst.establishedYear)}`);
  }
  if (inst.registrationNo) codeSegments.push(`Reg. No.: ${inst.registrationNo}`);

  const contactSegments: string[] = [];
  if (inst.website) contactSegments.push(`Website: ${inst.website}`);
  if (inst.email) contactSegments.push(`Email: ${inst.email}`);
  if (inst.mobile) contactSegments.push(`Mobile: ${inst.mobile}`);

  // Privacy-preserving QR payload: opaque verification URL (if configured) or opaque verification token
  const qrPayload =
    certificate.verificationUrl || `EWC-TC:${certificate.verificationToken}`;

  const issueDateBn = formatDateLongBn(certificate.issueDate);

  return (
    <div
      className="relative bg-white text-black mx-auto select-text overflow-hidden flex flex-col justify-between"
      style={{
        width: '794px',

        minHeight: '1123px',

        padding: '42px 56px 36px 56px',

        fontFamily: "var(--font-bengali), 'Inter', serif",

        boxSizing: 'border-box',

      }}
    >
      <PremiumDocumentFrame seal={initialsOf(inst.nameEn || inst.nameBn)} />
      {/* Revoked diagonal stamp when applicable */}
      {isRevoked && (
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
          aria-label="Cancelled certificate"
        >
          <div className="border-4 border-rose-700/75 text-rose-700/80 px-10 py-3 rounded-lg -rotate-25 text-4xl font-black tracking-widest bg-white/70">
            CANCELLED / REVOKED
          </div>
        </div>
      )}

      {/* Main Content Wrapper */}
      <div className="relative z-10 flex-1 flex flex-col">
        {/* Copy badge */}
        <div className="flex justify-end mb-1">
          <div
            className="inline-flex items-center justify-center px-6 py-1 rounded-md border-[1.5px] text-[15px] font-bold tracking-wide"
            style={{
              borderColor: isRevoked ? '#b91c1c' : '#0B2E6B',

              backgroundColor: isRevoked ? '#fef2f2' : '#F2F6FF',

              color: isRevoked ? '#991b1b' : '#0B2E6B',

            }}
          >
            {copyBadgeLabel}
          </div>
        </div>

        {/* Institutional Header (Logo Left + Centered Details) */}
        <div className="flex items-center justify-between gap-3 pb-2">
          <div className="w-[92px] h-[92px] shrink-0 flex items-center justify-center">
            {inst.logoUrl ? (
              <img
                src={inst.logoUrl}
                alt={inst.nameBn}
                className="w-[86px] h-[86px] object-contain"
                crossOrigin="anonymous"
              />
            ) : (
              <div className="w-[78px] h-[78px] rounded-full border-[3px] border-[#C8A24A] bg-[#0B2E6B] flex items-center justify-center text-[10px] font-bold text-white text-center p-1">
                {inst.registrationNo || 'Logo'}
              </div>
            )}
          </div>

          <div className="flex-1 text-center">
            <h1
              className="font-black leading-tight tracking-tight text-[#0B2E6B]"
              style={{ fontSize: '30px' }}
            >
              {inst.nameEn || inst.nameBn}
            </h1>
            {inst.addressBn && (
              <p className="text-[13.5px] font-medium text-black mt-0.5 leading-snug">
                {inst.addressBn}
              </p>
            )}
            {codeSegments.length > 0 && (
              <p
                className="text-[12.5px] font-medium text-black mt-0.5 leading-snug"
                style={{ fontFamily: "var(--font-english), 'Inter', var(--font-bengali), sans-serif" }}
              >
                {codeSegments.join(', ')}
              </p>
            )}
            {contactSegments.length > 0 && (
              <p
                className="text-[12px] text-black mt-0.5 leading-snug"
                style={{ fontFamily: "var(--font-english), 'Inter', sans-serif" }}
              >
                {contactSegments.join(', ')}
              </p>
            )}
          </div>

          {/* Right symmetry spacer */}
          <div className="w-[52px] shrink-0" />
        </div>

        {/* Thick Black Separator Line */}
        <div className="w-full mt-1.5" style={{ height: 3, background: '#0B2E6B' }} />
        <div className="w-full mt-[2px]" style={{ height: 1, background: '#C8A24A' }} />

        {/* Memo No (Left) & Issue Date (Right) */}
        <div className="flex items-center justify-between text-[13px] font-medium text-black pt-1.5">
          <div>
            /Memorandum No.- <span className="font-semibold">{certificate.memoNo}</span>
          </div>
          <div>
            Date <span className="font-semibold">{issueDateBn}</span>
          </div>
        </div>

        {/* Certificate Title */}
        <div className="text-center mt-8 mb-8">
          <h2
            className="font-black tracking-wide leading-tight"
            style={{ fontSize: '32px', color: '#0B2E6B', letterSpacing: '0.08em' }}
          >
            TRANSFER CERTIFICATE
          </h2>
          <div className="flex items-center justify-center gap-3 mt-2" aria-hidden="true">
            <span style={{ height: 1, width: 110, background: 'linear-gradient(90deg, transparent, #C8A24A)' }} />
            <span style={{ width: 8, height: 8, transform: 'rotate(45deg)', background: '#C8A24A' }} />
            <span style={{ height: 1, width: 110, background: 'linear-gradient(270deg, transparent, #C8A24A)' }} />
          </div>
          <p
            className="font-bold mt-1 tracking-wide"
            style={{
              fontSize: '19px',

              color: '#3A4A6B',

              fontFamily: "var(--font-english), 'Inter', serif",
            }}
          >
            School Leaving / Transfer Certificate
          </p>
        </div>

        {/* Certificate Body with Restrained Institution Logo Watermark */}
        <div className="relative flex-1 flex flex-col justify-between">
          {inst.logoUrl && (
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
              style={{ zIndex: 0, top: '-12px' }}
              aria-hidden="true"
            >
              <img
                src={inst.logoUrl}
                alt=""
                crossOrigin="anonymous"
                className="w-[290px] h-[290px] object-contain"
                style={{ opacity: 0.11 }}
              />
            </div>
          )}

          <div
            className="relative z-10 text-black text-justify space-y-4"
            style={{ fontSize: '16.5px', lineHeight: 1.9 }}
          >
            <p style={{ textIndent: '2.5em' }}>
              This is to certify that{' '}
              <strong className="font-bold">
                {student.nameEn || student.nameBn}
              </strong>
              , child of{' '}
              <strong className="font-bold">
                {student.fatherNameEn || student.fatherNameBn || '—'}
              </strong>
              {' '}and{' '}
              <strong className="font-bold">
                {student.motherNameEn || student.motherNameBn || '—'}
              </strong>
              {student.presentAddress.formattedBn
                ? `, ${student.presentAddress.formattedBn}. `
                : '. '}
              {snap.academic.narrativeBn}
            </p>

            <p>
              {snap.financial.statementBn && <>{snap.financial.statementBn} </>}
              {snap.withdrawal.reasonNarrativeBn}
            </p>

            <p className="text-center pt-1">
              We wish the student every success in the future.
            </p>

            {/* Reason for leaving checkboxes */}
            <div className="pt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-[16px]">
              <span className="font-semibold">Reason for leaving:</span>
              {snap.withdrawal.checkboxReasons.map((item) => (
                <span key={item.id} className="inline-flex items-center gap-2">
                  <span
                    className="inline-flex items-center justify-center w-[16px] h-[16px] border-[1.5px] border-black text-black shrink-0"
                    style={{ lineHeight: 1 }}
                  >
                    {item.checked ? (
                      <svg viewBox="0 0 12 12" className="w-3 h-3" fill="none">
                        <path
                          d="M2 6.2L4.7 9L10 3"
                          stroke="#000000"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : null}
                  </span>
                  <span>{item.labelBn}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Bottom QR + Signature Row */}
          <div className="relative z-10 flex items-end justify-between pt-14 pb-6">
            {/* Left: Privacy-safe QR Verification Code */}
            <div className="flex flex-col items-center">
              <div className="p-1.5 bg-white border border-slate-200 rounded">
                <QRCodeSVG value={qrPayload} size={88} level="M" includeMargin={false} />
              </div>
              <span
                className="text-[10.5px] text-slate-700 mt-1 font-medium"
                style={{ fontFamily: "var(--font-english), 'Inter', monospace" }}
              >
                TC No: {certificate.tcNumber}
              </span>
            </div>

            {/* Right: Institution Head Signature Block */}
            <div className="text-center min-w-[230px]">
              <div className="h-[58px] flex items-end justify-center mb-1">
                {showDigitalSignature && sig.signatureImageUrl ? (
                  <img
                    src={sig.signatureImageUrl}
                    alt={sig.nameBn}
                    className="max-h-[52px] max-w-[170px] object-contain"
                    crossOrigin="anonymous"
                  />
                ) : null}
              </div>
              <div className="text-[15.5px] font-bold text-black leading-snug">
                {sig.nameBn}
              </div>
              <div className="text-[14.5px] font-medium text-black leading-snug">
                {sig.designationBn}
              </div>
              <div className="text-[14.5px] font-medium text-black leading-snug">
                {sig.institutionNameBn}
              </div>
              {sig.institutionAddressShortBn && (
                <div className="text-[14px] text-black leading-snug">
                  {sig.institutionAddressShortBn}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Footer Strip matching reference PDF */}
      <div
        className="relative z-10 flex items-center justify-between text-[11.5px] mt-4"
        style={{
          fontFamily: "var(--font-english), 'Inter', sans-serif",
          backgroundColor: '#f1f5f9',

          minHeight: '28px',

        }}
      >
        <div className="flex items-center">
          <div
            className="self-stretch"
            style={{ width: '92px', minHeight: '28px', backgroundColor: '#b4c6e7' }}
          />
          <span className="px-3 py-1 text-slate-800 font-medium">
            Prepared by eWebCity Edu – Education Management System (eWebCity Edu.com)
          </span>
        </div>
        {inst.website && (
          <span className="px-4 py-1 font-bold text-slate-900">{inst.website}</span>
        )}
      </div>
    </div>
  );
};
