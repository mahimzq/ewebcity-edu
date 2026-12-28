import { SubCommitteeCategory } from '../types';

/**
 * School Board & PTA committee presets.
 *
 * The governing body differs by country (Cameroon: School Board / Conseil
 * d'établissement; Nigeria: School-Based Management Committee; Ghana: School
 * Management Committee; Kenya: Board of Management). These presets cover the
 * standing sub-committees that schools in all four systems commonly form.
 *
 * Formation basis keys are kept from the original data model:
 *  - 'mc_resolution'    → resolution of the School Board
 *  - 'dshe_circular'    → ministry / regulator directive
 *  - 'headmaster_order' → order of the head of school
 *  - 'general'          → other
 */
export interface CommitteePresetDefinition {
  presetKey: string;
  category: SubCommitteeCategory;
  name: string;
  nameBn: string;
  descriptionBn: string;
  formationBasis: 'mc_resolution' | 'dshe_circular' | 'headmaster_order' | 'general';
  formationBasisBn: string;
  isMandatoryProtection: boolean;
  requiresFemaleHead?: boolean;
  requiresFemaleMajority?: boolean;
  requiresCounselorTag?: boolean;
  suggestedRoles: {
    role: string;
    roleTitleBn: string;
    isLead?: boolean;
    isSecretary?: boolean;
  }[];
  termsOfReference: string[];
}

export const FORMATION_BASIS_LABELS: Record<CommitteePresetDefinition['formationBasis'], string> = {
  mc_resolution: 'School Board resolution',
  dshe_circular: 'Ministry directive',
  headmaster_order: "Head of school's order",
  general: 'Other',
};

type PresetInput = Omit<CommitteePresetDefinition, 'nameBn' | 'formationBasisBn'> & { nameBn?: string };

const preset = (p: PresetInput): CommitteePresetDefinition => ({
  ...p,
  nameBn: p.nameBn || p.name,
  formationBasisBn: FORMATION_BASIS_LABELS[p.formationBasis],
});

export const STANDARD_COMMITTEE_PRESETS: CommitteePresetDefinition[] = [
  // Financial & administrative
  preset({
    presetKey: 'sub_comm_finance',
    category: 'financial_admin',
    name: 'Finance Committee',
    descriptionBn: "Prepares the school budget, monitors income and spending and reports to the Board.",
    formationBasis: 'mc_resolution',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'Chair (Board member)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'Secretary (Head of school / Bursar)', isSecretary: true },
      { role: 'member', roleTitleBn: 'Member (Bursar / accounts teacher)' },
      { role: 'member', roleTitleBn: 'Member (Parent representative)' },
    ],
    termsOfReference: [
      'Draft the annual budget and present it to the Board for approval.',
      'Review income, expenditure and bank statements each term.',
      'Advise on school fees, levies and bursary funding.',
    ],
  }),
  preset({
    presetKey: 'sub_comm_procurement',
    category: 'financial_admin',
    name: 'Tender & Procurement Committee',
    descriptionBn: 'Buys goods and services for the school openly and at fair prices.',
    formationBasis: 'mc_resolution',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'Chair (Senior teacher)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'Secretary', isSecretary: true },
      { role: 'member', roleTitleBn: 'Member (Teacher)' },
      { role: 'member', roleTitleBn: 'Member (Board representative)' },
    ],
    termsOfReference: [
      'Prepare purchase specifications and obtain approval.',
      'Collect at least three quotations and record the comparison.',
      'Inspect deliveries against the order before payment.',
    ],
  }),
  preset({
    presetKey: 'sub_comm_audit',
    category: 'financial_admin',
    name: 'Internal Audit Committee',
    descriptionBn: 'Checks accounts, cash, bank records and vouchers independently of the bursary.',
    formationBasis: 'mc_resolution',
    isMandatoryProtection: true,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'Chair (Board member or accounts teacher)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'Secretary', isSecretary: true },
      { role: 'member', roleTitleBn: 'Member (Parent representative)' },
    ],
    termsOfReference: [
      'Audit cash, bank and stock records at least once a term.',
      'Report any irregularity to the head of school and the Board chair.',
      'Keep records ready for government or external audit.',
    ],
  }),
  preset({
    presetKey: 'sub_comm_construction',
    category: 'financial_admin',
    name: 'Projects & Maintenance Committee',
    descriptionBn: 'Oversees building projects, repairs and upkeep of school property.',
    formationBasis: 'mc_resolution',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'Chair (Board member)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'Secretary (Head of school)', isSecretary: true },
      { role: 'member', roleTitleBn: 'Member (Teacher)' },
      { role: 'member', roleTitleBn: 'Member (Engineer or artisan from the community)' },
    ],
    termsOfReference: [
      'Plan maintenance of buildings, furniture and equipment.',
      'Supervise construction and repair works to the agreed standard.',
      'Certify completed works before final payment.',
    ],
  }),

  // Safeguarding & welfare
  preset({
    presetKey: 'sub_comm_anti_bullying',
    category: 'mandatory_protection',
    name: 'Anti-Bullying Committee',
    descriptionBn: 'Prevents bullying and handles reports quickly and fairly.',
    formationBasis: 'dshe_circular',
    isMandatoryProtection: true,
    requiresCounselorTag: true,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'Chair (Deputy head / Discipline master)', isLead: true },
      { role: 'counselor_focal', roleTitleBn: 'Guidance counsellor', isSecretary: true },
      { role: 'member', roleTitleBn: 'Member (Female teacher)' },
      { role: 'member', roleTitleBn: 'Member (Student prefect)' },
    ],
    termsOfReference: [
      'Run awareness activities on bullying and cyber-bullying.',
      'Receive and investigate reports confidentially.',
      'Recommend support for victims and corrective action.',
    ],
  }),
  preset({
    presetKey: 'sub_comm_sexual_harassment',
    category: 'mandatory_protection',
    name: 'Child Protection & Safeguarding Committee',
    descriptionBn: 'Protects learners from abuse, harassment and exploitation.',
    formationBasis: 'dshe_circular',
    isMandatoryProtection: true,
    requiresFemaleHead: true,
    requiresFemaleMajority: true,
    requiresCounselorTag: true,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'Chair (Senior female teacher)', isLead: true },
      { role: 'counselor_focal', roleTitleBn: 'Child protection focal person', isSecretary: true },
      { role: 'member', roleTitleBn: 'Member (Female teacher)' },
      { role: 'member', roleTitleBn: 'Member (Parent representative)' },
    ],
    termsOfReference: [
      'Publish how learners and staff can report concerns safely.',
      'Handle every report confidentially and refer cases to the proper authority.',
      'Keep a confidential register of cases and actions taken.',
    ],
  }),
  preset({
    presetKey: 'sub_comm_anti_drug',
    category: 'mandatory_protection',
    name: 'Drug & Substance Abuse Prevention Committee',
    descriptionBn: 'Keeps the school free of drugs, alcohol and tobacco.',
    formationBasis: 'dshe_circular',
    isMandatoryProtection: true,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'Chair (Deputy head)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'Secretary (Guidance counsellor)', isSecretary: true },
      { role: 'member', roleTitleBn: 'Member (Science / health teacher)' },
      { role: 'member', roleTitleBn: 'Member (Student representative)' },
    ],
    termsOfReference: [
      'Organise prevention talks and campaigns each term.',
      'Identify at-risk learners and refer them for support.',
      'Work with parents, health services and local authorities.',
    ],
  }),
  preset({
    presetKey: 'sub_comm_anti_militancy',
    category: 'mandatory_protection',
    name: 'Safety & Security Committee',
    descriptionBn: 'Plans for emergencies and keeps the campus safe.',
    formationBasis: 'dshe_circular',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'Chair (Head of school)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'Secretary (Senior teacher)', isSecretary: true },
      { role: 'member', roleTitleBn: 'Member (Security officer)' },
      { role: 'member', roleTitleBn: 'Member (Parent representative)' },
    ],
    termsOfReference: [
      'Maintain the emergency and evacuation plan and run drills.',
      'Check gates, visitor control and the safety of buildings.',
      'Liaise with local security and emergency services.',
    ],
  }),

  // Academic & co-curricular
  preset({
    presetKey: 'sub_comm_admission',
    category: 'academic_internal',
    name: 'Admissions Committee',
    descriptionBn: 'Runs admissions fairly according to policy and available places.',
    formationBasis: 'headmaster_order',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'Chair (Deputy head)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'Secretary', isSecretary: true },
      { role: 'member', roleTitleBn: 'Member (Class teacher)' },
    ],
    termsOfReference: [
      'Publish admission requirements and dates.',
      'Conduct entrance tests or interviews where applicable.',
      'Prepare the admission list for approval.',
    ],
  }),
  preset({
    presetKey: 'sub_comm_exam',
    category: 'academic_internal',
    name: 'Examinations Committee',
    descriptionBn: 'Organises sequence tests, term examinations and mock examinations.',
    formationBasis: 'headmaster_order',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'Chair (Examinations officer)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'Secretary', isSecretary: true },
      { role: 'member', roleTitleBn: 'Member (Head of department)' },
    ],
    termsOfReference: [
      'Set the examination timetable and invigilation roster.',
      'Moderate question papers and keep them secure.',
      'Compile results and report cards on time.',
    ],
  }),
  preset({
    presetKey: 'sub_comm_discipline',
    category: 'academic_internal',
    name: 'Discipline Committee',
    descriptionBn: 'Upholds the school rules and handles serious misconduct cases.',
    formationBasis: 'headmaster_order',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'Chair (Discipline master / mistress)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'Secretary', isSecretary: true },
      { role: 'member', roleTitleBn: 'Member (Class teacher)' },
      { role: 'member', roleTitleBn: 'Member (Guidance counsellor)' },
    ],
    termsOfReference: [
      'Review and publish the school rules each year.',
      'Hear serious cases with the learner and parent present.',
      'Recommend sanctions to the head of school.',
    ],
  }),
  preset({
    presetKey: 'sub_comm_sports_cultural',
    category: 'academic_internal',
    name: 'Sports & Cultural Committee',
    descriptionBn: 'Plans games, inter-house competitions, cultural days and clubs.',
    formationBasis: 'headmaster_order',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'Chair (Sports master)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'Secretary', isSecretary: true },
      { role: 'member', roleTitleBn: 'Member (Culture / music teacher)' },
    ],
    termsOfReference: [
      'Prepare the sports and cultural calendar.',
      'Select and prepare school teams for competitions.',
      'Look after sports equipment and facilities.',
    ],
  }),
  preset({
    presetKey: 'sub_comm_library_lab',
    category: 'academic_internal',
    name: 'Library & Laboratory Committee',
    descriptionBn: 'Manages the library, science laboratories and their stock.',
    formationBasis: 'headmaster_order',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'Chair (Librarian / Head of science)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'Secretary (Laboratory attendant)', isSecretary: true },
      { role: 'member', roleTitleBn: 'Member (Teacher)' },
    ],
    termsOfReference: [
      'Keep book and equipment registers up to date.',
      'Recommend new books, chemicals and apparatus.',
      'Enforce laboratory safety rules.',
    ],
  }),
  preset({
    presetKey: 'sub_comm_health_sanitation',
    category: 'academic_internal',
    name: 'Health, Hygiene & Environment Committee',
    descriptionBn: 'Looks after clean water, toilets, first aid and the school environment.',
    formationBasis: 'headmaster_order',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'Chair (Health teacher / school nurse)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'Secretary', isSecretary: true },
      { role: 'member', roleTitleBn: 'Member (Student health prefect)' },
    ],
    termsOfReference: [
      'Inspect toilets, water points and the compound each week.',
      'Keep the first-aid box stocked and records of incidents.',
      'Run health and environmental campaigns.',
    ],
  }),
  preset({
    presetKey: 'sub_comm_ict_website',
    category: 'academic_internal',
    name: 'ICT & Communication Committee',
    descriptionBn: 'Manages computers, the school website and digital records.',
    formationBasis: 'headmaster_order',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'Chair (ICT teacher)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'Secretary', isSecretary: true },
      { role: 'member', roleTitleBn: 'Member (Teacher)' },
    ],
    termsOfReference: [
      'Maintain computers, the network and data backups.',
      'Keep the school website and notices current.',
      'Train staff on the school management system.',
    ],
  }),

  // Parents
  preset({
    presetKey: 'sub_comm_pta',
    category: 'custom',
    name: 'Parent-Teacher Association (PTA) Executive',
    descriptionBn: 'Represents parents and works with staff to support learners and the school.',
    formationBasis: 'general',
    isMandatoryProtection: false,
    suggestedRoles: [
      { role: 'convener', roleTitleBn: 'PTA President (Parent)', isLead: true },
      { role: 'member_secretary', roleTitleBn: 'PTA Secretary', isSecretary: true },
      { role: 'member', roleTitleBn: 'Vice President (Parent)' },
      { role: 'member', roleTitleBn: 'Treasurer (Parent)' },
      { role: 'member', roleTitleBn: 'Teacher representative' },
    ],
    termsOfReference: [
      'Hold a general meeting of parents at least once a term.',
      'Manage PTA levies transparently and report on their use.',
      'Support projects, welfare and learner achievement.',
    ],
  }),
];

export const MANDATORY_DSHE_PRESET_KEYS = [
  'sub_comm_anti_bullying',
  'sub_comm_sexual_harassment',
  'sub_comm_anti_drug',
  'sub_comm_audit',
];

export const SUB_COMMITTEE_CATEGORIES: {
  id: SubCommitteeCategory;
  name: string;
  nameBn: string;
  badgeColor: string;
  borderAccent: string;
  iconBg: string;
  descriptionBn: string;
}[] = [
  {
    id: 'financial_admin',
    name: 'Finance & Administration',
    nameBn: 'Finance & Administration',
    badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    borderAccent: 'border-l-emerald-600',
    iconBg: 'bg-emerald-100 text-emerald-700',
    descriptionBn: 'Finance, procurement, audit and projects committees formed by Board resolution.',
  },
  {
    id: 'mandatory_protection',
    name: 'Safeguarding & Welfare',
    nameBn: 'Safeguarding & Welfare',
    badgeColor: 'bg-rose-50 text-rose-800 border-rose-200',
    borderAccent: 'border-l-rose-600',
    iconBg: 'bg-rose-100 text-rose-700',
    descriptionBn: 'Committees that protect learners, as expected by the education ministry.',
  },
  {
    id: 'academic_internal',
    name: 'Academic & Co-curricular',
    nameBn: 'Academic & Co-curricular',
    badgeColor: 'bg-blue-50 text-blue-800 border-blue-200',
    borderAccent: 'border-l-blue-600',
    iconBg: 'bg-blue-100 text-blue-700',
    descriptionBn: "Teaching, examinations and activities committees set up by the head of school's order.",
  },
  {
    id: 'custom',
    name: 'PTA & Special Committees',
    nameBn: 'PTA & Special Committees',
    badgeColor: 'bg-purple-50 text-purple-800 border-purple-200',
    borderAccent: 'border-l-purple-600',
    iconBg: 'bg-purple-100 text-purple-700',
    descriptionBn: 'The PTA executive and committees formed for a specific purpose.',
  },
];

export const DEFAULT_ROLE_OPTIONS = [
  { value: 'convener', labelBn: 'Chair', roleTitleEn: 'Chair' },
  { value: 'member_secretary', labelBn: 'Secretary', roleTitleEn: 'Secretary' },
  { value: 'counselor_focal', labelBn: 'Counsellor / focal person', roleTitleEn: 'Counsellor / Focal Person' },
  { value: 'member', labelBn: 'Member', roleTitleEn: 'Member' },
  { value: 'advisor', labelBn: 'Adviser', roleTitleEn: 'Adviser' },
];
