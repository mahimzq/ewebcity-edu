export * from './payroll';
export * from './staffHr';
export * from './finance';
export * from './testimonial';

export interface DocumentVerification {
 hasBirthCertBnEn?: boolean;
 fatherNidMatch?: boolean;
 motherNidMatch?: boolean;
 hasAnomalies?: boolean;
 anomaliesDetails?: string;
 specialNote?: string;
 verifiedAt?: string;
 verifiedBy?: string;
}

export type Language = 'bn' | 'en';

export type Role = 'super_admin' | 'admin' | 'teacher' | 'accountant' | 'staff' | 'student';

export interface MasterLookupItem {
 id: string;
 name: string; // English display
 nameBn: string; // Bengali display
 code?: string;
 isSystem?: boolean;
 description?: string;
}

export interface User {
  id: string;
  username: string; // e.g. customStaffId, PDS, or username
  name: string;
  nameBn?: string;
  role: Role;
  staffId?: string; // Relational link to StaffMember.id or customStaffId
  designationId?: string; // Relational link to designation
  designationName?: string; // Display designation in BN / EN
  allowedModules?: string[]; // Custom overrides or designation defaults
  passHash: string;
  salt: string;
  isActive: boolean;
  mustChangePassword?: boolean; // Required first-login password change
  failedLoginAttempts?: number;
  lockedUntil?: number; // Timestamp for brute-force lockout backoff
  lastLoginAt?: string;
  createdAt?: string;
}

export interface DesignationPermission {
 designationId: string; // e.g. 'des_head_teacher', 'des_asst_teacher', or 'role_teacher'

 designationName: string;
 designationNameBn: string;
 role: Role;
 allowedModules: string[];
}

export interface AppModuleDefinition {
 id: string; // 'dashboard' | 'students' | 'academic' | 'hr' | 'examination' | 'testimonial' | 'institution' | 'system' | 'support'

 labelBn: string;
 labelEn: string;
 descriptionBn: string;
 descriptionEn: string;
 path: string;
}

export type InstitutionType =
 | 'primary'
 | 'secondary'
 | 'school_and_college'
 | 'college';

export type InstitutionSubtype =
 | 'government'
 | 'aided'
 | 'private';

export type EducationLevel =
 | 'pre_primary'
 | 'primary'
 | 'junior_secondary'
 | 'secondary'
 | 'higher_secondary';

export type OwnershipType = 'government' | 'private';

export type ManagementType = 'government' | 'aided' | 'private';

export type AcademicWingId =
 | 'pre_primary_wing'
 | 'primary_wing'
 | 'secondary_wing'
 | 'higher_secondary_wing'
 | 'vocational_wing';

export type DesignationOriginType = 'official' | 'conditional' | 'historical' | 'custom';

export interface PolicyRegulation {
 id: string;
 code: string;
 titleBn: string;
 titleEn: string;
 authorityBn: string;
 authorityEn: string;
 version: string;
 effectiveDate: string;
 amendmentNote?: string;
 sourceUrl?: string;
 applicableInstitutionTypes: InstitutionType[];
}

export interface DesignationRecruitmentSubjectMapping {
 id: string;
 designationId: string;
 recruitmentSubjectId: string;
 curriculumSubjectCodes?: string[];
 policyId?: string;
 isActive: boolean;
}

export interface InstitutionDesignationActivation {
 id: string;
 institutionId: string;
 designationId: string;
 isActive: boolean;
 sanctionedPosts?: number;
 originType: DesignationOriginType;
 activatedAt: string;
 updatedAt: string;
}

export interface InstitutionSubjectActivation {
 id: string;
 institutionId: string;
 subjectId: string;
 isActive: boolean;
 wingId?: AcademicWingId;
 activatedAt: string;
 updatedAt: string;
}

export interface Institution {
 id?: string;
 name: string; // Used as primary/English name
 nameBn?: string;
 institutionType?: InstitutionType;
 institutionSubtype?: InstitutionSubtype;
 /** Country education system (see constants/countryProfiles.ts) */
 countryProfileId?: 'CM_EN' | 'CM_FR' | 'NG' | 'GH' | 'KE';
 ownershipType?: OwnershipType;
 managementType?: ManagementType;
 educationLevels?: EducationLevel[];
 academicWings?: AcademicWingId[];
 curriculumProfileId?: string;
 institutionProfileVersion?: number;
 institutionProfileConfirmed?: boolean;
 institutionProfileConfirmedAt?: string;
 regulatoryAuthority?: string;
 registrationNo: string;
 address: string; // Used as primary/English address
 addressBn?: string;
 established: string;
 establishedYear?: string;
 board?: string;
 division?: string;
 divisionBn?: string;
 district?: string;
 districtBn?: string;
 subdivision?: string;
 subdivisionBn?: string;
 municipality?: string;
 municipalityBn?: string;
 locality?: string;
 localityBn?: string;
 postOffice?: string;
 postOfficeBn?: string;
 houseNo?: string;
 quarter?: string;
 village?: string;
 headmasterName: string; // Used as primary/English headmaster
 headmasterNameBn?: string;
 headmasterTitle?: string;
 headmasterTitleBn?: string;
 headmasterSignature?: string;
 headmasterPdsId?: string;
 headmasterStaffId?: string;
 headmasterDesignationId?: string;
 logoUrl?: string;
 logo?: string;
 mobile?: string;
 website?: string;
 email?: string;
 examCenter?: string;
 examCenterBn?: string;
 defaultDivision?: string;
 defaultDistrict?: string;
 defaultSubdivision?: string;
 defaultLocality?: string;
 defaultPostOffice?: string;
 defaultVillage?: string;
 defaultYear?: string;
 defaultSession?: string;
}

export type ParentNidStatus = 'available' | 'unavailable';

export type ParentNidUnavailableReason =
  | 'deceased'
  | 'divorced'
  | 'abroad'
  | 'no_nid'
  | 'nid_inactive';

export interface StudentSibling {
  id: string;
  studentDbId?: string;
  studentId?: string;
  name: string;
  nameBn?: string;
  classId?: string;
  className?: string;
  groupId?: string;
  groupName?: string;
  sectionId?: string;
  sectionName?: string;
  roll?: string;
  relation?: string;
}

export interface Student {
 documentVerification?: DocumentVerification;
 id: string;
 studentId: string;
 name: string;
 nameBn?: string;
 
 // Enrollment info
 formNo?: string;
 applicationDate?: string;
 year?: string; // Admission Session /  (e.g. 2026 / 2026)
 admissionYear?: string; // Alias for year

 // Demographics
 birthRegistrationNo?: string;
  stipendEligible?: boolean;
  isStipend?: boolean;
  stipend?: boolean;
  hasScholarship?: boolean;
  isScholarship?: boolean;
  scholarship?: boolean;
 dateOfBirth: string;
 genderId?: string;
 gender: 'Male' | 'Female' | 'Other';
 nationalityId?: string;
 nationality?: string;
 religionId?: string;
 religion?: string;
 maritalStatusId?: string;
 maritalStatus?: string;
 disabilityId?: string;
 disability?: string;
 bloodGroupId?: string;
 bloodGroup?: string;

 // Permanent Address
 divisionId?: string;
 districtId?: string;
 subdivisionId?: string;
 localityId?: string;
 postOfficeId?: string;
 villageId?: string;
 quarterId?: string;
 houseNameId?: string;
 houseNo?: string;
 quarter?: string;
 village: string;
 villageBn?: string;
 postOffice: string;
 postOfficeBn?: string;
 subdivision: string;
 subdivisionBn?: string;
 district: string;
 districtBn?: string;
 division?: string;
 divisionBn?: string;
 locality?: string;
 localityBn?: string;
 municipality?: string;
 municipalityBn?: string;
 wardNo?: string;
 postCode?: string;

 // Present Address
 isAddressSame?: boolean;
 presentDivisionId?: string;
 presentDistrictId?: string;
 presentSubdivisionId?: string;
 presentLocalityId?: string;
 presentPostOfficeId?: string;
 presentVillageId?: string;
 presentQuarterId?: string;
 presentHouseNameId?: string;
 presentHouseNo?: string;
 presentQuarter?: string;
 presentVillage?: string;
 presentPostOffice?: string;
 presentLocality?: string;
 presentSubdivision?: string;
 presentDistrict?: string;
 presentDivision?: string;

 // Father Info
 familyContext?: 'rural' | 'urban';
 fatherName: string;
 fatherNameBn?: string;
 fatherNid?: string;
 fatherNidStatus?: ParentNidStatus;
 fatherNidUnavailableReason?: ParentNidUnavailableReason | '';
 fatherBirthRegistrationNo?: string;
 fatherDeathRegistrationNo?: string;
 fatherDob?: string;
 fatherMobile?: string;
 fatherProfessionId?: string;
 fatherProfession?: string;
 fatherIncome?: string;

 // Mother Info
 motherName: string;
 motherNameBn?: string;
 motherNid?: string;
 motherNidStatus?: ParentNidStatus;
 motherNidUnavailableReason?: ParentNidUnavailableReason | '';
 motherBirthRegistrationNo?: string;
 motherDeathRegistrationNo?: string;
 motherDob?: string;
 motherMobile?: string;
 motherProfessionId?: string;
 motherProfession?: string;
 motherIncome?: string;

 // Parent Status
 parentsStatus?: string;
 fatherDeathYear?: string;
 motherDeathYear?: string;
 fatherDeathCause?: string;
 motherDeathCause?: string;

 // Guardian
 guardianRelationId?: string;
 guardianRelation?: string;
 guardianName?: string;
 guardianNameEn?: string;
 guardianNid?: string;
 guardianDob?: string;
 guardianProfessionId?: string;
 guardianProfession?: string;
 guardianIncome?: string;
 guardianMobile?: string;
 guardianBirthRegistrationNo?: string;
 guardianEmail?: string;

 // Sibling (legacy single fields synced with siblings[0] + multi-sibling array)
 hasSibling?: boolean;
 siblingClass?: string;
 siblingGroup?: string;
 siblingSection?: string;
 siblingRoll?: string;
 siblingName?: string;
 siblingId?: string;
 siblings?: StudentSibling[];

 // Previous Education
 prevSchoolId?: string;
 prevSchoolName?: string;
 prevClass?: string;
 prevPassingYear?: string;
 prevRoll?: string;
 prevRegistrationNo?: string;
 prevBoardId?: string;
 prevBoard?: string;
 prevTcNo?: string;

 // Payment & Facility
 admissionPayment?: string;
 paymentMethod?: string;
 transactionNo?: string;
 specialFacilityId?: string;
 specialFacility?: string;
 specialFacilityIds?: string[];
 specialFacilities?: string[];

 // Academic Info (Current - ID relational references & fallback display text)
 classId?: string;
 sectionId?: string;
 groupId?: string;
 sessionId?: string;
 session: string;
 class: string;
 section?: string;
 roll: string;
 rollBn?: string;
 academicYear?: string;
 mobile?: string;
 status?: string;
 withdrawalDate?: string;
 withdrawalReasonId?: string;
 issuedTcNo?: string;
 withdrawalApplicationId?: string;
 passingYear: string;
 gpa: string;
 registrationNo: string;
 boardRollNo?: string;
 board: string;
 boardId?: string;
 group: string;

 // Documents
 photo?: string;
  serialNo?: string;
  memoNo?: string;
  issueDate?: string;
 photoUrl?: string;
 presentAddress?: string;
 permanentAddress?: string;
 documentBirthCertificate?: string;
 documentFatherNid?: string;
 documentMotherNid?: string;
 documentRegistrationCard?: string;
 documentTc?: string;
 optionalSubjectId?: string;
 subjectSelection?: StudentSubjectSelection;
}

export interface StudentSubjectSelection {
 curriculumId?: string;
 /** Selected alternative compulsory or group elective subject codes (e.g. '138' vs '126', '141' vs '140', HSC Humanities electives) */
 electiveSubjectCodes?: string[];
 /** Selected Class 6-8 continuous-assessment subject code (select 1) */
 continuousAssessmentCode?: string;
 /** Selected 4th / optional subject code (kept synchronized with legacy optionalSubjectId) */
 fourthSubjectCode?: string;
 /** Optional explicit religion subject code override (otherwise derived from student.religion) */
 religionSubjectCode?: string;
 updatedAt?: string;
}

export interface AcademicSession {
 id: string;
 name: string;
 nameBn?: string;
 isDefault?: boolean;
}

export interface AdmissionYearItem {
 id: string;
 year: string;
 yearBn?: string;
 isDefault?: boolean;
}


export interface Room {
  id: string;
  name: string;
  nameBn?: string;
  capacity: number;
  benchesCount?: number;
  benchCapacity?: number;
  type?: string;
}

export interface AcademicClass {
 id: string;
 name: string;
 nameEn?: string;
 nameBn?: string;
 code?: string;
	status?: string;
	isDefault: boolean;
  orderIndex?: number;
}

export interface AcademicGroup {
 id: string;
 name: string;
 nameBn?: string;
 isDefault?: boolean;
}

export interface AcademicSection {
 id: string;
 classId?: string;
 name: string;
 nameBn?: string;
 isDefault?: boolean;
}

export type Group = AcademicGroup;
export type Section = AcademicSection;

export interface StaffEducation {
 id: string;
 degree: string;
 major?: string;
 passingYear: string;
 boardUniversity: string;
 result: string;
 gpaDivision?: string;
}

export interface StaffProfessionalDegree {
 id: string;
 degreeName: string;
 passingYear: string;
 institution: string;
 result?: string;
}

export interface StaffTraining {
 id: string;
 title: string;
 institute: string;
 duration: string;
 year: string;
}

export interface StaffAward {
 id: string;
 title: string;
 year: string;
 organization?: string;
 description?: string;
}

export interface StaffMember {
 id: string;
 customStaffId: string; // PDS ID if provided, otherwise [Reg. No.][YEAR]1 auto-generated
 pdsId?: string; // MPO Index or PDS ID
 staffType: 'teaching' | 'non_teaching';
 name: string;
 nameBn?: string;
 role?: string;
 designation: string;
 designationBn?: string;
 designationId?: string;
 department?: string;
 subject?: string;
 subjectId?: string;
 contact?: string;
 mobile?: string;
 email?: string;
 nid?: string;
 dateOfBirth?: string;
 joiningDate?: string;
 status?: 'active' | 'on_leave' | 'transferred' | 'retired' | 'suspended';
 profileCompletion?: number; // 0 to 100%
 todayAttendanceStatus?: 'present' | 'absent' | 'leave';
 inTime?: string;
 leaveReason?: string;

 // Detailed Demographics (Step 2)
 fatherName?: string;
 fatherNameBn?: string;
 motherName?: string;
 motherNameBn?: string;
 spouseName?: string;
 spouseNameBn?: string;
 gender?: 'Male' | 'Female' | 'Other';
 genderId?: string;
 religion?: string;
 religionId?: string;
 bloodGroup?: string;
 bloodGroupId?: string;
 maritalStatus?: string;
 maritalStatusId?: string;
 nationality?: string;
 specialQuota?: 'none' | 'freedom_fighter' | 'ethnic_minority' | 'special_needs' | 'other';
 specialQuotaNote?: string;
 
 // Permanent Address
 divisionId?: string;
 districtId?: string;
 subdivisionId?: string;
 localityId?: string;
 postOfficeId?: string;
 villageId?: string;
 houseNo?: string;
 quarter?: string;
 village?: string;
 postOffice?: string;
 locality?: string;
 subdivision?: string;
 district?: string;
 division?: string;

 // Present Address
 isAddressSame?: boolean;
 presentDivisionId?: string;
 presentDistrictId?: string;
 presentSubdivisionId?: string;
 presentLocalityId?: string;
 presentPostOfficeId?: string;
 presentVillageId?: string;
 presentHouseNo?: string;
 presentQuarter?: string;
 presentVillage?: string;
 presentPostOffice?: string;
 presentLocality?: string;
 presentSubdivision?: string;
 presentDistrict?: string;
 presentDivision?: string;

 emergencyContactName?: string;
 emergencyContactRelation?: string;
 emergencyContactPhone?: string;

 // Financial & Payroll (Step 3)
 bankAccountName?: string;
 bankAccountNumber?: string;
 bankName?: string;
 bankBranch?: string;
 routingNumber?: string;
 payCode?: string;
 basicSalary?: number;
 houseRent?: number;
 medicalAllowance?: number;
 specialAllowance?: number;
 gpfDeduction?: number;
 welfareDeduction?: number;
 otherDeductions?: number;
 tinNumber?: string;
 mobileBankingType?: string;
 mobileBankingNumber?: string;
 eftEnabled?: boolean;

 // Qualifications & Trainings (Step 4)
 educations?: StaffEducation[];
 professionalDegrees?: StaffProfessionalDegree[];
 trainings?: StaffTraining[];
 awards?: StaffAward[];

 // Employment & NTRCA/SMC (Step 5)
 isNtrcaRegistered?: boolean;
 ntrcaRoll?: string;
 ntrcaBatch?: string;
 ntrcaPassingYear?: string;
 firstJoiningDate?: string;
 currentSchoolJoiningDate?: string;
 mpoEnlistedDate?: string;
 mpoIndexNo?: string;
 employmentType?: 'mpo' | 'non_mpo' | 'contractual' | 'part_time' | 'revenue';
 smcResolutionNo?: string;
 smcResolutionDate?: string;

 // Documents & Attachments (Step 6)
 photo?: string;
  serialNo?: string;
  memoNo?: string;
  issueDate?: string;
 signaturePhoto?: string;
 nidAttachment?: string;
 joiningLetterAttachment?: string;
 mpoSheetAttachment?: string;
 certificateAttachment?: string;
}

export type StaffCategoryType = 
 | 'administrative' // Administration
 | 'subject_based' // Based
 | 'vocational_trade' // VocationNo  Based
 | 'science_computer' // Science and computer
 | 'support_staff'; // Co- to 

export interface StaffDesignationItem {
 id: string; // unique canonical ID
 code?: string; // unique policy/system code (e.g. DES-SEC-HT)
 name: string; // English
 nameBn: string; // Bengali
 category: StaffCategoryType;
 sanctionedPosts: number; // Approved Position Number
 staffType: 'teaching' | 'non_teaching';
 payGrade?: string;
 description?: string;
 applicableInstitutionTypes?: InstitutionType[];
 applicableSubtypes?: InstitutionSubtype[];
 applicableLevels?: EducationLevel[];
 applicableWings?: AcademicWingId[];
 originType?: DesignationOriginType;
 isHeadDesignation?: boolean;
 isAdditionalDuty?: boolean;
 isSubjectSpecific?: boolean;
 eligibleRecruitmentSubjectIds?: string[];
 policyId?: string;
 policyReference?: string;
 isActive?: boolean;
 isDiscontinued?: boolean;
}

export type StaffSubjectType = 'general' | 'vocational' | 'college';

export interface StaffSubjectItem {
 id: string; // unique canonical recruitment subject ID
 name: string; // English
 nameBn: string; // Bengali
 code?: string;
 type: StaffSubjectType;
 applicableInstitutionTypes?: InstitutionType[];
 applicableLevels?: EducationLevel[];
 mappedCurriculumSubjectCodes?: string[];
 policyId?: string;
 isActive?: boolean;
 description?: string;
}

export interface ManagingCommitteeMember {
 id: string;
 name: string; // uppercase English
 nameBn?: string;
 role: string;
 roleBn: string;
 roleTitleBn?: string;
 roleTitleEn?: string;
 designation?: string;
  indexNumber?: string;
 mobile?: string;
 phone?: string;
 email?: string;
 nid?: string;
 photo?: string;
  serialNo?: string;
  memoNo?: string;
  issueDate?: string;
 gender?: 'Male' | 'Female' | 'Other' | string;
 educationalQualification?: string;
 profession?: string;
 joiningDate?: string;
 expiryDate?: string;
 exitDate?: string;
 trainingsCount?: number;
 isResigned?: boolean;
 resignationReason?: string;
 address?: string;
 status: 'active' | 'expired' | 'resigned' | 'inactive';
}

export interface CommitteeMeeting {
 id: string;
 committeeId?: string; // 'main' or subCommittee.id
 committeeNameBn?: string;
 committeeType?: 'main' | 'sub';
 meetingNo: string; // e.g. '8  Meeting' or '1st End Meeting'

 date: string; // YYYY-MM-DD
 time?: string; // HH:mm
 place?: string; // 'whichs Meeting'

 type?: 'regular' | 'special' | 'urgent' | 'first';
 title: string; //  or agenda
 agenda?: string[];
 attendeesCount?: number;
 attendeeMemberIds?: string[];
 presidedBy?: string; // Chairman or or
 recordedBy?: string; // Member Secretary
 resolutionNo?: string;
 resolutionText?: string;
 decisionsList?: {
   id: string;
   decisionNo: string;
   title: string;
   description?: string;
   assignedTo?: string;
   deadline?: string;
   progressPercent?: number;
   status: 'implemented' | 'in_progress' | 'delayed' | 'dropped';
 }[];
 attachmentName?: string;
 attachmentUrl?: string;
 status?: 'scheduled' | 'completed' | 'draft';
}

export type SubCommitteeCategory = 'financial_admin' | 'mandatory_protection' | 'academic_internal' | 'custom';

export type CommitteeRoleType = 'convener' | 'member_secretary' | 'member' | 'counselor_focal' | 'advisor' | string;

export interface SubCommitteeMember {
 id: string;
 subCommitteeId: string;
 sourceType: 'staff' | 'managing_committee' | 'external';
 staffId?: string; // Relational mapping to StaffMember.id
 mcMemberId?: string; // Relational mapping to ManagingCommitteeMember.id
 name: string;
 nameBn: string;
 role: CommitteeRoleType; // 'convener' | 'member_secretary' | 'member' | 'counselor_focal' | 'advisor'

 roleTitleBn: string;
 roleTitleEn?: string;
 designation?: string;
 mobile?: string;
 email?: string;
 nid?: string;
 gender?: 'Male' | 'Female' | 'Other' | string;
 isExternal?: boolean;
 externalDesignation?: string;
 photo?: string;
 joiningDate?: string;
 status: 'active' | 'inactive';
}

export interface SubCommittee {
 id: string;
 presetKey?: string;
 code?: string;
 category: SubCommitteeCategory;
 name: string;
 nameBn: string;
 descriptionBn?: string;
 formationDate: string; // YYYY-MM-DD
 expiryDate?: string; // YYYY-MM-DD
 orderNo?: string; // Office Order Memorandum No. or Resolution No.
 formationBasis: 'mc_resolution' | 'dshe_circular' | 'headmaster_order' | 'general';
 formationBasisBn?: string;
 status: 'active' | 'expired' | 'draft' | 'dissolved';
 isMandatoryProtection?: boolean;
 academicYear: string; // e.g. 2026
 members: SubCommitteeMember[];
 meetings?: CommitteeMeeting[];
 decisions?: CommitteeDecision[];
 remarks?: string;
 createdAt?: string;
 updatedAt?: string;
}

export interface CommitteeDecision {
 id: string;
 meetingId?: string;
 meetingNo?: string;
 date: string;
 decisionNo: string; // e.g. '03'

 title: string;
 description?: string;
 assignedTo?: string;
 deadline?: string;
 progressPercent: number; // 0-100
 status: 'implemented' | 'in_progress' | 'delayed' | 'dropped'; // 'oror' | 'Ongoing' | 'bill'

}

export interface ManagingCommitteeInfo {
 id?: string;
 title?: string;
 titleBn?: string;
 name?: string;
 nameBn?: string;
 hasCommittee?: boolean; // applicable Not / Yes
 year?: string; // e.g. 2025-2027
 committeeType?: 'regular' | 'adhoc' | 'governing_body' | string;
 committeeTypeId?: string; // relationally mapped to master committee type ID e.g. comm_managing
 type?: 'regular' | 'adhoc' | 'governing_body' | string;
 approvalResolutionNo?: string;
 resolutionNo?: string;
 approvalDate?: string;
 firstMeetingDate?: string;
 startDate?: string;
 endDate?: string;
 electionDate?: string;
 attachmentName?: string;
 attachmentUrl?: string;
 attachmentSizeKb?: number;
 remarks?: string;
 status: 'active' | 'expired' | 'in_election' | 'dissolved' | 'none' | 'inactive';
 electionState?: {
   currentStep: string;
   voterRollSnapshot?: {
     guardianVoters: number;
     teacherVoters: number;
     donorVoters: number;
     totalVoters: number;
     snapshotDate: string;
   };
   approvedBy?: string;
   approvalAttachmentUrl?: string; // Requires bytes
 };
 members: ManagingCommitteeMember[];
 meetings?: CommitteeMeeting[];
 decisions?: CommitteeDecision[];
}


export interface ClassTeacherAssignment {
 id: string;
 classId: string;
 className: string;
 classNameBn?: string;
 sectionId?: string;
 sectionName?: string;
 sectionNameBn?: string;
 groupId?: string;
 groupName?: string;
 sessionId?: string;
 sessionName?: string;
 teacherId: string; // Staff member id
 teacherCustomId?: string; // PDS or Generated ID
 teacherName: string;
 teacherNameBn?: string;
 teacherDesignation?: string;
 roomId?: string;
 roomNo?: string;
  roomName?: string;
  invigilatorId?: string;
  invigilatorName?: string;
 assignedDate?: string;
 academicYear: string;
 status?: string;
}

export interface SubjectTeacherAssignment {
 id: string;
 classId: string;
 className: string;
 classNameBn?: string;
 sectionId?: string;
 sectionName?: string;
 sectionNameBn?: string;
 groupId?: string;
 groupName?: string;
 subjectId: string;
 subjectName: string;
 subjectNameBn?: string;
 subjectCode?: string;
 teacherId: string; // Staff member id
 teacherCustomId?: string; // PDS or Generated ID
 teacherName: string;
 teacherNameBn?: string;
 periodsPerWeek?: number;
 roomNo?: string;
 academicYear: string;
 status?: string;
}

export interface PayrollRecordItem {
 id?: string;
 staffId: string;
 customStaffId: string;
 staffName?: string;
 staffNameBn?: string;
 name?: string;
 nameBn?: string;
 designation: string;
 designationBn?: string;
 employmentType: string;
 bankName?: string;
 bankAccountNumber?: string;
 payCode?: string;
 basicSalary: number;
 houseRent: number;
 medicalAllowance: number;
 specialAllowance: number;
 bonus: number;
 grossSalary: number;
 totalAllowances?: number;
 gpfDeduction: number;
 welfareDeduction: number;
 leaveDeduction?: number;
 otherDeduction?: number;
 otherDeductions?: number;
 totalDeductions: number;
 netPayable: number;
 paymentStatus: 'pending' | 'paid';
 paymentDate?: string;
 paymentMethod?: 'bank_transfer' | 'eft' | 'cash' | 'mobile_banking';
}

export interface PayrollMonthlySheet {
 id: string;
 month: string; // e.g. "01", "02", ... or "2026-02"
 monthNameBn?: string;
 monthNameEn?: string;
 year: string; // e.g. "2026"
 title?: string;
 titleBn?: string;
 type?: 'all' | 'mpo' | 'non_mpo';
 status: 'draft' | 'approved' | 'disbursed' | 'pending' | 'paid';
 totalStaff?: number;
 totalBasic?: number;
 totalAllowances?: number;
 totalGross?: number;
 totalDeductions?: number;
 totalNet?: number;
 totalNetPayable?: number;
 records?: PayrollRecordItem[];
 items?: PayrollRecordItem[];
 generatedDate?: string;
 paymentDate?: string;
 createdAt?: string;
 disbursedAt?: string;
 approvedBy?: string;
}

export type TestimonialFormat = 'portrait' | 'landscape_side_column' | 'landscape_full' | 'board_standard';
/** 'en' = English edition, 'bn' = alternate (French) edition — value kept for saved settings. */
export type TestimonialLanguage = 'bn' | 'en';

 export interface TestimonialSettings {
  format?: string; // 'bn_portrait' | 'en_portrait' or legacy
  layoutFormat?: TestimonialFormat; // 'portrait' | 'landscape_side_column' | 'landscape_full'

  paperSize?: 'a4' | 'legal';
  paperOrientation?: 'portrait' | 'landscape';
  borderStyle?: string;
  showWatermark?: boolean;
  watermarkType?: string;
  watermarkOpacity?: number;
  pageMargin?: number;
  frameInnerPadding?: number;
  bodyLineHeight?: number;
  bodyFontSize?: number;
  instNameColor?: string;
  showSignatures?: boolean;
  language?: TestimonialLanguage; // 'bn' | 'en'

 signatoryName?: string;
 signatoryNameBn?: string;
 signatoryTitle?: string;
 signatoryTitleBn?: string;
 signatoryStaffId?: string;
 preparerName?: string;
 preparerTitle?: string;
 preparerStaffId?: string;
 verifierName?: string;
 verifierTitle?: string;
 verifierStaffId?: string;
 studentDataFont?: string;
 certificateDesign?: string;
 customFrameUrl?: string;
 customText?: string;
 showLogo?: boolean;
 logoSize?: number;
 showWatermarkLogo?: boolean;
 showQrCode?: boolean;
 includeSignature?: boolean;
 examYear?: string;
 preparerSignature?: string;
 verifierSignature?: string;
 signatorySignature?: string;

 // Smart Typography & Spacing Controls
 instNameFontSize?: number;
 titleFontSize?: number;
 titleTopSpace?: number;
 titleBottomSpace?: number;
 paragraphSpacing?: number;
 closingTopSpace?: number;
 closingFontSize?: number;

  // Page Margins (in inches)
  pageMarginTop?: number;
  pageMarginBottom?: number;
  pageMarginLeft?: number;
  pageMarginRight?: number;
  frameInnerPaddingTop?: number;
  frameInnerPaddingBottom?: number;
  frameInnerPaddingLeft?: number;
  frameInnerPaddingRight?: number;
  frameStyle?: string;
 titleColor?: string;
 creditText?: string;
 showCheckingBlock?: boolean;
 showWatermarkCredit?: boolean;
 showSignatorySignature?: boolean;
 signatoryDate?: string;
}

export type StudentIdCardOrientation = 'landscape' | 'portrait';
export type StudentIdCardSide = 'both' | 'front' | 'back';
export type StudentIdCardPaperSize = 'a4' | 'legal';
export type StudentIdCardTheme = 'modern_classic' | 'corporate_navy' | 'emerald_elite' | 'burgundy_prestige' | 'minimal_clean';

export interface StaffIdCardFieldConfig {
 id: string;
 labelKey: string;
 valuePath: string;
 visible?: boolean;
 variant?: string;
 allowDuplicate?: boolean;
}

export interface StaffIdCardSectionLayout {
 sections: string[];
 fields: StaffIdCardFieldConfig[];
}

export interface StaffIdCardSettings {
 templateKey: string;
 fieldSeparator: string;
 content: {
 schoolNamePath: string;
 employeeNamePath: string;
 designationPath: string;
 };
 media: {
 logoPath: string;
 photoPath: string;
 qrPath: string;
 signaturePath: string;
 };
 labels: {
 cardType: string;
 logoAlt: string;
 logoFallback: string;
 photoAltTemplate: string;
 photoFallback: string;
 qrAlt: string;
 qrFallback: string;
 verificationTitle: string;
 verificationHelp: string;
 nonTransferableNotice: string;
 signatureAlt: string;
 signatureLabel: string;
 frontAriaLabel: string;
 backAriaLabel: string;
 fields: Record<string, string>;
 };
 visibility: Record<string, boolean>;
 layout: {
 front: StaffIdCardSectionLayout;
 back: StaffIdCardSectionLayout;
 };
 theme: Record<string, string>;
}

export interface StudentIdCardSettings {
 formatId?: string;
 arabicHeader?: string;
 headerTopText?: string;
 idCardLabelBn?: string;
 idCardLabelEn?: string;
 fontFamily?: string;
 fontSizeScale?: 'compact' | 'normal' | 'large';
 safetyMargin?: number;
 // Item-level font size controls (in px)
 headerTopTextSize?: number;
 instNameSize?: number;
 instAddressSize?: number;
 idCardLabelSize?: number;
 studentNameSize?: number;
 studentIdSize?: number;
 detailsTextSize?: number;
 parentsNameSize?: number;
 addressTextSize?: number;
 academicInfoSize?: number;
 bloodGroupSize?: number;
 // Photo placement controls
 photoOffsetY?: number;
 photoOffsetX?: number;
 photoSize?: number;
 // Student ID text box spacing controls
 studentIdBoxMarginTop?: number;
 studentIdBoxMarginBottom?: number;
 // Label padding & centering
 idCardLabelPaddingTop?: number;
 idCardLabelMarginTop?: number;
 idCardLabelMarginBottom?: number;
 headerTopPadding?: number;
 // Granular Spacing & Margins
 lineSpacing?: 'tight' | 'normal' | 'relaxed';
 itemSpacing?: 'compact' | 'normal' | 'spacious';
 lineHeightMultiplier?: number;
 itemSpacingValue?: number;
 paragraphSpacing?: number;
 contentTopMargin?: number;
 studentPersonalDetailsSize?: number;
 dobTextSize?: number;
 mobileTextSize?: number;
 // Back Side Controls
 backLogoSize?: number;
 backHeaderSpacing?: number;
 backHeaderLineHeight?: number;
 backCodesFontSize?: number;
 backDividerStyle?: 'solid' | 'double' | 'gradient' | 'dashed' | 'wave';
 backDividerOffset?: number;
 emergencyContactNumber?: string;
 qrInstructionFontSize?: number;
 // Photo Shape & Frame
 photoShape?: 'square' | 'rounded' | 'circle' | 'oval' | 'hexagon';
 photoFrameStyle?: 'simple' | 'double' | 'gold' | 'accent' | 'shadow' | 'none';
 // Top Header Theme & Graphic Controls
 topHeaderGraphicTheme?: 'classic_clean' | 'curved_header' | 'geometric_header' | 'ribbon_header' | 'wave_header' | 'minimal_header';
 signatureTextColorMode?: 'auto' | 'white' | 'gold' | 'dark';
 signatureBoxBackground?: 'white' | 'transparent' | 'light_tint';
 cardGraphicTheme?: 'classic_waves' | 'modern_geometric' | 'elegant_curves' | 'minimal_clean' | 'tech_stripes' | 'islamic_ornament';
 customGraphicUrl?: string;
 graphicOpacity?: number;
 showWatermarkLogo?: boolean;
 // Layout toggles
 showFrontLogo?: boolean;
 showBackgroundGraphics?: boolean;
 showBackCustomShape?: boolean;
 backCustomShapeTextBn?: string;
 backCustomShapeTextEn?: string;
 validityPeriod?: string;
 showRenewalTable?: boolean;
 orientation: StudentIdCardOrientation;
 cardSide: StudentIdCardSide;
 paperSize: StudentIdCardPaperSize;
 showCutMarks: boolean;
 theme: StudentIdCardTheme;
 primaryColor: string;
 accentColor: string;
 language: 'bn' | 'en';
 institutionNameDisplay: 'both' | 'bangla' | 'english';
 showLogo: boolean;
 showRegistrationNo: boolean;
 showInstituteAddress: boolean;
 headerSubTextBn: string;
 headerSubTextEn: string;
 showPhoto: boolean;
 showStudentId: boolean;
 showRollNo: boolean;
 showClass: boolean;
 showSection: boolean;
 showGroup: boolean;
 showSession: boolean;
 showBloodGroup: boolean;
 showDob: boolean;
 showFatherName: boolean;
 showMotherName: boolean;
 showGuardianMobile: boolean;
 showEmergencyContact: boolean;
 showAddress: boolean;
 showQrCode: boolean;
 qrCodeContent: 'id_only' | 'summary' | 'full';
 backTitleBn: string;
 // New Specification Modes
 frontPrimaryInfoMode?: 'parents' | 'academic';
 signatureSide?: 'front' | 'back';
 backTitleEn: string;
 termsTextBn: string;
 termsTextEn: string;
 returnNoticeBn: string;
 returnNoticeEn: string;
 showValidTill: boolean;
 validTillDate: string;
 showPrincipalSignature: boolean;
 principalTitleBn: string;
 principalTitleEn: string;
 showStudentSignature: boolean;
 studentSignatureTitleBn: string;
 studentSignatureTitleEn: string;
 useSavedPrincipalSignature: boolean;
}

export type IssuedDocumentState = 'preview' | 'artifact-generated' | 'issued' | 'download-requested' | 'confirmed-file-save' | 'revoked' | 'replaced';

export interface IssuedTestimonial {
  id: string;
  institutionId?: string;
  examId?: string;
  examName?: string;
  studentId: string;
  studentDbId?: string;
  examResultId?: string;
  issueDate: string;
  issuedAt?: string;
  issuedBy?: string;
  format: string;
  memoNo?: string;
  serialNo?: string;
  language?: 'bn' | 'en' | string;
  studentCategory?: string;
  behavior?: string;
  verificationToken?: string;
  verificationUrl?: string;
  offlineSignature?: string;
  snapshotHash?: string;
  snapshotData?: any; // the canonical approved snapshot
  snapshot?: any;
  state?: IssuedDocumentState; // Tracks lifecycle explicitly
  status?: string;
  issuanceStatus?: string;
  revokedAt?: string;
  revokedBy?: string;
  revokeReason?: string;
  revocationReason?: string;
  replacedById?: string; // Linkage to amendment
  
  // Distribution/Delivery
  distributionStatus?: 'pending' | 'distributed' | 'lost' | 'reissued';
  distributedAt?: string;
  receivedBy?: string;
  receiverRelation?: string;
  remarks?: string;
  // History & Logging
  history?: {
    action: string;
    timestamp: string;
    actor: string;
    details?: string;
  }[];
}

export interface ExamResult {
 id: string;
 studentDbId?: string;
 studentId: string;
 name?: string;
 nameBn?: string;
 fatherName?: string;
 fatherNameBn?: string;
 motherName?: string;
 motherNameBn?: string;
 dateOfBirth?: string;
 gender?: string;
 village?: string;
 villageBn?: string;
 postOffice?: string;
 postOfficeBn?: string;
 locality?: string;
 localityBn?: string;
 subdivision?: string;
 subdivisionBn?: string;
 district?: string;
 districtBn?: string;
 boardBn?: string;
 
 examName?: string;
 passingYear?: string;
 session?: string;
 group?: string;
 boardRollNo?: string;
 registrationNo?: string;
 gpa?: string;
 letterGrade?: string;
 examType?: string;
 examNameBn?: string;
 examCenter?: string;
 examCenterBn?: string;
 resultStatus?: 'Passed' | 'Failed' | 'Incomplete' | 'Pass' | '' | 'Incomplete';
 board?: string;
 photo?: string;
  serialNo?: string;
  memoNo?: string;
  issueDate?: string;

  // Modern Exam Assessment Fields & Relational IDs
  examId?: string;
  subjectId?: string;
  subjectCode?: string;
  classId?: string;
  className?: string;
  groupId?: string;
  sessionId?: string;
  cqMarksObtained?: number;
  mcqMarksObtained?: number;
  practicalMarksObtained?: number;
  continuousMarksObtained?: number;
  cwMarksObtained?: number;
  ctMarksObtained?: number;
  cq?: number;
  mcq?: number;
  practical?: number;
  continuous?: number;
  cw?: number;
  ct?: number;
  total?: number;
  totalMarks?: number;
  totalMarksObtained?: number;
  grade?: string;
  isPassed?: boolean;
  isAbsent?: boolean;
  isWithheld?: boolean;
  assessmentConfigVersion?: number;
  assessmentSchemaSignature?: string;
  reconciledAt?: string;
  reconciledBy?: string;
}

export type ExamResultEntry = ExamResult;

export type MarkCellState = 'entered' | 'zero' | 'absent' | 'not_entered' | 'not_applicable';

export type MeritTieBreakerKey = 'gpa' | 'total_marks' | 'failed_count' | 'roll';

export interface MeritRankingPolicyConfig {
  basis: 'total_marks' | 'gpa';
  /** Mandatory rule: students passing all compulsory subjects ALWAYS rank ahead of failed students */
  requireAllCompulsoryPassFirst: true;
  tieBreakerOrder: MeritTieBreakerKey[];
  incompletePolicy: 'exclude_from_merit' | 'rank_after_failed';
}

export interface ExamMarksDeletionSnapshot {
  id: string;
  createdAt: string;
  deletedBy: string;
  reason?: string;
  scope: {
    sessionId: string;
    examId: string;
    examName?: string;
    classId?: string;
    className: string;
    sectionId?: string;
    sectionName?: string;
    groupId?: string;
    subjectId: string;
    subjectCode?: string;
    subjectName?: string;
  };
  affectedStudentCount: number;
  deletedEntries: ExamResult[];
  restoredAt?: string;
  restoredBy?: string;
}

export interface WhiteLabelSettings {
  appName: string;
  appIcon: string;
  enabled: boolean;
}

export interface ExamTerm {
  id: string;
  curriculumId?: string;
  name: string;
  nameBn?: string;
  year: string;
  termCode?: string;
  startDate?: string;
  endDate?: string;
  status: 'upcoming' | 'ongoing' | 'published' | 'completed' | 'archived';
  isDefault?: boolean;
  description?: string;
  descriptionBn?: string;
  isPolicyApproved?: boolean;
  policyApprovedBy?: string;
  policyApprovedAt?: string;
  policyApprovalNote?: string;
  policyVersion?: string;
  publicationStatus?: 'draft' | 'reviewed' | 'approved' | 'published';
  publishedAt?: string;
  publishedBy?: string;
  meritRankingPolicy?: MeritRankingPolicyConfig;
}

export interface ExamineeSelectionRecord {
  id: string; // e.g. `esr_${examId}_${studentId}`
  examId: string; // Relational link to ExamTerm.id
  sessionId: string; // e.g. '2026'

  classId: string; // Relational link to AcademicClass.id
  className?: string;
  sectionId?: string;
  groupId?: string;
  studentId: string; // Relational link to Student.id
  studentRoll: string;
  studentName: string;
  studentNameBn?: string;
  status: 'present' | 'absent'; // 'present' = Exam (ViceStable/eligible), 'absent' = Exam  No (Absent)
  reason?: string; // e.g. ' to ', '', 'that', '', 'Other'

  updatedAt?: string;
}

export interface ExamDailyAttendanceRecord {
  id: string; // e.g. `eda_${examId}_${subjectId}_${studentId}_${date}`
  examId: string; // Relational link to ExamTerm.id
  subjectId: string; // Relational link to subject
  subjectCode?: string;
  subjectName?: string;
  classId: string;
  sectionId?: string;
  groupId?: string;
  studentId: string; // Relational link to Student.id
  date: string; // YYYY-MM-DD
  status: 'present' | 'absent' | 'late'; // ViceStable, Absent, bill
  remarks?: string;
  updatedAt?: string;
}

export interface ExamPolicyVerification {
 examId: string;
 isApproved: boolean;
 policyVersion?: string;
  publicationStatus?: 'draft' | 'reviewed' | 'approved' | 'published';
  publishedAt?: string;
  publishedBy?: string;
  curriculumId?: string;
 boardStandard: string;
 approvedBy?: string;
 approvedAt?: string;
 verificationNote?: string;
 rulesVerified: {
  compulsoryFailEnforced: boolean;
  separateCqMcqPracticalPass: boolean;
  optionalFourthBonusCap: boolean;
  absentAndWithheldHandled: boolean;
  gradeBoundaryConsistent: boolean;
  totalGpaCap5: boolean;
 };
}

export type PassLogicType = 'individual_separator' | 'gross_combined' | 'continuous_non_gpa' | 'overall_simple' | 'component_33' | 'gross_33';
export type SubjectCategoryType = 
 | 'compulsory' 
 | 'group_compulsory'
 | 'elective'
 | 'elective_group' 
 | 'departmental_elective' 
 | 'optional_4th' 
 | 'continuous_assessment'
 | 'continuous_non_gpa'
 | 'general'
 | 'language'
 | 'science'
 | 'group_science'
 | 'humanities'
 | 'group_humanities'
 | 'business'
 | 'group_business'
 | 'religion'
 | 'vocational'
 | 'other';

export interface MasterSubject {
 id: string; // The Subject Code (e.g. '101', '102', '109', '154', '201')

 code: string; // e.g. '101'

 name: string; // English Name (e.g. 'Bangla 1st Paper')
 nameEn?: string; // Alias for name
 nameBn: string; // Alternate Name (e.g. 'Bengali 1st Paper')
 shortName?: string; // Short code/name for tabulation & compact tables (e.g. 'BNG-1', 'ENG-1', 'MATH')

 shortNameBn?: string; // Bengali short name for tabulation (e.g. 'or-1', 'or-2', '-1', 'Mathematics', 'IC')

 category?: SubjectCategoryType;
 stream?: 'general' | 'vocational' | string;
 description?: string;
 descriptionBn?: string;
 hasSecondPaper?: boolean;
 pairedSubjectCode?: string;
 paperNumber?: number | 'single';
 hasPractical?: boolean;
 defaultFullMarks?: number;
 defaultCqMarks?: number;
 defaultMcqMarks?: number;
 defaultPracticalMarks?: number;
 defaultContinuousMarks?: number;
 defaultPassLogic?: PassLogicType;
 /** Report-card coefficient (Cameroon) */
 coefficient?: number;
 isSystem?: boolean;
 isCustom?: boolean;
 isActive?: boolean;
 isContinuousAssessmentOnly?: boolean;
 displayOrder?: number;
 applicableLevels?: EducationLevel[];
 applicableWings?: AcademicWingId[];
 recruitmentSubjectId?: string;
 policyId?: string;
}

export interface CurriculumDefinition {
 id: string; // e.g. 'curr_sec_2012_rev_2025'

 code: string; // e.g. 'SEC-2012-REV-2025'

 name: string; // 'Secondary Education 2012 (Revised 2025)'

 nameEn?: string; // Alias for name
 nameBn: string; // 'Secondary Education 2012 (-2025)'

 stream?: 'general' | 'vocational' | string;
 effectiveYearFrom?: string;
 description?: string;
 descriptionEn?: string;
 descriptionBn?: string;
 status: 'active' | 'inactive' | 'draft';
 isActive?: boolean;
 isDefault: boolean;
  orderIndex?: number;
 effectiveYear?: string;
 classesCovered?: string[];
 applicableClasses?: string[]; // e.g. ['6', '7', '8', '9', '10']

 version?: string;
 createdAt?: string;
 updatedAt?: string;
}

export interface CurriculumSubjectMapping {
 id: string; // Unique mapping ID e.g. 'csm_sec2025_c6_101'

 curriculumId: string; // Relational reference to CurriculumDefinition.id
 classId?: string; // Relational reference to AcademicClass.id
 className: string; // e.g. 'Class 6' or '6'
 groupId?: string; // Relational reference to AcademicGroup.id
 subjectCode: string;
  code?: string; // Relational reference to MasterSubject.id (Code)
 name: string;
 nameBn: string;
 shortName?: string;
 shortNameBn?: string;
 weeklyPeriods?: number;
 coefficient?: number;
 fullMarks: number; // Assigned Total Number
 passMarks: number; // Total Pass Number
 passLogic?: PassLogicType; // 'individual_separator' | 'gross_combined' | 'continuous_non_gpa' | 'overall_simple'

 passRule?: PassLogicType;
 
 // Breakdown
 cqMarks?: number;
 cqPassMarks?: number;
 mcqMarks?: number;
 mcqPassMarks?: number;
 practicalMarks?: number;
 practicalPassMarks?: number;
 continuousMarks?: number; // section/clauseor to Main/Originalwhich /  and
 caMarks?: number;
 continuousAssessmentMarks?: number;
 assessmentType?: string;

 // Detailed Continuous Assessment breakdown (CW: 20, Prac: 10, CT: 20)
 classWorkMarks?: number; // Class's  (CW - 20)
 classWorkPassMarks?: number; // Class's  Pass 
 assignmentProjectMarks?: number; //  to /  (Prac - 10)
 classTestMarks?: number; // Class  (CT - 20)
 classTestPassMarks?: number; // Class  Pass 
 continuousBreakdown?: {
 classWork?: number;
 project?: number;
 classTest?: number;
 };

 // Pass Logic Configuration (Relational settings)
 paperPassType?: 'combined' | 'separate'; // 1st & 2nd paper combined pass vs separate
 cqMcqPassType?: 'combined' | 'separate'; // MCQ & CQ combined pass vs separate

 // Gross / Combined pass logic relations
 hasSecondPaper?: boolean;
 pairedSubjectCode?: string;
 combinedWithCode?: string; // e.g. '102' for 101, or '108' for 107
 combinedWithSubjectCode?: string;
 combinedTotalMarks?: number; // e.g. 150
 combinedPassMarks?: number; // e.g. 50
 combinedCqTotal?: number; // e.g. 120
 combinedCqPass?: number; // e.g. 40
 grossPassNoteBn?: string;

 // Type & Elective metadata
 subjectType: SubjectCategoryType;
 category?: SubjectCategoryType;
 electiveGroupId?: string; // e.g. 'religion_group', 'optional_group'

 electiveGroupNameBn?: string;
  groupName?: string; // For classes 9-10: 'Science' | 'Humanities' | 'Business' | 'Common'

  isOptional?: boolean;
  isActive?: boolean; // Defaults to true; false hides subject from Mark Entry, Tabulation, Marksheet & Progress Report
  displayOrder?: number;
  assessmentConfigVersion?: number;
  assessmentSchemaSignature?: string;
}

export interface SubjectItem {
 id: string;
 name: string;
 nameBn?: string;
 shortName?: string;
 shortNameBn?: string;
 code: string;
 classId?: string;
 className: string;
 groupId?: string;
 groupName?: string;
 groupNameBn?: string;
 fullMarks: number;
 passMarks: number;
 cqMarks?: number;
 cqPassMarks?: number;
 mcqMarks?: number;
 mcqPassMarks?: number;
 practicalMarks?: number;
 practicalPassMarks?: number;
 continuousMarks?: number;
 caMarks?: number;
 continuousAssessmentMarks?: number;
 classWorkMarks?: number;
 classWorkPassMarks?: number;
 assignmentProjectMarks?: number;
 classTestMarks?: number;
 classTestPassMarks?: number;
 assessmentType?: string;
 weeklyPeriods?: number;
 coefficient?: number;
 subjectType?: SubjectCategoryType;
 category?: SubjectCategoryType;
 electiveGroupId?: string;
 isOptional?: boolean;
 isActive?: boolean;
 displayOrder?: number;
 
 // Pass Logic specific to exam evaluations
 passLogic?: PassLogicType;
 passRule?: PassLogicType;
 cqMcqPassType?: 'combined' | 'separate';
 paperPassType?: 'combined' | 'separate';
 hasSecondPaper?: boolean;
 pairedSubjectCode?: string;
 combinedWithSubjectCode?: string;
 combinedWithCode?: string;
 combinedTotalMarks?: number;
 combinedPassMarks?: number;
 combinedCqTotal?: number;
 combinedCqPass?: number;
 grossPassNoteBn?: string;
}

export interface GradingRule {
 id: string;
 grade: string;
 gpa: number;
 minMarks: number;
 maxMarks: number;
 remarks: string;
 remarksBn?: string;
}

export interface ExamRoutineItem {
 id: string;
 examId: string;
 classId?: string;
 className: string;
 subjectId?: string;
 subjectName: string;
 subjectCode?: string;
 examDate: string;
 dayName?: string;
 startTime: string;
 endTime: string;
 roomNo?: string;
 roomId?: string;
 roomName?: string;
 invigilatorId?: string;
 invigilatorName?: string;
}

export interface AdmitCardSettings {
 examId?: string;
 instructions: string[];
 instructionsBn: string[];
 showPhoto: boolean;
 showRoutine: boolean;
 showQrCode: boolean;
 showLogo: boolean;
 showSubjectList?: boolean;
 headerTitle?: string;
 signatoryTitle?: string;
 signatoryName?: string;
 issueDate: string;
}

export type MarksheetQrPosition = 'behavior_right' | 'header_right' | 'hidden';
export type MarksheetQrContentMode = 'verify_link' | 'result_summary';
export type MarksheetFontScale = 'compact' | 'normal' | 'large';
export type MarksheetRowDensity = 'compact' | 'normal' | 'relaxed';
export type MarksheetBorderStyle = 'emerald' | 'navy' | 'slate' | 'double' | 'none';

export interface MarksheetStudioSettings {
 showLogo: boolean;
 showStudentPhoto: boolean;
 showGradingScale: boolean;
 showBehaviorSection: boolean;
 showPolicyNote: boolean;
 showSignatures: boolean;
 showAutoSignature: boolean;
 showCombinedPaperTotal: boolean;
 qrPosition: MarksheetQrPosition;
 qrContentMode: MarksheetQrContentMode;
 qrSizePx: number;
 fontSizeScale: MarksheetFontScale;
 rowDensity: MarksheetRowDensity;
 showHighestMarks: boolean;
 showSubjectCode: boolean;
 // Granular studio typography, spacing & frame controls
 pageMarginMm: number;
 baseFontSizePx: number;
 headerTitleSizePx: number;
 rowPaddingY: number;
 sectionGapPx: number;
 logoSizePx: number;
 photoWidthPx: number;
 signatureGapPx: number;
 borderStyle: MarksheetBorderStyle;
 customTitleBn?: string;
 customTitleEn?: string;
}

export type UiThemeMode = 'light' | 'dark' | 'system';
export type UiDensityMode = 'comfortable' | 'compact';

export interface UiPreferences {
 theme: UiThemeMode;
 density: UiDensityMode;
 sidebarCollapsed: boolean;
}

export type AttestationStudentType = 'currently_studying' | 'previously_studied';

export interface AttestationSettings {
 studentType: AttestationStudentType;
 memoNo: string;
 issueDate: string;
 title: string;
 subtitle: string;
 customBodyP1?: string;
 customBodyP2?: string;
 customBodyP3?: string;
 frameStyle: 'none' | 'simple' | 'double' | 'corner' | 'royal' | 'academic';
 showInstituteLogo: boolean;
 includePhoto: boolean;
 rightLogoType: 'student_photo' | 'manual_logo' | 'none';
 manualRightLogoUrl?: string;
 showQrCode: boolean;
 showSignature: boolean;
 headmasterName?: string;
 headmasterTitle?: string;
 headmasterSignature?: string;
 
 // Custom Typography & Spacing Controls
 instNameFontSize?: number; // e.g. 24
 titleFontSize?: number; // e.g. 28
 bodyFontSize?: number; // e.g. 16
 bodyLineHeight?: number; // e.g. 2.2
 titleTopSpace?: number; // e.g. 32
 titleBottomSpace?: number; // e.g. 32
 paragraphSpacing?: number; // e.g. 16
 closingTopSpace?: number; // e.g. 8 (reduced gap before closing wishing sentence)
 closingFontSize?: number; // e.g. 17 or 18

 // Page Margins (in inches)
 pageMargin?: number; // unified margin e.g. 0.4
 pageMarginTop?: number; // e.g. 0.4
 pageMarginBottom?: number; // e.g. 0.4
 pageMarginLeft?: number; // e.g. 0.4
 pageMarginRight?: number; // e.g. 0.4
}

export type TransactionType = 'income' | 'expense';

export type TransactionCategory =
 | 'tuition_fee'
 | 'admission_fee'
 | 'exam_fee'
 | 'session_fee'
 | 'donation_grant'
 | 'salary_payroll'
 | 'utility_bills'
 | 'building_maintenance'
 | 'stationery_printing'
 | 'lab_sports'
 | 'events_cultural'
 | 'miscellaneous';

export interface FinancialTransaction {
 id: string;
 voucherNo: string;
 date: string;
 type: TransactionType;
 category: TransactionCategory | string;
 categoryBn?: string;
 title: string;
 titleBn?: string;
 amount: number;
 /** 'bkash' | 'nagad' | 'rocket' are legacy values from older data and display as mobile money. */
 paymentMethod: 'cash' | 'bank' | 'mobile_money' | 'cheque' | 'bkash' | 'nagad' | 'rocket';
 reference?: string;
 studentId?: string;
 studentName?: string;
 studentClass?: string;
 studentRoll?: string;
 staffId?: string;
 staffName?: string;
 receiptNo?: string;
 status: 'completed' | 'pending' | 'cancelled';
 notes?: string;
	createdBy?: string;
	note?: string;
 createdAt: string;
}




/** Bursary, scholarship or fee waiver awarded to a student */
export type BursaryKind = 'bursary' | 'scholarship' | 'fee_waiver' | 'sibling_discount' | 'staff_child' | 'sponsorship';

export interface OtherScholarshipRecord {
  id: string;
  studentId: string;
  title: string;
  kind?: BursaryKind;
  provider: 'Institution' | 'Government' | 'Church / Mission' | 'NGO' | 'Company' | 'Private sponsor' | 'Trust' | 'Private' | 'GovernmentSpecial';
  sponsorName?: string;
  amount?: number;
  /** Share of school fees covered, 0–100 (alternative to a fixed amount) */
  coveragePercent?: number;
  frequency?: 'Termly' | 'Monthly' | 'Quarterly' | 'Yearly' | 'OneTime';
  year: string;
  term?: string;
  status: 'Active' | 'Completed' | 'Suspended';
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface BankBranchItem {
  id: string;
  bankId: string;
  nameEn: string;
  nameBn: string;
  branchCode?: string;
  routingNumber: string; // bank sort / routing code
  district?: string;
  districtBn?: string;
  address?: string;
  isCustom?: boolean;
}

export interface BankMasterItem {
  id: string;
  nameEn: string;
  nameBn: string;
  bankCode?: string;
  shortCode?: string;
  category?: 'state_owned' | 'private_commercial' | 'islamic' | 'specialized' | 'foreign';
  categoryBn?: string;
  branches: BankBranchItem[];
  isCustom?: boolean;
}

// --- Student Follow-up Module Types ---
export type FollowupCampaignStatus = 'draft' | 'planned' | 'active' | 'completed' | 'archived';
export interface FollowupCampaign {
	id: string;
	institutionId?: string;
	academicYear?: string;
	title: string;
	titleBn?: string;
	description?: string;
	purpose?: string;
	startDate: string;
	endDate: string;
	targetClassIds?: string[];
	totalStudentsTargeted?: number;
	completedVisits?: number;
	status: FollowupCampaignStatus;
	createdBy?: string;
	createdAt?: string;
	updatedAt?: string;
}

export interface FollowupTeam {
  id: string;
  campaignId: string;
  name: string;
  leaderId: string;
  memberIds?: string[];
  createdAt: string;
}

export type FollowupAssignmentStatus = 'pending' | 'visited' | 'cancelled' | 'completed';
export interface FollowupAssignment {
	id: string;
	campaignId: string;
	teamId?: string;
	studentId: string;
	assignedToStaffId?: string;
	assignedAt?: string;
	scheduledDate?: string;
	priority?: 'normal' | 'attention' | 'high' | 'medium';
	status: FollowupAssignmentStatus;
	createdAt?: string;
	updatedAt?: string;
}

export type FollowupVisitStatus = 'draft' | 'submitted' | 'reviewed' | 'finalized' | 'correction_requested';
export type FollowupOutcome = 'satisfactory' | 'monitoring' | 're_followup' | 'school_intervention' | 'positive';

export interface FollowupVisit {
  id: string;
  institutionId?: string;
  campaignId: string;
  assignmentId: string;
  studentId: string;
  teamId: string;
  visitorStaffId?: string;
  visitType?: string;
  summary?: string;
  visitDate: string;
  studentFound: boolean;
  personMet?: string;
  studyStatus?: string;
  studyEnvironment?: string;
  observedActivity?: string;
  teacherObservation?: string;
  guardianSatisfaction?: string;
  guardianConcerns?: string[];
  adviceDetails?: string[];
  adviceText?: string;
  outcome?: FollowupOutcome;
  nextFollowupDate?: string;
  guardianSignaturePath?: string; 
  signedPaperPath?: string;
  latitude?: number;
  longitude?: number;
  locationAccuracy?: number;
  status: FollowupVisitStatus;
  syncStatus?: 'pending' | 'syncing' | 'synced' | 'failed' | 'conflict';
  snapshot?: any; 
  createdAt: string;
  updatedAt: string;
}

// System font types. "Primary" (historically named Bengali) is the document /
// certificate font; "English" is the interface font. Both are Latin fonts with
// full French accent support.
export type BengaliFontFamily =
  | 'Merriweather'
  | 'Noto Serif'
  | 'Libre Baskerville'
  | 'Source Serif 4'
  | 'Playfair Display'
  | 'Inter';

export type EnglishFontFamily =
  | 'Barlow Semi Condensed'
  | 'Inter'
  | 'Roboto'
  | 'Plus Jakarta Sans'
  | 'Segoe UI'
  | 'Merriweather'
  | 'Playfair Display';

export interface SystemFontSettings {
  defaultBengaliFont: BengaliFontFamily;
  defaultEnglishFont: EnglishFontFamily;
  enableFontSmooth?: boolean;
}

export * from './backup';
export * from './cca';
export * from './withdrawal';


// PHASE 14: Queue definitions
export interface SyncQueueRecord {
  id: string;
  entityType: 'FollowupVisit' | 'FollowupAssignment' | string;
  entityId: string;
  operation: 'create' | 'update' | 'delete';
  payload: any;
  status: 'pending' | 'syncing' | 'failed' | 'conflict';
  retryCount: number;
  lastAttemptAt?: string;
  errorMessage?: string;
  createdAt: string;
}

export interface MessageQueueRecord {
  id: string;
  recipientId: string; // studentId or staffId
  contactNumber: string;
  messageText: string;
  templateId?: string;
  status: 'queued' | 'submitted' | 'provider-accepted' | 'delivered' | 'failed';
  providerResponse?: string;
  createdAt: string;
  updatedAt?: string;
}
export interface StudentAttendance { id: string; studentId: string; classId: string; sectionId: string; date: string; status: 'present' | 'absent' | 'late' | 'leave'; leaveType?: string; note?: string; recordedBy?: string; createdAt: string; updatedAt: string; }

// ==========================================
// Centralized Authority Logo Management Types
// ==========================================
export type AuthorityLogoCode =
  | 'govt'
  | 'pm_trust'
  | 'dshe'
  | 'moe'
  | 'board'
  | 'bmeb'
  | 'bteb'
  | (string & {});

export interface AuthorityLogoItem {
  id: string;
  code: AuthorityLogoCode;
  name: string;
  nameBn: string;
  shortLabelBn?: string;
  usageModulesBn?: string;
  logoDataUrl: string; // Empty string until uploaded by institution admin (zero dummy images)
  isSystem?: boolean;
  updatedAt?: string;
}

export * from './website';
export * from './institutionalOperations';



