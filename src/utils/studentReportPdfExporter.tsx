/**
 * Direct PDF Exporter for Student Enrollment & Verification Reports:
 * - Document Verification Report PDF (Single & Batch, 1 student per A4 page)
 * - Full Student Profile & Enrollment Dossier Report PDF (A4 Portrait, auto multi-page if needed)
 *
 * Uses the existing eWebCity Edu stack (`html-to-image` + `jsPDF` + `savePdfWithFilePicker`)
 * so Bengali HarfBuzz conjuncts render identically to screen without browser `window.print()`.
 */

import React from 'react';
import { createRoot } from 'react-dom/client';
import { jsPDF } from 'jspdf';
import { toJpeg } from 'html-to-image';
import { Institution, Language, MasterLookupItem, StaffMember, Student } from '../types';
import { savePdfWithFilePicker } from './pdfGenerator';
import { normalizeStudentSiblings } from './enrollmentHelpers';
import { getStudentFacilityLabels } from './specialFacilityUtils';

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

async function waitForFontsAndImages(container: HTMLElement): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore timeout
    }
  }
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        setTimeout(done, 2500);
      });
    })
  );
  await new Promise((r) => setTimeout(r, 100));
}

function resolveHeadmasterSignature(
  institution: Institution | null | undefined,
  staff: StaffMember[] = []
): { signatureUrl?: string; name?: string; title?: string } {
  const headTeacher = (staff || []).find(
    (s) =>
      s.designationId === 'des_head_teacher' ||
      s.designation === 'Head Teacher' ||
     s.designationBn === 'Head of School'

  );
  return {
    signatureUrl: headTeacher?.signaturePhoto || institution?.headmasterSignature || undefined,
    name: headTeacher?.nameBn || headTeacher?.name || institution?.headmasterNameBn || institution?.headmasterName,
    title: headTeacher?.designationBn || institution?.headmasterTitleBn || 'Head of School',

  };
}

function formatNum(val: string | number | undefined | null, isBn: boolean): string {
  if (val === undefined || val === null || String(val).trim() === '') return '—';
  const s = String(val).trim();
  return isBn ? String(s) : s;
}

function formatYesNo(val: boolean | undefined, isBn: boolean): { text: string; bg: string; color: string; border: string } {
  if (val === true) {
    return {
      text: 'Yes',

      bg: '#ecfdf5',

      color: '#047857',

      border: '#a7f3d0',

    };
  }
  if (val === false) {
    return {
      text: 'No',

      bg: '#fff1f2',

      color: '#be123c',

      border: '#fecdd3',

    };
  }
  return {
    text: 'Not Verified',

    bg: '#f8fafc',

    color: '#64748b',

    border: '#e2e8f0',

  };
}

interface VerificationSheetProps {
  student: Student;
  institution: Institution;
  language: Language;
  staff?: StaffMember[];
}

const VerificationReportPage: React.FC<VerificationSheetProps> = ({
  student,
  institution,
  language,
  staff = [],
}) => {
  const isBn = language === 'bn';
  const dv = student.documentVerification || {};
  const headSig = resolveHeadmasterSignature(institution, staff);

  const criteria = [
    {
      no: '1',

      question: 'Has both Bengali & English Birth Certificate?',

      value: dv.hasBirthCertBnEn,
      invertColor: false,
    },
    {
      no: '2',

      question: isBn
        ? 'Does the name of the father on the ID document match the birth registration?'
        : "Birth certificate matches Father's NID?",
      value: dv.fatherNidMatch,
      invertColor: false,
    },
    {
      no: '3',

      question: isBn
        ? 'Does the name of the mother on the ID document match the birth registration?'
        : "Birth certificate matches Mother's NID?",
      value: dv.motherNidMatch,
      invertColor: false,
    },
    {
      no: '4',

      question: 'Are there any specific anomalies?',

      value: dv.hasAnomalies,
      invertColor: true,
      details: dv.hasAnomalies ? dv.anomaliesDetails : undefined,
    },
  ];

  const todayFormatted = isBn
    ? String(new Date().toLocaleDateString('en-GB'))
    : new Date().toLocaleDateString('en-GB');

  return (
    <div
      style={{
        width: `${A4_WIDTH_PX}px`,
        minHeight: `${A4_HEIGHT_PX}px`,
        backgroundColor: '#ffffff',

        color: '#0f172a',

        padding: '38px 42px',

        boxSizing: 'border-box',

        fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
        display: 'flex',

        flexDirection: 'column',

        justifyContent: 'space-between',

      }}
    >
      <div>
        {/* Institution Header */}
        <div
          style={{
            textAlign: 'center',

            paddingBottom: '16px',

            borderBottom: '2.5px solid #0f172a',

          }}
        >
          {(institution.logoUrl || institution.logo) && (
            <img
              src={institution.logoUrl || institution.logo}
              alt="Logo"
              style={{
                width: '56px',

                height: '56px',

                objectFit: 'contain',

                margin: '0 auto 8px',

                display: 'block',

              }}
            />
          )}
          <div style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', lineHeight: 1.25 }}>
            {isBn ? institution.nameBn || institution.name : institution.name}
          </div>
          <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>
            {isBn ? institution.addressBn || institution.address : institution.address}
          </div>
          <div
            style={{
              display: 'flex',

              justifyContent: 'center',

              gap: '14px',

              flexWrap: 'wrap',

              fontSize: '11px',

              color: '#475569',

              marginTop: '6px',

            }}
          >
            {institution.registrationNo && (
              <span>
                <strong>Reg. No.:</strong> {formatNum(institution.registrationNo, isBn)}
              </span>
            )}
            {institution.mobile && (
              <span>
                <strong>{'Mobile:'}</strong> {formatNum(institution.mobile, isBn)}
              </span>
            )}
            {institution.email && (
              <span>
                <strong>{'Email:'}</strong> {institution.email}
              </span>
            )}
          </div>
          <div
            style={{
              display: 'inline-block',

              marginTop: '14px',

              padding: '6px 20px',

              backgroundColor: '#0f172a',

              color: '#ffffff',

              borderRadius: '9999px',

              fontSize: '13px',

              fontWeight: 700,
              letterSpacing: '0.02em',

            }}
          >
            {'STUDENT DOCUMENT VERIFICATION REPORT'}
          </div>
        </div>

        {/* Student Overview Card */}
        <div
          style={{
            marginTop: '20px',

            padding: '14px 16px',

            backgroundColor: '#f8fafc',

            border: '1px solid #cbd5e1',

            borderRadius: '10px',

            display: 'flex',

            justifyContent: 'space-between',

            alignItems: 'center',

            gap: '16px',

          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            {student.photo || student.photoUrl ? (
              <img
                src={student.photo || student.photoUrl}
                alt={student.name || 'Student'}
                style={{
                  width: '74px',

                  height: '74px',

                  borderRadius: '10px',

                  objectFit: 'cover',

                  border: '2px solid #ffffff',

                }}
              />
            ) : (
              <div
                style={{
                  width: '74px',

                  height: '74px',

                  borderRadius: '10px',

                  backgroundColor: '#e0e7ff',

                  border: '1px solid #c7d2fe',

                  display: 'flex',

                  alignItems: 'center',

                  justifyContent: 'center',

                  fontSize: '24px',

                  fontWeight: 700,
                  color: '#4338ca',

                }}
              >
                {(student.nameBn || student.name || 'S').charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <div style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                {isBn
                  ? `${student.nameBn || student.name || '—'}${student.name && student.nameBn && student.name !== student.nameBn ? ` (${student.name})` : ''}`
                  : `${student.name || student.nameBn || '—'}`}
              </div>
              <div style={{ fontSize: '11.5px', color: '#334155', marginTop: '4px', lineHeight: 1.65 }}>
                <div>
                  <strong>{'Student ID:'}</strong> {student.studentId || '—'}
                </div>
                <div>
                  <strong>{'Class:'}</strong> {student.class || '—'} &nbsp;|&nbsp;{' '}
                  <strong>{'Section:'}</strong> {student.section || '—'} &nbsp;|&nbsp;{' '}
                  <strong>{'Roll:'}</strong> {formatNum(student.roll, isBn)}
                </div>
                <div>
                  <strong>{'Group:'}</strong> {student.group || '—'} &nbsp;|&nbsp;{' '}
                  <strong>{'Year/Session:'}</strong>{' '}
                  {formatNum(student.year || student.session, isBn)}
                </div>
              </div>
            </div>
          </div>

          <div
            style={{
              backgroundColor: '#ffffff',

              border: '1px solid #e2e8f0',

              borderRadius: '8px',

              padding: '10px 12px',

              fontSize: '11.5px',

              lineHeight: 1.65,
              minWidth: '225px',

            }}
          >
            <div>
              <span style={{ color: '#64748b' }}>{'Birth Reg No:'}</span>{' '}
              <strong>{formatNum(student.birthRegistrationNo, isBn)}</strong>
            </div>
            <div>
              <span style={{ color: '#64748b' }}>{'Date of Birth:'}</span>{' '}
              <strong>{formatNum(student.dateOfBirth, isBn)}</strong>
            </div>
            <div>
              <span style={{ color: '#64748b' }}>{'Father:'}</span>{' '}
              <strong>
                {isBn
                  ? student.fatherNameBn || student.fatherName || '—'
                  : student.fatherName || student.fatherNameBn || '—'}
              </strong>
            </div>
            <div>
              <span style={{ color: '#64748b' }}>{'Mother:'}</span>{' '}
              <strong>
                {isBn
                  ? student.motherNameBn || student.motherName || '—'
                  : student.motherName || student.motherNameBn || '—'}
              </strong>
            </div>
          </div>
        </div>

        {/* Checklist Table */}
        <div style={{ marginTop: '22px' }}>
          <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '10px' }}>
            {'Verification Checklist & Observations'}
          </div>
          <table
            style={{
              width: '100%',

              borderCollapse: 'collapse',

              fontSize: '12px',

              border: '1px solid #cbd5e1',

            }}
          >
            <thead>
              <tr style={{ backgroundColor: '#f1f5f9', color: '#1e293b' }}>
                <th style={{ padding: '10px 8px', width: '44px', textAlign: 'center', border: '1px solid #cbd5e1' }}>
                  {'#'}
                </th>
                <th style={{ padding: '10px 12px', textAlign: 'left', border: '1px solid #cbd5e1' }}>
                  {'Verification Criteria'}
                </th>
                <th style={{ padding: '10px 8px', width: '130px', textAlign: 'center', border: '1px solid #cbd5e1' }}>
                  {'Status'}
                </th>
              </tr>
            </thead>
            <tbody>
              {criteria.map((row) => {
                let badge = formatYesNo(row.value, isBn);
                if (row.invertColor && row.value === true) {
                  badge = {
                    text: 'Yes',

                    bg: '#fffbeb',

                    color: '#92400e',

                    border: '#fde68a',

                  };
                } else if (row.invertColor && row.value === false) {
                  badge = {
                    text: 'No',

                    bg: '#ecfdf5',

                    color: '#047857',

                    border: '#a7f3d0',

                  };
                }
                return (
                  <tr key={row.no}>
                    <td style={{ padding: '11px 8px', textAlign: 'center', fontWeight: 700, border: '1px solid #cbd5e1', color: '#475569' }}>
                      {row.no}
                    </td>
                    <td style={{ padding: '11px 12px', border: '1px solid #cbd5e1', fontWeight: 500 }}>
                      <div>{row.question}</div>
                      {row.details && (
                        <div
                          style={{
                            marginTop: '6px',

                            padding: '6px 8px',

                            backgroundColor: '#fffbeb',

                            border: '1px solid #fde68a',

                            borderRadius: '6px',

                            fontSize: '11px',

                            color: '#78350f',

                          }}
                        >
                          <strong>{'Details:'}</strong> {row.details}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '11px 8px', textAlign: 'center', border: '1px solid #cbd5e1' }}>
                      <span
                        style={{
                          display: 'inline-block',

                          padding: '3px 12px',

                          borderRadius: '6px',

                          fontSize: '11.5px',

                          fontWeight: 700,
                          backgroundColor: badge.bg,
                          color: badge.color,
                          border: `1px solid ${badge.border}`,
                        }}
                      >
                        {badge.text}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Special Note */}
        <div
          style={{
            marginTop: '18px',

            padding: '12px 14px',

            backgroundColor: '#f8fafc',

            border: '1px solid #cbd5e1',

            borderRadius: '8px',

            fontSize: '12px',

          }}
        >
          <div style={{ fontWeight: 700, color: '#0f172a' }}>
            {'5. Special Note for Student:'}
          </div>
          <div style={{ marginTop: '4px', color: '#334155', lineHeight: 1.5 }}>
            {dv.specialNote || ('No special notes recorded.')}
          </div>
        </div>

        {/* Certification Statement */}
        <div
          style={{
            marginTop: '18px',

            padding: '12px 14px',

            backgroundColor: '#f8fafc',

            border: '1px solid #e2e8f0',

            borderRadius: '8px',

            fontSize: '11.5px',

            color: '#334155',

            lineHeight: 1.7,
            textAlign: 'justify',

          }}
        >
          {'This is to certify that the submitted certificates, national identity cards, and relevant documents of the above-mentioned student have been carefully verified in accordance with institutional admission and document verification policy.'}
        </div>
      </div>

      {/* Signatures Footer */}
      <div
        style={{
          paddingTop: '24px',

          borderTop: '1px solid #e2e8f0',

          display: 'grid',

          gridTemplateColumns: '1fr 1fr',

          gap: '40px',

          textAlign: 'center',

          fontSize: '11.5px',

        }}
      >
        <div>
          <div
            style={{
              height: '46px',

              borderBottom: '1px dashed #64748b',

              width: '200px',

              margin: '0 auto 6px',

              display: 'flex',

              alignItems: 'flex-end',

              justifyContent: 'center',

              paddingBottom: '4px',

              color: '#64748b',

              fontSize: '10.5px',

            }}
          >
            {dv.verifiedBy || ''}
          </div>
          <div style={{ fontWeight: 700, color: '#0f172a' }}>
            {'Signature of Verifying Officer'}
          </div>
          <div style={{ color: '#64748b', marginTop: '2px' }}>{dv.verifiedAt || todayFormatted}</div>
        </div>

        <div>
          <div
            style={{
              height: '46px',

              borderBottom: '1px dashed #64748b',

              width: '200px',

              margin: '0 auto 6px',

              display: 'flex',

              alignItems: 'flex-end',

              justifyContent: 'center',

              paddingBottom: '2px',

            }}
          >
            {headSig.signatureUrl && (
              <img
                src={headSig.signatureUrl}
                alt="Signature"
                style={{ maxHeight: '40px', maxWidth: '150px', objectFit: 'contain' }}
              />
            )}
          </div>
          <div style={{ fontWeight: 700, color: '#0f172a' }}>
            {'Head of Institution Signature & Seal'}
          </div>
          <div style={{ color: '#64748b', marginTop: '2px' }}>
            {isBn ? institution.nameBn || institution.name : institution.name}
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Generates and downloads a real PDF for one or more students' Document Verification Reports.
 * Completely replaces `window.print()`.
 */
export async function downloadDocumentVerificationReportPdf(
  students: Student[],
  institution: Institution,
  language: Language = 'bn',

  staff: StaffMember[] = []
): Promise<boolean> {
  if (!students || students.length === 0) return false;

  const staging = document.createElement('div');
  staging.style.position = 'fixed';
  staging.style.left = '-10000px';
  staging.style.top = '0';
  staging.style.width = `${A4_WIDTH_PX}px`;
  staging.style.background = '#ffffff';
  staging.style.zIndex = '-9999';
  document.body.appendChild(staging);

  const root = createRoot(staging);
  try {
    const pdf = new jsPDF({
      orientation: 'portrait',

      unit: 'mm',

      format: 'a4',

      compress: true,
    });
    const pdfW = pdf.internal.pageSize.getWidth();
    const pdfH = pdf.internal.pageSize.getHeight();

    for (let i = 0; i < students.length; i++) {
      if (i > 0) pdf.addPage('a4', 'portrait');
      root.render(
        <VerificationReportPage
          student={students[i]}
          institution={institution}
          language={language}
          staff={staff}
        />
      );
      await waitForFontsAndImages(staging);
      const target = (staging.firstElementChild as HTMLElement) || staging;
      const dataUrl = await toJpeg(target, {
        quality: 0.96,
        pixelRatio: 2,
        backgroundColor: '#ffffff',

        cacheBust: true,
        width: A4_WIDTH_PX,
        height: Math.max(A4_HEIGHT_PX, target.scrollHeight),
      });
      pdf.addImage(dataUrl, 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
    }

    const filename =
      students.length === 1
        ? `Document_Verification_${(students[0].studentId || students[0].id || 'Student').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`
        : `Document_Verification_Batch_${students.length}_Students.pdf`;

    return await savePdfWithFilePicker(pdf, filename);
  } finally {
    root.unmount();
    if (staging.parentNode) staging.parentNode.removeChild(staging);
  }
}

interface FullStudentReportProps {
  student: Student;
  institution: Institution;
  language: Language;
  staff?: StaffMember[];
  facilities?: MasterLookupItem[];
}

const SectionHeading: React.FC<{ title: string }> = ({ title }) => (
  <div
    style={{
      backgroundColor: '#1e293b',

      color: '#ffffff',

      fontSize: '11.5px',

      fontWeight: 700,
      padding: '5px 10px',

      borderRadius: '5px',

      marginBottom: '6px',

      marginTop: '11px',

      letterSpacing: '0.02em',

    }}
  >
    {title}
  </div>
);

const InfoGrid: React.FC<{ rows: Array<{ label: string; value: string }> }> = ({ rows }) => (
  <table
    style={{
      width: '100%',

      borderCollapse: 'collapse',

      fontSize: '11px',

      border: '1px solid #cbd5e1',

    }}
  >
    <tbody>
      {Array.from({ length: Math.ceil(rows.length / 2) }).map((_, rowIdx) => {
        const left = rows[rowIdx * 2];
        const right = rows[rowIdx * 2 + 1];
        return (
          <tr key={rowIdx}>
            <td style={{ padding: '4.5px 8px', backgroundColor: '#f8fafc', fontWeight: 600, color: '#475569', width: '19%', border: '1px solid #e2e8f0' }}>
              {left.label}
            </td>
            <td style={{ padding: '4.5px 8px', color: '#0f172a', fontWeight: 500, width: '31%', border: '1px solid #e2e8f0' }}>
              {left.value || '—'}
            </td>
            {right ? (
              <>
                <td style={{ padding: '4.5px 8px', backgroundColor: '#f8fafc', fontWeight: 600, color: '#475569', width: '19%', border: '1px solid #e2e8f0' }}>
                  {right.label}
                </td>
                <td style={{ padding: '4.5px 8px', color: '#0f172a', fontWeight: 500, width: '31%', border: '1px solid #e2e8f0' }}>
                  {right.value || '—'}
                </td>
              </>
            ) : (
              <td colSpan={2} style={{ padding: '4.5px 8px', border: '1px solid #e2e8f0' }} />
            )}
          </tr>
        );
      })}
    </tbody>
  </table>
);

const FullStudentReportDocument: React.FC<FullStudentReportProps> = ({
  student,
  institution,
  language,
  staff = [],
  facilities = [],
}) => {
  const isBn = language === 'bn';
  const dv = student.documentVerification || {};
  const siblings = normalizeStudentSiblings(student);
  const facilityLabels = getStudentFacilityLabels(student, facilities, isBn);
  const headSig = resolveHeadmasterSignature(institution, staff);

  const permAddressParts = [
    student.houseNo,
    student.quarter,
    student.villageBn || student.village,
    student.postOfficeBn || student.postOffice,
    student.localityBn || student.locality,
    student.subdivisionBn || student.subdivision,
    student.districtBn || student.district,
    student.divisionBn || student.division,
  ].filter(Boolean);

  const presAddressParts = student.isAddressSame
    ? permAddressParts
    : [
        student.presentHouseNo,
        student.presentQuarter,
        student.presentVillage,
        student.presentPostOffice,
        student.presentLocality,
        student.presentSubdivision,
        student.presentDistrict,
        student.presentDivision,
      ].filter(Boolean);

  const todayFormatted = isBn
    ? String(new Date().toLocaleDateString('en-GB'))
    : new Date().toLocaleDateString('en-GB');

  const yn = (v?: boolean) => (v === true ? ('Yes') : v === false ? ('No') : 'N/A');

  return (
    <div
      style={{
        width: `${A4_WIDTH_PX}px`,
        backgroundColor: '#ffffff',

        color: '#0f172a',

        padding: '28px 34px',

        boxSizing: 'border-box',

        fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
      }}
    >
      {/* Letterhead */}
      <div
        style={{
          display: 'flex',

          alignItems: 'center',

          justifyContent: 'space-between',

          paddingBottom: '12px',

          borderBottom: '2.5px solid #0f172a',

          gap: '12px',

        }}
      >
        <div style={{ width: '72px', display: 'flex', justifyContent: 'center' }}>
          {(institution.logoUrl || institution.logo) && (
            <img
              src={institution.logoUrl || institution.logo}
              alt="Logo"
              style={{ width: '58px', height: '58px', objectFit: 'contain' }}
            />
          )}
        </div>
        <div style={{ flex: 1, textAlign: 'center' }}>
          <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>
            {isBn ? institution.nameBn || institution.name : institution.name}
          </div>
          <div style={{ fontSize: '11px', color: '#475569', marginTop: '3px' }}>
            {isBn ? institution.addressBn || institution.address : institution.address}
          </div>
          <div style={{ fontSize: '10.5px', color: '#475569', marginTop: '3px' }}>
            {institution.registrationNo ? `Reg. No.: ${formatNum(institution.registrationNo, isBn)}` : ''}
            {institution.mobile ? ` • ${'Mobile:'} ${formatNum(institution.mobile, isBn)}` : ''}
          </div>
          <div
            style={{
              display: 'inline-block',

              marginTop: '8px',

              padding: '3px 16px',

              backgroundColor: '#1e1b4b',

              color: '#ffffff',

              borderRadius: '9999px',

              fontSize: '11.5px',

              fontWeight: 700,
            }}
          >
            {'COMPLETE STUDENT ENROLLMENT REPORT'}
          </div>
        </div>
        <div style={{ width: '74px', display: 'flex', justifyContent: 'flex-end' }}>
          {student.photo || student.photoUrl ? (
            <img
              src={student.photo || student.photoUrl}
              alt="Student"
              style={{
                width: '70px',

                height: '82px',

                objectFit: 'cover',

                borderRadius: '6px',

                border: '1.5px solid #94a3b8',

              }}
            />
          ) : (
            <div
              style={{
                width: '70px',

                height: '82px',

                borderRadius: '6px',

                border: '1px dashed #94a3b8',

                backgroundColor: '#f8fafc',

                display: 'flex',

                alignItems: 'center',

                justifyContent: 'center',

                fontSize: '10px',

                color: '#94a3b8',

              }}
            >
              {'No Photo'}
            </div>
          )}
        </div>
      </div>

      {/* 1. Academic & Basic */}
      <SectionHeading title={'1. Academic & Basic Information'} />
      <InfoGrid
        rows={[
          { label: 'Name (Alternate)', value: student.nameBn || '—' },
          { label: 'Name (English)', value: student.name || '—' },
          { label: 'Student ID', value: student.studentId || '—' },
          { label: 'Form Serial No', value: formatNum(student.formNo, isBn) },
          { label: 'Class', value: student.class || '—' },
          { label: 'Class Roll', value: formatNum(student.roll, isBn) },
          { label: 'Group', value: student.group || '—' },
          { label: 'Section', value: student.section || '—' },
          { label: 'Admission Year', value: formatNum(student.year || student.admissionYear, isBn) },
          { label: 'Session', value: formatNum(student.session, isBn) },
          { label: 'Application Date', value: formatNum(student.applicationDate, isBn) },
          { label: 'Status', value: student.status || ('Active') },
        ]}
      />

      {/* 2. Personal & Demographics */}
      <SectionHeading title={'2. Personal & Demographic Details'} />
      <InfoGrid
        rows={[
          { label: 'Birth Reg. No', value: formatNum(student.birthRegistrationNo, isBn) },
          { label: 'Date of Birth', value: formatNum(student.dateOfBirth, isBn) },
          { label: 'Gender', value: student.gender || '—' },
          { label: 'Religion', value: student.religion || '—' },
          { label: 'Blood Group', value: student.bloodGroup || '—' },
          { label: 'Nationality', value: student.nationality || '—' },
          { label: 'Marital Status', value: student.maritalStatus || '—' },
          { label: 'Disability', value: student.disability || '—' },
        ]}
      />

      {/* 3. Address */}
      <SectionHeading title={'3. Permanent & Present Address'} />
      <InfoGrid
        rows={[
          { label: 'Permanent Address', value: permAddressParts.join(', ') || '—' },
          { label: 'Present Address', value: presAddressParts.join(', ') || '—' },
          { label: 'Quarter / Area', value: student.quarter || '—' },
          { label: 'House Name', value: student.houseNo || '—' },
        ]}
      />

      {/* 4. Parents */}
      <SectionHeading title={'4. Parents Information'} />
      <InfoGrid
        rows={[
          { label: 'Parents Status', value: student.parentsStatus || '—' },
          {
            label: 'Context',

            value:
              student.familyContext === 'rural'

                ? 'Rural'
                : student.familyContext === 'urban'
                ? 'Urban'
                : '—',
          },
          { label: 'Father Name (Bn)', value: student.fatherNameBn || '—' },
          { label: 'Father Name (En)', value: student.fatherName || '—' },
          {
            label: 'Father NID',

            value:
              student.fatherNidStatus === 'unavailable'

                ? 'Unavailable'
                : formatNum(student.fatherNid, isBn),
          },
          { label: 'Father Mobile', value: formatNum(student.fatherMobile, isBn) },
          { label: 'Father Profession', value: student.fatherProfession || '—' },
          { label: 'Father Income', value: student.fatherIncome ? ` ${formatNum(student.fatherIncome, isBn)}` : '—' },
          { label: 'Mother Name (Bn)', value: student.motherNameBn || '—' },
          { label: 'Mother Name (En)', value: student.motherName || '—' },
          {
            label: 'Mother NID',

            value:
              student.motherNidStatus === 'unavailable'

                ? 'Unavailable'
                : formatNum(student.motherNid, isBn),
          },
          { label: 'Mother Mobile', value: formatNum(student.motherMobile, isBn) },
          { label: 'Mother Profession', value: student.motherProfession || '—' },
          { label: 'Mother Income', value: student.motherIncome !== undefined && student.motherIncome !== '' ? ` ${formatNum(student.motherIncome, isBn)}` : '—' },
        ]}
      />

      {/* 5. Guardian & Siblings */}
      <SectionHeading title={'5. Guardian & Sibling Information'} />
      <InfoGrid
        rows={[
          { label: 'Relation', value: student.guardianRelation || '—' },
          { label: 'Guardian Name', value: student.guardianName || student.guardianNameEn || '—' },
          { label: 'Guardian NID', value: formatNum(student.guardianNid, isBn) },
          { label: 'Guardian Mobile', value: formatNum(student.guardianMobile, isBn) },
          { label: 'Profession', value: student.guardianProfession || '—' },
          { label: 'Monthly Income', value: student.guardianIncome ? ` ${formatNum(student.guardianIncome, isBn)}` : '—' },
        ]}
      />
      {siblings.length > 0 && (
        <div style={{ marginTop: '6px', border: '1px solid #cbd5e1', borderRadius: '4px', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10.5px' }}>
            <thead>
              <tr style={{ backgroundColor: '#f1f5f9', color: '#334155' }}>
                <th style={{ padding: '4px 6px', border: '1px solid #e2e8f0', textAlign: 'left' }}>{'Sibling Name'}</th>
                <th style={{ padding: '4px 6px', border: '1px solid #e2e8f0', textAlign: 'left' }}>{'Class'}</th>
                <th style={{ padding: '4px 6px', border: '1px solid #e2e8f0', textAlign: 'left' }}>{'Group'}</th>
                <th style={{ padding: '4px 6px', border: '1px solid #e2e8f0', textAlign: 'left' }}>{'Section'}</th>
                <th style={{ padding: '4px 6px', border: '1px solid #e2e8f0', textAlign: 'center' }}>{'Roll'}</th>
              </tr>
            </thead>
            <tbody>
              {siblings.map((sb) => (
                <tr key={sb.id}>
                  <td style={{ padding: '4px 6px', border: '1px solid #e2e8f0', fontWeight: 600 }}>
                    {isBn ? sb.nameBn || sb.name : sb.name || sb.nameBn}
                  </td>
                  <td style={{ padding: '4px 6px', border: '1px solid #e2e8f0' }}>{sb.className || '—'}</td>
                  <td style={{ padding: '4px 6px', border: '1px solid #e2e8f0' }}>{sb.groupName || '—'}</td>
                  <td style={{ padding: '4px 6px', border: '1px solid #e2e8f0' }}>{sb.sectionName || '—'}</td>
                  <td style={{ padding: '4px 6px', border: '1px solid #e2e8f0', textAlign: 'center' }}>{formatNum(sb.roll, isBn)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 6. Previous Education & Payment */}
      <SectionHeading title={'6. Previous Education, Payment & Special Facilities'} />
      <InfoGrid
        rows={[
          { label: 'Previous School', value: student.prevSchoolName || '—' },
          { label: 'Previous Class', value: student.prevClass || '—' },
          { label: 'Passing Year', value: formatNum(student.prevPassingYear || student.passingYear, isBn) },
          { label: 'Board / Medium', value: student.prevBoard || student.board || '—' },
          { label: 'Prev Roll / Reg', value: [student.prevRoll, student.prevRegistrationNo].filter(Boolean).join(' / ') || '—' },
          { label: 'TC Number', value: student.prevTcNo || '—' },
          { label: 'Admission Fee', value: student.admissionPayment ? ` ${formatNum(student.admissionPayment, isBn)} (${student.paymentMethod || '—'})` : '—' },
          { label: 'Special Facilities', value: facilityLabels.length > 0 ? facilityLabels.join(', ') : ('None') },
        ]}
      />

      {/* 7. Document Verification Summary */}
      <SectionHeading title={'7. Document Verification Summary'} />
      <InfoGrid
        rows={[
          { label: 'Birth Cert (Bn & En)', value: yn(dv.hasBirthCertBnEn) },
          { label: 'Father NID Match', value: yn(dv.fatherNidMatch) },
          { label: 'Mother NID Match', value: yn(dv.motherNidMatch) },
          { label: 'Any Anomalies', value: yn(dv.hasAnomalies) },
          { label: 'Anomalies Details', value: dv.anomaliesDetails || '—' },
          { label: 'Special Note', value: dv.specialNote || '—' },
        ]}
      />

      {/* Signatures */}
      <div
        style={{
          marginTop: '28px',

          paddingTop: '14px',

          borderTop: '1px solid #cbd5e1',

          display: 'grid',

          gridTemplateColumns: '1fr 1fr 1fr',

          gap: '20px',

          textAlign: 'center',

          fontSize: '10.5px',

        }}
      >
        <div>
          <div style={{ height: '38px', borderBottom: '1px dashed #64748b', width: '160px', margin: '0 auto 5px' }} />
          <div style={{ fontWeight: 700 }}>{'Guardian Signature'}</div>
        </div>
        <div>
          <div style={{ height: '38px', borderBottom: '1px dashed #64748b', width: '160px', margin: '0 auto 5px' }} />
          <div style={{ fontWeight: 700 }}>{'Verifying Officer'}</div>
          <div style={{ color: '#64748b' }}>{todayFormatted}</div>
        </div>
        <div>
          <div
            style={{
              height: '38px',

              borderBottom: '1px dashed #64748b',

              width: '160px',

              margin: '0 auto 5px',

              display: 'flex',

              alignItems: 'flex-end',

              justifyContent: 'center',

            }}
          >
            {headSig.signatureUrl && (
              <img
                src={headSig.signatureUrl}
                alt="Signature"
                style={{ maxHeight: '34px', maxWidth: '130px', objectFit: 'contain' }}
              />
            )}
          </div>
          <div style={{ fontWeight: 700 }}>{'Head of Institution'}</div>
        </div>
      </div>
    </div>
  );
};

/**
 * Generates and downloads a complete A4 Student Enrollment & Profile Report PDF.
 * Automatically paginates cleanly if content exceeds one A4 page.
 */
export async function downloadFullStudentReportPdf(
  student: Student,
  institution: Institution,
  language: Language = 'bn',

  options?: { staff?: StaffMember[]; facilities?: MasterLookupItem[] }
): Promise<boolean> {
  const staging = document.createElement('div');
  staging.style.position = 'fixed';
  staging.style.left = '-10000px';
  staging.style.top = '0';
  staging.style.width = `${A4_WIDTH_PX}px`;
  staging.style.background = '#ffffff';
  staging.style.zIndex = '-9999';
  document.body.appendChild(staging);

  const root = createRoot(staging);
  try {
    root.render(
      <FullStudentReportDocument
        student={student}
        institution={institution}
        language={language}
        staff={options?.staff}
        facilities={options?.facilities}
      />
    );
    await waitForFontsAndImages(staging);
    const target = (staging.firstElementChild as HTMLElement) || staging;
    const contentHeight = Math.max(target.scrollHeight, A4_HEIGHT_PX);
    const pixelRatio = 2;

    const fullImgData = await toJpeg(target, {
      quality: 0.96,
      pixelRatio,
      backgroundColor: '#ffffff',

      cacheBust: true,
      width: A4_WIDTH_PX,
      height: contentHeight,
    });

    const pdf = new jsPDF({
      orientation: 'portrait',

      unit: 'mm',

      format: 'a4',

      compress: true,
    });
    const pdfW = pdf.internal.pageSize.getWidth();
    const pdfH = pdf.internal.pageSize.getHeight();

    if (contentHeight <= A4_HEIGHT_PX * 1.06) {
      const renderedH = Math.min(pdfH, (contentHeight / A4_WIDTH_PX) * pdfW);
      pdf.addImage(fullImgData, 'JPEG', 0, 0, pdfW, renderedH, undefined, 'FAST');
    } else {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = (e) => reject(e);
        img.src = fullImgData;
      });
      const sliceH = Math.floor(A4_HEIGHT_PX * pixelRatio);
      const totalPages = Math.max(1, Math.ceil(img.height / sliceH));
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = sliceH;
      const ctx = canvas.getContext('2d');

      for (let p = 0; p < totalPages; p++) {
        if (p > 0) pdf.addPage('a4', 'portrait');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          const srcY = p * sliceH;
          const srcH = Math.min(sliceH, img.height - srcY);
          ctx.drawImage(img, 0, srcY, img.width, srcH, 0, 0, img.width, srcH);
          const pageUrl = canvas.toDataURL('image/jpeg', 0.95);
          pdf.addImage(pageUrl, 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
        }
      }
    }

    const safeId = (student.studentId || student.id || 'Student').replace(/[^a-zA-Z0-9_-]/g, '_');
    return await savePdfWithFilePicker(pdf, `Full_Student_Report_${safeId}.pdf`);
  } finally {
    root.unmount();
    if (staging.parentNode) staging.parentNode.removeChild(staging);
  }
}
