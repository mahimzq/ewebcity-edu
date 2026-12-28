/**
 * Authoritative Relational Data Resolvers for Student Withdrawal & Transfer Certificates.
 *
 * Strictly adheres to Single Source of Truth:
 * - Academic statements & merit positions are derived ONLY from finalized ExamTerm + ExamResult
 *   records using eWebCity Edu's existing `calculateStudentExamSummary` & `calculateClassMeritList`.
 * - Financial clearance is derived ONLY from existing Finance Dexie ledgers (`getStudentBalance`,
 *   `concessions`, `refunds`, `receipts`) and legacy student-linked `financialTransactions`.
 * - Headmaster / Signatory is resolved relationally from HR `staff[]` + `institution` settings.
 */

import { db } from '../db/database';
import { formatDateStandard, getBengaliClassName, getBengaliGroup, getBengaliSectionName } from '../utils/bengaliUtils';
import { getStudentBalance } from './financeService';
import {
  AcademicClass,
  AcademicGroup,
  AcademicSection,
  AcademicSession,
  ExamResult,
  ExamTerm,
  GradingRule,
  Institution,
  MasterLookupItem,
  StaffMember,
  Student,
  SubjectItem,
} from '../types';
import { LocationItem } from '../constants/locations';
import {
  AcademicResolutionScenario,
  ResolvedAcademicAssessment,
  ResolvedFinancialClearance,
  ResolvedHeadmasterInfo,
} from '../types/withdrawal';
import {
  findClass,
  findGroup,
  findSection,
  findSession,
  isClassMatch,
  isSessionMatch,
} from '../utils/academicRelations';
import {
  calculateClassMeritList,
  calculateStudentExamSummary,
  StudentExamSummary,
} from '../utils/examCalculations';
import { getLocationDisplayName } from '../utils/locationUtils';

export interface AcademicResolutionInput {
  student: Student;
  allStudents: Student[];
  examTerms: ExamTerm[];
  examResults: ExamResult[];
  subjects: SubjectItem[];
  gradingRules: GradingRule[];
  academicClasses: AcademicClass[];
  academicSections: AcademicSection[];
  academicGroups: AcademicGroup[];
  academicSessions: AcademicSession[];
  masterReligions?: MasterLookupItem[];
  selectedExamTermId?: string;
  targetSessionId?: string;
}

function isExamTermFinalized(term: ExamTerm): boolean {
  const status = (term.status || '').toLowerCase();
  const pub = (term.publicationStatus || '').toLowerCase();
  return (
    status === 'published' ||
    status === 'completed' ||
    pub === 'published' ||
    pub === 'approved'

  );
}

function getGenderedStudentWordBn(gender?: string): string {
  const g = (gender || '').trim().toLowerCase();
  if (g === 'female' || g === 'May' || g === 'Student (Male)' || g === 'No') return 'Student (Male)';
  if (g === 'male' || g === '' || g === 'Student (Male)' || g === 'Male') return 'Student (Male)';
  return 'Student';
}

function getNextAcademicClass(
  currentClass: AcademicClass | undefined,
  academicClasses: AcademicClass[]
): AcademicClass | undefined {
  if (!currentClass || !academicClasses.length) return undefined;
  const ordered = [...academicClasses].sort(
    (a, b) => (a.orderIndex ?? 999) - (b.orderIndex ?? 999)
  );
  const idx = ordered.findIndex((c) => c.id === currentClass.id);
  if (idx >= 0 && idx + 1 < ordered.length) {
    return ordered[idx + 1];
  }
  return undefined;
}

export function formatClassLabelBn(
  cls: AcademicClass | undefined,
  rawFallback?: string
): string {
  if (cls?.nameBn) return cls.nameBn;
  if (cls?.name) return getBengaliClassName(cls.name);
  return getBengaliClassName(rawFallback || '');
}

export function formatBengaliDobForTc(dob?: string): string {
  if (!dob || !dob.trim()) return '';
  const formatted = formatDateStandard(dob, true);
  return formatted || String(dob);
}

export function formatDateSlashBn(isoDate?: string): string {
  if (!isoDate || !isoDate.trim()) return '';
  const clean = isoDate.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(clean);
  if (match) {
    return `${String(match[3])}/${String(match[2])}/${String(match[1])}`;
  }
  return String(clean);
}

export function formatDateLongBn(isoDate?: string): string {
  if (!isoDate || !isoDate.trim()) return '';
  const formatted = formatDateStandard(isoDate, true);
  return formatted || String(isoDate);
}

/**
 * Resolves a student's verified academic standing, exam participation, merit position,
 * and promotion status strictly from finalized examination records.
 * Reuses `calculateStudentExamSummary` and `calculateClassMeritList` without duplicating grading logic.
 */
export function resolveStudentAcademicAssessment(
  input: AcademicResolutionInput
): ResolvedAcademicAssessment {
  const {
    student,
    allStudents,
    examTerms,
    examResults,
    subjects,
    gradingRules,
    academicClasses,
    academicSections,
    academicGroups,
    academicSessions,
    masterReligions,
    selectedExamTermId,
    targetSessionId,
  } = input;

  const warningsBn: string[] = [];
  const resolvedClass = findClass(student.classId || student.class, academicClasses);
  const resolvedSection = findSection(student.sectionId || student.section, academicSections);
  const resolvedGroup = findGroup(student.groupId || student.group, academicGroups);
  const resolvedSession = findSession(
    targetSessionId || student.sessionId || student.session,
    academicSessions
  );

  const classNameBn = formatClassLabelBn(resolvedClass, student.class);
  const classNameEn = resolvedClass?.nameEn || resolvedClass?.name || student.class || '';
  const sectionNameBn =
    resolvedSection?.nameBn ||
    (student.section ? getBengaliSectionName(student.section) : '');
  const groupNameBn =
    resolvedGroup?.nameBn || (student.group ? getBengaliGroup(student.group) : '');
  const sessionName = resolvedSession?.name || student.session || '';
  const classRoll = student.roll || '';
  const boardRegistrationNo = (student.registrationNo || '').trim();
  const studentWordBn = getGenderedStudentWordBn(student.gender);
  const dobTextBn = formatBengaliDobForTc(student.dateOfBirth);

  if (!dobTextBn) {
    warningsBn.push('The student\'s date of birth is missing from the admission record.');
  }
  if (!classNameBn) {
    warningsBn.push('Students Classs Information Incomplete.');
  }

  // Filter examResults belonging to this student (by DB id or studentId)
  const studentExamRows = examResults.filter(
    (r) =>
      (r.studentDbId && r.studentDbId === student.id) ||
      r.studentId === student.id ||
      (student.studentId && r.studentId === student.studentId)
  );

  // Identify candidate exam term: either explicitly selected or best matching finalized term for this student
  const candidateTerms = examTerms.filter((t) =>
    studentExamRows.some((r) => r.examId === t.id)
  );

  let chosenTerm: ExamTerm | undefined;
  if (selectedExamTermId) {
    chosenTerm = examTerms.find((t) => t.id === selectedExamTermId);
  } else {
    const finalizedTerms = candidateTerms
      .filter(isExamTermFinalized)
      .sort((a, b) => Number(b.year || 0) - Number(a.year || 0));

    // Prefer Annual / Annual finalized term if available
    chosenTerm =
      finalizedTerms.find((t) => {
        const label = `${t.name} ${t.nameBn || ''}`.toLowerCase();
        return label.includes('annual') || label.includes('Annual') || label.includes('final');
      }) || finalizedTerms[0];

    if (!chosenTerm && candidateTerms.length > 0) {
      // Exam results exist but none are finalized/published yet
      chosenTerm = [...candidateTerms].sort((a, b) => Number(b.year || 0) - Number(a.year || 0))[0];
    }
  }

  const subjectsForClass = subjects.filter((sub) => {
    if (resolvedClass && sub.classId) {
      return sub.classId === resolvedClass.id;
    }
    return isClassMatch(sub, resolvedClass?.id || student.class, academicClasses);
  });

  // Case 1: Chosen ExamTerm exists with internal subject results
  if (chosenTerm) {
    const finalized = isExamTermFinalized(chosenTerm);
    const termRowsForStudent = studentExamRows.filter((r) => r.examId === chosenTerm!.id);

    if (!finalized) {
      warningsBn.push(
        `Selected Exam (${chosenTerm.nameBn || chosenTerm.name}) Yet /Published (Published) . that Expired or Merit position Mentioned Base No.`
      );
      const narrativeBn = buildNarrativeBn({
        scenario: 'incomplete_records',

        studentWordBn,
        classNameBn,
        sessionName,
        classRoll,
        dobTextBn,
      });
      return {
        scenario: 'incomplete_records',

        sessionId: resolvedSession?.id,
        sessionName,
        classId: resolvedClass?.id,
        classNameEn,
        classNameBn,
        sectionId: resolvedSection?.id,
        sectionNameBn,
        groupId: resolvedGroup?.id,
        groupNameBn,
        classRoll,
        boardRegistrationNo,
        examTermId: chosenTerm.id,
        examNameBn: chosenTerm.nameBn || chosenTerm.name,
        examYear: chosenTerm.year,
        isResultFinalized: false,
        warningsBn,
        narrativeBn,
        resolvedAt: new Date().toISOString(),
      };
    }

    if (termRowsForStudent.length > 0 && subjectsForClass.length > 0) {
      // Compute peer summaries in the same class & session to get authentic merit rank
      const classPeers = allStudents.filter(
        (peer) =>
          isClassMatch(peer, resolvedClass?.id || student.class, academicClasses) &&
          (!resolvedSession ||
            isSessionMatch(peer, resolvedSession.id, academicSessions))
      );
      const peerSet = classPeers.some((p) => p.id === student.id)
        ? classPeers
        : [...classPeers, student];

      const summaries: StudentExamSummary[] = [];
      const rollsMap: Record<string, number> = {};
      for (const peer of peerSet) {
        const peerHasResults = examResults.some(
          (r) =>
            r.examId === chosenTerm!.id &&
            (r.studentId === peer.id ||
              r.studentDbId === peer.id ||
              (peer.studentId && r.studentId === peer.studentId))
        );
        if (!peerHasResults) continue;

        const keyId = examResults.some(
          (r) => r.examId === chosenTerm!.id && r.studentId === peer.id
        )
          ? peer.id
          : peer.studentId || peer.id;

        const summary = calculateStudentExamSummary(
          keyId,
          subjectsForClass,
          examResults,
          chosenTerm.id,
          gradingRules,
          peer,
          masterReligions,
          academicGroups
        );
        summaries.push({ ...summary, studentId: peer.id });
        const numericRoll = parseInt(String(peer.roll || '').replace(/[^\d]/g, ''), 10);
        rollsMap[peer.id] = Number.isFinite(numericRoll) ? numericRoll : 999999;
      }

      const meritList = calculateClassMeritList(summaries, rollsMap);
      const mySummary = meritList.find((m) => m.studentId === student.id);

      if (mySummary && !mySummary.isAbsent && !mySummary.isWithheld) {
        const nextClass = getNextAcademicClass(resolvedClass, academicClasses);
        const examNameBn = chosenTerm.nameBn || chosenTerm.name;
        const examYear = chosenTerm.year || sessionName;

        let scenario: AcademicResolutionScenario;
        if (mySummary.isPassed) {
          if (!nextClass) {
            scenario = 'terminal_class_passed';
          } else if (mySummary.rank && mySummary.rank > 0) {
            scenario = 'promoted_with_merit';
          } else {
            scenario = 'promoted_without_merit';
          }
        } else {
          scenario = 'unsuccessful_exam';
        }

        const promotedToClassNameBn = nextClass
          ? formatClassLabelBn(nextClass, nextClass.name)
          : undefined;

        const narrativeBn = buildNarrativeBn({
          scenario,
          studentWordBn,
          classNameBn,
          sessionName,
          classRoll,
          dobTextBn,
          examNameBn,
          examYear,
          meritPosition: mySummary.rank > 0 ? mySummary.rank : undefined,
          promotedToClassNameBn,
        });

        return {
          scenario,
          sessionId: resolvedSession?.id,
          sessionName,
          classId: resolvedClass?.id,
          classNameEn,
          classNameBn,
          sectionId: resolvedSection?.id,
          sectionNameBn,
          groupId: resolvedGroup?.id,
          groupNameBn,
          classRoll,
          boardRegistrationNo,
          examTermId: chosenTerm.id,
          examNameBn,
          examYear,
          isResultFinalized: true,
          isPassed: mySummary.isPassed,
          gpa: mySummary.gpa.toFixed(2),
          letterGrade: mySummary.grade,
          meritPosition: mySummary.rank > 0 ? mySummary.rank : undefined,
          promotedToClassId: mySummary.isPassed ? nextClass?.id : undefined,
          promotedToClassNameBn: mySummary.isPassed ? promotedToClassNameBn : undefined,
          warningsBn,
          narrativeBn,
          resolvedAt: new Date().toISOString(),
        };
      }
    }
  }

  // Case 2: Check finalized public/summary examResult rows (e.g., passed exam with GPA without subject rows)
  const summaryResult = studentExamRows.find(
    (r) => !r.examId && (r.resultStatus || r.gpa || typeof r.isPassed === 'boolean')
  );
  if (summaryResult) {
    const passed =
      summaryResult.isPassed === true ||
      summaryResult.resultStatus === 'Passed' ||
      summaryResult.resultStatus === 'Pass';
    const nextClass = getNextAcademicClass(resolvedClass, academicClasses);
    const scenario: AcademicResolutionScenario = passed
      ? nextClass
        ? 'promoted_without_merit'
        : 'terminal_class_passed'
      : 'unsuccessful_exam';
    const examNameBn = summaryResult.examNameBn || summaryResult.examName || 'Annual Exam';
    const examYear = summaryResult.passingYear || sessionName;
    const promotedToClassNameBn = nextClass
      ? formatClassLabelBn(nextClass, nextClass.name)
      : undefined;

    const narrativeBn = buildNarrativeBn({
      scenario,
      studentWordBn,
      classNameBn,
      sessionName,
      classRoll,
      dobTextBn,
      examNameBn,
      examYear,
      promotedToClassNameBn,
    });

    return {
      scenario,
      sessionId: resolvedSession?.id,
      sessionName,
      classId: resolvedClass?.id,
      classNameEn,
      classNameBn,
      sectionId: resolvedSection?.id,
      sectionNameBn,
      groupId: resolvedGroup?.id,
      groupNameBn,
      classRoll,
      boardRegistrationNo: boardRegistrationNo || summaryResult.registrationNo || '',

      examNameBn,
      examYear,
      isResultFinalized: true,
      isPassed: passed,
      gpa: summaryResult.gpa,
      letterGrade: summaryResult.letterGrade || summaryResult.grade,
      promotedToClassId: passed ? nextClass?.id : undefined,
      promotedToClassNameBn: passed ? promotedToClassNameBn : undefined,
      warningsBn,
      narrativeBn,
      resolvedAt: new Date().toISOString(),
    };
  }

  // Case 3: Mid-session transfer or student with no finalized examination record
  warningsBn.push(
    'No examination results found for this student; the certificate will show the current session status.'
  );
  const narrativeBn = buildNarrativeBn({
    scenario: 'mid_session_no_exam',

    studentWordBn,
    classNameBn,
    sessionName,
    classRoll,
    dobTextBn,
  });

  return {
    scenario: 'mid_session_no_exam',

    sessionId: resolvedSession?.id,
    sessionName,
    classId: resolvedClass?.id,
    classNameEn,
    classNameBn,
    sectionId: resolvedSection?.id,
    sectionNameBn,
    groupId: resolvedGroup?.id,
    groupNameBn,
    classRoll,
    boardRegistrationNo,
    isResultFinalized: false,
    warningsBn,
    narrativeBn,
    resolvedAt: new Date().toISOString(),
  };
}

function buildNarrativeBn(params: {
  scenario: AcademicResolutionScenario;
  studentWordBn: string;
  classNameBn: string;
  sessionName: string;
  classRoll: string;
  dobTextBn: string;
  examNameBn?: string;
  examYear?: string;
  meritPosition?: number;
  promotedToClassNameBn?: string;
}): string {
  const {
    scenario,
    studentWordBn,
    classNameBn,
    sessionName,
    classRoll,
    dobTextBn,
    examNameBn,
    examYear,
    meritPosition,
    promotedToClassNameBn,
  } = params;

  void studentWordBn;
  const rollClause = classRoll ? ` Class roll number: ${String(classRoll)}.` : '';
  const dobClause = dobTextBn ? ` Date of birth according to the admission register: ${dobTextBn}.` : '';
  const yearBn = examYear ? String(examYear) : String(sessionName);
  const examLabel = examNameBn || 'annual examination';
  const tail = `${rollClause}${dobClause}`;

  if (scenario === 'promoted_with_merit' && promotedToClassNameBn && meritPosition) {
    return `The student was a regular student of this school, sat the ${yearBn} ${examLabel} of ${classNameBn} and was promoted to ${promotedToClassNameBn} with merit position ${String(meritPosition)}.${tail}`;
  }

  if (scenario === 'promoted_without_merit' && promotedToClassNameBn) {
    return `The student was a regular student of this school, sat the ${yearBn} ${examLabel} of ${classNameBn} and was promoted to ${promotedToClassNameBn}.${tail}`;
  }

  if (scenario === 'terminal_class_passed') {
    return `The student was a regular student of this school and passed the ${yearBn} ${examLabel} of ${classNameBn}.${tail}`;
  }

  if (scenario === 'unsuccessful_exam') {
    return `The student was a regular student of this school and sat the ${yearBn} ${examLabel} of ${classNameBn}.${tail}`;
  }

  // mid_session_no_exam or incomplete_records
  const sessionClause = sessionName ? ` in the ${String(sessionName)} session` : '';
  return `The student is a regular student of ${classNameBn}${sessionClause} at this school.${tail}`;
}

/**
 * Resolves a student's true financial clearance state from eWebCity Edu's authoritative Finance tables.
 * Never fabricates paid clearance when accounting records are missing or dues remain outstanding.
 */
export async function resolveStudentFinancialClearance(
  student: Student
): Promise<ResolvedFinancialClearance> {
  const now = new Date().toISOString();
  const keys = Array.from(new Set([student.id, student.studentId].filter(Boolean) as string[]));

  // 1. Double-entry Phase 09 ledger (reusing financeService.getStudentBalance)
  let billed = 0;
  let paid = 0;
  let advance = 0;
  let hasLedgerEntries = false;
  let latestReceiptDate: string | undefined;

  for (const key of keys) {
    const bal = await getStudentBalance(key);
    if (bal.billed > 0 || bal.paid > 0 || bal.advance > 0) {
      hasLedgerEntries = true;
    }
    billed += bal.billed;
    paid += bal.paid;
    advance += bal.advance;

    const receipts = await db.receipts
      .where('studentId')
      .equals(key)
      .filter((r: any) => r.status === 'posted')
      .toArray();
    for (const r of receipts) {
      if (r.date && (!latestReceiptDate || r.date > latestReceiptDate)) {
        latestReceiptDate = r.date;
      }
    }
  }

  // Factor in approved concessions and posted refunds (minor units)
  let totalConcessionMinor = 0;
  let totalRefundedMinor = 0;
  for (const key of keys) {
    const concessions = await db.concessions
      .where('studentId')
      .equals(key)
      .filter((c: any) => c.status === 'approved')
      .toArray();
    if (concessions.length > 0) hasLedgerEntries = true;
    totalConcessionMinor += concessions.reduce((s: number, c: any) => s + (c.amountMinor || 0), 0);

    const refunds = await db.refunds
      .where('studentId')
      .equals(key)
      .filter((rf: any) => rf.status === 'posted')
      .toArray();
    if (refunds.length > 0) hasLedgerEntries = true;
    totalRefundedMinor += refunds.reduce((s: number, rf: any) => s + (rf.amountMinor || 0), 0);
  }

  // 2. Legacy flat FinancialTransaction entries linked to this student
  const legacyTxs = await db.financialTransactions
    .filter(
      (tx) =>
        tx.status === 'completed' &&
        tx.type === 'income' &&
        Boolean(tx.studentId) &&
        keys.includes(tx.studentId as string)
    )
    .toArray();
  const hasLegacyTransactions = legacyTxs.length > 0;
  const legacyIncomeTotalMinor = Math.round(
    legacyTxs.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0) * 100
  );
  for (const tx of legacyTxs) {
    if (tx.date && (!latestReceiptDate || tx.date > latestReceiptDate)) {
      latestReceiptDate = tx.date;
    }
  }

  const netBalanceDueMinor = Math.max(
    0,
    billed - paid - totalConcessionMinor - advance + totalRefundedMinor
  );

  // Determine truthful status
  if (hasLedgerEntries) {
    if (netBalanceDueMinor > 0) {
      return {
        status: 'dues_outstanding',

        hasLedgerEntries,
        hasLegacyTransactions,
        totalBilledMinor: billed,
        totalPaidMinor: paid,
        totalConcessionMinor,
        totalRefundedMinor,
        advanceMinor: advance,
        netBalanceDueMinor,
        legacyIncomeTotalMinor,
        paidUpToDate: latestReceiptDate,
        resolvedAt: now,
      };
    }

    return {
      status: 'verified_clear',

      hasLedgerEntries,
      hasLegacyTransactions,
      totalBilledMinor: billed,
      totalPaidMinor: paid,
      totalConcessionMinor,
      totalRefundedMinor,
      advanceMinor: advance,
      netBalanceDueMinor: 0,
      legacyIncomeTotalMinor,
      paidUpToDate: latestReceiptDate,
      resolvedAt: now,
    };
  }

  // No double-entry student invoices/receipts found -> incomplete financial ledger
  // Must be explicitly verified by accountant/admin before claiming dues are paid
  return {
    status: 'incomplete_records',

    hasLedgerEntries: false,
    hasLegacyTransactions,
    totalBilledMinor: 0,
    totalPaidMinor: 0,
    totalConcessionMinor: 0,
    totalRefundedMinor: 0,
    advanceMinor: 0,
    netBalanceDueMinor: 0,
    legacyIncomeTotalMinor,
    paidUpToDate: latestReceiptDate,
    resolvedAt: now,
  };
}

/**
 * Generates truthful Bengali financial clearance text for the Transfer Certificate.
 * Returns an empty string if clearance is NOT verified or authorized — never fabricates payment!
 */
export function composeFinancialClearanceStatementBn(
  clearance?: ResolvedFinancialClearance
): string {
  if (!clearance) return '';

  if (clearance.status === 'verified_clear' || clearance.status === 'manual_verified') {
    if (clearance.paidUpToDate) {
      return `${formatDateSlashBn(clearance.paidUpToDate)} until  which which dues Payment By/Does.`;
    }
    return 'Has paid all dues to the school.';
  }

  if (clearance.status === 'authorized_waiver') {
    if (clearance.paidUpToDate) {
      return `${formatDateSlashBn(clearance.paidUpToDate)} until Institutions ApprovalOrder that's financial Document Provide Done .`;
    }
    return 'Financial clearance granted by school approval.';
  }

  return '';
}

/**
 * Canonical relational resolver for Institution Head / Acting Headmaster / Delegated Signatory.
 * Checks active HR staff first, strictly distinguishing Head Teacher from Assistant Head Teacher.
 */
export function resolveInstitutionHeadmaster(
  institution: Institution | null | undefined,
  staff: StaffMember[] = [],
  delegatedStaffId?: string
): ResolvedHeadmasterInfo {
  const institutionNameBn = institution?.nameBn || institution?.name || '';
  const shortParts = [
    institution?.subdivisionBn || institution?.subdivision,
    institution?.districtBn || institution?.district,
  ].filter(Boolean);
  const institutionAddressShortBn = shortParts.join(', ');

  const activeStaff = staff.filter(
    (s) => !s.status || s.status.trim().toLowerCase() === 'active'
  );

  // 1. Explicit delegated signatory selected by authorized issuer
  if (delegatedStaffId) {
    const delegated = activeStaff.find((s) => s.id === delegatedStaffId);
    if (delegated) {
      const desBn = delegated.designationBn || delegated.designation || 'Head of School (acting)';
      const isActing =
        (delegated.designation || '').toLowerCase().includes('acting');
      return {
        staffId: delegated.id,
        nameBn: delegated.nameBn || delegated.name,
        nameEn: delegated.name || delegated.nameBn || '',

        designationBn: desBn,
        designationEn: delegated.designation || desBn,
        isActing,
        institutionNameBn,
        institutionAddressShortBn,
        signatureImageUrl: delegated.signaturePhoto || undefined,
        source: 'delegated_override',

      };
    }
  }

  // 2. Institution linked headmasterStaffId (exact FK)
  const linkedHead = institution?.headmasterStaffId
    ? activeStaff.find((s) => s.id === institution.headmasterStaffId)
    : undefined;

  // 3. Active staff with designationId === 'des_head_teacher'
  const exactHead =
    linkedHead ||
    activeStaff.find((s) => s.designationId === 'des_head_teacher') ||
    activeStaff.find((s) => {
      const dEn = (s.designation || '').trim().toLowerCase();
      const dBn = (s.designationBn || '').trim();
      const isAssistant =
        dEn.includes('assistant') ||
        dBn.includes('Assistant') ||
        s.designationId === 'des_asst_head_teacher';
      const isActingHead =
        dEn.includes('acting head') ||
        dEn.includes('acting principal') ||
        dBn.includes(' Head of School') ||
        dBn.includes('Head of School (acting)');
      if (isActingHead) return true;
      if (isAssistant) return false;
      return (
        dEn === 'head teacher' ||
        dEn === 'headmaster' ||
        dEn === 'principal' ||
        dEn === 'head teacher / principal' ||
        dBn === 'Head of School' ||
        dBn === 'Principal' ||
        dBn === 'Head of School / Principal'

      );
    });

  if (exactHead) {
    const desBn =
      institution?.headmasterTitleBn ||
      exactHead.designationBn ||
      exactHead.designation ||
      'Head of School';
    const desEn =
      institution?.headmasterTitle || exactHead.designation || 'Head Teacher';
    const isActing =
      desEn.toLowerCase().includes('acting');

    return {
      staffId: exactHead.id,
      nameBn: exactHead.nameBn || exactHead.name,
      nameEn: exactHead.name || exactHead.nameBn || '',

      designationBn: desBn,
      designationEn: desEn,
      isActing,
      institutionNameBn,
      institutionAddressShortBn,
      signatureImageUrl: exactHead.signaturePhoto || institution?.headmasterSignature || undefined,
      source: 'staff_hr',

    };
  }

  // 4. Fallback to Institution Settings
  const fallbackDesBn =
    institution?.headmasterTitleBn || institution?.headmasterTitle || 'Head of School';
  const fallbackDesEn = institution?.headmasterTitle || 'Head Teacher';
  const isActing =
    fallbackDesEn.toLowerCase().includes('acting');

  return {
    nameBn: institution?.headmasterNameBn || institution?.headmasterName || '',

    nameEn: institution?.headmasterName || institution?.headmasterNameBn || '',

    designationBn: fallbackDesBn,
    designationEn: fallbackDesEn,
    isActing,
    institutionNameBn,
    institutionAddressShortBn,
    signatureImageUrl: institution?.headmasterSignature || undefined,
    source: 'institution_settings',

  };
}

export function resolveStudentAddressParts(
  student: Student,
  learnedLocations?: LocationItem[]
): {
  village: string;
  postOffice: string;
  subdivision: string;
  district: string;
  formattedBn: string;
} {
  const usePresent =
    !student.isAddressSame &&
    Boolean(
      student.presentVillage ||
        student.presentPostOffice ||
        student.presentSubdivision ||
        student.presentDistrict
    );

  const rawVillage = usePresent ? student.presentVillage : student.villageBn || student.village;
  const rawPost = usePresent
    ? student.presentPostOffice
    : student.postOfficeBn || student.postOffice;
  const rawSubdivision = usePresent ? student.presentSubdivision : student.subdivisionBn || student.subdivision;
  const rawDistrict = usePresent ? student.presentDistrict : student.districtBn || student.district;

  const resolveLoc = (val?: string) => {
    if (!val) return '';
    if (learnedLocations) {
      return getLocationDisplayName(val, learnedLocations, 'bn') || val;
    }
    return val;
  };

  const village = resolveLoc(rawVillage);
  const postOffice = resolveLoc(rawPost);
  const subdivision = resolveLoc(rawSubdivision);
  const district = resolveLoc(rawDistrict);

  const segments: string[] = [];
  if (village) segments.push(`Village: ${village}`);
  if (postOffice) segments.push(`Post Office: ${postOffice}`);
  if (subdivision) segments.push(`Subdivision: ${subdivision}`);
  if (district) segments.push(`District: ${district}`);

  return {
    village,
    postOffice,
    subdivision,
    district,
    formattedBn:
      segments.join(', ') || student.presentAddress || student.permanentAddress || '',

  };
}

export function resolveInstitutionAddressLineBn(institution: Institution | null | undefined): string {
  if (!institution) return '';
  const structured: string[] = [];
  const post = institution.postOfficeBn || institution.postOffice;
  const locality = institution.localityBn || institution.locality;
  const subdivision = institution.subdivisionBn || institution.subdivision;
  const district = institution.districtBn || institution.district;

  if (post) structured.push(`Post Office: ${post}`);
  if (locality) structured.push(`: ${locality}`);
  if (subdivision) structured.push(`Subdivision: ${subdivision}`);
  if (district) structured.push(`District: ${district}`);

  if (structured.length > 0) return structured.join(', ');
  return institution.addressBn || institution.address || '';
}
