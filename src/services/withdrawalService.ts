/**
 * Canonical Business Workflow & Persistence Service for Student Withdrawal & Transfer Certificates.
 *
 * Enforces:
 * - Default-Deny RBAC via `assertPermission()` at the data-service boundary.
 * - Atomic Dexie transactions for sequence generation, certificate issuance, and delivery confirmation.
 * - Tamper-evident audit trail (both in `auditLog.ts` and record-level `auditTrail[]`).
 * - Preservation of student master & historical records (withdrawal is a lifecycle state transition, never deletion).
 */

import { db } from '../db/database';
import { getBengaliInstitutionAcronym } from '../utils/bengaliUtils';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import { assertPermission } from '../security/guard';
import { recordAuditEvent } from '../security/auditLog';
import { DocumentService } from './documentService';
import {
  computeSnapshotHash,
  generateCanonicalVerificationToken,
} from './testimonialService';
import {
  ACTIVE_APPLICATION_STATUSES,
  ALLOWED_STATUS_TRANSITIONS,
  loadWithdrawalSettings,
} from './withdrawalDefaults';
import {
  composeFinancialClearanceStatementBn,
  formatBengaliDobForTc,
  formatDateLongBn,
  formatDateSlashBn,
  resolveInstitutionAddressLineBn,
  resolveInstitutionHeadmaster,
  resolveStudentAcademicAssessment,
  resolveStudentAddressParts,
  resolveStudentFinancialClearance,
} from './withdrawalResolvers';
import {
  DistributionRegisterRowSnapshot,
  OfficialLetterRecord,
  PublicTcIntakeSubmission,
  PublicTcVerificationRecord,
  ResolvedFinancialClearance,
  TransferApplicantRelation,
  TransferApplication,
  TransferApplicationSource,
  TransferApplicationStatus,
  TransferAuditEntry,
  TransferCertificateRecord,
  TransferCertificateSnapshot,
  TransferCopyType,
  TransferDeliveryRecord,
  WithdrawalModuleSettings,
} from '../types/withdrawal';
import { Student, StudentEnrollmentRecord } from '../types';
import { generateId } from '../utils/generateId';
import { normalizeStudentStatus } from '../utils/studentStatus';

export const TC_TEMPLATE_VERSION = 'TC-BDLK-v1.0';

function getCurrentActor(): { userId?: string; name: string; role?: string } {
  const auth = useAuthStore.getState();
  const user = auth.currentUser;
  return {
    userId: user?.id,
    name: user?.name || user?.username || 'System User',

    role: auth.activeRole || user?.role,
  };
}

function getInstitutionId(): string {
  const inst = useAppStore.getState().institution;
  return inst?.id || inst?.registrationNo || 'inst_default';
}

function todayIso(): string {
  return new Date().toISOString().split('T')[0];
}

function makeAuditEntry(
  action: string,
  fromStatus?: string,
  toStatus?: string,
  note?: string
): TransferAuditEntry {
  const actor = getCurrentActor();
  return {
    id: generateId('tca_'),
    timestamp: new Date().toISOString(),
    action,
    fromStatus,
    toStatus,
    actorUserId: actor.userId,
    actorName: actor.name,
    actorRole: actor.role,
    note,
  };
}

/**
 * Concurrency-safe atomic sequence counter inside Dexie transaction.
 * Never uses record count + 1.
 */
export async function nextAtomicSequence(
  scopeKey: string,
  prefix: string,
  year: string
): Promise<number> {
  return db.transaction('rw', db.documentSequences, async () => {
    const existing = await db.documentSequences.where('scopeKey').equals(scopeKey).first();
    const now = new Date().toISOString();
    if (existing) {
      const nextVal = existing.currentValue + 1;
      await db.documentSequences.update(existing.id, {
        currentValue: nextVal,
        updatedAt: now,
      });
      return nextVal;
    }
    await db.documentSequences.add({
      id: `seq_${scopeKey}`,
      scopeKey,
      prefix,
      year,
      currentValue: 1,
      updatedAt: now,
    });
    return 1;
  });
}

function buildStudentAcademicContext(student: Student, selectedExamTermId?: string, sessionId?: string) {
  const state = useAppStore.getState();
  return resolveStudentAcademicAssessment({
    student,
    allStudents: state.students,
    examTerms: state.examTerms,
    examResults: state.examResults,
    subjects: state.subjects,
    gradingRules: state.gradingRules,
    academicClasses: state.academicClasses,
    academicSections: state.academicSections,
    academicGroups: state.academicGroups,
    academicSessions: state.academicSessions,
    masterReligions: state.masterReligions,
    selectedExamTermId,
    targetSessionId: sessionId,
  });
}

export interface CreateTransferApplicationInput {
  studentId: string;
  source?: TransferApplicationSource;
  publicIntakeRef?: string;
  applicationDate?: string;
  applicantName: string;
  applicantRelation: TransferApplicantRelation;
  applicantGuardianId?: string;
  applicantMobile: string;
  reasonId: string;
  reasonCustomNote?: string;
  destinationInstitution?: string;
  selectedExamTermId?: string;
  supportingDocIds?: string[];
  saveAsDraft?: boolean;
}

/**
 * Creates a unified Transfer Withdrawal Application (Channel A import or Channel B internal).
 * Prevents duplicate conflicting active applications for the same student enrollment.
 */
export async function createTransferApplication(
  input: CreateTransferApplicationInput
): Promise<TransferApplication> {
  assertPermission('withdrawal:create', 'Create Student Withdrawal Application');


  const state = useAppStore.getState();
  const student = state.students.find((s) => s.id === input.studentId);
  if (!student) {
    throw new Error('The selected student was not found.');
  }

  const settings = await loadWithdrawalSettings();
  const reason = settings.withdrawalReasons.find((r) => r.id === input.reasonId && r.isActive);
  if (!reason) {
    throw new Error('Select a valid reason for leaving.');
  }

  if (!input.applicantName.trim()) {
    throw new Error('Applicants Name Required.');
  }
  if (!input.applicantMobile.trim()) {
    throw new Error('Applicants Communications Mobile Number Required.');
  }

  const institutionId = getInstitutionId();
  const sessionId = student.sessionId || student.session || new Date().getFullYear().toString();

  // Check conflicting active application for the same student
  const existingApps = await db.tcApplications
    .where('studentId')
    .equals(student.id)
    .toArray();
  const conflicting = existingApps.find(
    (app) =>
      ACTIVE_APPLICATION_STATUSES.has(app.status) &&
      app.academicSessionId === sessionId
  );
  if (conflicting) {
    throw new Error(
      `This Student's For Already One  Application (${conflicting.applicationNo})  .`
    );
  }

  // Locate applicable enrollment record if present
  const enrollment = await db.enrollments
    .where('[studentId+sessionId]')
    .equals([student.id, sessionId])
    .first();

  const academicAssessment = buildStudentAcademicContext(
    student,
    input.selectedExamTermId,
    sessionId
  );
  const financialClearance = await resolveStudentFinancialClearance(student);

  const appDate = input.applicationDate || todayIso();
  const year = appDate.slice(0, 4) || String(new Date().getFullYear());
  const seq = await nextAtomicSequence(`tc_app_${institutionId}_${year}`, 'TC-APP', year);
  const applicationNo = `TC-APP-${year}-${String(seq).padStart(4, '0')}`;

  const initialStatus: TransferApplicationStatus = input.saveAsDraft ? 'draft' : 'submitted';
  const actor = getCurrentActor();
  const now = new Date().toISOString();

  const application: TransferApplication = {
    id: generateId('tcapp_'),
    applicationNo,
    institutionId,
    studentId: student.id,
    enrollmentId: enrollment?.id,
    academicSessionId: sessionId,
    classId: student.classId || academicAssessment.classId,
    sectionId: student.sectionId || academicAssessment.sectionId,
    groupId: student.groupId || academicAssessment.groupId,
    source: input.source || 'internal',

    publicIntakeRef: input.publicIntakeRef,
    applicationDate: appDate,
    applicantName: input.applicantName.trim(),
    applicantRelation: input.applicantRelation,
    applicantGuardianId: input.applicantGuardianId,
    applicantMobile: input.applicantMobile.trim(),
    reasonId: reason.id,
    reasonCustomNote: input.reasonCustomNote?.trim() || undefined,
    destinationInstitution: input.destinationInstitution?.trim() || undefined,
    supportingDocIds: input.supportingDocIds || [],
    selectedExamTermId: input.selectedExamTermId || academicAssessment.examTermId,
    status: initialStatus,
    academicAssessment,
    financialClearance,
    previousStudentStatus: student.status || 'active',

    auditTrail: [
      makeAuditEntry(
        initialStatus === 'draft' ? 'APPLICATION_DRAFT_CREATED' : 'APPLICATION_SUBMITTED',

        undefined,
        initialStatus,
        input.source === 'public_website'

          ? `Online Application (${input.publicIntakeRef || ''}) From Accepted`
          : 'Internally Application create Done '
      ),
    ],
    createdByUserId: actor.userId,
    createdByName: actor.name,
    createdAt: now,
    updatedAt: now,
  };

  await db.tcApplications.add(application);

  recordAuditEvent({
    eventType: 'WITHDRAWAL_APPLICATION_CREATED',
    userId: actor.userId,
    username: actor.name,
    role: actor.role,
    action: `CREATE_TC_APPLICATION:${applicationNo}`,
    status: 'SUCCESS',

    severity: 'LOW',

    details: {
      applicationId: application.id,
      applicationNo,
      studentId: student.id,
      source: application.source,
      status: initialStatus,
    },
  });

  return application;
}

/**
 * Updates an editable application (only allowed in 'draft' or 'correction_required').
 */
export async function updateTransferApplication(
  applicationId: string,
  patch: Partial<
    Pick<
      TransferApplication,
      | 'applicationDate'
      | 'applicantName'
      | 'applicantRelation'
      | 'applicantMobile'
      | 'reasonId'
      | 'reasonCustomNote'
      | 'destinationInstitution'
      | 'selectedExamTermId'
      | 'supportingDocIds'
    >
  >
): Promise<TransferApplication> {
  assertPermission('withdrawal:create', 'Edit Student Withdrawal Application');


  const app = await db.tcApplications.get(applicationId);
  if (!app) throw new Error('Application not found.');
  if (app.status !== 'draft' && app.status !== 'correction_required') {
    throw new Error('Only draft applications or applications needing correction can be edited.');
  }

  const student = useAppStore.getState().students.find((s) => s.id === app.studentId);
  const academicAssessment = student
    ? buildStudentAcademicContext(
        student,
        patch.selectedExamTermId ?? app.selectedExamTermId,
        app.academicSessionId
      )
    : app.academicAssessment;

  const updated: TransferApplication = {
    ...app,
    ...patch,
    academicAssessment,
    auditTrail: [
      ...app.auditTrail,
      makeAuditEntry('APPLICATION_UPDATED', app.status, app.status, 'Applications Information No'),
    ],
    updatedAt: new Date().toISOString(),
  };

  await db.tcApplications.put(updated);
  return updated;
}

/**
 * Re-resolves live academic and financial data from authoritative stores for a pending application.
 */
export async function refreshApplicationVerificationData(
  applicationId: string,
  selectedExamTermId?: string
): Promise<TransferApplication> {
  assertPermission('withdrawal:review', 'Refresh Withdrawal Application Verification Data');


  const app = await db.tcApplications.get(applicationId);
  if (!app) throw new Error('Application not found.');
  if (app.status === 'issued' || app.status === 'delivered' || app.status === 'completed') {
    throw new Error('Verification details cannot be changed after the certificate is issued.');
  }

  const student = useAppStore.getState().students.find((s) => s.id === app.studentId);
  if (!student) throw new Error('The student record was not found.');

  const academicAssessment = buildStudentAcademicContext(
    student,
    selectedExamTermId ?? app.selectedExamTermId,
    app.academicSessionId
  );
  const freshFinance = await resolveStudentFinancialClearance(student);

  // Preserve manual_verified or authorized_waiver decision if already explicitly cleared
  const financialClearance: ResolvedFinancialClearance =
    app.financialClearance?.status === 'manual_verified' ||
    app.financialClearance?.status === 'authorized_waiver'

      ? {
          ...freshFinance,
          status: app.financialClearance.status,
          paidUpToDate: app.financialClearance.paidUpToDate || freshFinance.paidUpToDate,
          clearanceNote: app.financialClearance.clearanceNote,
          clearedByUserId: app.financialClearance.clearedByUserId,
          clearedByName: app.financialClearance.clearedByName,
          clearedAt: app.financialClearance.clearedAt,
        }
      : freshFinance;

  const updated: TransferApplication = {
    ...app,
    selectedExamTermId: selectedExamTermId ?? app.selectedExamTermId,
    academicAssessment,
    financialClearance,
    updatedAt: new Date().toISOString(),
  };

  await db.tcApplications.put(updated);
  return updated;
}

/**
 * Records an authorized financial clearance decision (manual ledger verification or authorized waiver).
 * Requires `withdrawal:financial_clear` (Accountant / Admin / Super Admin).
 */
export async function recordFinancialClearanceDecision(
  applicationId: string,
  decision: {
    status: 'manual_verified' | 'authorized_waiver';
    paidUpToDate?: string;
    clearanceNote: string;
  }
): Promise<TransferApplication> {
  assertPermission('withdrawal:financial_clear', 'Record Student Financial Clearance');


  if (!decision.clearanceNote.trim()) {
    throw new Error('financial Documents comment/ to Description Required.');
  }
  if (decision.status === 'manual_verified' && !decision.paidUpToDate) {
    throw new Error('Enter the payment date for the cleared dues.');
  }

  const app = await db.tcApplications.get(applicationId);
  if (!app) throw new Error('Application not found.');
  if (app.status === 'issued' || app.status === 'delivered' || app.status === 'completed') {
    throw new Error('Financial clearance cannot be changed after the certificate is issued.');
  }

  const student = useAppStore.getState().students.find((s) => s.id === app.studentId);
  const baseFinance = student
    ? await resolveStudentFinancialClearance(student)
    : app.financialClearance;

  const actor = getCurrentActor();
  const now = new Date().toISOString();

  const updatedClearance: ResolvedFinancialClearance = {
    ...(baseFinance || {
      hasLedgerEntries: false,
      hasLegacyTransactions: false,
      totalBilledMinor: 0,
      totalPaidMinor: 0,
      totalConcessionMinor: 0,
      totalRefundedMinor: 0,
      advanceMinor: 0,
      netBalanceDueMinor: 0,
      legacyIncomeTotalMinor: 0,
      resolvedAt: now,
    }),
    status: decision.status,
    paidUpToDate: decision.paidUpToDate || baseFinance?.paidUpToDate,
    clearanceNote: decision.clearanceNote.trim(),
    clearedByUserId: actor.userId,
    clearedByName: actor.name,
    clearedAt: now,
  };

  const updated: TransferApplication = {
    ...app,
    financialClearance: updatedClearance,
    auditTrail: [
      ...app.auditTrail,
      makeAuditEntry(
        `FINANCIAL_CLEARANCE_${decision.status.toUpperCase()}`,
        app.status,
        app.status,
        decision.clearanceNote.trim()
      ),
    ],
    updatedAt: now,
  };

  await db.tcApplications.put(updated);

  recordAuditEvent({
    eventType: 'WITHDRAWAL_FINANCIAL_CLEARED',
    userId: actor.userId,
    username: actor.name,
    role: actor.role,
    action: `FINANCIAL_CLEARANCE:${app.applicationNo}`,
    status: 'SUCCESS',

    severity: 'MEDIUM',

    details: {
      applicationId: app.id,
      clearanceStatus: decision.status,
      paidUpToDate: updatedClearance.paidUpToDate,
    },
  });

  return updated;
}

/**
 * Transitions a Transfer Application through validated workflow stages with per-action RBAC.
 */
export async function transitionApplicationStatus(
  applicationId: string,
  targetStatus: TransferApplicationStatus,
  options: {
    reason?: string;
    reviewNotes?: string;
  } = {}
): Promise<TransferApplication> {
  // Enforce granular RBAC per target transition
  if (targetStatus === 'submitted' || targetStatus === 'cancelled') {
    assertPermission('withdrawal:create', `Transition Application to ${targetStatus}`);
  } else if (targetStatus === 'under_review' || targetStatus === 'correction_required') {
    assertPermission('withdrawal:review', `Review Application (${targetStatus})`);
  } else if (targetStatus === 'approved' || targetStatus === 'rejected') {
    assertPermission('withdrawal:approve', `Decide Application (${targetStatus})`);
  } else if (targetStatus === 'revoked') {
    assertPermission('withdrawal:revoke_correct', 'Revoke Withdrawal Application');

  } else {
    throw new Error(`directly '${targetStatus}' Status form's Approved .`);
  }

  const app = await db.tcApplications.get(applicationId);
  if (!app) throw new Error('Application not found.');

  const allowed = ALLOWED_STATUS_TRANSITIONS[app.status] || [];
  if (!allowed.includes(targetStatus)) {
    throw new Error(
      `Current Status (${app.status}) From '${targetStatus}' Status whichand Approved .`
    );
  }

  const requiresReason =
    targetStatus === 'correction_required' ||
    targetStatus === 'rejected' ||
    targetStatus === 'cancelled' ||
    targetStatus === 'revoked';
  if (requiresReason && !options.reason?.trim()) {
    throw new Error('This Decisions For specific Reason Mentioned Required.');
  }

  const settings = await loadWithdrawalSettings();

  // Financial policy validation on Approval
  if (targetStatus === 'approved') {
    const fc = app.financialClearance;
    if (
      fc &&
      fc.status === 'dues_outstanding' &&
      !settings.allowApprovalWithOutstandingDues
    ) {
      throw new Error(
        `The student has unpaid dues (${String((fc.netBalanceDueMinor / 100).toFixed(2))}). The application cannot be approved until the dues are paid or a financial clearance is approved.`
      );
    }
  }

  const actor = getCurrentActor();
  const now = new Date().toISOString();

  const updated: TransferApplication = {
    ...app,
    status: targetStatus,
    reviewNotes: options.reviewNotes !== undefined ? options.reviewNotes : app.reviewNotes,
    decisionReason: options.reason?.trim() || app.decisionReason,
    reviewerUserId:
      targetStatus === 'under_review' || targetStatus === 'correction_required'

        ? actor.userId
        : app.reviewerUserId,
    reviewerName:
      targetStatus === 'under_review' || targetStatus === 'correction_required'

        ? actor.name
        : app.reviewerName,
    reviewedAt:
      targetStatus === 'under_review' || targetStatus === 'correction_required'

        ? now
        : app.reviewedAt,
    approverUserId:
      targetStatus === 'approved' || targetStatus === 'rejected'

        ? actor.userId
        : app.approverUserId,
    approverName:
      targetStatus === 'approved' || targetStatus === 'rejected'

        ? actor.name
        : app.approverName,
    approvedAt:
      targetStatus === 'approved' || targetStatus === 'rejected' ? now : app.approvedAt,
    auditTrail: [
      ...app.auditTrail,
      makeAuditEntry(
        `STATUS_${targetStatus.toUpperCase()}`,
        app.status,
        targetStatus,
        options.reason?.trim() || options.reviewNotes?.trim()
      ),
    ],
    updatedAt: now,
  };

  await db.tcApplications.put(updated);

  if (targetStatus === 'approved' && settings.effectiveWithdrawalPolicy === 'on_approval') {
    await applyEffectiveStudentWithdrawal(updated, undefined, todayIso());
  }

  recordAuditEvent({
    eventType:
      targetStatus === 'approved' || targetStatus === 'rejected'

        ? 'WITHDRAWAL_APPLICATION_DECIDED'
        : 'WITHDRAWAL_APPLICATION_REVIEWED',
    userId: actor.userId,
    username: actor.name,
    role: actor.role,
    action: `TC_APP_${targetStatus.toUpperCase()}:${app.applicationNo}`,
    status: 'SUCCESS',

    severity: targetStatus === 'approved' || targetStatus === 'rejected' ? 'MEDIUM' : 'LOW',

    details: {
      applicationId: app.id,
      fromStatus: app.status,
      toStatus: targetStatus,
    },
  });

  return updated;
}

/**
 * Applies the canonical Student Withdrawal lifecycle transition.
 * NEVER deletes the student master record, admission data, exam results, attendance, or finance history.
 */
export async function applyEffectiveStudentWithdrawal(
  application: TransferApplication,
  certificate?: TransferCertificateRecord,
  effectiveDateIso?: string
): Promise<void> {
  const store = useAppStore.getState();
  const student = store.students.find((s) => s.id === application.studentId);
  if (!student) return;

  const effectiveDate = effectiveDateIso || todayIso();

  // 1. Update Student master record status to 'transferred' (preserving all historical fields)
  store.updateStudent(student.id, {
    status: 'transferred',

    withdrawalDate: effectiveDate,
    withdrawalReasonId: application.reasonId,
    issuedTcNo: certificate?.tcNumber || student.issuedTcNo,
    withdrawalApplicationId: application.id,
  });

  // 2. Update or record historical StudentEnrollmentRecord in Dexie
  const existingEnrollment = application.enrollmentId
    ? await db.enrollments.get(application.enrollmentId)
    : await db.enrollments
        .where('[studentId+sessionId]')
        .equals([student.id, application.academicSessionId])
        .first();

  const now = new Date().toISOString();
  if (existingEnrollment) {
    await db.enrollments.update(existingEnrollment.id, {
      status: 'transferred',

      updatedAt: now,
    });
  } else {
    const enrollmentRecord: StudentEnrollmentRecord = {
      id: generateId('enr_'),
      institutionId: application.institutionId,
      studentId: student.id,
      sessionId: application.academicSessionId,
      classId: application.classId || student.classId || student.class || '',

      sectionId: application.sectionId || student.sectionId,
      groupId: application.groupId || student.groupId,
      roll: student.roll || '',

      status: 'transferred',

      createdAt: now,
      updatedAt: now,
    };
    await db.enrollments.put(enrollmentRecord);
  }

  // 3. Record effective timestamp on application
  await db.tcApplications.update(application.id, {
    withdrawalEffectiveAt: now,
    updatedAt: now,
  });
}

/**
 * Authorized reversal of an effective student withdrawal.
 * Requires `withdrawal:revoke_correct` and recorded reason.
 */
export async function reverseStudentWithdrawal(
  applicationId: string,
  reason: string
): Promise<void> {
  assertPermission('withdrawal:revoke_correct', 'Reverse Student Withdrawal');

  if (!reason.trim()) {
    throw new Error('Enter the reason for cancelling the withdrawal.');
  }

  const app = await db.tcApplications.get(applicationId);
  if (!app) throw new Error('Application not found.');

  const store = useAppStore.getState();
  const student = store.students.find((s) => s.id === app.studentId);
  const now = new Date().toISOString();
  const actor = getCurrentActor();

  if (student) {
    const restoreStatus = normalizeStudentStatus(app.previousStudentStatus || 'active');
    store.updateStudent(student.id, {
      status: restoreStatus,
      withdrawalDate: undefined,
      withdrawalReasonId: undefined,
      issuedTcNo: undefined,
      withdrawalApplicationId: undefined,
    });
  }

  const enrollment = app.enrollmentId
    ? await db.enrollments.get(app.enrollmentId)
    : await db.enrollments
        .where('[studentId+sessionId]')
        .equals([app.studentId, app.academicSessionId])
        .first();
  if (enrollment && enrollment.status === 'transferred') {
    await db.enrollments.update(enrollment.id, {
      status: 'active',

      updatedAt: now,
    });
  }

  await db.tcApplications.update(app.id, {
    withdrawalReversedAt: now,
    withdrawalReversalReason: reason.trim(),
    auditTrail: [
      ...app.auditTrail,
      makeAuditEntry('WITHDRAWAL_REVERSED', app.status, app.status, reason.trim()),
    ],
    updatedAt: now,
  });

  recordAuditEvent({
    eventType: 'WITHDRAWAL_REVERSED',
    userId: actor.userId,
    username: actor.name,
    role: actor.role,
    action: `REVERSE_WITHDRAWAL:${app.applicationNo}`,
    status: 'SUCCESS',

    severity: 'HIGH',

    details: { applicationId: app.id, studentId: app.studentId, reason: reason.trim() },
  });
}

function buildTcSnapshot(
  application: TransferApplication,
  student: Student,
  settings: WithdrawalModuleSettings,
  options: {
    delegatedSignatoryStaffId?: string;
    includeDigitalSignature?: boolean;
  }
): TransferCertificateSnapshot {
  const state = useAppStore.getState();
  const inst = state.institution;
  const academic = buildStudentAcademicContext(
    student,
    application.selectedExamTermId,
    application.academicSessionId
  );

  const address = resolveStudentAddressParts(student, state.learnedLocations);
  const signatory = resolveInstitutionHeadmaster(
    inst,
    state.staff,
    options.delegatedSignatoryStaffId
  );

  const selectedReason =
    settings.withdrawalReasons.find((r) => r.id === application.reasonId) ||
    settings.withdrawalReasons[0];

  const checkboxReasons = settings.withdrawalReasons
    .filter((r) => r.isActive && (r.showOnCertificateCheckbox || r.id === application.reasonId))
    .map((r) => ({
      id: r.id,
      labelBn: r.labelBn,
      checked: r.id === application.reasonId,
    }));

  const finStatement = composeFinancialClearanceStatementBn(application.financialClearance);
  const instAddressBn = resolveInstitutionAddressLineBn(inst);
  const shortLoc = [inst?.subdivisionBn || inst?.subdivision, inst?.districtBn || inst?.district]
    .filter(Boolean)
    .join(', ');

  return {
    templateVersion: TC_TEMPLATE_VERSION,
    institution: {
      id: getInstitutionId(),
      nameBn: inst?.nameBn || inst?.name || '',

      nameEn: inst?.name || '',

      addressBn: instAddressBn,
      shortLocationBn: shortLoc,
      establishedYear: String(inst?.establishedYear || inst?.established || ''),
      registrationNo: String(inst?.registrationNo || ''),
      website: (inst?.website || '').trim(),
      email: (inst?.email || '').trim(),
      mobile: (inst?.mobile || '').trim(),
      logoUrl: inst?.logoUrl || inst?.logo || undefined,
    },
    student: {
      id: student.id,
      studentId: student.studentId || student.id,
      nameBn: (student.nameBn || student.name || '').trim(),
      nameEn: (student.name || '').trim(),
      fatherNameBn: (student.fatherNameBn || student.fatherName || '').trim(),
      fatherNameEn: (student.fatherName || '').trim(),
      motherNameBn: (student.motherNameBn || student.motherName || '').trim(),
      motherNameEn: (student.motherName || '').trim(),
      gender: student.gender || '',

      dateOfBirth: student.dateOfBirth || '',

      dateOfBirthBn: formatBengaliDobForTc(student.dateOfBirth),
      presentAddress: address,
      admissionYear: student.admissionYear || student.year,
      classNameBn: academic.classNameBn,
      classNameEn: academic.classNameEn,
      sectionNameBn: academic.sectionNameBn,
      groupNameBn: academic.groupNameBn,
      sessionName: academic.sessionName,
      classRoll: academic.classRoll,
      boardRegistrationNo: academic.boardRegistrationNo,
      guardianMobile:
        application.applicantMobile ||
        student.guardianMobile ||
        student.fatherMobile ||
        student.motherMobile ||
        student.mobile ||
        '',
    },
    academic,
    financial: {
      status: application.financialClearance?.status || 'incomplete_records',

      paidUpToDate: application.financialClearance?.paidUpToDate,
      paidUpToDateBn: application.financialClearance?.paidUpToDate
        ? formatDateSlashBn(application.financialClearance.paidUpToDate)
        : undefined,
      statementBn: finStatement,
      clearanceNote: application.financialClearance?.clearanceNote,
    },
    withdrawal: {
      applicationNo: application.applicationNo,
      applicationDate: application.applicationDate,
      reasonId: application.reasonId,
      reasonLabelBn: selectedReason?.labelBn || '',

      reasonNarrativeBn:
        application.reasonCustomNote && selectedReason?.id === 'reason_other'

          ? `left the school for the following reason: ${application.reasonCustomNote}.`
          : selectedReason?.narrativePhraseBn || 'left the school.',
      checkboxReasons,
    },
    signatory,
    includeDigitalSignature: Boolean(
      options.includeDigitalSignature ?? settings.includeDigitalSignatureOnTc
    ),
  };
}

export interface IssueCertificateOptions {
  issueDate?: string;
  delegatedSignatoryStaffId?: string;
  includeDigitalSignature?: boolean;
  replacesCertificateId?: string;
  copyType?: TransferCopyType;
}

/**
 * Officially issues a Transfer Certificate from an Approved application.
 * Atomic, concurrency-safe, idempotent on retries, captures immutable snapshot + SHA-256 hash.
 */
export async function issueTransferCertificate(
  applicationId: string,
  options: IssueCertificateOptions = {}
): Promise<TransferCertificateRecord> {
  assertPermission('withdrawal:issue', 'Issue Official Transfer Certificate');


  const app = await db.tcApplications.get(applicationId);
  if (!app) throw new Error('Application not found.');

  // Idempotency guard: if already issued and not doing a corrected reissue, return existing active certificate
  if (app.certificateId && !options.replacesCertificateId) {
    const existing = await db.transferCertificates.get(app.certificateId);
    if (existing && existing.status !== 'revoked' && existing.status !== 'superseded') {
      return existing;
    }
  }

  if (app.status !== 'approved' && !options.replacesCertificateId) {
    throw new Error('A transfer certificate can only be issued for an approved application.');
  }

  const state = useAppStore.getState();
  const student = state.students.find((s) => s.id === app.studentId);
  if (!student) throw new Error('Student record not found.');

  const settings = await loadWithdrawalSettings();
  const snapshot = buildTcSnapshot(app, student, settings, options);

  // Strict official readiness validation — never fabricate missing mandatory official data
  const missing: string[] = [];
  if (!snapshot.institution.nameBn) missing.push('Institutions Name');
  if (!snapshot.student.nameBn && !snapshot.student.nameEn) missing.push('Students Name');
  if (!snapshot.student.fatherNameBn && !snapshot.student.fatherNameEn) missing.push('Father Name');
  if (!snapshot.student.motherNameBn && !snapshot.student.motherNameEn) missing.push('Mother Name');
  if (!snapshot.student.dateOfBirth) missing.push('Date of Birth');
  if (!snapshot.signatory.nameBn) missing.push("Head of school's name");
  if (missing.length > 0) {
    throw new Error(
      `Complete the following required information before issuing the certificate: ${missing.join(', ')}`
    );
  }

  const issueDate = options.issueDate || todayIso();
  const year = issueDate.slice(0, 4) || String(new Date().getFullYear());
  const yy = year.slice(-2);
  const instId = app.institutionId;

  const verificationToken = generateCanonicalVerificationToken(student.studentId || student.id, year);
  const baseUrl = (settings.publicVerificationBaseUrl || '').trim().replace(/\/+$/, '');
  const verificationUrl = baseUrl
    ? `${baseUrl}/#/verify/tc/${encodeURIComponent(verificationToken)}`
    : undefined;

  const snapshotHash = await computeSnapshotHash(snapshot as unknown as Record<string, any>);
  const actor = getCurrentActor();
  const now = new Date().toISOString();

  // Atomic transaction for sequence allocation + certificate creation + application state update
  const issuedRecord = await db.transaction(
    'rw',
    db.documentSequences,
    db.transferCertificates,
    db.tcApplications,
    async () => {
      // Re-check inside transaction for strict concurrency safety
      const freshApp = await db.tcApplications.get(applicationId);
      if (!freshApp) throw new Error('Application not found.');
      if (freshApp.certificateId && !options.replacesCertificateId) {
        const existingCert = await db.transferCertificates.get(freshApp.certificateId);
        if (existingCert && existingCert.status !== 'revoked' && existingCert.status !== 'superseded') {
          return existingCert;
        }
      }

      const scopeKey = `tc_cert_${instId}_${year}`;
      const existingSeq = await db.documentSequences.where('scopeKey').equals(scopeKey).first();
      const seqNum = existingSeq ? existingSeq.currentValue + 1 : 1;
      if (existingSeq) {
        await db.documentSequences.update(existingSeq.id, {
          currentValue: seqNum,
          updatedAt: now,
        });
      } else {
        await db.documentSequences.add({
          id: `seq_${scopeKey}`,
          scopeKey,
          prefix: settings.tcNumberPrefix || 'TC',

          year,
          currentValue: 1,
          updatedAt: now,
        });
      }

      const customPrefix = (settings.tcNumberPrefix || '').trim();
      const tcNumber = customPrefix
        ? `${customPrefix}-${year}-${String(seqNum).padStart(4, '0')}`
        : `${yy}${String(seqNum).padStart(4, '0')}`;

      const acronym =
        (settings.memoPrefix || '').trim() ||
        getBengaliInstitutionAcronym(snapshot.institution.nameBn || snapshot.institution.nameEn);
      const memoNo = `${acronym}//${String(year)}/${String(
        String(seqNum).padStart(3, '0')
      )}`;

      let version = 1;
      if (options.replacesCertificateId) {
        const prev = await db.transferCertificates.get(options.replacesCertificateId);
        if (prev) {
          version = (prev.version || 1) + 1;
          await db.transferCertificates.update(prev.id, {
            status: 'superseded',

            updatedAt: now,
          });
        }
      }

      const record: TransferCertificateRecord = {
        id: generateId('tccert_'),
        applicationId: freshApp.id,
        institutionId: instId,
        studentId: freshApp.studentId,
        enrollmentId: freshApp.enrollmentId,
        tcNumber,
        memoNo,
        issueDate,
        status: 'issued',

        copyType: options.copyType || (options.replacesCertificateId ? 'corrected' : 'original'),
        version,
        replacesCertificateId: options.replacesCertificateId,
        verificationToken,
        verificationUrl,
        snapshotHash,
        templateVersion: TC_TEMPLATE_VERSION,
        snapshot,
        issuedByUserId: actor.userId,
        issuedByName: actor.name,
        issuedAt: now,
        reprintHistory: [],
        createdAt: now,
        updatedAt: now,
      };

      await db.transferCertificates.add(record);
      await db.tcApplications.update(freshApp.id, {
        status: 'issued',

        certificateId: record.id,
        auditTrail: [
          ...freshApp.auditTrail,
          makeAuditEntry(
            options.replacesCertificateId ? 'TC_REISSUED_CORRECTED' : 'TC_ISSUED',

            freshApp.status,
            'issued',
            ` No.: ${tcNumber}, Memorandum No.: ${memoNo}`
          ),
        ],
        updatedAt: now,
      });

      return record;
    }
  );

  // Apply student lifecycle transition if policy is on_issuance
  if (settings.effectiveWithdrawalPolicy === 'on_issuance') {
    await applyEffectiveStudentWithdrawal(app, issuedRecord, issueDate);
  } else {
    // Still link issuedTcNo reference without changing active status yet if policy is on_delivery
    state.updateStudent(student.id, { issuedTcNo: issuedRecord.tcNumber });
  }

  recordAuditEvent({
    eventType: 'WITHDRAWAL_TC_ISSUED',
    userId: actor.userId,
    username: actor.name,
    role: actor.role,
    action: `ISSUE_TC:${issuedRecord.tcNumber}`,
    status: 'SUCCESS',

    severity: 'HIGH',

    details: {
      certificateId: issuedRecord.id,
      applicationId: app.id,
      tcNumber: issuedRecord.tcNumber,
      version: issuedRecord.version,
      snapshotHash: issuedRecord.snapshotHash,
    },
  });

  // Best-effort sync to privacy-safe local verification index when server is running
  void syncPublicVerificationRecordBestEffort(issuedRecord);

  return issuedRecord;
}

/**
 * Records an authorized reprint event on an existing certificate.
 * NEVER creates a new TC number, new application, or new distribution register entry.
 */
export async function recordCertificateReprint(
  certificateId: string,
  copyType: Exclude<TransferCopyType, 'original'>,
  reason: string
): Promise<TransferCertificateRecord> {
  assertPermission('withdrawal:view', 'Reprint Official Transfer Certificate');


  const cert = await db.transferCertificates.get(certificateId);
  if (!cert) throw new Error('Certificate not found.');
  if (cert.status === 'revoked' && copyType !== 'revoked') {
    throw new Error('A revoked certificate cannot be printed as a valid copy.');
  }

  const actor = getCurrentActor();
  const now = new Date().toISOString();
  const event = {
    id: generateId('tcrep_'),
    copyType,
    reason: reason.trim() || 'Approved Print',

    printedAt: now,
    actorUserId: actor.userId,
    actorName: actor.name,
  };

  const updated: TransferCertificateRecord = {
    ...cert,
    reprintHistory: [...(cert.reprintHistory || []), event],
    updatedAt: now,
  };
  await db.transferCertificates.put(updated);

  recordAuditEvent({
    eventType: 'WITHDRAWAL_TC_REPRINTED',
    userId: actor.userId,
    username: actor.name,
    role: actor.role,
    action: `REPRINT_TC:${cert.tcNumber}`,
    status: 'SUCCESS',

    severity: 'LOW',

    details: { certificateId: cert.id, tcNumber: cert.tcNumber, copyType, reason: event.reason },
  });

  return updated;
}

/**
 * Generates and persists an Official Institutional Letter linked to the Transfer Certificate.
 * Never invents a recipient; uses explicitly provided or application-derived destination.
 */
export async function generateOfficialTransferLetter(
  certificateId: string,
  input: {
    issueDate?: string;
    recipientTitleBn: string;
    recipientNameBn?: string;
    recipientInstitutionBn?: string;
    recipientAddressBn?: string;
    subjectBn?: string;
    customBodyBn?: string;
    enclosuresBn?: string[];
  }
): Promise<TransferCertificateRecord> {
  assertPermission('withdrawal:issue', 'Generate Official Transfer Letter');


  if (!input.recipientTitleBn.trim()) {
    throw new Error('Designation/ Mentioned Required.');
  }

  const cert = await db.transferCertificates.get(certificateId);
  if (!cert) throw new Error('Certificate not found.');
  if (cert.status === 'revoked') {
    throw new Error('Official documents cannot be prepared for a cancelled certificate.');
  }

  const issueDate = input.issueDate || todayIso();
  const year = issueDate.slice(0, 4) || String(new Date().getFullYear());
  const seq = await nextAtomicSequence(`tc_ltr_${cert.institutionId}_${year}`, 'TC-LTR', year);
  const acronym = getBengaliInstitutionAcronym(
    cert.snapshot.institution.nameBn || cert.snapshot.institution.nameEn
  );
  const memoNo = `${acronym}/ADM/TC-LTR/${String(year)}/${String(seq).padStart(3, '0')}`;

  const s = cert.snapshot.student;
  const studentName = s.nameEn || s.nameBn;
  const subjectBn =
    input.subjectBn?.trim() ||
    `Transfer certificate issued to ${studentName} (Class: ${s.classNameBn}, Roll: ${String(s.classRoll)})`;

  const defaultBodyParagraphs = [
    `This is to inform you that the application (No. ${cert.snapshot.withdrawal.applicationNo}, dated ${formatDateLongBn(cert.snapshot.withdrawal.applicationDate)}) concerning ${studentName}, child of ${s.fatherNameBn || '—'} and ${s.motherNameBn || '—'}, Class ${s.classNameBn}${s.sectionNameBn ? `, Section ${s.sectionNameBn}` : ''}, Roll ${String(s.classRoll)}, Session ${String(s.sessionName)}, has been verified and approved.`,
    `The school has issued the original transfer certificate No. ${String(cert.tcNumber)} (Ref. ${cert.memoNo}, dated ${formatDateLongBn(cert.issueDate)}). ${cert.snapshot.academic.narrativeBn}`,
    ...(cert.snapshot.financial.statementBn ? [cert.snapshot.financial.statementBn] : []),
    input.customBodyBn?.trim()
      ? input.customBodyBn.trim()
      : 'We kindly request that the student be given every assistance in their further studies.',
  ];

  const actor = getCurrentActor();
  const now = new Date().toISOString();
  const letterPayload = {
    memoNo,
    issueDate,
    recipientTitleBn: input.recipientTitleBn.trim(),
    recipientNameBn: input.recipientNameBn?.trim() || undefined,
    recipientInstitutionBn: input.recipientInstitutionBn?.trim() || undefined,
    recipientAddressBn: input.recipientAddressBn?.trim() || undefined,
    subjectBn,
    bodyParagraphsBn: defaultBodyParagraphs,
    enclosuresBn:
      input.enclosuresBn && input.enclosuresBn.length > 0
        ? input.enclosuresBn
        : [`Main Transfer Certificate ( No.: ${String(cert.tcNumber)})`],
  };

  const snapshotHash = await computeSnapshotHash(letterPayload);
  const officialLetter: OfficialLetterRecord = {
    id: generateId('tcltr_'),
    ...letterPayload,
    snapshotHash,
    generatedAt: now,
    generatedByUserId: actor.userId,
    generatedByName: actor.name,
  };

  const updated: TransferCertificateRecord = {
    ...cert,
    officialLetter,
    updatedAt: now,
  };
  await db.transferCertificates.put(updated);

  recordAuditEvent({
    eventType: 'WITHDRAWAL_LETTER_GENERATED',
    userId: actor.userId,
    username: actor.name,
    role: actor.role,
    action: `GENERATE_TC_LETTER:${memoNo}`,
    status: 'SUCCESS',

    severity: 'LOW',

    details: { certificateId: cert.id, letterMemoNo: memoNo },
  });

  return updated;
}

/**
 * Revokes an issued/delivered Transfer Certificate with mandatory reason & audit trail.
 * Never deletes the certificate record.
 */
export async function revokeTransferCertificate(
  certificateId: string,
  reason: string,
  alsoReverseStudentWithdrawal = false
): Promise<TransferCertificateRecord> {
  assertPermission('withdrawal:revoke_correct', 'Revoke Official Transfer Certificate');

  if (!reason.trim()) {
    throw new Error('Certificate Cancels specific Reason Mentioned Required.');
  }

  const cert = await db.transferCertificates.get(certificateId);
  if (!cert) throw new Error('Certificate not found.');
  if (cert.status === 'revoked') return cert;

  const actor = getCurrentActor();
  const now = new Date().toISOString();

  const updated: TransferCertificateRecord = {
    ...cert,
    status: 'revoked',

    revokedAt: now,
    revokedByUserId: actor.userId,
    revokedByName: actor.name,
    revocationReason: reason.trim(),
    updatedAt: now,
  };

  await db.transaction(
    'rw',
    db.transferCertificates,
    db.tcApplications,
    db.transferDeliveries,
    async () => {
      await db.transferCertificates.put(updated);
      const app = await db.tcApplications.get(cert.applicationId);
      if (app) {
        await db.tcApplications.update(app.id, {
          status: 'revoked',

          decisionReason: reason.trim(),
          auditTrail: [
            ...app.auditTrail,
            makeAuditEntry('TC_REVOKED', app.status, 'revoked', reason.trim()),
          ],
          updatedAt: now,
        });
      }
      // Void any linked delivery record so revoked certificates do not appear as valid distributions
      const delivery = await db.transferDeliveries
        .where('certificateId')
        .equals(cert.id)
        .first();
      if (delivery) {
        await db.transferDeliveries.update(delivery.id, {
          confirmationStatus: 'voided',

          remarks: `${delivery.remarks ? delivery.remarks + ' | ' : ''}Certificate Cancel: ${reason.trim()}`,
          updatedAt: now,
        });
      }
    }
  );

  if (alsoReverseStudentWithdrawal) {
    await reverseStudentWithdrawal(cert.applicationId, `Withdrawal cancelled because the certificate was cancelled: ${reason.trim()}`);
  }

  recordAuditEvent({
    eventType: 'WITHDRAWAL_TC_REVOKED',
    userId: actor.userId,
    username: actor.name,
    role: actor.role,
    action: `REVOKE_TC:${cert.tcNumber}`,
    status: 'SUCCESS',

    severity: 'HIGH',

    details: { certificateId: cert.id, tcNumber: cert.tcNumber, reason: reason.trim() },
  });

  void syncPublicVerificationRecordBestEffort(updated);

  return updated;
}

/**
 * Authorized correction & reissuance: marks previous certificate superseded and issues a corrected version
 * from the authoritative updated student/application data.
 */
export async function reissueCorrectedCertificate(
  certificateId: string,
  correctionReason: string,
  options: Omit<IssueCertificateOptions, 'replacesCertificateId' | 'copyType'> = {}
): Promise<TransferCertificateRecord> {
  assertPermission('withdrawal:revoke_correct', 'Reissue Corrected Transfer Certificate');

  if (!correctionReason.trim()) {
    throw new Error('Enter the reason for the corrected certificate.');
  }

  const prev = await db.transferCertificates.get(certificateId);
  if (!prev) throw new Error('Previous certificate not found.');
  if (prev.status === 'revoked') {
    throw new Error('A cancelled certificate cannot be amended; a new application is needed.');
  }

  const app = await db.tcApplications.get(prev.applicationId);
  if (!app) throw new Error('The related application was not found.');

  // Refresh academic & financial context from authoritative records before reissuing
  const student = useAppStore.getState().students.find((s) => s.id === app.studentId);
  if (student) {
    const academic = buildStudentAcademicContext(
      student,
      app.selectedExamTermId,
      app.academicSessionId
    );
    await db.tcApplications.update(app.id, {
      academicAssessment: academic,
      auditTrail: [
        ...app.auditTrail,
        makeAuditEntry(
          'TC_CORRECTION_INITIATED',
          app.status,
          app.status,
          correctionReason.trim()
        ),
      ],
      updatedAt: new Date().toISOString(),
    });
  }

  return issueTransferCertificate(prev.applicationId, {
    ...options,
    replacesCertificateId: prev.id,
    copyType: 'corrected',

  });
}

export interface ConfirmDeliveryInput {
  deliveryDate: string; // YYYY-MM-DD
  deliveryMethod: 'physical_in_person' | 'authorized_representative';
  recipientName: string;
  recipientRelation: string;
  recipientMobile: string;
  recipientIdNote?: string;
  remarks?: string;
}

/**
 * Confirms physical delivery of an officially issued Transfer Certificate.
 * Distinct business event from PDF download/print.
 * Creates the authoritative Distribution Register entry.
 */
export async function confirmCertificateDelivery(
  certificateId: string,
  input: ConfirmDeliveryInput
): Promise<TransferDeliveryRecord> {
  assertPermission('withdrawal:deliver', 'Confirm Transfer Certificate Delivery');


  if (!input.recipientName.trim()) throw new Error('thats Name Required.');
  if (!input.recipientRelation.trim()) throw new Error('Enter the recipient\'s relationship to the student.');
  if (!input.recipientMobile.trim()) throw new Error('thats Mobile Number Required.');
  if (!input.deliveryDate.trim()) throw new Error('Distributions Date Required.');

  const cert = await db.transferCertificates.get(certificateId);
  if (!cert) throw new Error('Certificate not found.');
  if (cert.status === 'revoked' || cert.status === 'superseded') {
    throw new Error('A cancelled certificate cannot be distributed.');
  }

  const existingDelivery = await db.transferDeliveries
    .where('certificateId')
    .equals(certificateId)
    .first();
  if (existingDelivery && existingDelivery.confirmationStatus === 'confirmed') {
    throw new Error('Delivery of this certificate has already been confirmed.');
  }

  const app = await db.tcApplications.get(cert.applicationId);
  if (!app) throw new Error('The related application was not found.');

  const year = input.deliveryDate.slice(0, 4) || String(new Date().getFullYear());
  const ackSeq = await nextAtomicSequence(`tc_ack_${cert.institutionId}_${year}`, 'TC-ACK', year);
  const acknowledgementNo = `TC-ACK-${year}-${String(ackSeq).padStart(4, '0')}`;

  const s = cert.snapshot.student;
  const classSectionGroupParts = [
    s.classNameBn,
    s.sectionNameBn || s.groupNameBn,
  ].filter(Boolean);
  const subdivisionDistrict = [s.presentAddress.subdivision, s.presentAddress.district]
    .filter(Boolean)
    .join(', ');

  const registerSnapshot: DistributionRegisterRowSnapshot = {
    studentNameBn: s.nameBn || s.nameEn,
    fatherNameBn: s.fatherNameBn || s.fatherNameEn,
    motherNameBn: s.motherNameBn || s.motherNameEn,
    classSectionGroupBn: classSectionGroupParts.join(', '),

    rollBn: s.classRoll ? String(s.classRoll.padStart(2, '0')) : '—',

    dobBn: s.dateOfBirthBn.replace(/\s*AD:$/, '') || '—',

    villageBn: s.presentAddress.village || '—',

    postOfficeBn: s.presentAddress.postOffice || '—',

    subdivisionDistrictBn: subdivisionDistrict || '—',

    applicationDateBn: formatDateLongBn(app.applicationDate).replace(/\s*AD:$/, ''),
    boardRegistrationNo: s.boardRegistrationNo || '—',

    tcNumber: cert.tcNumber,
    deliveryDateBn: formatDateLongBn(input.deliveryDate).replace(/\s*AD:$/, ''),
    contactMobile: input.recipientMobile.trim() || s.guardianMobile || '—',

    academicSessionId: app.academicSessionId,
    classId: app.classId,
    sectionId: app.sectionId,
    applicationNo: app.applicationNo,
    applicationDateIso: app.applicationDate,
    issueDateIso: cert.issueDate,
    deliveryDateIso: input.deliveryDate,
  };

  const actor = getCurrentActor();
  const now = new Date().toISOString();

  const deliveryRecord: TransferDeliveryRecord = {
    id: generateId('tcdel_'),
    certificateId: cert.id,
    applicationId: app.id,
    institutionId: cert.institutionId,
    studentId: cert.studentId,
    deliveryDate: input.deliveryDate,
    deliveryMethod: input.deliveryMethod,
    recipientName: input.recipientName.trim(),
    recipientRelation: input.recipientRelation.trim(),
    recipientMobile: input.recipientMobile.trim(),
    recipientIdNote: input.recipientIdNote?.trim() || undefined,
    deliveringOfficerUserId: actor.userId,
    deliveringOfficerName: actor.name,
    acknowledgementNo,
    acknowledgementGeneratedAt: now,
    confirmationStatus: 'confirmed',

    remarks: input.remarks?.trim() || undefined,
    registerSnapshot,
    confirmedAt: now,
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction(
    'rw',
    db.transferDeliveries,
    db.transferCertificates,
    db.tcApplications,
    async () => {
      if (existingDelivery) {
        await db.transferDeliveries.delete(existingDelivery.id);
      }
      await db.transferDeliveries.add(deliveryRecord);
      await db.transferCertificates.update(cert.id, {
        status: 'delivered',

        updatedAt: now,
      });
      await db.tcApplications.update(app.id, {
        status: 'delivered',

        deliveryId: deliveryRecord.id,
        auditTrail: [
          ...app.auditTrail,
          makeAuditEntry(
            'TC_DELIVERY_CONFIRMED',
            app.status,
            'delivered',
            `that: ${deliveryRecord.recipientName} (${deliveryRecord.recipientRelation}),  No.: ${acknowledgementNo}`
          ),
        ],
        updatedAt: now,
      });
    }
  );

  const settings = await loadWithdrawalSettings();
  if (settings.effectiveWithdrawalPolicy === 'on_delivery') {
    await applyEffectiveStudentWithdrawal(app, cert, input.deliveryDate);
  }

  recordAuditEvent({
    eventType: 'WITHDRAWAL_DELIVERY_CONFIRMED',
    userId: actor.userId,
    username: actor.name,
    role: actor.role,
    action: `DELIVER_TC:${cert.tcNumber}`,
    status: 'SUCCESS',

    severity: 'HIGH',

    details: {
      deliveryId: deliveryRecord.id,
      certificateId: cert.id,
      tcNumber: cert.tcNumber,
      acknowledgementNo,
    },
  });

  return deliveryRecord;
}

/**
 * Attaches a scanned signed acknowledgement receipt to a confirmed delivery record using eWebCity Edu's
 * existing SHA-256 verified DocumentService.
 */
export async function attachSignedAcknowledgementReceipt(
  deliveryId: string,
  file: File
): Promise<TransferDeliveryRecord> {
  assertPermission('withdrawal:deliver', 'Attach Signed TC Acknowledgement Receipt');


  const delivery = await db.transferDeliveries.get(deliveryId);
  if (!delivery) throw new Error('Delivery record not found.');

  const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Only PDF, JPG, PNG or WEBP File Attached can be done.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('The file can be at most 10 MB.');
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  const docId = `tc_receipt_${delivery.id}_${Date.now()}`;
  const res = await DocumentService.storeDocument(
    {
      id: docId,
      ownerType: 'tc_signed_receipt',

      ownerId: delivery.id,
      mimeType: file.type,
      byteSize: buffer.byteLength,
      source: file.name,
    },
    buffer
  );
  if (!res.success) {
    throw new Error(res.error || 'Signed receipt could not be saved.');
  }

  const updated: TransferDeliveryRecord = {
    ...delivery,
    signedReceiptDocumentId: res.id || docId,
    updatedAt: new Date().toISOString(),
  };
  await db.transferDeliveries.put(updated);
  return updated;
}

/**
 * Attaches a supporting document to an application using DocumentService.
 */
export async function attachSupportingDocumentToApplication(
  applicationId: string,
  file: File
): Promise<string> {
  assertPermission('withdrawal:create', 'Attach Supporting Document to Withdrawal Application');


  const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Only PDF, JPG, PNG or WEBP File Attached can be done.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('The file can be at most 10 MB.');
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  const docId = `tc_support_${applicationId}_${Date.now()}`;
  const res = await DocumentService.storeDocument(
    {
      id: docId,
      ownerType: 'tc_supporting_doc',

      ownerId: applicationId,
      mimeType: file.type,
      byteSize: buffer.byteLength,
      source: file.name,
    },
    buffer
  );
  if (!res.success) {
    throw new Error(res.error || 'Attachment could not be saved.');
  }

  const storedId = res.id || docId;
  const app = await db.tcApplications.get(applicationId);
  if (app) {
    await db.tcApplications.update(app.id, {
      supportingDocIds: [...(app.supportingDocIds || []), storedId],
      updatedAt: new Date().toISOString(),
    });
  }

  return storedId;
}

/**
 * Queries confirmed distribution register records (ONLY confirmed deliveries of non-revoked certificates).
 */
export async function listDistributionRegisterEntries(filters?: {
  academicSessionId?: string;
  classId?: string;
  sectionId?: string;
  search?: string;
  applicationDateFrom?: string;
  applicationDateTo?: string;
  issueDateFrom?: string;
  issueDateTo?: string;
  deliveryDateFrom?: string;
  deliveryDateTo?: string;
  tcNumber?: string;
}): Promise<TransferDeliveryRecord[]> {
  assertPermission('withdrawal:view', 'View TC Distribution Register');


  const confirmed = await db.transferDeliveries
    .where('confirmationStatus')
    .equals('confirmed')
    .toArray();

  // Sort chronologically by deliveryDate then confirmedAt for stable register serial numbers
  confirmed.sort((a, b) => {
    const d = a.deliveryDate.localeCompare(b.deliveryDate);
    return d !== 0 ? d : a.confirmedAt.localeCompare(b.confirmedAt);
  });

  if (!filters) return confirmed;

  const q = (filters.search || '').trim().toLowerCase();
  const tcFilter = (filters.tcNumber || '').trim().toLowerCase();

  return confirmed.filter((rec) => {
    const snap = rec.registerSnapshot;
    if (filters.academicSessionId && snap.academicSessionId !== filters.academicSessionId) {
      return false;
    }
    if (filters.classId && snap.classId !== filters.classId) {
      return false;
    }
    if (filters.sectionId && snap.sectionId !== filters.sectionId) {
      return false;
    }
    if (filters.applicationDateFrom && snap.applicationDateIso < filters.applicationDateFrom) {
      return false;
    }
    if (filters.applicationDateTo && snap.applicationDateIso > filters.applicationDateTo) {
      return false;
    }
    if (filters.issueDateFrom && snap.issueDateIso < filters.issueDateFrom) {
      return false;
    }
    if (filters.issueDateTo && snap.issueDateIso > filters.issueDateTo) {
      return false;
    }
    if (filters.deliveryDateFrom && snap.deliveryDateIso < filters.deliveryDateFrom) {
      return false;
    }
    if (filters.deliveryDateTo && snap.deliveryDateIso > filters.deliveryDateTo) {
      return false;
    }
    if (tcFilter && !snap.tcNumber.toLowerCase().includes(tcFilter)) {
      return false;
    }
    if (q) {
      const haystack = [
        snap.studentNameBn,
        snap.fatherNameBn,
        snap.motherNameBn,
        snap.tcNumber,
        snap.applicationNo,
        snap.boardRegistrationNo,
        rec.studentId,
        rec.recipientName,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Builds the strictly allowlisted, privacy-safe public verification record for a certificate.
 * NEVER exposes DOB, private address, parent mobile, financials, NID, signatures, or notes.
 */
export function buildPublicVerificationRecord(
  cert: TransferCertificateRecord
): PublicTcVerificationRecord {
  return {
    verificationToken: cert.verificationToken,
    tcNumber: cert.tcNumber,
    status:
      cert.status === 'revoked'

        ? 'revoked'
        : cert.status === 'superseded'
          ? 'superseded'
          : 'valid',
    issueDate: cert.issueDate,
    institutionNameBn: cert.snapshot.institution.nameBn || cert.snapshot.institution.nameEn,
    institutionRegistrationNo: cert.snapshot.institution.registrationNo,
    studentNameBn: cert.snapshot.student.nameBn || cert.snapshot.student.nameEn,
    classNameBn: cert.snapshot.student.classNameBn,
    sessionName: cert.snapshot.student.sessionName,
    revokedAt: cert.revokedAt,
  };
}

/**
 * Best-effort sync of a single privacy-safe public verification record to the integrated Express server
 * (silently skipped when running 100% offline or in static mode).
 */
async function syncPublicVerificationRecordBestEffort(
  cert: TransferCertificateRecord
): Promise<void> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
  try {
    const record = buildPublicVerificationRecord(cert);
    const token = window.localStorage.getItem('sessionToken') || '';
    const role = useAuthStore.getState().activeRole || '';
    await fetch('/api/withdrawal/public-verify-index', {
      method: 'PUT',

      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'EWebCityEduApp',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(role ? { 'x-ewebcity-edu-role': role } : {}),
      },
      body: JSON.stringify(record),
    });
  } catch {
    // Offline-first: local Dexie remains authoritative
  }
}

/**
 * Verifies a Transfer Certificate by opaque verification token or TC number (privacy-safe).
 * Checks integrated backend endpoint when online, falling back to local Dexie when running locally.
 */
export async function verifyTransferCertificatePublic(
  tokenOrCode: string
): Promise<{
  found: boolean;
  source: 'online_server' | 'local_offline' | 'unavailable';
  record?: PublicTcVerificationRecord;
}> {
  const clean = tokenOrCode.trim().replace(/^BDLK-TC:/i, '');
  if (!clean) return { found: false, source: 'unavailable' };

  // 1. Try integrated server endpoint if available
  if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch(`/api/public/verify/tc/${encodeURIComponent(clean)}`, {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.found && data.record) {
          return {
            found: true,
            source: 'online_server',

            record: data.record as PublicTcVerificationRecord,
          };
        }
        if (data && data.found === false) {
          // Also check local Dexie below in case server index isn't populated yet
        }
      }
    } catch {
      // Offline or static environment; fall back to local Dexie check
    }
  }

  // 2. Local Dexie lookup (only exact verificationToken match to prevent enumeration)
  try {
    const localCert = await db.transferCertificates
      .where('verificationToken')
      .equals(clean)
      .first();
    if (localCert) {
      return {
        found: true,
        source: 'local_offline',

        record: buildPublicVerificationRecord(localCert),
      };
    }
  } catch {
    // IndexedDB unavailable
  }

  return { found: false, source: 'local_offline' };
}

/**
 * Imports a verified Public Website intake submission into the canonical `tcApplications` table
 * after an authorized staff member matches it to the authoritative Student record.
 */
export async function importPublicIntakeAsApplication(
  intake: PublicTcIntakeSubmission,
  matchedStudentId: string
): Promise<TransferApplication> {
  assertPermission('withdrawal:create', 'Import Public Website TC Application');

  return createTransferApplication({
    studentId: matchedStudentId,
    source: 'public_website',

    publicIntakeRef: intake.trackingRef,
    applicationDate: intake.submittedAt.slice(0, 10),
    applicantName: intake.applicantName,
    applicantRelation: intake.applicantRelation,
    applicantMobile: intake.applicantMobile,
    reasonId: intake.reasonId,
    reasonCustomNote: intake.reasonNote,
    saveAsDraft: false,
  });
}
