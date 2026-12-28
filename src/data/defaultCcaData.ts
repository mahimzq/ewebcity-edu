import { getActiveCountryProfile } from '../constants/countryProfiles';
import {
  CcaActivityCategory,
  CcaCompetitionGroup,
  CcaItemMaster,
  CcaMasterSeedResult,
} from '../types/cca';

/** Reference tag for the built-in activity catalogue (not a government directive). */
export const OFFICIAL_DSHE_CCA_REFERENCE = 'EWC-CCA-2026';
const LEGACY_CCA_REFERENCES = ['DSHE-2026-09-10'];
export const CCA_MASTER_SEED_VERSION = 1;
const SEED_TIMESTAMP = '2026-09-10T00:00:00.000Z';

/**
 * A. SPORTS — 15 OFFICIAL ROOT ACTIVITIES (built-in catalogue)
 */
export const OFFICIAL_SPORTS_ITEMS: CcaItemMaster[] = [
  {
    id: 'cca_sp_01',

    code: 'SP-01',

    category: 'SPORTS',

    parentItemId: null,
    nameBn: 'Football',

    nameEn: 'Football',

    isTeamEvent: true,
    isCompetitive: true,
    defaultScoringMethod: 'DIRECT_RANK',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 1,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_02',

    code: 'SP-02',

    category: 'SPORTS',

    parentItemId: null,
    nameBn: 'Volleyball',

    nameEn: 'Volleyball',

    isTeamEvent: true,
    isCompetitive: true,
    defaultScoringMethod: 'DIRECT_RANK',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 2,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_03',

    code: 'SP-03',

    category: 'SPORTS',

    parentItemId: null,
    nameBn: 'Chess',

    nameEn: 'Chess',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'POINTS',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 3,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_04',

    code: 'SP-04',

    category: 'SPORTS',

    parentItemId: null,
    nameBn: 'Cricket',

    nameEn: 'Cricket',

    isTeamEvent: true,
    isCompetitive: true,
    defaultScoringMethod: 'DIRECT_RANK',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 4,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_05',

    code: 'SP-05',

    category: 'SPORTS',

    parentItemId: null,
    nameBn: 'Table Tennis',

    nameEn: 'Table Tennis',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'DIRECT_RANK',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 5,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_06',

    code: 'SP-06',

    category: 'SPORTS',

    parentItemId: null,
    nameBn: 'Netball',

    nameEn: 'Netball',

    isTeamEvent: true,
    isCompetitive: true,
    defaultScoringMethod: 'DIRECT_RANK',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 6,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_07',

    code: 'SP-07',

    category: 'SPORTS',

    parentItemId: null,
    nameBn: 'Badminton',

    nameEn: 'Badminton',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'DIRECT_RANK',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 7,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_08',

    code: 'SP-08',

    category: 'SPORTS',

    parentItemId: null,
    nameBn: 'Handball',

    nameEn: 'Handball',

    isTeamEvent: true,
    isCompetitive: true,
    defaultScoringMethod: 'DIRECT_RANK',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 8,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_09',

    code: 'SP-09',

    category: 'SPORTS',

    parentItemId: null,
    nameBn: 'Basketball',

    nameEn: 'Basketball',

    isTeamEvent: true,
    isCompetitive: true,
    defaultScoringMethod: 'DIRECT_RANK',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 9,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_10',

    code: 'SP-10',

    category: 'SPORTS',

    parentItemId: null,
    nameBn: 'Hockey',

    nameEn: 'Hockey',

    isTeamEvent: true,
    isCompetitive: true,
    defaultScoringMethod: 'DIRECT_RANK',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 10,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_11',

    code: 'SP-11',

    category: 'SPORTS',

    parentItemId: null,
    nameBn: 'Traditional Games',

    nameEn: 'Traditional Games',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'DIRECT_RANK',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 11,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_12',

    code: 'SP-12',

    category: 'SPORTS',

    parentItemId: null,
    nameBn: 'Swimming',

    nameEn: 'Swimming',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'TIME_ASC',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 12,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_13',

    code: 'SP-13',

    category: 'SPORTS',

    parentItemId: null,
    nameBn: 'Athletics',

    nameEn: 'Athletics',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'TIME_ASC',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 13,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_14',

    code: 'SP-14',

    category: 'SPORTS',

    parentItemId: null,
    nameBn: 'Taekwondo',

    nameEn: 'Taekwondo',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'POINTS',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 14,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_15',

    code: 'SP-15',

    category: 'SPORTS',

    parentItemId: null,
    nameBn: 'Martial Arts',

    nameEn: 'Martial Arts',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'POINTS',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 15,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
];

/**
 * B. CO-CURRICULAR — 13 OFFICIAL ROOT ACTIVITIES (built-in catalogue)
 * Note: Program-based activities (Book Reading, Daily Newspaper Reading, Environmental Protection,
 * Mental Health Awareness, One Child One Tree) default to `isCompetitive: false`.
 */
export const OFFICIAL_CO_CURRICULAR_ITEMS: CcaItemMaster[] = [
  {
    id: 'cca_cc_01',

    code: 'CC-01',

    category: 'CO_CURRICULAR',

    parentItemId: null,
    nameBn: 'Choir & Sacred Music',

    nameEn: 'Choir & Sacred Music',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 1,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cc_02',

    code: 'CC-02',

    category: 'CO_CURRICULAR',

    parentItemId: null,
    nameBn: 'Public Speaking — English & French',

    nameEn: 'Public Speaking — English & French',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 2,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cc_03',

    code: 'CC-03',

    category: 'CO_CURRICULAR',

    parentItemId: null,
    nameBn: 'Extempore Speech',

    nameEn: 'Extempore Speech',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 3,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cc_04',

    code: 'CC-04',

    category: 'CO_CURRICULAR',

    parentItemId: null,
    nameBn: 'Debate — English & French',

    nameEn: 'Debate — English & French',

    isTeamEvent: true,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 4,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cc_05',

    code: 'CC-05',

    category: 'CO_CURRICULAR',

    parentItemId: null,
    nameBn: 'Wall Magazine',

    nameEn: 'Wall Magazine',

    isTeamEvent: true,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 5,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cc_06',

    code: 'CC-06',

    category: 'CO_CURRICULAR',

    parentItemId: null,
    nameBn: 'Book Reading Program',

    nameEn: 'Book Reading Program',

    isTeamEvent: false,
    isCompetitive: false,
    defaultScoringMethod: 'PARTICIPATION_ONLY',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 6,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cc_07',

    code: 'CC-07',

    category: 'CO_CURRICULAR',

    parentItemId: null,
    nameBn: 'Newspaper Reading — English & French',

    nameEn: 'Newspaper Reading — English & French',

    isTeamEvent: false,
    isCompetitive: false,
    defaultScoringMethod: 'PARTICIPATION_ONLY',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 7,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cc_08',

    code: 'CC-08',

    category: 'CO_CURRICULAR',

    parentItemId: null,
    nameBn: 'Creative Writing Program',

    nameEn: 'Creative Writing Program',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 8,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cc_09',

    code: 'CC-09',

    category: 'CO_CURRICULAR',

    parentItemId: null,
    nameBn: 'Environmental Protection Program',

    nameEn: 'Environmental Protection Program',

    isTeamEvent: true,
    isCompetitive: false,
    defaultScoringMethod: 'PARTICIPATION_ONLY',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 9,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cc_10',

    code: 'CC-10',

    category: 'CO_CURRICULAR',

    parentItemId: null,
    nameBn: 'Digital Content Creation',

    nameEn: 'Digital Content Creation',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 10,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cc_11',

    code: 'CC-11',

    category: 'CO_CURRICULAR',

    parentItemId: null,
    nameBn: 'Mental Health Awareness Program',

    nameEn: 'Mental Health Awareness Program',

    isTeamEvent: false,
    isCompetitive: false,
    defaultScoringMethod: 'PARTICIPATION_ONLY',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 11,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cc_12',

    code: 'CC-12',

    category: 'CO_CURRICULAR',

    parentItemId: null,
    nameBn: 'Math Olympiad',

    nameEn: 'Math Olympiad',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'POINTS',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 12,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cc_13',

    code: 'CC-13',

    category: 'CO_CURRICULAR',

    parentItemId: null,
    nameBn: 'Tree Planting',

    nameEn: 'Tree Planting',

    isTeamEvent: false,
    isCompetitive: false,
    defaultScoringMethod: 'PARTICIPATION_ONLY',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 13,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
];

/**
 * C. CULTURAL — 8 OFFICIAL ROOT ACTIVITIES (built-in catalogue)
 */
export const OFFICIAL_CULTURAL_ITEMS: CcaItemMaster[] = [
  {
    id: 'cca_cu_01',

    code: 'CU-01',

    category: 'CULTURAL',

    parentItemId: null,
    nameBn: 'Music — Modern, Patriotic, Choral & Traditional',

    nameEn: 'Music — Modern, Patriotic, Choral & Traditional',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 1,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cu_02',

    code: 'CU-02',

    category: 'CULTURAL',

    parentItemId: null,
    nameBn: 'Poetry Recitation',

    nameEn: 'Poetry Recitation',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 2,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cu_03',

    code: 'CU-03',

    category: 'CULTURAL',

    parentItemId: null,
    nameBn: 'Solo Acting',

    nameEn: 'Solo Acting',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 3,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cu_04',

    code: 'CU-04',

    category: 'CULTURAL',

    parentItemId: null,
    nameBn: 'Quiz',

    nameEn: 'Quiz',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'POINTS',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 4,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cu_05',

    code: 'CU-05',

    category: 'CULTURAL',

    parentItemId: null,
    nameBn: 'Dance',

    nameEn: 'Dance',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 5,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cu_06',

    code: 'CU-06',

    category: 'CULTURAL',

    parentItemId: null,
    nameBn: 'Mural Painting',

    nameEn: 'Mural Painting',

    isTeamEvent: true,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 6,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cu_07',

    code: 'CU-07',

    category: 'CULTURAL',

    parentItemId: null,
    nameBn: 'Cultural Festivals & Heritage Events',

    nameEn: 'Cultural Festivals & Heritage Events',

    isTeamEvent: true,
    isCompetitive: false,
    defaultScoringMethod: 'PARTICIPATION_ONLY',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 7,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cu_08',

    code: 'CU-08',

    category: 'CULTURAL',

    parentItemId: null,
    nameBn: 'Painting / Drawing',

    nameEn: 'Painting / Drawing',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    officialSerialNo: 8,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
];

/**
 * Exact 36 Official Root Activities (15 Sports + 13 Co-Curricular + 8 Cultural)
 */
export const OFFICIAL_CCA_ROOT_ITEMS: CcaItemMaster[] = [
  ...OFFICIAL_SPORTS_ITEMS,
  ...OFFICIAL_CO_CURRICULAR_ITEMS,
  ...OFFICIAL_CULTURAL_ITEMS,
];

/**
 * Configurable Subtype Child Items (`parentItemId` points to official root activity)
 * Modeled as child items so they never inflate the 36 official root activity count.
 */
export const OFFICIAL_CCA_SUBTYPE_ITEMS: CcaItemMaster[] = [
  // Athletics Subtypes under cca_sp_13 (which)
  {
    id: 'cca_sp_13_sub_100m',

    code: 'SP-13-A',

    category: 'SPORTS',

    parentItemId: 'cca_sp_13',

    nameBn: '100m Sprint',

    nameEn: '100m Sprint',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'TIME_ASC',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_13_sub_200m',

    code: 'SP-13-B',

    category: 'SPORTS',

    parentItemId: 'cca_sp_13',

    nameBn: '200m Sprint',

    nameEn: '200m Sprint',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'TIME_ASC',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_13_sub_highjump',

    code: 'SP-13-C',

    category: 'SPORTS',

    parentItemId: 'cca_sp_13',

    nameBn: 'High Jump',

    nameEn: 'High Jump',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'DISTANCE_DESC',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_13_sub_longjump',

    code: 'SP-13-D',

    category: 'SPORTS',

    parentItemId: 'cca_sp_13',

    nameBn: 'Long Jump',

    nameEn: 'Long Jump',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'DISTANCE_DESC',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_13_sub_shotput',

    code: 'SP-13-E',

    category: 'SPORTS',

    parentItemId: 'cca_sp_13',

    nameBn: 'Shot Put',

    nameEn: 'Shot Put',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'DISTANCE_DESC',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_sp_13_sub_discus',

    code: 'SP-13-F',

    category: 'SPORTS',

    parentItemId: 'cca_sp_13',

    nameBn: 'Discus Throw',

    nameEn: 'Discus Throw',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'DISTANCE_DESC',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },

  // Speech Language Subtypes under cca_cc_02 (that — Bengali and English)
  {
    id: 'cca_cc_02_sub_bn',

    code: 'CC-02-BN',

    category: 'CO_CURRICULAR',

    parentItemId: 'cca_cc_02',

    nameBn: 'Public Speaking (French)',

    nameEn: 'Public Speaking (French)',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cc_02_sub_en',

    code: 'CC-02-EN',

    category: 'CO_CURRICULAR',

    parentItemId: 'cca_cc_02',

    nameBn: 'Public Speaking (English)',

    nameEn: 'Public Speaking (English)',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },

  // Debate Language Subtypes under cca_cc_04 (debate — Bengali and English)
  {
    id: 'cca_cc_04_sub_bn',

    code: 'CC-04-BN',

    category: 'CO_CURRICULAR',

    parentItemId: 'cca_cc_04',

    nameBn: 'Debate (French)',

    nameEn: 'Debate (French)',

    isTeamEvent: true,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cc_04_sub_en',

    code: 'CC-04-EN',

    category: 'CO_CURRICULAR',

    parentItemId: 'cca_cc_04',

    nameBn: 'Debate (English)',

    nameEn: 'Debate (English)',

    isTeamEvent: true,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },

  // Newspaper Reading Subtypes under cca_cc_07 (Daily Newspaper  — Bengali and English)
  {
    id: 'cca_cc_07_sub_bn',

    code: 'CC-07-BN',

    category: 'CO_CURRICULAR',

    parentItemId: 'cca_cc_07',

    nameBn: 'Newspaper Reading (French)',

    nameEn: 'Newspaper Reading (French)',

    isTeamEvent: false,
    isCompetitive: false,
    defaultScoringMethod: 'PARTICIPATION_ONLY',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cc_07_sub_en',

    code: 'CC-07-EN',

    category: 'CO_CURRICULAR',

    parentItemId: 'cca_cc_07',

    nameBn: 'Newspaper Reading (English)',

    nameEn: 'Newspaper Reading (English)',

    isTeamEvent: false,
    isCompetitive: false,
    defaultScoringMethod: 'PARTICIPATION_ONLY',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },

  // Song Genre Subtypes under cca_cu_01 (music — modern, patriotic, Nazrul songs, Rabindra songs and folk songs)
  {
    id: 'cca_cu_01_sub_modern',

    code: 'CU-01-A',

    category: 'CULTURAL',

    parentItemId: 'cca_cu_01',

    nameBn: 'Modern Song',

    nameEn: 'Modern Song',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cu_01_sub_patriotic',

    code: 'CU-01-B',

    category: 'CULTURAL',

    parentItemId: 'cca_cu_01',

    nameBn: 'Patriotic Song',

    nameEn: 'Patriotic Song',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cu_01_sub_nazrul',

    code: 'CU-01-C',

    category: 'CULTURAL',

    parentItemId: 'cca_cu_01',

    nameBn: 'Choral Music',

    nameEn: 'Choral Music',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cu_01_sub_rabindra',

    code: 'CU-01-D',

    category: 'CULTURAL',

    parentItemId: 'cca_cu_01',

    nameBn: 'Traditional & Cultural Music',

    nameEn: 'Traditional & Cultural Music',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'cca_cu_01_sub_folk',

    code: 'CU-01-E',

    category: 'CULTURAL',

    parentItemId: 'cca_cu_01',

    nameBn: 'Folk Song',

    nameEn: 'Folk Song',

    isTeamEvent: false,
    isCompetitive: true,
    defaultScoringMethod: 'JUDGE_AVERAGE',

    sourceType: 'OFFICIAL',

    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    seedVersion: CCA_MASTER_SEED_VERSION,
    isCustomized: false,
    status: 'active',

    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
];

/**
 * Combined Default CCA Master Items (36 Official Root Activities + 17 Configurable Subtypes)
 */
export const DEFAULT_CCA_MASTER_ITEMS: CcaItemMaster[] = [
  ...OFFICIAL_CCA_ROOT_ITEMS,
  ...OFFICIAL_CCA_SUBTYPE_ITEMS,
];

/**
 * Configurable Club Templates (Section 3.2)
 * Note: These are configurable templates and require a real `StaffMember.id`
 * (`moderatorTeacherId`) when instantiated by an institution.
 */
export const CONFIGURABLE_CCA_CLUB_TEMPLATES = [
  {
    code: 'CLUB-SCI',

    nameBn: 'Science Club',

    nameEn: 'Science Club',

    clubType: 'CLUB' as const,
  },
  {
    code: 'CLUB-DEB',

    nameBn: 'Debate Club',

    nameEn: 'Debate Club',

    clubType: 'CLUB' as const,
  },
  {
    code: 'UNIT-SCOUTS',

    nameBn: 'Scouts',

    nameEn: 'Scouts',

    clubType: 'SCOUTS' as const,
  },
  {
    code: 'UNIT-GUIDES',

    nameBn: 'Girl Guides',

    nameEn: 'Girl Guides',

    clubType: 'GIRL_GUIDES' as const,
  },
  {
    code: 'UNIT-RCY',

    nameBn: 'Red Cross Youth',

    nameEn: 'Red Cross Youth',

    clubType: 'RED_CRESCENT' as const,
  },
  {
    code: 'CLUB-LIT',

    nameBn: 'Language & Literature Club',

    nameEn: 'Language & Literature Club',

    clubType: 'CLUB' as const,
  },
  {
    code: 'CLUB-ENV',

    nameBn: 'Environment Club',

    nameEn: 'Environment Club',

    clubType: 'CLUB' as const,
  },
  {
    code: 'CLUB-HPE',

    nameBn: 'Health & Physical Education Club',

    nameEn: 'Health & Physical Education Club',

    clubType: 'CLUB' as const,
  },
] as const;

/**
 * Default Configurable Competition Divisions (, ,  Division) mapped to existing `AcademicClass` IDs
 */
export function buildDefaultCompetitionGroupsForSession(
  sessionId: string,
  institutionId?: string
): CcaCompetitionGroup[] {
  // Split the lower-secondary classes of the active country into three age groups.
  const secondary = getActiveCountryProfile()
    .classes.filter(c => c.level === 'secondary' || c.level === 'junior_secondary')
    .sort((a, b) => a.order - b.order);
  const third = Math.max(1, Math.ceil(secondary.length / 3));
  const bands = [
    { code: 'GROUP_KA', key: 'ka', label: 'Junior', classes: secondary.slice(0, third) },
    { code: 'GROUP_KHA', key: 'kha', label: 'Intermediate', classes: secondary.slice(third, third * 2) },
    { code: 'GROUP_GA', key: 'ga', label: 'Senior', classes: secondary.slice(third * 2) },
  ].filter(b => b.classes.length > 0);
  return bands.map(b => {
    const range = b.classes.length > 1 ? `${b.classes[0].short} – ${b.classes[b.classes.length - 1].short}` : b.classes[0].short;
    const name = `${b.label} (${range})`;
    return {
      id: `cca_grp_${b.key}_${sessionId}`,
      institutionId,
      sessionId,
      eventId: null,
      code: b.code,
      nameBn: name,
      nameEn: name,
      allowedClassIds: b.classes.map(c => c.id),
      status: 'active' as const,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    };
  });
}

/**
 * Returns only the 36 built-in root activities (excluding child subtypes and custom institution items)
 */
export function getOfficialRootCcaItems(items: CcaItemMaster[]): CcaItemMaster[] {
  return items.filter(
    (item) =>
      item.sourceType === 'OFFICIAL' &&
      !item.parentItemId &&
      (item.officialReference === OFFICIAL_DSHE_CCA_REFERENCE || LEGACY_CCA_REFERENCES.includes(item.officialReference || '')) &&
      (item.category === 'SPORTS' ||
        item.category === 'CO_CURRICULAR' ||
        item.category === 'CULTURAL')
  );
}

/**
 * Computes exact category counts for official root items and child subtypes
 */
export function getOfficialCcaCategoryCounts(items: CcaItemMaster[]) {
  const officialRoots = getOfficialRootCcaItems(items);
  const countsByCategory: Record<CcaActivityCategory, number> = {
    SPORTS: 0,
    CO_CURRICULAR: 0,
    CULTURAL: 0,
    CREATIVE_TALENT: 0,
    NATIONAL_DAY: 0,
  };

  for (const item of officialRoots) {
    countsByCategory[item.category] = (countsByCategory[item.category] || 0) + 1;
  }

  const subtypeChildItemsCount = items.filter((item) => Boolean(item.parentItemId)).length;

  return {
    totalOfficialRootItems: officialRoots.length,
    countsByCategory,
    subtypeChildItemsCount,
  };
}

/**
 * Idempotent, version-aware seeder for `cca_items_master`.
 * - Never creates duplicates when executed repeatedly.
 * - Never overwrites `INSTITUTION`-sourced items or `isCustomized === true` records
 *   unless `options.forceOverwriteCustomized` is explicitly true.
 */
export function seedOfficialCcaItemsIdempotent(
  existingItems: CcaItemMaster[] = [],
  options?: {
    includeSubtypes?: boolean;
    forceOverwriteCustomized?: boolean;
    institutionId?: string;
  }
): CcaMasterSeedResult {
  const includeSubtypes = options?.includeSubtypes ?? true;
  const forceOverwriteCustomized = options?.forceOverwriteCustomized ?? false;
  const seedPool = includeSubtypes ? DEFAULT_CCA_MASTER_ITEMS : OFFICIAL_CCA_ROOT_ITEMS;

  const byId = new Map<string, CcaItemMaster>();
  for (const item of existingItems) {
    byId.set(item.id, { ...item });
  }

  let insertedCount = 0;
  let updatedCount = 0;
  let preservedCustomCount = 0;

  for (const seedItem of seedPool) {
    const existing = byId.get(seedItem.id);
    const enrichedSeed: CcaItemMaster = {
      ...seedItem,
      ...(options?.institutionId ? { institutionId: options.institutionId } : {}),
    };

    if (!existing) {
      byId.set(seedItem.id, enrichedSeed);
      insertedCount++;
      continue;
    }

    // Never overwrite institution-defined or institution-customized items without explicit force flag
    if (
      (existing.sourceType === 'INSTITUTION' || existing.isCustomized === true) &&
      !forceOverwriteCustomized
    ) {
      preservedCustomCount++;
      continue;
    }

    // Version-aware update check
    const existingVersion = existing.seedVersion ?? 0;
    if (existingVersion < CCA_MASTER_SEED_VERSION || forceOverwriteCustomized) {
      byId.set(seedItem.id, {
        ...existing,
        ...enrichedSeed,
        status: existing.status || enrichedSeed.status,
        updatedAt: new Date().toISOString(),
      });
      updatedCount++;
    }
  }

  const mergedItems = Array.from(byId.values());
  const summary = getOfficialCcaCategoryCounts(mergedItems);

  return {
    seedVersion: CCA_MASTER_SEED_VERSION,
    officialReference: OFFICIAL_DSHE_CCA_REFERENCE,
    totalOfficialRootItems: summary.totalOfficialRootItems,
    countsByCategory: summary.countsByCategory,
    subtypeChildItemsCount: summary.subtypeChildItemsCount,
    insertedCount,
    updatedCount,
    preservedCustomCount,
    items: mergedItems,
  };
}
