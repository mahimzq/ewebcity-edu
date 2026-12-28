/**
 * Master lookup lists (dropdown values) — resolved for the active country system.
 */
import { COUNTRY_PROFILE_LIST, getActiveCountryProfile } from './countryProfiles';

export interface MasterLookupItem {
  id: string;
  name: string;
  /** Alternate display name (kept equal to name in the English build) */
  nameBn: string;
  code?: string;
  isSystem?: boolean;
  description?: string;
}

const item = (id: string, name: string, extra: Partial<MasterLookupItem> = {}): MasterLookupItem => ({
  id, name, nameBn: name, isSystem: true, ...extra,
});
const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

function liveArray<T>(producer: () => T[]): T[] {
  return new Proxy([] as T[], {
    get(_t, prop) {
      const live = producer();
      const value = (live as unknown as Record<string | symbol, unknown>)[prop];
      return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(live) : value;
    },
  });
}

export const defaultMasterGenders: MasterLookupItem[] = [
  item('gen_male', 'Male'),
  item('gen_female', 'Female'),
  item('gen_other', 'Other'),
];

export const defaultMasterReligions: MasterLookupItem[] = liveArray(() =>
  getActiveCountryProfile().religions.map((r) => item(`rel_${slug(r)}`, r))
);

export const defaultMasterBloodGroups: MasterLookupItem[] = [
  item('bg_a_pos', 'A+'), item('bg_a_neg', 'A-'), item('bg_b_pos', 'B+'), item('bg_b_neg', 'B-'),
  item('bg_o_pos', 'O+'), item('bg_o_neg', 'O-'), item('bg_ab_pos', 'AB+'), item('bg_ab_neg', 'AB-'),
  item('bg_unknown', 'Unknown'),
];

const NATIONALITY_BY_COUNTRY: Record<string, string> = { CM: 'Cameroonian', NG: 'Nigerian', GH: 'Ghanaian', KE: 'Kenyan' };

export const defaultMasterNationalities: MasterLookupItem[] = liveArray(() => {
  const home = getActiveCountryProfile().countryCode;
  const ordered = [home, ...Object.keys(NATIONALITY_BY_COUNTRY).filter((c) => c !== home)];
  return [
    ...ordered.map((c) => item(`nat_${c.toLowerCase()}`, NATIONALITY_BY_COUNTRY[c])),
    item('nat_chadian', 'Chadian'),
    item('nat_central_african', 'Central African'),
    item('nat_gabonese', 'Gabonese'),
    item('nat_congolese', 'Congolese'),
    item('nat_equatorial_guinean', 'Equatoguinean'),
    item('nat_other', 'Other'),
  ];
});

export const defaultMasterMaritalStatuses: MasterLookupItem[] = [
  item('ms_single', 'Single'),
  item('ms_married', 'Married'),
  item('ms_widowed', 'Widowed'),
  item('ms_divorced', 'Divorced'),
  item('ms_other', 'Other'),
];

export const defaultMasterDisabilities: MasterLookupItem[] = [
  item('dis_none', 'None'),
  item('dis_visual', 'Visual impairment'),
  item('dis_hearing', 'Hearing impairment'),
  item('dis_physical', 'Physical disability'),
  item('dis_speech', 'Speech impairment'),
  item('dis_learning', 'Learning difficulty'),
  item('dis_autism', 'Autism spectrum'),
  item('dis_other', 'Other'),
];

export const defaultMasterProfessions: MasterLookupItem[] = [
  item('prof_farmer', 'Farmer'),
  item('prof_trader', 'Trader / Business'),
  item('prof_civil_servant', 'Civil Servant'),
  item('prof_private_sector', 'Private Sector Employee'),
  item('prof_teacher', 'Teacher / Lecturer'),
  item('prof_health', 'Doctor / Nurse / Health Worker'),
  item('prof_engineer', 'Engineer / Technician'),
  item('prof_lawyer', 'Lawyer'),
  item('prof_artisan', 'Artisan / Craftsman'),
  item('prof_driver', 'Driver / Transporter'),
  item('prof_clergy', 'Clergy / Religious Leader'),
  item('prof_security', 'Military / Police'),
  item('prof_homemaker', 'Homemaker'),
  item('prof_retired', 'Retired'),
  item('prof_unemployed', 'Unemployed'),
  item('prof_other', 'Other'),
];

export const defaultMasterRelations: MasterLookupItem[] = [
  item('rel_father', 'Father'),
  item('rel_mother', 'Mother'),
  item('rel_brother', 'Brother'),
  item('rel_sister', 'Sister'),
  item('rel_uncle', 'Uncle'),
  item('rel_aunt', 'Aunt'),
  item('rel_grandfather', 'Grandfather'),
  item('rel_grandmother', 'Grandmother'),
  item('rel_cousin', 'Cousin'),
  item('rel_guardian_legal', 'Legal Guardian'),
  item('rel_sponsor', 'Sponsor'),
  item('rel_other', 'Other'),
];

/** Examining bodies of the active country (plus international boards) */
export const defaultMasterBoards: MasterLookupItem[] = liveArray(() => {
  const country = getActiveCountryProfile();
  const bodies = Array.from(new Set(country.exams.map((e) => e.body)));
  return [
    ...bodies.map((b) => item(`board_${slug(b)}`, b)),
    item('board_cambridge', 'Cambridge International'),
    item('board_pearson', 'Pearson Edexcel'),
    item('board_other', 'Other'),
  ];
});

export const defaultMasterFacilities: MasterLookupItem[] = [
  item('fac_none', 'None'),
  item('fac_bursary', 'School Bursary'),
  item('fac_government_scholarship', 'Government Scholarship'),
  item('fac_merit', 'Merit Scholarship'),
  item('fac_sponsor', 'Sponsored (NGO / Church / Private)'),
  item('fac_sibling_discount', 'Sibling Discount'),
  item('fac_staff_child', 'Staff Child Discount'),
  item('fac_orphan', 'Orphan / Vulnerable Child Support'),
  item('fac_special_need', 'Special Needs Support'),
  item('fac_displaced', 'Internally Displaced / Refugee Support'),
  item('fac_other', 'Other'),
];

export const defaultMasterInstitutions: MasterLookupItem[] = [
  item('inst_local_primary', 'Local Primary School'),
  item('inst_local_secondary', 'Local Secondary School'),
  item('inst_local_nursery', 'Local Nursery School'),
  item('inst_other', 'Other School'),
];

/** National examinations of the active country */
export const defaultMasterPublicExams: MasterLookupItem[] = liveArray(() =>
  getActiveCountryProfile().exams.map((e) =>
    item(`pexam_${e.id}`, `${e.name} (${e.shortName})`, { code: e.shortName, description: `${e.body}` })
  )
);

export const defaultMasterCommitteeTypes: MasterLookupItem[] = [
  item('comm_board', 'School Board / Board of Management', { code: 'BOARD', description: 'Governing body of the school' }),
  item('comm_pta', 'Parent-Teacher Association (PTA)', { code: 'PTA', description: 'Parents and teachers association' }),
  item('comm_management', 'School Management Committee', { code: 'SMC', description: 'Day-to-day management committee' }),
  item('comm_board_of_governors', 'Board of Governors', { code: 'BOG', description: 'Governors of a secondary school' }),
  item('comm_proprietor', 'Proprietor / Owner Board', { code: 'PROPRIETOR', description: 'Board of a privately owned school' }),
  item('comm_mission', 'Education Secretariat (Mission)', { code: 'MISSION', description: 'Church / mission education authority' }),
  item('comm_interim', 'Interim Committee', { code: 'INTERIM', description: 'Temporary committee' }),
  item('comm_none', 'No Committee', { code: 'NONE' }),
];

/** Banks and mobile-money providers of the active country */
export const defaultMasterBankPayments: MasterLookupItem[] = liveArray(() => {
  const country = getActiveCountryProfile();
  return [
    ...country.banks.map((b) => item(`bank_${slug(b)}`, b, { description: 'Bank' })),
    ...country.mobileMoney.map((m) => item(`momo_${slug(m)}`, m, { description: 'Mobile money' })),
    item('bank_cash', 'Cash at the school bursary', { code: 'CASH', description: 'Cash' }),
  ];
});

/** Neighbourhoods / quarters — learned from what the school enters */
export const defaultMasterQuarters: MasterLookupItem[] = [];

export const defaultMasterHouseNames: MasterLookupItem[] = [];

/** All supported countries' exam bodies (for recognising imported data) */
export const ALL_EXAM_BODIES: string[] = Array.from(new Set(COUNTRY_PROFILE_LIST.flatMap((c) => c.exams.map((e) => e.body))));
