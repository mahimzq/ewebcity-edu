import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AcademicClass,
  AcademicSection,
  AcademicSession,
  CcaActivityCategory,
  CcaClub,
  CcaCompetitionGroup,
  CcaEventCalendar,
  CcaEventItemConfig,
  CcaEventType,
  CcaItemMaster,
  CcaScoringMethod,
  HydratedCcaJerseyAssignment,
  Institution,
  StaffMember,
  Student,
} from '../types';
import {
  HydratedCcaClubMember,
  HydratedCcaParticipant,
  HydratedDailyAssemblyLog,
} from '../services/ccaService';
import {
  CcaDocument,
  renderCcaDocumentToPdf,
} from './ccaDocumentEngine';

export interface CcaPdfGenerationOptions {
  skipDownload?: boolean;
  specOnly?: boolean;
}

export interface CcaPdfGenerationResult {
  filename: string;
  pdfBytes: Uint8Array;
  pageCount: number;
  doc: jsPDF;
  ccaDocument?: CcaDocument;
}

export type CcaPdfResultThenable = CcaPdfGenerationResult & Promise<CcaPdfGenerationResult>;

const EVENT_TYPE_LABELS_BN: Record<CcaEventType, string> = {
  ANNUAL_SPORTS: 'Annual  Competition',

  CULTURAL_COMPETITION: 'Cultural Competition',

  EDUCATION_WEEK: ' Education that',

  TALENT_HUNT: 'Person(s) Merit Base',

  NATIONAL_DAY: ' day Celebration',

  CLUB_ACTIVITY: 'Club and Scout Activities',

  OTHER: 'Other Co-Curricular Activities',

};

const CATEGORY_LABELS_BN: Record<CcaActivityCategory, string> = {
  SPORTS: ' (Sports)',

  CO_CURRICULAR: 'Co-Curricular (Co-Curricular)',

  CULTURAL: 'Cultural (Cultural)',

  CREATIVE_TALENT: 'Person(s) Merit',

  NATIONAL_DAY: ' day',

};

const SCORING_METHOD_LABELS_BN: Record<CcaScoringMethod, string> = {
  JUDGE_AVERAGE: 'Number of judges',

  JUDGE_SUM: 'Judges Total Number',

  POINTS: 'Received nt / Number',

  TIME_ASC: ' Based (OverallLower  )',

  DISTANCE_DESC: 'Distance/Higherbased (Highest Priority)',

  DIRECT_RANK: 'Direct Position Assignment (1st/2/3)',

  PARTICIPATION_ONLY: 'Participatory (ryaWhether )',

};

const LIFECYCLE_LABELS_BN: Record<string, string> = {
  PLANNED: 'call',

  REGISTRATION_OPEN: 'Registration Ongoing',

  ONGOING: 'Ongoing',

  SCORING: 'Score entry',

  VERIFIED: 'Verified',

  APPROVED: 'Approved',

  PUBLISHED: ' Published',

  COMPLETED: 'Complete',

  CANCELLED: 'Cancel',

};

const CLUB_DESIGNATION_BN: Record<string, string> = {
  president: 'Chairman',

  vice_president: 'Co--Chairman',

  general_secretary: 'General Secretary',

  patrol_leader: 'teamthat / Roll ',

  executive_member: 'Executive Member',

  member: 'General Member',

};

/**
 * Normalizes and shapes Bengali Unicode text for reliable PDF rendering:
 * - Applies NFC canonical composition
 * - Composes decomposed two-part vowel signs (\u09C7\u09BE -> \u09CB, \u09C7\u09D7 -> \u09CC)
 * - Preserves valid zero-width joiners (\u200C, \u200D) for rya / - / Part-
 * - Strips control characters that corrupt PDF streams
 */
export function shapeBengaliText(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return '';
  let str = String(input);
  if (!str) return '';

  str = str.normalize('NFC');
  // Recompose Bengali nukta letters decomposed by Unicode NFC canonical exclusions (, , )
  str = str
    .replace(/\u09AF\u09BC/g, '\u09DF')
    .replace(/\u09A1\u09BC/g, '\u09DC')
    .replace(/\u09A2\u09BC/g, '\u09DD');
  // Compose split two-part Bengali vowel signs if present in NFD/mixed input
  str = str.replace(/\u09C7\u09BE/g, '\u09CB');
  str = str.replace(/\u09C7\u09D7/g, '\u09CC');
  // Normalize whitespace while preserving newlines (strip ASCII control characters except \t, \n, \r)
  str = Array.from(str)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return !(code <= 0x08 || code === 0x0b || code === 0x0c || (code >= 0x0e && code <= 0x1f) || code === 0x7f);
    })
    .join('');
  return str;
}

/**
 * Segments Bengali text into intact grapheme clusters (conjuncts + vowel signs + modifiers)
 * so line wrapping or truncation never splits a AttachedCaste or -.
 */
export function segmentBengaliGraphemes(text: string): string[] {
  const normalized = shapeBengaliText(text);
  if (!normalized) return [];
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter('bn', { granularity: 'grapheme' });
    return Array.from(segmenter.segment(normalized), (s) => s.segment);
  }
  return Array.from(normalized);
}

/**
 * Sanitizes a filename for safe cross-platform direct download.
 */
export function sanitizePdfFilename(rawName: string): string {
  const withoutControls = Array.from(rawName.trim())
    .map((ch) => (ch.charCodeAt(0) <= 0x1f ? '_' : ch))
    .join('');
  const cleaned = withoutControls
    .replace(/[<>:"/\\|?*]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  const base = cleaned || 'eWebCity Edu_CCA_Document';
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

/**
 * Sets the PDF font. jsPDF's built-in Helvetica covers English and French
 * accents, so no font file needs to be embedded. (Name kept for callers.)
 */
export function registerBengaliFontInPdf(doc: jsPDF): void {
  doc.setFont('helvetica', 'normal');
}

function triggerDirectBlobDownload(pdfBytes: Uint8Array, filename: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.style.display = 'none';
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    setTimeout(() => {
      if (anchor.parentNode) {
        anchor.parentNode.removeChild(anchor);
      }
      URL.revokeObjectURL(url);
    }, 1500);
  } catch {
    // fallback
  }
}

/**
 * Finalizes and downloads the generated PDF.
 * If ccaDoc is provided and running in the browser, uses the shared
 * HTML DOM rendering engine (same as Testimonial, ID Card, HSP Stipend)
 * using the standard PDF fonts.
 * Returns a thenable result so unit tests run synchronously and UI callers can await it.
 */
export function finalizeAndDownloadPdf(
  doc: jsPDF,
  rawFilename: string,
  options?: CcaPdfGenerationOptions,
  ccaDoc?: CcaDocument
): CcaPdfResultThenable {
  const filename = sanitizePdfFilename(rawFilename);
  const arrayBuffer = doc.output('arraybuffer');
  const pdfBytes = new Uint8Array(arrayBuffer);
  const pageCount = doc.getNumberOfPages();

  const syncResult: CcaPdfGenerationResult = {
    filename,
    pdfBytes,
    pageCount,
    doc,
    ccaDocument: ccaDoc,
  };

  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';

  let asyncPromise: Promise<CcaPdfGenerationResult>;
  if (isBrowser && ccaDoc && !options?.specOnly) {
    asyncPromise = renderCcaDocumentToPdf(ccaDoc, filename, options)
      .then((res) => {
        return {
          filename: res.filename,
          pdfBytes: res.pdfBytes,
          pageCount: res.pageCount,
          doc,
          ccaDocument: ccaDoc,
        };
      })
      .catch((err) => {
        console.warn('[CCAM PDF] DOM rendering fallback to jsPDF:', err);
        if (!options?.skipDownload) {
          triggerDirectBlobDownload(pdfBytes, filename);
        }
        return syncResult;
      });
  } else {
    if (!options?.skipDownload && isBrowser) {
      triggerDirectBlobDownload(pdfBytes, filename);
    }
    asyncPromise = Promise.resolve(syncResult);
  }

  const result: any = asyncPromise;
  result.filename = syncResult.filename;
  result.pdfBytes = syncResult.pdfBytes;
  result.pageCount = syncResult.pageCount;
  result.doc = syncResult.doc;
  result.ccaDocument = syncResult.ccaDocument;

  return result as CcaPdfResultThenable;
}

/**
 * Relationally resolves the Headmaster / Principal from staff[] or institution settings.
 * Never fabricates signatures if none is configured.
 */
export function resolveHeadmasterInfo(
  institution?: Partial<Institution> | null,
  staff: StaffMember[] = []
): {
  nameBn: string;
  designationBn: string;
  signatureDataUrl?: string;
} {
  const headTeacher = staff.find(
    (s) =>
      s.designationId === 'des_head_teacher' ||
      s.designation === 'Head Teacher' ||
      s.designationBn === 'Head of School' ||
      s.designation?.toLowerCase().includes('principal') ||
      s.designation?.toLowerCase().includes('headmaster')
  );

  const nameBn =
    headTeacher?.nameBn ||
    headTeacher?.name ||
    institution?.headmasterNameBn ||
    '';

  const designationBn = headTeacher?.designationBn || 'Head of School';
  const signatureDataUrl =
    headTeacher?.signaturePhoto || institution?.headmasterSignature || undefined;

  return {
    nameBn: shapeBengaliText(nameBn),
    designationBn: shapeBengaliText(designationBn),
    signatureDataUrl,
  };
}

/**
 * Draws the official institutional header with preserved logo aspect ratio,
 * prominent Bengali name, English name, Reg. No., MPO, address, contact, dual divider,
 * and document metadata banner.
 */
function drawInstitutionalHeader(
  doc: jsPDF,
  institution: Partial<Institution> | null | undefined,
  reportTitleBn: string,
  subtitleBn: string,
  metaRightBn?: string,
  extraMetaBn?: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;

  const instNameBn = shapeBengaliText(
    institution?.nameBn || institution?.name || 'whichs Name Scheduled '

  );
  const instNameEn =
    institution?.name && institution.name !== institution.nameBn
      ? institution.name.trim()
      : '';
  const instAddress = shapeBengaliText(
    institution?.addressBn || institution?.address || ''

  );
  const registrationNo = institution?.registrationNo ? String(institution.registrationNo) : '';
  const codeParts: string[] = [];
  if (registrationNo) codeParts.push(`Reg. No.: ${registrationNo}`);
  if (institution?.mobile) codeParts.push(`Mobile: ${String(institution.mobile)}`);
  if (institution?.email) codeParts.push(`Email: ${institution.email}`);

  let currentY = 13;

  // Preserved aspect-ratio Logo (within bounded 18mm x 18mm box)
  if (institution?.logo && institution.logo.startsWith('data:image/')) {
    try {
      const format = institution.logo.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(institution.logo, format, 14, 10, 18, 18);
    } catch {
      // Ignore invalid image data URLs gracefully
    }
  }

  // Bengali Name (prominent, bold, font size 15.5)
  doc.setFont('helvetica', 'bold');

  doc.setFontSize(15.5);
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text(instNameBn, centerX, currentY, { align: 'center' });
  currentY += 5.5;

  // English Name (if configured, clean secondary text)
  if (instNameEn) {
    doc.setFont('helvetica', 'normal');

    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85); // slate-700
    doc.text(instNameEn, centerX, currentY, { align: 'center' });
    currentY += 4.5;
  }

  // Address
  if (instAddress) {
    doc.setFont('helvetica', 'normal');

    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105); // slate-600
    doc.text(instAddress, centerX, currentY, { align: 'center' });
    currentY += 4.5;
  }

  // Reg. No. | MPO | Phone | Email
  if (codeParts.length > 0) {
    doc.setFont('helvetica', 'normal');

    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(shapeBengaliText(codeParts.join('   |   ')), centerX, currentY, {
      align: 'center',

    });
    currentY += 4.5;
  }

  // Dual divider line (primary teal 0.6mm + secondary lighter line 0.2mm)
  currentY += 1;
  doc.setDrawColor(15, 118, 110); // emerald-700
  doc.setLineWidth(0.6);
  doc.line(14, currentY, pageWidth - 14, currentY);

  currentY += 0.8;
  doc.setDrawColor(20, 184, 166); // teal-500
  doc.setLineWidth(0.2);
  doc.line(14, currentY, pageWidth - 14, currentY);
  currentY += 4.5;

  // Document Title Banner Box
  doc.setFillColor(240, 253, 250); // teal-50
  doc.setDrawColor(204, 251, 241); // teal-100
  doc.roundedRect(14, currentY, pageWidth - 28, 8, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');

  doc.setFontSize(12);
  doc.setTextColor(15, 118, 110);
  doc.text(shapeBengaliText(reportTitleBn), centerX, currentY + 5.5, { align: 'center' });
  currentY += 11.5;

  // Metadata row (Subtitle left, Meta right)
  if (subtitleBn || metaRightBn) {
    doc.setFont('helvetica', 'normal');

    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    if (subtitleBn) {
      doc.text(shapeBengaliText(subtitleBn), 14, currentY);
    }
    if (metaRightBn) {
      doc.text(shapeBengaliText(metaRightBn), pageWidth - 14, currentY, {
        align: 'right',

      });
    }
    currentY += 4.5;
  }

  if (extraMetaBn) {
    doc.setFont('helvetica', 'normal');

    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(shapeBengaliText(extraMetaBn), 14, currentY);
    currentY += 4.5;
  }

  return currentY + 1.5;
}

/**
 * Draws compact continuation header on pages 2+
 */
function drawContinuationHeader(
  doc: jsPDF,
  institution: Partial<Institution> | null | undefined,
  reportTitleBn: string,
  pageNumber: number
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const instName = shapeBengaliText(
    institution?.nameBn || institution?.name || 'Prepared with eWebCity Edu'

  );

  doc.setFont('helvetica', 'bold');

  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(instName, 14, 10);

  doc.setFont('helvetica', 'normal');

  doc.text(shapeBengaliText(reportTitleBn), pageWidth / 2, 10, { align: 'center' });

  doc.setFontSize(8);
  doc.text(shapeBengaliText(`(Ongoing - Page ${String(pageNumber)})`), pageWidth - 14, 10, {
    align: 'right',

  });

  doc.setDrawColor(203, 213, 225); // slate-300
  doc.setLineWidth(0.3);
  doc.line(14, 12.5, pageWidth - 14, 12.5);
}

/**
 * Draws signature blocks and page numbers at the bottom of the report.
 */
function drawSignaturesAndPageFooters(
  doc: jsPDF,
  leftSignatory: { nameBn?: string; designationBn: string },
  rightSignatory: {
    nameBn?: string;
    designationBn: string;
    signatureDataUrl?: string;
  },
  middleSignatory?: { nameBn?: string; designationBn: string }
): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Draw signature block on the final page
  doc.setPage(totalPages);
  const lastTableY = (doc as any).lastAutoTable?.finalY || pageHeight - 50;
  let sigY = lastTableY + 22;

  if (sigY > pageHeight - 24) {
    doc.addPage();
    sigY = 40;
  }

  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.3);
  doc.setFont('helvetica', 'normal');

  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);

  // Left Signatory
  const leftX = 35;
  doc.line(leftX - 20, sigY, leftX + 25, sigY);
  if (leftSignatory.nameBn) {
    doc.text(shapeBengaliText(leftSignatory.nameBn), leftX + 2.5, sigY + 4.5, {
      align: 'center',

    });
    doc.text(shapeBengaliText(leftSignatory.designationBn), leftX + 2.5, sigY + 9, {
      align: 'center',

    });
  } else {
    doc.text(shapeBengaliText(leftSignatory.designationBn), leftX + 2.5, sigY + 5, {
      align: 'center',

    });
  }

  // Optional Middle Signatory
  if (middleSignatory) {
    const midX = pageWidth / 2;
    doc.line(midX - 22, sigY, midX + 22, sigY);
    if (middleSignatory.nameBn) {
      doc.text(shapeBengaliText(middleSignatory.nameBn), midX, sigY + 4.5, {
        align: 'center',

      });
      doc.text(shapeBengaliText(middleSignatory.designationBn), midX, sigY + 9, {
        align: 'center',

      });
    } else {
      doc.text(shapeBengaliText(middleSignatory.designationBn), midX, sigY + 5, {
        align: 'center',

      });
    }
  }

  // Right Signatory (Headmaster)
  const rightX = pageWidth - 38;
  if (
    rightSignatory.signatureDataUrl &&
    rightSignatory.signatureDataUrl.startsWith('data:image/')
  ) {
    try {
      const fmt = rightSignatory.signatureDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(rightSignatory.signatureDataUrl, fmt, rightX - 15, sigY - 12, 30, 10);
    } catch {
      // Ignore corrupt signature image
    }
  }
  doc.line(rightX - 22, sigY, rightX + 22, sigY);
  if (rightSignatory.nameBn) {
    doc.text(shapeBengaliText(rightSignatory.nameBn), rightX, sigY + 4.5, {
      align: 'center',

    });
    doc.text(shapeBengaliText(rightSignatory.designationBn), rightX, sigY + 9, {
      align: 'center',

    });
  } else {
    doc.text(shapeBengaliText(rightSignatory.designationBn), rightX, sigY + 5, {
      align: 'center',

    });
  }

  // Page numbering across all pages
  const finalTotalPages = doc.getNumberOfPages();
  const printDateBn = String(new Date().toISOString().slice(0, 10));
  for (let p = 1; p <= finalTotalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');

    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      shapeBengaliText(`Prepared date: ${printDateBn}`),
      14,
      pageHeight - 8
    );
    doc.text(
      shapeBengaliText(
        `Page ${String(p)} / ${String(finalTotalPages)}`
      ),
      pageWidth - 14,
      pageHeight - 8,
      { align: 'right' }
    );
  }
}

// ============================================================================
// 1. Annual Co-Curricular callNo (Annual CCA Action Plan PDF)
// ============================================================================
export interface AnnualCcaPlanPdfParams {
  institution?: Partial<Institution> | null;
  sessionName: string;
  events: CcaEventCalendar[];
  masterItems: CcaItemMaster[];
  competitionGroups: CcaCompetitionGroup[];
  eventItemsByEventId?: Record<string, CcaEventItemConfig[]>;
  staff: StaffMember[];
  options?: CcaPdfGenerationOptions;
}

export function generateAnnualCcaPlanPdf(
  params: AnnualCcaPlanPdfParams
): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    events,
    masterItems,
    competitionGroups,
    eventItemsByEventId = {},
    staff,
    options,
  } = params;

  const doc = new jsPDF({
    orientation: 'landscape',

    unit: 'mm',

    format: 'a4',

    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const staffMap = new Map(staff.map((s) => [s.id, s]));
  const itemMap = new Map(masterItems.map((i) => [i.id, i]));
  const groupMap = new Map(competitionGroups.map((g) => [g.id, g]));

  const officialRootItems = masterItems.filter(
    (i) => i.sourceType === 'OFFICIAL' && !i.parentItemId
  );
  const sportsCount = officialRootItems.filter((i) => i.category === 'SPORTS').length;
  const ccCount = officialRootItems.filter((i) => i.category === 'CO_CURRICULAR').length;
  const culturalCount = officialRootItems.filter((i) => i.category === 'CULTURAL').length;

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    'Annual Co-Curricular and  callNo',
    `Session: ${String(sessionName)}  |  Total Scheduled Event: ${String(events.length)}`,
    `MAUSHI Listed Activities:  ${String(sportsCount)} • Co-Education ${String(ccCount)} • Cultural ${String(culturalCount)}`
  );

  const rows =
    events.length === 0
      ? [
          [
            String(1),
            'This Session Yet Any Event  Done ',
            '—',
            '—',
            '—',
            '—',
            '—',
            '—',
          ],
        ]
      : events.map((ev, idx) => {
          const convener = staffMap.get(ev.convenerTeacherId);
          const attachedConfigs = eventItemsByEventId[ev.id] || [];
          const attachedSummary =
            attachedConfigs.length > 0
              ? attachedConfigs
                  .map((cfg) => {
                    const item = itemMap.get(cfg.itemId);
                    const grp = groupMap.get(cfg.competitionGroupId);
                    return `${item?.nameBn || cfg.itemId}${grp ? ` (${grp.nameBn})` : ''}`;
                  })
                  .join(', ')
              : 'All Applicable Activities';

          return [
            String(idx + 1),
            shapeBengaliText(ev.titleBn),
            shapeBengaliText(EVENT_TYPE_LABELS_BN[ev.eventType] || ev.eventType),
            shapeBengaliText(
              `${String(ev.startDate)} From ${String(ev.endDate)}`
            ),
            shapeBengaliText(ev.venue || 'Score '),
            shapeBengaliText(convener?.nameBn || convener?.name || 'Scheduled '),
            shapeBengaliText(attachedSummary),
            shapeBengaliText(
              LIFECYCLE_LABELS_BN[ev.lifecycleState] || ev.lifecycleState
            ),
          ];
        });

  autoTable(doc, {
    startY,
    head: [
      [
        'Serial',
        'Event / Programs Name',

        'Type',
        'Date and Period',
         '/ Position',
        'or to Teacher',
        'Included Activities and Division',
        'Status',
      ],
    ],
    body: rows,
    theme: 'grid',

    styles: {
      font: 'helvetica',

      fontStyle: 'normal',

      fontSize: 9,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      font: 'helvetica',

      fontStyle: 'bold',

      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      halign: 'center',

    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 14 },
      1: { cellWidth: 46 },
      2: { cellWidth: 34 },
      3: { halign: 'center', cellWidth: 34 },
      4: { cellWidth: 30 },
      5: { cellWidth: 34 },
      6: { cellWidth: 55 },
      7: { halign: 'center', cellWidth: 22 },
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  drawSignaturesAndPageFooters(
    doc,
    { designationBn: 'or, Co-Curricular Committee' },
    headmaster
  );

  const ccaDoc: CcaDocument = {
    orientation: 'landscape',

    institution,
    header: {
      titleBn: 'Annual Co-Curricular and  callNo',

      subtitleBn: `Session: ${String(sessionName)}  |  Total Scheduled Event: ${String(events.length)}`,
      extraMetaBn: `MAUSHI Listed Activities:  ${String(sportsCount)} • Co-Education ${String(ccCount)} • Cultural ${String(culturalCount)}`,
    },
    blocks: [
      {
        kind: 'table',

        columns: [
          { header: 'Serial', widthMm: 14, align: 'center' },
          { header: 'Event / Programs Name', bold: true },
          { header: 'Type', widthMm: 34 },
          { header: 'Date and Period', widthMm: 34, align: 'center' },
          { header: ' / Position', widthMm: 30 },
          { header: 'or to Teacher', widthMm: 34 },
          { header: 'Included Activities and Division', widthMm: 55 },
          { header: 'Status', widthMm: 22, align: 'center' },
        ],
        rows,
        fontSizePt: 8.5,
        headFill: '#0f766e',

      },
    ],
    signatures: {
      left: { designationBn: 'or, Co-Curricular Committee' },
      right: headmaster,
    },
  };

  const instShort = institution?.registrationNo || 'Institute';
  return finalizeAndDownloadPdf(
    doc,
    `CCA_Annual_Plan_${instShort}_${sessionName}.pdf`,
    options,
    ccaDoc
  );
}

// ============================================================================
// 2. Club and Scout Member RegistrationStar (Club & Scout Member Register PDF)
// ============================================================================
export interface ClubMemberRegisterPdfParams {
  institution?: Partial<Institution> | null;
  sessionName: string;
  club: CcaClub;
  members: HydratedCcaClubMember[];
  staff: StaffMember[];
  options?: CcaPdfGenerationOptions;
}

export function generateClubMemberRegisterPdf(
  params: ClubMemberRegisterPdfParams
): CcaPdfGenerationResult {
  const { institution, sessionName, club, members, staff, options } = params;

  const doc = new jsPDF({
    orientation: 'portrait',

    unit: 'mm',

    format: 'a4',

    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const staffMap = new Map(staff.map((s) => [s.id, s]));
  const moderator = staffMap.get(club.moderatorTeacherId);
  const assistant = club.assistantTeacherId
    ? staffMap.get(club.assistantTeacherId)
    : undefined;

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    `Club and Scout Member RegistrationStar — ${club.nameBn}`,
    `Session: ${String(sessionName)}  |  Moderator: ${moderator?.nameBn || moderator?.name || 'Scheduled '}${assistant ? `  |  Assistant: ${assistant.nameBn || assistant.name}` : ''}`,
    `Total Member: ${String(members.length)} Person(s)`
  );

  const STATUS_BN: Record<string, string> = {
    active: '',

    inactive: '',

    alumni: '',

  };

  const rows =
    members.length === 0
      ? [
          [
            String(1),
            '—',
            'This Session Any Member Registered none',
            '—',
            '—',
            '—',
            '—',
            '—',
          ],
        ]
      : members.map((m, idx) => [
          String(idx + 1),
          shapeBengaliText(m.memberRegNo),
          shapeBengaliText(m.studentNameBn || m.studentName),
          shapeBengaliText(m.historicalClassNameBn),
          shapeBengaliText(m.historicalSectionNameBn || '—'),
          String(m.historicalRoll),
          shapeBengaliText(
            m.designationBn ||
              CLUB_DESIGNATION_BN[m.designation] ||
              m.designation
          ),
          shapeBengaliText(
            `${String(m.joinDate)} (${STATUS_BN[m.status] || m.status})`
          ),
        ]);

  autoTable(doc, {
    startY,
    head: [
      [
        'Serial',
        'Member Registration No.',
        'Students Name',
        'Class',
        'Section',
        'Roll',
        'Designation / ',

        'Joining and Status',
      ],
    ],
    body: rows,
    theme: 'grid',

    styles: {
      font: 'helvetica',

      fontStyle: 'normal',

      fontSize: 9,
      cellPadding: 2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      font: 'helvetica',

      fontStyle: 'bold',

      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      halign: 'center',

    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      1: { cellWidth: 28 },
      2: { cellWidth: 42 },
      3: { halign: 'center', cellWidth: 22 },
      4: { halign: 'center', cellWidth: 16 },
      5: { halign: 'center', cellWidth: 14 },
      6: { cellWidth: 26 },
      7: { halign: 'center', cellWidth: 22 },
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  drawSignaturesAndPageFooters(
    doc,
    {
      nameBn: moderator?.nameBn || moderator?.name,
      designationBn: 'Moderator Teacher',

    },
    headmaster
  );

  const ccaDoc: CcaDocument = {
    orientation: 'portrait',

    institution,
    header: {
      titleBn: `Club and Scout Member RegistrationStar — ${club.nameBn}`,
      subtitleBn: `Session: ${String(sessionName)}  |  Club Code: ${club.code || ''}  |  Type: ${club.clubType === 'SCOUTS' || club.category === 'SCOUTS' ? 'Scout and guide' : 'Co-Curricular Club'}`,
      metaRightBn: `Total Member: ${String(members.length)} Person(s)`,
      extraMetaBn: (club.motto || club.descriptionBn) ? `Main/Original: "${club.motto || club.descriptionBn}"` : undefined,
    },
    blocks: [
      {
        kind: 'table',

        columns: [
          { header: 'Serial', widthMm: 12, align: 'center' },
          { header: 'Member Registration No.', widthMm: 28 },
          { header: 'Students Name', bold: true },
          { header: 'Class', widthMm: 22, align: 'center' },
          { header: 'Section', widthMm: 16, align: 'center' },
          { header: 'Roll', widthMm: 14, align: 'center' },
          { header: 'Designation / ', widthMm: 26 },
          { header: 'Joining and Status', widthMm: 22, align: 'center' },
        ],
        rows,
        fontSizePt: 9,
        headFill: '#0f766e',

      },
    ],
    signatures: {
      left: {
        nameBn: moderator?.nameBn || moderator?.name,
        designationBn: 'Moderator Teacher',

      },
      right: headmaster,
    },
  };

  const clubCode = club.code || club.id;
  return finalizeAndDownloadPdf(
    doc,
    `CCA_Club_Register_${clubCode}_${sessionName}.pdf`,
    options,
    ccaDoc
  );
}

// ============================================================================
// 3. Event-wise Participant & Call Sheet (Event Participant & Call Sheet PDF)
// ============================================================================
export interface EventParticipantCallSheetPdfParams {
  institution?: Partial<Institution> | null;
  sessionName: string;
  event?: CcaEventCalendar | null;
  item?: CcaItemMaster | null;
  group?: CcaCompetitionGroup;
  participants: HydratedCcaParticipant[];
  staff: StaffMember[];
  options?: CcaPdfGenerationOptions;
}

export function generateEventParticipantCallSheetPdf(
  params: EventParticipantCallSheetPdfParams
): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    event,
    item,
    group,
    participants,
    staff,
    options,
  } = params;

  const doc = new jsPDF({
    orientation: 'portrait',

    unit: 'mm',

    format: 'a4',

    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const staffMap = new Map(staff.map((s) => [s.id, s]));
  const convener = event?.convenerTeacherId ? staffMap.get(event.convenerTeacherId) : undefined;
  const evTitle = event?.titleBn || 'Annual Co-Curricular Competition';
  const itmTitle = item?.nameBn || 'General Activities';

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    `Event-wise Participant & Call Sheet — ${evTitle}`,
    `Activities: ${itmTitle} (${item?.isTeamEvent ? 'team' : 'Single'})  |  Division: ${group?.nameBn || 'All Division'}`,
    `Session: ${String(sessionName)}  |  Competitor: ${String(participants.length)} Person(s)/team`
  );

  const ATTENDANCE_BN: Record<string, string> = {
    REGISTERED: 'Registered',

    PRESENT: 'Present',

    ABSENT: 'Absent',

    DISQUALIFIED: 'Cancel (DQ)',

    WITHDRAWN: 'Withdrawal',

  };

  const rows =
    participants.length === 0
      ? [
          [
            String(1),
            '—',
            'Any Competitor Registered none',
            '—',
            '—',
            '—',
            '',
          ],
        ]
      : participants.map((p, idx) => {
          const displayName = p.team
            ? `${p.team.teamNameBn} (teamthat: ${p.studentNameBn}; Member: ${(p.teamMemberNamesBn || []).join(', ')})`
            : p.studentNameBn;
          const classSec = `${p.historicalClassNameBn}${p.historicalSectionNameBn ? ` (${p.historicalSectionNameBn})` : ''}`;
          return [
            String(idx + 1),
            shapeBengaliText(`#${String(p.chestNo)}`),
            shapeBengaliText(displayName),
            shapeBengaliText(classSec),
            String(p.historicalRoll),
            shapeBengaliText(ATTENDANCE_BN[p.attendance] || p.attendance),
            '', // Blank reporting/signature column for field marshal call sheet
          ];
        });

  autoTable(doc, {
    startY,
    head: [
      [
        'Serial',
        'Chest Number',
        'Competitor / teams Name and Member',

        'Class and Section',
        'Roll',
        'Current Status',
        'Field/ Reports Signature',
      ],
    ],
    body: rows,
    theme: 'grid',

    styles: {
      font: 'helvetica',

      fontStyle: 'normal',

      fontSize: 9,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      font: 'helvetica',

      fontStyle: 'bold',

      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      halign: 'center',

    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      1: { halign: 'center', cellWidth: 22, fontStyle: 'bold' },
      2: { cellWidth: 58 },
      3: { halign: 'center', cellWidth: 26 },
      4: { halign: 'center', cellWidth: 14 },
      5: { halign: 'center', cellWidth: 22 },
      6: { cellWidth: 28 },
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  drawSignaturesAndPageFooters(
    doc,
    {
      nameBn: convener?.nameBn || convener?.name,
      designationBn: 'Event or to / Marshal',

    },
    headmaster
  );

  const ccaDoc: CcaDocument = {
    orientation: 'portrait',

    institution,
    header: {
      titleBn: `Event-wise Participant & Call Sheet — ${evTitle}`,
      subtitleBn: `Activities: ${itmTitle} (${item?.isTeamEvent ? 'team' : 'Single'})  |  Division: ${group?.nameBn || 'All Division'}`,
      metaRightBn: `Session: ${String(sessionName)}  |  Competitor: ${String(participants.length)} Person(s)/team`,
    },
    blocks: [
      {
        kind: 'table',

        columns: [
          { header: 'Serial', widthMm: 12, align: 'center' },
          { header: 'Chest Number', widthMm: 22, align: 'center', bold: true },
          { header: 'Competitor / teams Name and Member', bold: true },
          { header: 'Class and Section', widthMm: 26, align: 'center' },
          { header: 'Roll', widthMm: 14, align: 'center' },
          { header: 'Current Status', widthMm: 22, align: 'center' },
          { header: 'Field/ Reports Signature', widthMm: 28 },
        ],
        rows,
        fontSizePt: 9,
        headFill: '#0f766e',

      },
    ],
    signatures: {
      left: {
        nameBn: convener?.nameBn || convener?.name,
        designationBn: 'Event or to / Marshal',

      },
      right: headmaster,
    },
  };

  return finalizeAndDownloadPdf(
    doc,
    `CCA_Call_Sheet_${event?.id || 'event'}_${item?.id || 'item'}_${group?.code || 'ALL'}.pdf`,
    options,
    ccaDoc
  );
}

// ============================================================================
// 4. Judges Main/Originalwhich Form (Judges' Evaluation Sheet PDF with Blank Columns)
// ============================================================================
export interface JudgeEvaluationSheetPdfParams {
  institution?: Partial<Institution> | null;
  sessionName: string;
  event?: CcaEventCalendar | null;
  item?: CcaItemMaster | null;
  group?: CcaCompetitionGroup;
  scoringMethod: CcaScoringMethod;
  maxScore?: number;
  participants: HydratedCcaParticipant[];
  staff: StaffMember[];
  options?: CcaPdfGenerationOptions;
}

export function generateJudgeEvaluationSheetPdf(
  params: JudgeEvaluationSheetPdfParams
): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    event,
    item,
    group,
    scoringMethod,
    maxScore = 100,
    participants,
    staff,
    options,
  } = params;

  const doc = new jsPDF({
    orientation: 'landscape',

    unit: 'mm',

    format: 'a4',

    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const staffMap = new Map(staff.map((s) => [s.id, s]));
  const convener = event?.convenerTeacherId ? staffMap.get(event.convenerTeacherId) : undefined;
  const evTitle = event?.titleBn || 'Annual Co-Curricular Competition';
  const itmTitle = item?.nameBn || 'General Activities';

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    `Judges score sheet — ${evTitle}`,
    `Activity: ${itmTitle}  |  Division: ${group?.nameBn || 'All divisions'}  |  Scoring method: ${SCORING_METHOD_LABELS_BN[scoringMethod] || scoringMethod}`,
    `Full Marks: ${String(maxScore)}  |  Session: ${String(sessionName)}`
  );

  // Dynamically populate participant info while keeping blank evaluation writing columns for judges
  const activeParticipants = participants.filter(
    (p) => p.attendance !== 'ABSENT' && p.attendance !== 'WITHDRAWN'
  );

  const rows =
    activeParticipants.length === 0
      ? [
          [
            String(1),
            '—',
            'Any Competitor Listed none',
            '—',
            '',
            '',
            '',
            '',
            '',
          ],
        ]
      : activeParticipants.map((p, idx) => {
          const participantLabel = p.team
            ? `${p.team.teamNameBn} (${p.studentNameBn})`
            : p.studentNameBn;
          const classInfo = `${p.historicalClassNameBn}, Roll: ${String(p.historicalRoll)}`;

          return [
            String(idx + 1),
            shapeBengaliText(`#${String(p.chestNo)}`),
            shapeBengaliText(participantLabel),
            shapeBengaliText(classInfo),
            , // Blank column 1: PresentNo /  (40)
            , // Blank column 2: Accuracy / standardthat (30)
            , // Blank column 3: Overall standard / Formwhich (30)
            '', // Blank column 4: Total Received Number (100)
            , // Blank column 5: Judge's Remarks and Signature
          ];
        });

  autoTable(doc, {
    startY,
    head: [
      [
        'Serial',
        'Chest Number',
        'Competitor / teams Name',

        'Class and Roll',
        'PresentNo / \n(empty )',

        'Accuracy / \n(empty )',

        'Overall standard\n(empty )',
        'Total Received Number\n(In Words)',
        'Judges Remarks and Signature',
      ],
    ],
    body: rows,
    theme: 'grid',

    styles: {
      font: 'helvetica',

      fontStyle: 'normal',

      fontSize: 9,
      cellPadding: 3.2,
      minCellHeight: 10,
      textColor: [30, 41, 59],
      lineColor: [148, 163, 184],
      lineWidth: 0.25,
    },
    headStyles: {
      font: 'helvetica',

      fontStyle: 'bold',

      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      halign: 'center',

      valign: 'middle',

    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 14 },
      1: { halign: 'center', cellWidth: 22, fontStyle: 'bold' },
      2: { cellWidth: 48 },
      3: { halign: 'center', cellWidth: 30 },
      4: { halign: 'center', cellWidth: 30 },
      5: { halign: 'center', cellWidth: 30 },
      6: { halign: 'center', cellWidth: 30 },
      7: { halign: 'center', cellWidth: 28 },
      8: { cellWidth: 37 },
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  drawSignaturesAndPageFooters(
    doc,
    { designationBn: ' to which Signature' },
    headmaster,
    {
      nameBn: convener?.nameBn || convener?.name,
      designationBn: 'Event or',

    }
  );

  const ccaDoc: CcaDocument = {
    orientation: 'landscape',

    institution,
    header: {
      titleBn: `Judges Main/Originalwhich Form — ${evTitle}`,
      subtitleBn: `Activities: ${itmTitle} (${item?.isTeamEvent ? 'team' : 'Single'})  |  Division: ${group?.nameBn || 'All Division'}`,
      metaRightBn: `Session: ${String(sessionName)}  |  Full Marks: ${String(maxScore)}`,
      extraMetaBn: `Main/Originalwhich Position: ${SCORING_METHOD_LABELS_BN[scoringMethod] || scoringMethod}`,
    },
    blocks: [
      {
        kind: 'table',

        columns: [
          { header: 'Serial', widthMm: 14, align: 'center' },
          { header: 'Chest Number', widthMm: 22, align: 'center', bold: true },
          { header: 'Competitor / teams Name', bold: true },
          { header: 'Class and Roll', widthMm: 30, align: 'center' },
          { header: 'PresentNo / ', widthMm: 30, align: 'center' },
          { header: 'Accuracy / ', widthMm: 30, align: 'center' },
          { header: 'Overall standard', widthMm: 30, align: 'center' },
          { header: 'Total Received Number', widthMm: 28, align: 'center' },
          { header: 'Judges Signature', widthMm: 37 },
        ],
        rows,
        fontSizePt: 8.5,
        headFill: '#1e3a8a',

      },
    ],
    signatures: {
      left: { designationBn: ' to which Signature' },
      middle: {
        nameBn: convener?.nameBn || convener?.name,
        designationBn: 'Event or',

      },
      right: headmaster,
    },
  };

  return finalizeAndDownloadPdf(
    doc,
    `CCA_Judge_Evaluation_Sheet_${event?.id || 'event'}_${item?.id || 'item'}_${group?.code || 'ALL'}.pdf`,
    options,
    ccaDoc
  );
}

// ============================================================================
// 5.  Results and Award Distribution RegistrationStar (Final Result & Prize Register PDF)
//    Strictly shows ONLY finalized (APPROVED / PUBLISHED) results!
// ============================================================================
export interface FinalResultPrizeRegisterPdfParams {
  institution?: Partial<Institution> | null;
  sessionName: string;
  event?: CcaEventCalendar | null;
  item?: CcaItemMaster | null;
  group?: CcaCompetitionGroup;
  participants: HydratedCcaParticipant[];
  staff: StaffMember[];
  options?: CcaPdfGenerationOptions;
}

export function generateFinalResultPrizeRegisterPdf(
  params: FinalResultPrizeRegisterPdfParams
): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    event,
    item,
    group,
    participants,
    staff,
    options,
  } = params;

  // Strictly filter only properly finalized results (APPROVED or PUBLISHED)
  const finalizedParticipants = participants
    .filter(
      (p) => p.resultStatus === 'APPROVED' || p.resultStatus === 'PUBLISHED'
    )
    .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));

  if (finalizedParticipants.length === 0) {
    throw new Error(
      ' Verify and approve the results (Approve & Publish) before downloading the results and award register.'
    );
  }

  const doc = new jsPDF({
    orientation: 'landscape',

    unit: 'mm',

    format: 'a4',

    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const staffMap = new Map(staff.map((s) => [s.id, s]));
  const convener = event?.convenerTeacherId ? staffMap.get(event.convenerTeacherId) : undefined;
  const evTitle = event?.titleBn || 'Annual Co-Curricular Competition';
  const itmTitle = item?.nameBn || 'General Activities';

  const PRIZE_STATUS_BN: Record<string, string> = {
    NONE: 'Applicable ',

    ELIGIBLE: 'Awards Person(s) Nominated',

    AWARDED: 'Award Assigned',

    DISTRIBUTED: 'Award Provide Complete',

  };

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    ` Results and Award Distribution RegistrationStar — ${evTitle}`,
    `Activities: ${itmTitle}  |  Division: ${group?.nameBn || 'All Division'}  |  Results Status:  Approved and Published`,
    `Session: ${String(sessionName)}`
  );

  const rows = finalizedParticipants.map((p, idx) => {
    const rankLabel = p.rank
      ? `${String(p.rank)} Position${p.isTie ? ' (Joint)' : ''}`
      : 'Participant';
    const displayName = p.team
      ? `${p.team.teamNameBn} (Member: ${(p.teamMemberNamesBn || []).join(', ')})`
      : p.studentNameBn;
    const scoreDisplay =
      p.finalScore !== null && p.finalScore !== undefined
        ? String(p.finalScore)
        : p.performanceMetric
        ? shapeBengaliText(p.performanceMetric)
        : '—';

    return [
      String(idx + 1),
      shapeBengaliText(rankLabel),
      shapeBengaliText(`#${String(p.chestNo)}`),
      shapeBengaliText(displayName),
      shapeBengaliText(
        `${p.historicalClassNameBn}${p.historicalSectionNameBn ? ` (${p.historicalSectionNameBn})` : ''}, Roll: ${String(p.historicalRoll)}`
      ),
      shapeBengaliText(scoreDisplay),
      shapeBengaliText(p.certificateSerialNo || '—'),
      shapeBengaliText(PRIZE_STATUS_BN[p.prizeStatus || 'NONE'] || '—'),
      '', // Blank recipient signature column for physical prize register
    ];
  });

  autoTable(doc, {
    startY,
    head: [
      [
        'Serial',
        'Position Achieved',
        'Chest Number',
         '/ Participant and team',
        'Historical Class and Roll',
        'Received Number / standard',

        'Certificate No.',
        'Awards Status',
        'Award acceptDoers Signature',
      ],
    ],
    body: rows,
    theme: 'grid',

    styles: {
      font: 'helvetica',

      fontStyle: 'normal',

      fontSize: 9,
      cellPadding: 2.5,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      font: 'helvetica',

      fontStyle: 'bold',

      fillColor: [6, 95, 70],
      textColor: [255, 255, 255],
      halign: 'center',

    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      1: { halign: 'center', cellWidth: 24, fontStyle: 'bold' },
      2: { halign: 'center', cellWidth: 20 },
      3: { cellWidth: 55 },
      4: { halign: 'center', cellWidth: 34 },
      5: { halign: 'center', cellWidth: 24 },
      6: { halign: 'center', cellWidth: 34 },
      7: { halign: 'center', cellWidth: 32 },
      8: { cellWidth: 34 },
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  drawSignaturesAndPageFooters(
    doc,
    {
      nameBn: convener?.nameBn || convener?.name,
      designationBn: 'or, Results and Award Committee',

    },
    headmaster
  );

  const ccaDoc: CcaDocument = {
    orientation: 'landscape',

    institution,
    header: {
      titleBn: ` Results and Award Distribution RegistrationStar — ${evTitle}`,
      subtitleBn: `Activities: ${itmTitle} (${item?.isTeamEvent ? 'team' : 'Single'})  |  Division: ${group?.nameBn || 'All Division'}`,
      metaRightBn: `Session: ${String(sessionName)}  |  Date: ${String(event?.endDate || event?.startDate || new Date().toISOString().slice(0, 10))}`,
      extraMetaBn: `Total Participant: ${String(participants.length)} Person(s)/team  |  Approved Results Record`,
    },
    blocks: [
      {
        kind: 'table',

        columns: [
          { header: 'Serial', widthMm: 12, align: 'center' },
          { header: 'Position Achieved', widthMm: 24, align: 'center', bold: true },
          { header: 'Chest Number', widthMm: 20, align: 'center' },
          { header: ' / Participant and team', bold: true },
          { header: 'Historical Class and Roll', widthMm: 34, align: 'center' },
          { header: 'Received Number / standard', widthMm: 24, align: 'center' },
          { header: 'Certificate No.', widthMm: 34, align: 'center' },
          { header: 'Awards Status', widthMm: 32, align: 'center' },
          { header: 'Award acceptDoers Signature', widthMm: 34 },
        ],
        rows,
        fontSizePt: 8.5,
        headFill: '#065f46',

      },
    ],
    signatures: {
      left: {
        nameBn: convener?.nameBn || convener?.name,
        designationBn: 'or, Results and Award Committee',

      },
      right: headmaster,
    },
  };

  return finalizeAndDownloadPdf(
    doc,
    `CCA_Final_Result_Prize_Register_${event?.id || 'event'}_${item?.id || 'item'}_${group?.code || 'ALL'}.pdf`,
    options,
    ccaDoc
  );
}

// ============================================================================
// 6. Daily Assembly Log Book (Daily Assembly Log Book PDF)
// ============================================================================
export interface DailyAssemblyLogBookPdfParams {
  institution?: Partial<Institution> | null;
  sessionName: string;
  logs: HydratedDailyAssemblyLog[];
  staff: StaffMember[];
  options?: CcaPdfGenerationOptions;
}

export function generateDailyAssemblyLogBookPdf(
  params: DailyAssemblyLogBookPdfParams
): CcaPdfGenerationResult {
  const { institution, sessionName, logs, staff, options } = params;

  const doc = new jsPDF({
    orientation: 'landscape',

    unit: 'mm',

    format: 'a4',

    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const verifiedCount = logs.filter((l) => l.headmasterVerified).length;

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    'Daily Assembly Log Book and  Register',
    `Session: ${String(sessionName)}  |  Total Base day: ${String(logs.length)} Day`,
    `Head of School Done: ${String(verifiedCount)} Day`
  );

  const rows =
    logs.length === 0
      ? [
          [
            String(1),
            '—',
            'Any Daily Assembly Record Preserved none',
            '—',
            '—',
            '—',
            '—',
            '—',
            '—',
          ],
        ]
      : logs.map((log, idx) => [
          String(idx + 1),
          String(log.date),
          shapeBengaliText(log.conductorTeacherNameBn || '—'),
          shapeBengaliText(log.ptInstructorTeacherNameBn || '—'),
          shapeBengaliText(log.scriptureReaderStudentNameBn || '—'),
          shapeBengaliText(log.oathReaderStudentNameBn || '—'),
          shapeBengaliText(`${String(log.totalPresentStudents)} Person(s)`),
          shapeBengaliText(log.specialAnnouncement || 'General Motto and InstructionsNo'),
          shapeBengaliText(
            log.headmasterVerified ? 'Done' : 'Waiting'

          ),
        ]);

  autoTable(doc, {
    startY,
    head: [
      [
        'Serial',
        'Date',
        'in-charge Teacher',
        ' Teacher',
        'ReligionBook/Scripture Reader',
        'Oath or Reader',
        'Present Student',
        'End Declaration / Motto',

        'Head of School ',
      ],
    ],
    body: rows,
    theme: 'grid',

    styles: {
      font: 'helvetica',

      fontStyle: 'normal',

      fontSize: 8.5,
      cellPadding: 2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      font: 'helvetica',

      fontStyle: 'bold',

      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      halign: 'center',

    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      1: { halign: 'center', cellWidth: 22 },
      2: { cellWidth: 32 },
      3: { cellWidth: 30 },
      4: { cellWidth: 36 },
      5: { cellWidth: 36 },
      6: { halign: 'center', cellWidth: 22 },
      7: { cellWidth: 52 },
      8: { halign: 'center', cellWidth: 27 },
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  drawSignaturesAndPageFooters(
    doc,
    { designationBn: 'Physical Education / Base Teacher' },
    headmaster
  );

  const ccaDoc: CcaDocument = {
    orientation: 'landscape',

    institution,
    header: {
      titleBn: 'Daily Assembly and  RegistrationStar (log )',

      subtitleBn: `Session: ${String(sessionName)}  |  Total documented Base: ${String(logs.length)}`,
      metaRightBn: `VerifyDone Base: ${String(verifiedCount)}`,
      extraMetaBn: 'Daily  Song/Anthem, Oath, ReligionBook/Scripture  and Physical Exercises Institutional Record',

    },
    blocks: [
      {
        kind: 'table',

        columns: [
          { header: 'Serial', widthMm: 12, align: 'center' },
          { header: 'Date', widthMm: 22, align: 'center' },
          { header: 'Base Management', widthMm: 32 },
          { header: ' Teacher', widthMm: 30 },
          { header: 'Scripture Reader', widthMm: 36 },
          { header: 'Oath Reader', widthMm: 36 },
          { header: 'Attendance', widthMm: 22, align: 'center' },
          { header: 'End InstructionsNo / Declaration', widthMm: 52 },
          { header: 'Head of School ', widthMm: 27, align: 'center' },
        ],
        rows,
        fontSizePt: 8.5,
        headFill: '#0f766e',

      },
    ],
    signatures: {
      left: { designationBn: 'Physical Education / Base Teacher' },
      right: headmaster,
    },
  };

  return finalizeAndDownloadPdf(
    doc,
    `CCA_Daily_Assembly_LogBook_${sessionName}.pdf`,
    options,
    ccaDoc
  );
}

// ============================================================================
// 7A. Student's Co-Curricular Profile (Student Co-Curricular Profile PDF)
// ============================================================================
export interface StudentCcaProfilePdfParams {
  institution?: Partial<Institution> | null;
  sessionName: string;
  student: Student;
  historicalClassNameBn: string;
  historicalSectionNameBn?: string;
  historicalRoll: string;
  clubMemberships: Array<{
    clubNameBn: string;
    memberRegNo: string;
    designationBn: string;
    joinDate: string;
    status: string;
  }>;
  participations: Array<{
    eventTitleBn: string;
    eventDate: string;
    itemNameBn: string;
    category: CcaActivityCategory;
    groupNameBn: string;
    chestNo: string;
    attendance: string;
    finalScore?: number | null;
    performanceMetric?: string;
    rank?: number | null;
    resultStatus: string;
    certificateNo?: string;
  }>;
  assemblyRoles?: Array<{
    date: string;
    roleBn: string;
  }>;
  staff: StaffMember[];
  options?: CcaPdfGenerationOptions;
}

export function generateStudentCcaProfilePdf(
  params: StudentCcaProfilePdfParams
): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    student,
    historicalClassNameBn,
    historicalSectionNameBn,
    historicalRoll,
    clubMemberships,
    participations,
    assemblyRoles = [],
    staff,
    options,
  } = params;

  const doc = new jsPDF({
    orientation: 'portrait',

    unit: 'mm',

    format: 'a4',

    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const studentName = student.nameBn || student.name;
  const startY = drawInstitutionalHeader(
    doc,
    institution,
    'Students Co-Curricular Profile and Person(s) Statement',
    `Student: ${studentName}  |  Class: ${historicalClassNameBn}${historicalSectionNameBn ? ` (${historicalSectionNameBn})` : ''}  |  Roll: ${String(historicalRoll)}`,
    `Session: ${String(sessionName)}  |  ID: ${student.studentId || student.id}`
  );

  // Section 1: Club & Scout Memberships
  doc.setFont('helvetica', 'bold');

  doc.setFontSize(10.5);
  doc.setTextColor(15, 118, 110);
  doc.text(
    shapeBengaliText('1. Club, Scout & Girl Guides MemberPosition Statement'),
    14,
    startY + 3
  );

  const clubRows =
    clubMemberships.length === 0
      ? [['—', 'Any Club or Scout Unit Registered ', '—', '—', '—']]
      : clubMemberships.map((cm) => [
          shapeBengaliText(cm.memberRegNo),
          shapeBengaliText(cm.clubNameBn),
          shapeBengaliText(cm.designationBn),
          String(cm.joinDate),
          shapeBengaliText(cm.status === 'active' ? '' : cm.status),
        ]);

  autoTable(doc, {
    startY: startY + 6,
    head: [['Registration No.', 'Club / Units Name', 'Designation / ', 'Joinings Date', 'Status']],

    body: clubRows,
    theme: 'grid',

    styles: {
      font: 'helvetica',

      fontStyle: 'normal',

      fontSize: 9,
      cellPadding: 2,
    },
    headStyles: {
      font: 'helvetica',

      fontStyle: 'bold',

      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
    },
  });

  // Section 2: Competition Participations & Verified Achievements
  const afterClubsY = ((doc as any).lastAutoTable?.finalY || startY + 30) + 8;
  doc.setFont('helvetica', 'bold');

  doc.setFontSize(10.5);
  doc.setTextColor(15, 118, 110);
  doc.text(
    shapeBengaliText('2. , Cultural and Co-Curricular Competition Participation and Person(s)'),
    14,
    afterClubsY
  );

  const partRows =
    participations.length === 0
      ? [['—', 'Any Event Participation Record none', '—', '—', '—', '—']]
      : participations.map((p) => {
          const isFinalized =
            p.resultStatus === 'VERIFIED' ||
            p.resultStatus === 'APPROVED' ||
            p.resultStatus === 'PUBLISHED';
          const rankStr =
            isFinalized && p.rank
              ? `${String(p.rank)} Position`
              : p.attendance === 'PRESENT'
              ? ' Participation'
              : 'Registered';
          const scoreStr =
            p.finalScore !== null && p.finalScore !== undefined
              ? String(p.finalScore)
              : p.performanceMetric || '—';

          return [
            shapeBengaliText(`#${String(p.chestNo)}`),
            shapeBengaliText(`${p.eventTitleBn} (${String(p.eventDate)})`),
            shapeBengaliText(
              `${p.itemNameBn} — ${CATEGORY_LABELS_BN[p.category] || p.category}`
            ),
            shapeBengaliText(p.groupNameBn),
            shapeBengaliText(scoreStr),
            shapeBengaliText(
              `${rankStr}${p.certificateNo ? ` [${p.certificateNo}]` : ''}`
            ),
          ];
        });

  autoTable(doc, {
    startY: afterClubsY + 3,
    head: [
      [
        'Chest No.',
        'Events & Date',
        'Activities and Category',
        'Division',
        'Received Number/standard',
        'Position Achieved and Certificate No.',
      ],
    ],
    body: partRows,
    theme: 'grid',

    styles: {
      font: 'helvetica',

      fontStyle: 'normal',

      fontSize: 8.5,
      cellPadding: 2,
    },
    headStyles: {
      font: 'helvetica',

      fontStyle: 'bold',

      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
    },
  });

  // Section 3: Daily Assembly Leadership Roles (if any)
  if (assemblyRoles.length > 0) {
    const afterPartY = ((doc as any).lastAutoTable?.finalY || afterClubsY + 30) + 8;
    doc.setFont('helvetica', 'bold');

    doc.setFontSize(10.5);
    doc.setTextColor(15, 118, 110);
    doc.text(
      shapeBengaliText('3. Daily Assembly Leadership and  observance'),
      14,
      afterPartY
    );

    autoTable(doc, {
      startY: afterPartY + 3,
      head: [['Serial', 'Bases Date', ' ']],

      body: assemblyRoles.map((ar, i) => [
        String(i + 1),
        String(ar.date),
        shapeBengaliText(ar.roleBn),
      ]),
      theme: 'grid',

      styles: {
        font: 'helvetica',

        fontStyle: 'normal',

        fontSize: 8.5,
        cellPadding: 2,
      },
      headStyles: {
        font: 'helvetica',

        fontStyle: 'bold',

        fillColor: [15, 118, 110],
        textColor: [255, 255, 255],
      },
    });
  }

  const headmaster = resolveHeadmasterInfo(institution, staff);
  drawSignaturesAndPageFooters(
    doc,
    { designationBn: 'Co-Curricular Doer Teacher' },
    headmaster
  );

  const ccaDoc: CcaDocument = {
    orientation: 'portrait',

    institution,
    header: {
      titleBn: 'Students Co-Curricular Profile and Person(s) Statement',

      subtitleBn: `Student: ${studentName}  |  Class: ${historicalClassNameBn}${historicalSectionNameBn ? ` (${historicalSectionNameBn})` : ''}  |  Roll: ${String(historicalRoll)}`,
      metaRightBn: `Session: ${String(sessionName)}  |  ID: ${student.studentId || student.id}`,
    },
    blocks: [
      { kind: 'heading', text: '1. Club, Scout & Girl Guides MemberPosition Statement' },
      {
        kind: 'table',

        columns: [
          { header: 'Registration No.', widthMm: 24, align: 'center' },
          { header: 'Club / Units Name', bold: true },
          { header: 'Designation / ', widthMm: 35 },
          { header: 'Joinings Date', widthMm: 28, align: 'center' },
          { header: 'Status', widthMm: 20, align: 'center' },
        ],
        rows: clubRows,
        fontSizePt: 9,
        headFill: '#0f766e',

      },
      { kind: 'heading', text: '2. , Cultural and Co-Curricular Competition Participation and Person(s)' },
      {
        kind: 'table',

        columns: [
          { header: 'Chest No.', widthMm: 18, align: 'center' },
          { header: 'Events & Date', bold: true },
          { header: 'Activities and Type', widthMm: 45 },
          { header: 'Division', widthMm: 20, align: 'center' },
          { header: 'Received Number', widthMm: 22, align: 'center' },
          { header: 'Position and Certificate No.', widthMm: 35 },
        ],
        rows: partRows,
        fontSizePt: 8.5,
        headFill: '#1e3a8a',

      },
      ...(assemblyRoles.length > 0
        ? [
            { kind: 'heading' as const, text: '3. Daily Assembly Leadership and  observance' },
            {
              kind: 'table' as const,
              columns: [
                { header: 'Serial', widthMm: 16, align: 'center' as const },
                { header: 'Bases Date', widthMm: 35, align: 'center' as const },
                { header: ' ', bold: true },
              ],
              rows: assemblyRoles.map((ar, i) => [
                String(i + 1),
                String(ar.date),
                shapeBengaliText(ar.roleBn),
              ]),
              fontSizePt: 8.5,
              headFill: '#0f766e',

            },
          ]
        : []),
    ],
    signatures: {
      left: { designationBn: 'Co-Curricular Doer Teacher' },
      right: headmaster,
    },
  };

  return finalizeAndDownloadPdf(
    doc,
    `CCA_Student_Profile_${student.studentId || student.id}_${sessionName}.pdf`,
    options,
    ccaDoc
  );
}

// ============================================================================
// 7B. Merit and Participatory CertificateDocument/Letter (Merit & Participation Certificates PDF)
//     Strictly generates ONLY from verified/approved eligible achievements!
// ============================================================================
export interface CertificatesPdfParams {
  institution?: Partial<Institution> | null;
  sessionName: string;
  event?: CcaEventCalendar | null;
  item?: CcaItemMaster | null;
  group?: CcaCompetitionGroup;
  participants: HydratedCcaParticipant[];
  staff: StaffMember[];
  options?: CcaPdfGenerationOptions;
}

export function generateCertificatesPdf(
  params: CertificatesPdfParams
): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    event,
    item,
    group,
    participants,
    staff,
    options,
  } = params;

  // Strictly enforce verified/approved/published eligibility and present attendance
  const eligibleParticipants = participants.filter(
    (p) =>
      (p.resultStatus === 'VERIFIED' ||
        p.resultStatus === 'APPROVED' ||
        p.resultStatus === 'PUBLISHED') &&
      p.attendance === 'PRESENT'

  );

  if (eligibleParticipants.length === 0) {
    throw new Error(
      'To create certificates, the results of the competitors present must at least be verified or approved.'
    );
  }

  const doc = new jsPDF({
    orientation: 'landscape',

    unit: 'mm',

    format: 'a4',

    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const staffMap = new Map(staff.map((s) => [s.id, s]));
  const convener = event?.convenerTeacherId ? staffMap.get(event.convenerTeacherId) : undefined;
  const headmaster = resolveHeadmasterInfo(institution, staff);

  const pageW = 297;
  const pageH = 210;
  const centerX = pageW / 2;

  const evTitle = event?.titleBn || 'Annual Co-Curricular Competition';
  const itmTitle = item?.nameBn || 'Co-Curricular Activities';

  const instName = shapeBengaliText(
    institution?.nameBn || institution?.name || 'eWebCity Edu Education Institution'

  );
  const instAddress = shapeBengaliText(
    institution?.addressBn || institution?.address || ''

  );
  const registrationNo = institution?.registrationNo ? `Reg. No.: ${String(institution.registrationNo)}` : '';

  eligibleParticipants.forEach((p, index) => {
    if (index > 0) {
      doc.addPage('a4', 'landscape');

    }

    const isMerit = p.rank !== null && p.rank !== undefined && p.rank >= 1 && p.rank <= 3;

    // Outer Ornamental Border
    doc.setDrawColor(isMerit ? 180 : 15, isMerit ? 83 : 118, isMerit ? 9 : 110);
    doc.setLineWidth(1.6);
    doc.rect(10, 10, pageW - 20, pageH - 20);

    // Inner Accent Border
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.4);
    doc.rect(13, 13, pageW - 26, pageH - 26);

    // Corner Accents
    doc.setLineWidth(0.8);
    doc.line(13, 21, 21, 13);
    doc.line(pageW - 21, 13, pageW - 13, 21);
    doc.line(13, pageH - 21, 21, pageH - 13);
    doc.line(pageW - 21, pageH - 13, pageW - 13, pageH - 21);

    // Serial & Chest No Header
    const certSerial =
      p.certificateSerialNo ||
      `CCA-${sessionName}-${String(p.chestNo)}`;
    doc.setFont('helvetica', 'normal');

    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(shapeBengaliText(`Certificate Serial No: ${certSerial}`), 20, 22);
    doc.text(
      shapeBengaliText(`Chest Number: #${String(p.chestNo)}`),
      pageW - 20,
      22,
      { align: 'right' }
    );

    // Logo if present
    if (institution?.logo && institution.logo.startsWith('data:image/')) {
      try {
        const fmt = institution.logo.includes('image/png') ? 'PNG' : 'JPEG';
        doc.addImage(institution.logo, fmt, centerX - 10, 18, 20, 20);
      } catch {
        // Ignore invalid logo
      }
    }

    // Institution Name & Address
    const headerTopY = institution?.logo ? 44 : 30;
    doc.setFont('helvetica', 'bold');

    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42);
    doc.text(instName, centerX, headerTopY, { align: 'center' });

    doc.setFont('helvetica', 'normal');

    doc.setFontSize(10.5);
    doc.setTextColor(71, 85, 105);
    const addrLine = [instAddress, registrationNo].filter(Boolean).join('  |  ');
    if (addrLine) {
      doc.text(shapeBengaliText(addrLine), centerX, headerTopY + 6, {
        align: 'center',

      });
    }

    // Certificate Title Badge
    const badgeY = headerTopY + 14;
    const certTitle = isMerit
      ? 'Certificate of Merit'
      : 'Participatory Certificate (Certificate of Participation)';

    doc.setFillColor(isMerit ? 180 : 15, isMerit ? 83 : 118, isMerit ? 9 : 110);
    doc.roundedRect(centerX - 62, badgeY, 124, 11, 2.5, 2.5, 'F');
    doc.setFont('helvetica', 'bold');

    doc.setFontSize(13.5);
    doc.setTextColor(255, 255, 255);
    doc.text(shapeBengaliText(certTitle), centerX, badgeY + 7.5, {
      align: 'center',

    });

    // Event Title
    const bodyStartY = badgeY + 22;
    doc.setFont('helvetica', 'bold');

    doc.setFontSize(13);
    doc.setTextColor(6, 95, 70);
    doc.text(
      shapeBengaliText(`${evTitle} (Session: ${String(sessionName)})`),
      centerX,
      bodyStartY,
      { align: 'center' }
    );

    // Recipient Citation Body
    const displayName = p.team
      ? `${p.team.teamNameBn} (teamthat: ${p.studentNameBn})`
      : p.studentNameBn;

    doc.setFont('helvetica', 'normal');

    doc.setFontSize(11.5);
    doc.setTextColor(30, 41, 59);
    doc.text(
      shapeBengaliText('Hereby  Is Being Done ,'),
      centerX,
      bodyStartY + 11,
      { align: 'center' }
    );

    doc.setFont('helvetica', 'bold');

    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text(shapeBengaliText(displayName), centerX, bodyStartY + 21, {
      align: 'center',

    });

    doc.setFont('helvetica', 'normal');

    doc.setFontSize(11.5);
    doc.setTextColor(51, 65, 85);
    const academicLine = `Class: ${p.historicalClassNameBn}${p.historicalSectionNameBn ? ` (${p.historicalSectionNameBn})` : ''}  •  Roll: ${String(p.historicalRoll)}  •  Division: ${group?.nameBn || p.groupNameBn}`;
    doc.text(shapeBengaliText(academicLine), centerX, bodyStartY + 30, {
      align: 'center',

    });

    const achievementLine = isMerit
      ? `"${itmTitle}" Competition General Skill Display  "${String(p.rank!)} Position${p.isTie ? ' (Joint)' : ''}" Achieved.`
      : `took part in the activity "${itmTitle}".`;

    doc.setFont('helvetica', 'bold');

    doc.setFontSize(12.5);
    doc.setTextColor(isMerit ? 180 : 15, isMerit ? 83 : 118, isMerit ? 9 : 110);
    doc.text(shapeBengaliText(achievementLine), centerX, bodyStartY + 41, {
      align: 'center',

    });

    doc.setFont('helvetica', 'normal');

    doc.setFontSize(10.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      shapeBengaliText('We wish their Bright Future, GoodHealth and Wish for All-Round SuccessNo .'),
      centerX,
      bodyStartY + 50,
      { align: 'center' }
    );

    // Signatures at bottom of certificate
    const sigY = pageH - 28;
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.35);

    // Left: Date of Issue
    doc.setFont('helvetica', 'normal');

    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    doc.text(
      shapeBengaliText(`Provide date: ${String(event?.endDate || event?.startDate || new Date().toISOString().slice(0, 10))}`),
      45,
      sigY + 4,
      { align: 'center' }
    );

    // Middle: Event Convener
    doc.line(centerX - 28, sigY, centerX + 28, sigY);
    doc.text(
      shapeBengaliText(convener?.nameBn || convener?.name || 'or to Teacher'),
      centerX,
      sigY + 5,
      { align: 'center' }
    );
    doc.text(shapeBengaliText('or,  and Co-Curricular Committee'), centerX, sigY + 9.5, {
      align: 'center',

    });

    // Right: Headmaster
    const rightX = pageW - 52;
    if (
      headmaster.signatureDataUrl &&
      headmaster.signatureDataUrl.startsWith('data:image/')
    ) {
      try {
        const fmt = headmaster.signatureDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
        doc.addImage(headmaster.signatureDataUrl, fmt, rightX - 16, sigY - 13, 32, 11);
      } catch {
        // Ignore invalid image
      }
    }
    doc.line(rightX - 28, sigY, rightX + 28, sigY);
    if (headmaster.nameBn) {
      doc.text(headmaster.nameBn, rightX, sigY + 5, { align: 'center' });
      doc.text(headmaster.designationBn, rightX, sigY + 9.5, { align: 'center' });
    } else {
      doc.text(headmaster.designationBn, rightX, sigY + 5, { align: 'center' });
    }
  });

  const printDateBn = String(new Date().toISOString().slice(0, 10));
  const certBlocks = eligibleParticipants.map((p, idx) => {
    const effectiveRank = p.rank ?? p.provisionalRank ?? p.meritRank;
    const isMerit = effectiveRank && effectiveRank <= 3;
    const certSerial =
      p.certificateSerialNo ||
      p.certificateNo ||
      `${institution?.registrationNo || 'CCA'}/${sessionName}/${String(idx + 1)}`;
    const displayName = p.team
      ? `${p.team.teamNameBn} (teamthat: ${p.studentNameBn})`
      : p.studentNameBn;
    const classSec = `Class: ${p.historicalClassNameBn}${
      p.historicalSectionNameBn ? ` (${p.historicalSectionNameBn})` : ''

    }  |  Roll: ${String(p.historicalRoll)}`;
    const meritPosStr =
      effectiveRank === 1
        ? '1st'
        : effectiveRank === 2
        ? '2'
        : effectiveRank === 3
        ? '3'
        : p.meritPositionBn || (effectiveRank ? `${String(effectiveRank)}` : '');
    const achievementLine = isMerit
      ? ` Student "${itmTitle}" Competition "${group?.nameBn || ''}" group Merit List ${meritPosStr} Position Achieved.`
      : ` Student "${itmTitle}" Competition "${group?.nameBn || ''}" group  and Success Participation Did.`;

    return {
      kind: 'certificate' as const,
      isMerit: !!isMerit,
      serialLine: `Memorandum No.: ${certSerial}`,
      chestLine: `Chest No.: #${String(p.chestNo)}`,
      titleBn: isMerit ? ' CertificateDocument/Letter' : 'Participation CertificateDocument/Letter',

      eventLine: `Annual , Cultural and Co-Curricular Competition — ${String(sessionName)}`,
      displayName,
      academicLine: classSec,
      achievementLine,
      issueDateLine: `Issue date: ${printDateBn}`,
      convener: {
        nameBn: convener?.nameBn || convener?.name,
        designationBn: 'or,  and Co-Curricular Committee',

      },
      headmaster,
    };
  });

  const ccaDoc: CcaDocument = {
    orientation: 'portrait',

    institution,
    blocks: certBlocks,
  };

  const fileSuffix =
    eligibleParticipants.length === 1
      ? `Single_${eligibleParticipants[0].chestNo}`
      : `Bulk_${eligibleParticipants.length}`;

  return finalizeAndDownloadPdf(
    doc,
    `CCA_Certificates_${event?.id || 'event'}_${item?.id || 'item'}_${fileSuffix}.pdf`,
    options,
    ccaDoc
  );
}

/**
 * 8. Sport-Wise Participant List / Roster PDF
 * Generates an official roster of participants for sports and co-curricular competitions.
 */
export function generateSportParticipantListPdf(params: {
  institution?: Partial<Institution> | null;
  sessionName: string;
  event?: CcaEventCalendar | null;
  item?: CcaItemMaster | null;
  group?: CcaCompetitionGroup | null;
  teamNameBn?: string;
  participants: HydratedCcaParticipant[];
  staff?: StaffMember[];
  options?: CcaPdfGenerationOptions;
}): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    event,
    item,
    group,
    teamNameBn,
    participants,
    staff = [],
    options,
  } = params;

  const doc = new jsPDF({
    orientation: 'portrait',

    unit: 'mm',

    format: 'a4',

    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const reportTitleBn = ' Competition — Participant  List (Roster)';
  const evTitle = event?.titleBn || 'Annual  Competition';
  const itmTitle = item?.nameBn || ' Activities';
  const subtitleBn = `Event: ${evTitle}  |  Game/Activities: ${itmTitle}${teamNameBn ? ` (${teamNameBn})` : ''}`;
  const metaRightBn = `Session: ${String(sessionName)}${group ? `  |  Division: ${group.nameBn}` : ''}`;
  const extraMetaBn = `Total Competitor Number: ${String(participants.length)} Person(s)`;

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    reportTitleBn,
    subtitleBn,
    metaRightBn,
    extraMetaBn
  );

  const head = [
    [
      shapeBengaliText('Serial'),
      shapeBengaliText('Chest No.'),
      shapeBengaliText('Students Name'),
      shapeBengaliText('Class'),
      shapeBengaliText('Section'),
      shapeBengaliText('Roll'),
      shapeBengaliText('Division'),
      shapeBengaliText('team / House'),
      shapeBengaliText('Status'),
    ],
  ];

  const body = participants.map((p, idx) => [
    shapeBengaliText(String(idx + 1)),
    shapeBengaliText(String(p.chestNo)),
    shapeBengaliText(p.studentNameBn || p.studentName),
    shapeBengaliText(p.historicalClassNameBn),
    shapeBengaliText(p.historicalSectionNameBn || '-'),
    shapeBengaliText(String(p.historicalRoll)),
    shapeBengaliText(p.groupNameBn || '-'),
    shapeBengaliText(p.team?.teamNameBn || teamNameBn || '-'),
    shapeBengaliText(
      p.attendance === 'PRESENT'

        ? 'Present'
        : p.attendance === 'ABSENT'
        ? 'Absent'
        : p.attendance === 'DISQUALIFIED'
        ? 'Cancel'
        : 'Registered'
    ),
  ]);

  if (body.length === 0) {
    body.push([
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('No registered competitors found'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
    ]);
  }

  autoTable(doc, {
    startY,
    head,
    body,
    theme: 'grid',

    styles: {
      font: 'helvetica',

      fontStyle: 'normal',

      fontSize: 8.5,
      textColor: [30, 41, 59],
      cellPadding: 2,
      overflow: 'linebreak',

      valign: 'middle',

    },
    headStyles: {
      font: 'helvetica',

      fontStyle: 'bold',

      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontSize: 8.5,
      halign: 'center',

    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 18, halign: 'center' },
      2: { cellWidth: 42, halign: 'left' },
      3: { cellWidth: 20, halign: 'center' },
      4: { cellWidth: 16, halign: 'center' },
      5: { cellWidth: 16, halign: 'center' },
      6: { cellWidth: 20, halign: 'center' },
      7: { cellWidth: 22, halign: 'center' },
      8: { cellWidth: 16, halign: 'center' },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { top: 16, left: 14, right: 14, bottom: 22 },
    showHead: 'everyPage',

    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        drawContinuationHeader(doc, institution, reportTitleBn, data.pageNumber);
      }
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  const convener = {
    nameBn: '',

    designationBn: ' and Co-Curricular In-Charge',

  };

  drawSignaturesAndPageFooters(doc, convener, headmaster);

  const ccaDoc: CcaDocument = {
    orientation: 'portrait',

    institution,
    header: {
      titleBn: reportTitleBn,
      subtitleBn,
      metaRightBn,
      extraMetaBn,
    },
    blocks: [
      {
        kind: 'table',

        columns: [
          { header: 'Serial', widthMm: 12, align: 'center' },
          { header: 'Chest No.', widthMm: 18, align: 'center', bold: true },
          { header: 'Students Name', bold: true },
          { header: 'Class', widthMm: 20, align: 'center' },
          { header: 'Section', widthMm: 16, align: 'center' },
          { header: 'Roll', widthMm: 16, align: 'center' },
          { header: 'Division', widthMm: 20, align: 'center' },
          { header: 'team / House', widthMm: 22, align: 'center' },
          { header: 'Status', widthMm: 16, align: 'center' },
        ],
        rows: body,
        fontSizePt: 8.5,
        headFill: '#0f766e',

      },
    ],
    signatures: {
      left: { designationBn: ' and Co-Curricular In-Charge' },
      right: headmaster,
    },
  };

  const rawFilename = `Roster_${evTitle}_${itmTitle}_${sessionName}`;
  return finalizeAndDownloadPdf(doc, rawFilename, options, ccaDoc);
}

/**
 * 9. Sports Jersey Preparation & Manufacturer Printing Order Sheet PDF
 * Generates technical printing specification list for sports team jerseys.
 */
export function generateJerseyPrintingListPdf(params: {
  institution?: Partial<Institution> | null;
  sessionName: string;
  event?: CcaEventCalendar;
  item?: CcaItemMaster;
  teamNameBn?: string;
  assignments: HydratedCcaJerseyAssignment[];
  staff?: StaffMember[];
  options?: CcaPdfGenerationOptions;
}): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    event,
    item,
    teamNameBn,
    assignments,
    staff = [],
    options,
  } = params;

  const doc = new jsPDF({
    orientation: 'portrait',

    unit: 'mm',

    format: 'a4',

    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const reportTitleBn = ' Jersey Prepared and Print Information List (Jersey Printing Sheet)';
  const evTitle = event?.titleBn || ' and Games';
  const itmTitle = item?.nameBn || 'Outdoor Games';
  const subtitleBn = `Event: ${evTitle}  |  Game: ${itmTitle}${teamNameBn ? ` (${teamNameBn})` : ''}`;
  const metaRightBn = `Session: ${String(sessionName)}`;

  // Calculate size counts for summary
  const sizeCounts: Record<string, number> = {};
  let totalQty = 0;
  for (const a of assignments) {
    const sz = a.jerseySize || 'M';
    const q = a.quantity || 1;
    sizeCounts[sz] = (sizeCounts[sz] || 0) + q;
    totalQty += q;
  }
  const sizeSummaryParts = Object.entries(sizeCounts)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([sz, count]) => `${sz}: ${String(count)}`);
  const extraMetaBn = `Total Jersey: ${String(totalQty)}  |  size which: ${sizeSummaryParts.join(', ')}`;

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    reportTitleBn,
    subtitleBn,
    metaRightBn,
    extraMetaBn
  );

  const head = [
    [
      shapeBengaliText('Serial'),
      shapeBengaliText('Jersey No.'),
      shapeBengaliText('printed Name'),
      shapeBengaliText('Students Name'),
      shapeBengaliText('Class and Section'),
      shapeBengaliText('Roll'),
      shapeBengaliText('size'),
      shapeBengaliText('Type'),
      shapeBengaliText('Status'),
    ],
  ];

  const body = assignments.map((a, idx) => {
    // Clean student name: pure name without SP- ID, chest no, or ID noise
    let cleanName = a.studentNameBn || a.studentName || '';
    cleanName = cleanName
      .replace(/\s*\([Ss][Pp]-?[^)]*\)/g, '')
      .replace(/^[Ss][Pp]-?\d+\s*[-:]?\s*/, '')
      .replace(/\s*\(ID:\s*[^\)]+\)/gi, '')
      .replace(/\s*\(Roll:\s*[^\)]+\)/gi, '')
      .trim();
    if (!cleanName || cleanName.startsWith('SP-') || cleanName.startsWith('sp-')) {
      cleanName = a.studentName || 'Student';
    }

    const classSec = [a.historicalClassNameBn, a.historicalSectionNameBn].filter(Boolean).join(' - ');

    return [
      shapeBengaliText(String(idx + 1)),
      shapeBengaliText(String(a.jerseyNo)),
      shapeBengaliText(a.jerseyShortName || '—'),
      shapeBengaliText(cleanName),
      shapeBengaliText(classSec || '—'),
      shapeBengaliText(String(a.historicalRoll || '—')),
      shapeBengaliText(a.jerseySize || 'M'),
      shapeBengaliText(a.sleeveType === 'FULL' ? ' ' : ' '),
      shapeBengaliText(
        a.preparationStatus === 'READY'

          ? 'Prepared'
          : a.preparationStatus === 'DISTRIBUTED'
          ? ''
          : 'Prepared '
      ),
    ];
  });

  if (body.length === 0) {
    body.push([
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('No jersey information found'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
    ]);
  }

  autoTable(doc, {
    startY,
    head,
    body,
    theme: 'grid',

    styles: {
      font: 'helvetica',

      fontStyle: 'normal',

      fontSize: 8.5,
      textColor: [30, 41, 59],
      cellPadding: 2,
      overflow: 'linebreak',

      valign: 'middle',

    },
    headStyles: {
      font: 'helvetica',

      fontStyle: 'bold',

      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontSize: 8.5,
      halign: 'center',

    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 16, halign: 'center' },
      2: { cellWidth: 24, halign: 'center' },
      3: { cellWidth: 40, halign: 'left' },
      4: { cellWidth: 28, halign: 'center' },
      5: { cellWidth: 14, halign: 'center' },
      6: { cellWidth: 14, halign: 'center' },
      7: { cellWidth: 16, halign: 'center' },
      8: { cellWidth: 18, halign: 'center' },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { top: 16, left: 14, right: 14, bottom: 22 },
    showHead: 'everyPage',

    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        drawContinuationHeader(doc, institution, reportTitleBn, data.pageNumber);
      }
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  const convener = {
    nameBn: '',

    designationBn: ' Teacher / Jersey or',

  };

  drawSignaturesAndPageFooters(doc, convener, headmaster);

  const ccaDoc: CcaDocument = {
    orientation: 'portrait',

    institution,
    header: {
      titleBn: reportTitleBn,
      subtitleBn,
      metaRightBn,
      extraMetaBn,
    },
    blocks: [
      {
        kind: 'table',

        columns: [
          { header: 'Serial', widthMm: 12, align: 'center' },
          { header: 'Jersey No.', widthMm: 16, align: 'center', bold: true },
          { header: 'printed Name', widthMm: 24, align: 'center', bold: true },
          { header: 'Students Name', bold: true },
          { header: 'Class and Section', widthMm: 28, align: 'center' },
          { header: 'Roll', widthMm: 14, align: 'center' },
          { header: 'size', widthMm: 14, align: 'center' },
          { header: 'Type', widthMm: 16, align: 'center' },
          { header: 'Status', widthMm: 18, align: 'center' },
        ],
        rows: body,
        fontSizePt: 8.5,
        headFill: '#0f766e',

      },
    ],
    signatures: {
      left: { designationBn: ' Teacher / Jersey or' },
      right: headmaster,
    },
  };

  const rawFilename = `Jersey_Printing_${evTitle}_${itmTitle}_${sessionName}`;
  return finalizeAndDownloadPdf(doc, rawFilename, options, ccaDoc);
}

/**
 * 10. Sports Jersey Distribution Register PDF
 * Distribution register with recipient names, dates, and authentic blank signature lines.
 */
export function generateJerseyDistributionRegisterPdf(params: {
  institution?: Partial<Institution> | null;
  sessionName: string;
  event?: CcaEventCalendar;
  item?: CcaItemMaster;
  teamNameBn?: string;
  assignments: HydratedCcaJerseyAssignment[];
  staff?: StaffMember[];
  options?: CcaPdfGenerationOptions;
}): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    event,
    item,
    teamNameBn,
    assignments,
    staff = [],
    options,
  } = params;

  const doc = new jsPDF({
    orientation: 'portrait',

    unit: 'mm',

    format: 'a4',

    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const reportTitleBn = ' Jersey Distribution RegistrationStar (Jersey Distribution Register)';
  const evTitle = event?.titleBn || ' and Games';
  const itmTitle = item?.nameBn || 'Outdoor Games';
  const subtitleBn = `Event: ${evTitle}  |  Game: ${itmTitle}${teamNameBn ? ` (${teamNameBn})` : ''}`;
  const metaRightBn = `Session: ${String(sessionName)}`;

  const total = assignments.length;
  const distributed = assignments.filter((a) => a.distributionStatus === 'DISTRIBUTED').length;
  const pending = total - distributed;
  const extraMetaBn = `Total Jersey: ${String(total)}  |  Distribution Complete: ${String(distributed)}  |  Remaining: ${String(pending)}`;

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    reportTitleBn,
    subtitleBn,
    metaRightBn,
    extraMetaBn
  );

  const head = [
    [
      shapeBengaliText('Serial'),
      shapeBengaliText('Jersey No.'),
      shapeBengaliText('Students Name'),
      shapeBengaliText('Class and Section'),
      shapeBengaliText('Roll'),
      shapeBengaliText('size'),
      shapeBengaliText('Distributions Date'),
      shapeBengaliText('Status'),
      shapeBengaliText('acceptDoers Signature'),
    ],
  ];

  const body = assignments.map((a, idx) => {
    let cleanName = a.studentNameBn || a.studentName || '';
    cleanName = cleanName
      .replace(/\s*\([Ss][Pp]-?[^)]*\)/g, '')
      .replace(/^[Ss][Pp]-?\d+\s*[-:]?\s*/, '')
      .replace(/\s*\(ID:\s*[^\)]+\)/gi, '')
      .replace(/\s*\(Roll:\s*[^\)]+\)/gi, '')
      .trim();
    if (!cleanName || cleanName.startsWith('SP-') || cleanName.startsWith('sp-')) {
      cleanName = a.studentName || 'Student';
    }

    const classSec = [a.historicalClassNameBn, a.historicalSectionNameBn].filter(Boolean).join(' - ');

    return [
      shapeBengaliText(String(idx + 1)),
      shapeBengaliText(String(a.jerseyNo)),
      shapeBengaliText(cleanName),
      shapeBengaliText(classSec || '—'),
      shapeBengaliText(String(a.historicalRoll || '—')),
      shapeBengaliText(a.jerseySize || 'M'),
      shapeBengaliText(a.distributedAt ? String(a.distributedAt) : '—'),
      shapeBengaliText(a.distributionStatus === 'DISTRIBUTED' ? 'Distribution Complete' : 'Pending'),
      shapeBengaliText(''), // Blank signature column for paper record
    ];
  });

  if (body.length === 0) {
    body.push([
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('No jersey distribution information found'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
    ]);
  }

  autoTable(doc, {
    startY,
    head,
    body,
    theme: 'grid',

    styles: {
      font: 'helvetica',

      fontStyle: 'normal',

      fontSize: 8.5,
      textColor: [30, 41, 59],
      cellPadding: 2.2,
      overflow: 'linebreak',

      valign: 'middle',

    },
    headStyles: {
      font: 'helvetica',

      fontStyle: 'bold',

      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontSize: 8.5,
      halign: 'center',

    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 16, halign: 'center' },
      2: { cellWidth: 40, halign: 'left' },
      3: { cellWidth: 28, halign: 'center' },
      4: { cellWidth: 14, halign: 'center' },
      5: { cellWidth: 14, halign: 'center' },
      6: { cellWidth: 20, halign: 'center' },
      7: { cellWidth: 18, halign: 'center' },
      8: { cellWidth: 28, halign: 'center' },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { top: 16, left: 14, right: 14, bottom: 22 },
    showHead: 'everyPage',

    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        drawContinuationHeader(doc, institution, reportTitleBn, data.pageNumber);
      }
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  const convener = {
    nameBn: '',

    designationBn: 'DistributionDoer Teacher / Received Officer',

  };

  drawSignaturesAndPageFooters(doc, convener, headmaster);

  const ccaDoc: CcaDocument = {
    orientation: 'portrait',

    institution,
    header: {
      titleBn: reportTitleBn,
      subtitleBn,
      metaRightBn,
      extraMetaBn,
    },
    blocks: [
      {
        kind: 'table',

        columns: [
          { header: 'Serial', widthMm: 12, align: 'center' },
          { header: 'Jersey No.', widthMm: 16, align: 'center', bold: true },
          { header: 'Students Name', bold: true },
          { header: 'Class and Section', widthMm: 28, align: 'center' },
          { header: 'Roll', widthMm: 14, align: 'center' },
          { header: 'size', widthMm: 14, align: 'center' },
          { header: 'Distributions Date', widthMm: 20, align: 'center' },
          { header: 'Status', widthMm: 18, align: 'center' },
          { header: 'acceptDoers Signature', widthMm: 28, align: 'center' },
        ],
        rows: body,
        fontSizePt: 8,
        headFill: '#0f766e',

      },
    ],
    signatures: {
      left: { designationBn: 'DistributionDoer Teacher / Received Officer' },
      right: headmaster,
    },
  };

  const rawFilename = `Jersey_Distribution_${evTitle}_${itmTitle}_${sessionName}`;
  return finalizeAndDownloadPdf(doc, rawFilename, options, ccaDoc);
}
