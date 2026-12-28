/**
 * eWebCity Edu — curriculum seed data for supported African education systems.
 *
 * For each country system this module produces:
 *   - CurriculumDefinition records (one per level: primary, lower & upper secondary)
 *   - MasterSubject records (the subject directory)
 *   - CurriculumSubjectMapping records (which subjects each class takes, with marks)
 *   - Academic groups / streams used in upper secondary
 *
 * Subject lists follow the national curricula (MINEDUB/MINESEC, NERDC, NaCCA/GES,
 * KICD) at the level of detail a school needs on day one; every school can add,
 * rename or remove subjects afterwards.
 */
import type {
  AcademicGroup,
  CurriculumDefinition,
  CurriculumSubjectMapping,
  EducationLevel,
  MasterSubject,
  SubjectCategoryType,
} from '../types';
import {
  COUNTRY_PROFILE_LIST,
  CountryProfile,
  CountryProfileId,
  getActiveCountryProfile,
  getCountryProfile,
} from '../constants/countryProfiles';

interface SubjectSeed {
  key: string;
  name: string;
  short: string;
  /** Cameroon report-card coefficient (ignored elsewhere) */
  coef?: number;
  practical?: boolean;
  category?: SubjectCategoryType;
}

interface LevelPlan {
  level: EducationLevel;
  /** Class ids in this level; subjects apply to all unless restricted */
  classIds: string[];
  common: SubjectSeed[];
  /** Upper-secondary streams: group name -> stream subjects */
  streams?: Record<string, SubjectSeed[]>;
  optional?: SubjectSeed[];
  /** Restrict some subjects to specific classes */
  onlyFor?: Record<string, string[]>;
}

const s = (key: string, name: string, short: string, coef = 2, extra: Partial<SubjectSeed> = {}): SubjectSeed => ({
  key, name, short, coef, ...extra,
});

/* ------------------------------------------------------------------ */
/* Cameroon — English-speaking                                         */
/* ------------------------------------------------------------------ */

const CM_EN_PLAN: LevelPlan[] = [
  {
    level: 'pre_primary',
    classIds: ['cm_nur1', 'cm_nur2'],
    common: [
      s('lang_lit', 'Language & Early Literacy', 'LANG', 1),
      s('num', 'Early Numeracy', 'NUM', 1),
      s('env', 'Environmental Awareness', 'ENV', 1),
      s('arts', 'Creative Arts & Music', 'ART', 1),
      s('pe', 'Physical Development & Play', 'PE', 1),
    ],
  },
  {
    level: 'primary',
    classIds: ['cm_c1', 'cm_c2', 'cm_c3', 'cm_c4', 'cm_c5', 'cm_c6'],
    common: [
      s('english', 'English Language', 'ENG', 1),
      s('french', 'French', 'FRE', 1),
      s('math', 'Mathematics', 'MATH', 1),
      s('sci_tech', 'Science & Technology', 'SCI', 1),
      s('social', 'Social Studies', 'SOC', 1),
      s('citizenship', 'Citizenship & Moral Education', 'CIT', 1),
      s('nat_lang', 'National Languages & Cultures', 'NLC', 1),
      s('arts', 'Arts & Crafts', 'ART', 1),
      s('ict', 'ICT', 'ICT', 1),
      s('pe', 'Physical Education & Sports', 'PES', 1),
    ],
  },
  {
    level: 'secondary',
    classIds: ['cm_f1', 'cm_f2', 'cm_f3', 'cm_f4', 'cm_f5'],
    common: [
      s('english', 'English Language', 'ENG', 4),
      s('french', 'French', 'FRE', 4),
      s('math', 'Mathematics', 'MATH', 4),
      s('biology', 'Biology', 'BIO', 3, { practical: true }),
      s('chemistry', 'Chemistry', 'CHEM', 3, { practical: true }),
      s('physics', 'Physics', 'PHY', 3, { practical: true }),
      s('geography', 'Geography', 'GEO', 2),
      s('history', 'History', 'HIST', 2),
      s('citizenship', 'Citizenship Education', 'CIT', 1),
      s('literature', 'Literature in English', 'LIT', 2),
      s('computer', 'Computer Science / ICT', 'ICT', 2, { practical: true }),
      s('religion', 'Religious Studies', 'REL', 1, { category: 'religion' }),
      s('nat_lang', 'National Languages & Cultures', 'NLC', 1),
      s('pe', 'Physical Education', 'PE', 1),
      s('manual', 'Manual Labour', 'ML', 1),
    ],
    optional: [
      s('economics', 'Economics', 'ECON', 2),
      s('commerce', 'Commerce', 'COMM', 2),
      s('food_nutrition', 'Food & Nutrition', 'FN', 2),
      s('add_math', 'Additional Mathematics', 'AMATH', 3),
      s('geology', 'Geology', 'GEOL', 2),
    ],
    onlyFor: { economics: ['cm_f3', 'cm_f4', 'cm_f5'], commerce: ['cm_f3', 'cm_f4', 'cm_f5'], add_math: ['cm_f4', 'cm_f5'], geology: ['cm_f4', 'cm_f5'] },
  },
  {
    level: 'higher_secondary',
    classIds: ['cm_l6', 'cm_u6'],
    common: [
      s('english_gp', 'English Language (General Paper)', 'ENG', 2),
      s('french', 'French', 'FRE', 2),
      s('citizenship', 'Citizenship Education', 'CIT', 1),
      s('pe', 'Physical Education', 'PE', 1),
    ],
    streams: {
      Science: [
        s('pure_math', 'Pure Mathematics with Mechanics', 'PMM', 5),
        s('further_math', 'Further Mathematics', 'FMATH', 4),
        s('physics', 'Physics', 'PHY', 5, { practical: true }),
        s('chemistry', 'Chemistry', 'CHEM', 5, { practical: true }),
        s('biology', 'Biology', 'BIO', 5, { practical: true }),
        s('computer', 'Computer Science', 'COMP', 4, { practical: true }),
        s('geology', 'Geology', 'GEOL', 3),
      ],
      Arts: [
        s('literature', 'Literature in English', 'LIT', 5),
        s('history', 'History', 'HIST', 5),
        s('geography', 'Geography', 'GEO', 4),
        s('economics', 'Economics', 'ECON', 4),
        s('philosophy', 'Philosophy', 'PHIL', 3),
        s('religion', 'Religious Studies', 'REL', 3, { category: 'religion' }),
        s('pure_math_stats', 'Pure Mathematics with Statistics', 'PMS', 4),
      ],
      Commercial: [
        s('accounting', 'Accounting', 'ACC', 5),
        s('business_mgmt', 'Business Management', 'BM', 4),
        s('economics', 'Economics', 'ECON', 5),
        s('pure_math_stats', 'Pure Mathematics with Statistics', 'PMS', 4),
        s('ict', 'ICT', 'ICT', 3, { practical: true }),
      ],
    },
  },
];

/* ------------------------------------------------------------------ */
/* Cameroon — French-speaking                                          */
/* ------------------------------------------------------------------ */

const CM_FR_PLAN: LevelPlan[] = [
  {
    level: 'pre_primary',
    classIds: ['cmf_ps', 'cmf_ms', 'cmf_gs'],
    common: [
      s('langage', 'Langage et pré-lecture', 'LANG', 1),
      s('numeration', 'Pré-mathématiques', 'MATH', 1),
      s('eveil', 'Éveil scientifique', 'EVEIL', 1),
      s('arts', 'Activités artistiques', 'ART', 1),
      s('eps', 'Éducation physique', 'EPS', 1),
    ],
  },
  {
    level: 'primary',
    classIds: ['cmf_sil', 'cmf_cp', 'cmf_ce1', 'cmf_ce2', 'cmf_cm1', 'cmf_cm2'],
    common: [
      s('francais', 'Français', 'FR', 1),
      s('anglais', 'Anglais (English)', 'ANG', 1),
      s('maths', 'Mathématiques', 'MATH', 1),
      s('sciences', 'Sciences et Technologie', 'SCI', 1),
      s('sciences_humaines', 'Sciences humaines', 'SH', 1),
      s('ecm', 'Éducation à la citoyenneté et à la morale', 'ECM', 1),
      s('lcn', 'Langues et cultures nationales', 'LCN', 1),
      s('arts', 'Éducation artistique', 'ART', 1),
      s('tic', 'TIC', 'TIC', 1),
      s('eps', 'Éducation physique et sportive', 'EPS', 1),
    ],
  },
  {
    level: 'secondary',
    classIds: ['cmf_6e', 'cmf_5e', 'cmf_4e', 'cmf_3e'],
    common: [
      s('francais', 'Français', 'FR', 4),
      s('anglais', 'Anglais', 'ANG', 3),
      s('maths', 'Mathématiques', 'MATH', 4),
      s('svt', 'Sciences de la Vie et de la Terre (SVT)', 'SVT', 2, { practical: true }),
      s('pct', 'Physique-Chimie-Technologie (PCT)', 'PCT', 2, { practical: true }),
      s('histoire', 'Histoire', 'HIST', 2),
      s('geographie', 'Géographie', 'GEO', 2),
      s('ecm', 'Éducation à la citoyenneté et à la morale (ECM)', 'ECM', 1),
      s('informatique', 'Informatique', 'INFO', 2, { practical: true }),
      s('lcn', 'Langues et cultures nationales (LCN)', 'LCN', 1),
      s('eps', 'Éducation physique et sportive (EPS)', 'EPS', 1),
      s('travail_manuel', 'Travail manuel', 'TM', 1),
    ],
    optional: [
      s('allemand', 'Allemand', 'ALL', 2),
      s('espagnol', 'Espagnol', 'ESP', 2),
      s('latin', 'Latin', 'LAT', 1),
    ],
    onlyFor: { allemand: ['cmf_4e', 'cmf_3e'], espagnol: ['cmf_4e', 'cmf_3e'] },
  },
  {
    level: 'higher_secondary',
    classIds: ['cmf_2nde', 'cmf_1ere', 'cmf_tle'],
    common: [
      s('francais', 'Français', 'FR', 3),
      s('anglais', 'Anglais', 'ANG', 2),
      s('histoire_geo', 'Histoire-Géographie', 'HG', 2),
      s('ecm', 'Éducation à la citoyenneté et à la morale', 'ECM', 1),
      s('informatique', 'Informatique', 'INFO', 1, { practical: true }),
      s('eps', 'Éducation physique et sportive', 'EPS', 1),
    ],
    streams: {
      'Série A (Lettres)': [
        s('philosophie', 'Philosophie', 'PHILO', 4),
        s('lv2', 'Langue vivante II (Allemand / Espagnol)', 'LV2', 3),
        s('maths', 'Mathématiques', 'MATH', 2),
        s('litterature', 'Littérature', 'LITT', 3),
      ],
      'Série C (Maths-Physique)': [
        s('maths', 'Mathématiques', 'MATH', 7),
        s('physique', 'Physique', 'PHY', 5, { practical: true }),
        s('chimie', 'Chimie', 'CHIM', 3, { practical: true }),
        s('svt', 'Sciences de la Vie et de la Terre', 'SVT', 2, { practical: true }),
        s('philosophie', 'Philosophie', 'PHILO', 2),
      ],
      'Série D (Maths-SVT)': [
        s('maths', 'Mathématiques', 'MATH', 4),
        s('svt', 'Sciences de la Vie et de la Terre', 'SVT', 5, { practical: true }),
        s('physique', 'Physique', 'PHY', 3, { practical: true }),
        s('chimie', 'Chimie', 'CHIM', 3, { practical: true }),
        s('philosophie', 'Philosophie', 'PHILO', 2),
      ],
    },
    onlyFor: { philosophie: ['cmf_1ere', 'cmf_tle'] },
  },
];

/* ------------------------------------------------------------------ */
/* Nigeria                                                             */
/* ------------------------------------------------------------------ */

const NG_PLAN: LevelPlan[] = [
  {
    level: 'pre_primary',
    classIds: ['ng_nur1', 'ng_nur2'],
    common: [
      s('literacy', 'Literacy (English)', 'LIT'), s('numeracy', 'Numeracy', 'NUM'),
      s('science', 'Basic Science Activities', 'SCI'), s('social', 'Social Habits', 'SOC'),
      s('rhymes', 'Rhymes & Creative Arts', 'CCA'), s('phe', 'Physical & Health Education', 'PHE'),
    ],
  },
  {
    level: 'primary',
    classIds: ['ng_p1', 'ng_p2', 'ng_p3', 'ng_p4', 'ng_p5', 'ng_p6'],
    common: [
      s('english', 'English Language', 'ENG'), s('math', 'Mathematics', 'MTH'),
      s('basic_sci_tech', 'Basic Science & Technology', 'BST'), s('social', 'Social Studies', 'SOS'),
      s('civic', 'Civic Education', 'CVE'), s('religion', 'Religious Studies (CRS / IRS)', 'REL', 2, { category: 'religion' }),
      s('cca', 'Cultural & Creative Arts', 'CCA'), s('phe', 'Physical & Health Education', 'PHE'),
      s('nig_lang', 'Nigerian Language', 'NGL'), s('agric', 'Agricultural Science', 'AGR'),
      s('computer', 'Computer Studies', 'CMP'), s('french', 'French', 'FRE'),
    ],
  },
  {
    level: 'secondary',
    classIds: ['ng_jss1', 'ng_jss2', 'ng_jss3'],
    common: [
      s('english', 'English Language', 'ENG'), s('math', 'Mathematics', 'MTH'),
      s('basic_science', 'Basic Science', 'BSC', 2, { practical: true }), s('basic_tech', 'Basic Technology', 'BTE', 2, { practical: true }),
      s('social', 'Social Studies', 'SOS'), s('civic', 'Civic Education', 'CVE'),
      s('religion', 'Religious Studies (CRS / IRS)', 'REL', 2, { category: 'religion' }),
      s('business', 'Business Studies', 'BUS'), s('cca', 'Cultural & Creative Arts', 'CCA'),
      s('home_econ', 'Home Economics', 'HEC'), s('agric', 'Agricultural Science', 'AGR'),
      s('phe', 'Physical & Health Education', 'PHE'), s('computer', 'Computer Studies', 'CMP', 2, { practical: true }),
      s('nig_lang', 'Nigerian Language', 'NGL'), s('history', 'History', 'HIS'),
    ],
    optional: [s('french', 'French', 'FRE'), s('arabic', 'Arabic', 'ARA')],
  },
  {
    level: 'higher_secondary',
    classIds: ['ng_ss1', 'ng_ss2', 'ng_ss3'],
    common: [
      s('english', 'English Language', 'ENG'), s('math', 'Mathematics', 'MTH'),
      s('civic', 'Civic Education', 'CVE'), s('trade', 'Trade Subject (Entrepreneurship)', 'TRD'),
    ],
    streams: {
      Science: [
        s('biology', 'Biology', 'BIO', 2, { practical: true }), s('chemistry', 'Chemistry', 'CHM', 2, { practical: true }),
        s('physics', 'Physics', 'PHY', 2, { practical: true }), s('further_math', 'Further Mathematics', 'FMT'),
        s('agric', 'Agricultural Science', 'AGR'), s('computer', 'Computer Studies', 'CMP', 2, { practical: true }),
        s('tech_drawing', 'Technical Drawing', 'TDR'),
      ],
      Arts: [
        s('literature', 'Literature in English', 'LIT'), s('government', 'Government', 'GOV'),
        s('crs', 'Christian Religious Studies', 'CRS', 2, { category: 'religion' }), s('irs', 'Islamic Religious Studies', 'IRS', 2, { category: 'religion' }),
        s('history', 'History', 'HIS'), s('geography', 'Geography', 'GEO'), s('economics', 'Economics', 'ECO'),
        s('nig_lang', 'Nigerian Language', 'NGL'), s('french', 'French', 'FRE'),
      ],
      Commercial: [
        s('accounting', 'Financial Accounting', 'ACC'), s('commerce', 'Commerce', 'COM'),
        s('economics', 'Economics', 'ECO'), s('marketing', 'Marketing', 'MKT'),
        s('office_practice', 'Office Practice', 'OFP'), s('data_processing', 'Data Processing', 'DPR', 2, { practical: true }),
        s('government', 'Government', 'GOV'),
      ],
    },
  },
];

/* ------------------------------------------------------------------ */
/* Ghana                                                               */
/* ------------------------------------------------------------------ */

const GH_PLAN: LevelPlan[] = [
  {
    level: 'pre_primary',
    classIds: ['gh_kg1', 'gh_kg2'],
    common: [
      s('literacy', 'Language & Literacy', 'LIT'), s('numeracy', 'Numeracy', 'NUM'),
      s('creative', 'Creative Activities', 'CRA'), s('our_world', 'Our World Our People', 'OWOP'),
      s('pe', 'Physical Development', 'PE'),
    ],
  },
  {
    level: 'primary',
    classIds: ['gh_b1', 'gh_b2', 'gh_b3', 'gh_b4', 'gh_b5', 'gh_b6'],
    common: [
      s('english', 'English Language', 'ENG'), s('gh_lang', 'Ghanaian Language', 'GHL'),
      s('math', 'Mathematics', 'MATH'), s('science', 'Science', 'SCI'),
      s('our_world', 'Our World Our People', 'OWOP'), s('rme', 'Religious & Moral Education', 'RME'),
      s('history', 'History', 'HIST'), s('creative_arts', 'Creative Arts', 'CRA'),
      s('pe', 'Physical Education', 'PE'), s('french', 'French', 'FRE'), s('computing', 'Computing', 'ICT'),
    ],
    onlyFor: { french: ['gh_b4', 'gh_b5', 'gh_b6'], computing: ['gh_b4', 'gh_b5', 'gh_b6'] },
  },
  {
    level: 'secondary',
    classIds: ['gh_jhs1', 'gh_jhs2', 'gh_jhs3'],
    common: [
      s('english', 'English Language', 'ENG'), s('gh_lang', 'Ghanaian Language', 'GHL'),
      s('math', 'Mathematics', 'MATH'), s('science', 'Integrated Science', 'SCI', 2, { practical: true }),
      s('social', 'Social Studies', 'SOC'), s('rme', 'Religious & Moral Education', 'RME'),
      s('career_tech', 'Career Technology', 'CT', 2, { practical: true }), s('cad', 'Creative Arts & Design', 'CAD'),
      s('computing', 'Computing', 'ICT', 2, { practical: true }), s('french', 'French', 'FRE'),
      s('phe', 'Physical & Health Education', 'PHE'),
    ],
  },
  {
    level: 'higher_secondary',
    classIds: ['gh_shs1', 'gh_shs2', 'gh_shs3'],
    common: [
      s('english', 'English Language', 'ENG'), s('core_math', 'Core Mathematics', 'CMATH'),
      s('int_science', 'Integrated Science', 'ISCI'), s('social', 'Social Studies', 'SOC'),
    ],
    streams: {
      'General Science': [
        s('physics', 'Physics', 'PHY', 2, { practical: true }), s('chemistry', 'Chemistry', 'CHEM', 2, { practical: true }),
        s('biology', 'Biology', 'BIO', 2, { practical: true }), s('elective_math', 'Elective Mathematics', 'EMATH'),
      ],
      'General Arts': [
        s('literature', 'Literature in English', 'LIT'), s('history', 'History', 'HIST'),
        s('government', 'Government', 'GOV'), s('economics', 'Economics', 'ECON'),
        s('geography', 'Geography', 'GEO'), s('crs', 'Christian Religious Studies', 'CRS', 2, { category: 'religion' }),
        s('french', 'French', 'FRE'),
      ],
      Business: [
        s('financial_acc', 'Financial Accounting', 'FACC'), s('cost_acc', 'Cost Accounting', 'CACC'),
        s('business_mgmt', 'Business Management', 'BMGT'), s('economics', 'Economics', 'ECON'),
        s('elective_math', 'Elective Mathematics', 'EMATH'),
      ],
      'Visual Arts': [
        s('gka', 'General Knowledge in Art', 'GKA'), s('graphic_design', 'Graphic Design', 'GD', 2, { practical: true }),
        s('picture_making', 'Picture Making', 'PM', 2, { practical: true }), s('textiles', 'Textiles', 'TEX', 2, { practical: true }),
      ],
      'Home Economics': [
        s('food_nutrition', 'Food & Nutrition', 'FN', 2, { practical: true }), s('mgmt_living', 'Management in Living', 'MIL'),
        s('clothing', 'Clothing & Textiles', 'CLT', 2, { practical: true }), s('biology', 'Biology', 'BIO', 2, { practical: true }),
      ],
    },
  },
];

/* ------------------------------------------------------------------ */
/* Kenya (CBE)                                                         */
/* ------------------------------------------------------------------ */

const KE_PLAN: LevelPlan[] = [
  {
    level: 'pre_primary',
    classIds: ['ke_pp1', 'ke_pp2'],
    common: [
      s('language', 'Language Activities', 'LANG'), s('math_act', 'Mathematical Activities', 'MATH'),
      s('environmental', 'Environmental Activities', 'ENV'), s('creative', 'Creative Activities', 'CA'),
      s('religious_act', 'Religious Education Activities', 'RE', 2, { category: 'religion' }),
    ],
  },
  {
    level: 'primary',
    classIds: ['ke_g1', 'ke_g2', 'ke_g3', 'ke_g4', 'ke_g5', 'ke_g6'],
    common: [
      s('english', 'English', 'ENG'), s('kiswahili', 'Kiswahili', 'KIS'), s('math', 'Mathematics', 'MATH'),
      s('religious', 'Religious Education (CRE / IRE / HRE)', 'RE', 2, { category: 'religion' }),
      s('indigenous', 'Indigenous Language', 'IND'), s('environmental', 'Environmental Activities', 'ENV'),
      s('creative', 'Creative Activities', 'CA'), s('science_tech', 'Science & Technology', 'SCT'),
      s('agri_nutrition', 'Agriculture & Nutrition', 'AGN'), s('social', 'Social Studies', 'SST'),
      s('creative_arts', 'Creative Arts', 'CRA'),
    ],
    onlyFor: {
      indigenous: ['ke_g1', 'ke_g2', 'ke_g3'], environmental: ['ke_g1', 'ke_g2', 'ke_g3'], creative: ['ke_g1', 'ke_g2', 'ke_g3'],
      science_tech: ['ke_g4', 'ke_g5', 'ke_g6'], agri_nutrition: ['ke_g4', 'ke_g5', 'ke_g6'],
      social: ['ke_g4', 'ke_g5', 'ke_g6'], creative_arts: ['ke_g4', 'ke_g5', 'ke_g6'],
    },
  },
  {
    level: 'secondary',
    classIds: ['ke_g7', 'ke_g8', 'ke_g9'],
    common: [
      s('english', 'English', 'ENG'), s('kiswahili', 'Kiswahili', 'KIS'), s('math', 'Mathematics', 'MATH'),
      s('int_science', 'Integrated Science', 'ISC', 2, { practical: true }), s('pre_tech', 'Pre-Technical Studies', 'PTS', 2, { practical: true }),
      s('social', 'Social Studies', 'SST'), s('agri_nutrition', 'Agriculture & Nutrition', 'AGN', 2, { practical: true }),
      s('creative_sports', 'Creative Arts & Sports', 'CAS'),
      s('religious', 'Religious Education (CRE / IRE / HRE)', 'RE', 2, { category: 'religion' }),
    ],
  },
  {
    level: 'higher_secondary',
    classIds: ['ke_g10', 'ke_g11', 'ke_g12'],
    common: [
      s('english', 'English', 'ENG'), s('kiswahili', 'Kiswahili', 'KIS'), s('math', 'Mathematics', 'MATH'),
      s('csl', 'Community Service Learning', 'CSL'), s('pe', 'Physical Education', 'PE'),
    ],
    streams: {
      STEM: [
        s('biology', 'Biology', 'BIO', 2, { practical: true }), s('chemistry', 'Chemistry', 'CHE', 2, { practical: true }),
        s('physics', 'Physics', 'PHY', 2, { practical: true }), s('computer', 'Computer Science', 'CSC', 2, { practical: true }),
        s('agriculture', 'Agriculture', 'AGR', 2, { practical: true }),
      ],
      'Social Sciences': [
        s('history', 'History & Citizenship', 'HIS'), s('geography', 'Geography', 'GEO'),
        s('business', 'Business Studies', 'BST'), s('literature', 'Literature in English', 'LIT'),
        s('cre', 'Christian Religious Education', 'CRE', 2, { category: 'religion' }),
      ],
      'Arts & Sports Science': [
        s('music', 'Music & Dance', 'MUS', 2, { practical: true }), s('fine_art', 'Fine Arts', 'ART', 2, { practical: true }),
        s('theatre', 'Theatre & Film', 'THF', 2, { practical: true }), s('sports_science', 'Sports & Recreation', 'SPR', 2, { practical: true }),
      ],
    },
  },
];

const PLANS: Record<CountryProfileId, LevelPlan[]> = {
  CM_EN: CM_EN_PLAN,
  CM_FR: CM_FR_PLAN,
  NG: NG_PLAN,
  GH: GH_PLAN,
  KE: KE_PLAN,
};

/* ------------------------------------------------------------------ */
/* Builders                                                            */
/* ------------------------------------------------------------------ */

const LEVEL_LABEL: Record<EducationLevel, string> = {
  pre_primary: 'Nursery',
  primary: 'Primary',
  junior_secondary: 'Junior Secondary',
  secondary: 'Lower Secondary',
  higher_secondary: 'Upper Secondary',
};

export function curriculumIdFor(countryId: CountryProfileId, level: EducationLevel): string {
  return `curr_${countryId.toLowerCase()}_${level}`;
}

function subjectId(countryId: CountryProfileId, key: string): string {
  return `sub_${countryId.toLowerCase()}_${key}`;
}

function subjectCode(country: CountryProfile, seed: SubjectSeed): string {
  return seed.short;
}

export function getCountryCurriculumDefinitions(countryId?: CountryProfileId): CurriculumDefinition[] {
  const country = getCountryProfile(countryId);
  return PLANS[country.id].map((plan, idx) => {
    const classNames = plan.classIds.map((id) => country.classes.find((c) => c.id === id)?.name || id);
    const name = `${country.countryName} ${LEVEL_LABEL[plan.level]} Curriculum`;
    return {
      id: curriculumIdFor(country.id, plan.level),
      code: `${country.id}-${plan.level.toUpperCase()}`,
      name,
      nameEn: name,
      nameBn: name,
      stream: 'general',
      description: `${country.ministries.curriculum} — ${classNames[0]} to ${classNames[classNames.length - 1]}`,
      descriptionEn: `${country.ministries.curriculum} — ${classNames[0]} to ${classNames[classNames.length - 1]}`,
      status: 'active',
      isActive: true,
      isDefault: idx === 0,
      orderIndex: idx,
      classesCovered: classNames,
      applicableClasses: classNames,
      version: '2026',
    } as CurriculumDefinition;
  });
}

export function getCountryMasterSubjects(countryId?: CountryProfileId): MasterSubject[] {
  const country = getCountryProfile(countryId);
  const byId = new Map<string, MasterSubject>();
  let order = 1;
  for (const plan of PLANS[country.id]) {
    const all: SubjectSeed[] = [
      ...plan.common,
      ...(plan.optional || []),
      ...Object.values(plan.streams || {}).flat(),
    ];
    for (const seed of all) {
      const id = subjectId(country.id, seed.key);
      const existing = byId.get(id);
      if (existing) {
        if (!existing.applicableLevels?.includes(plan.level)) existing.applicableLevels = [...(existing.applicableLevels || []), plan.level];
        continue;
      }
      const markScale = plan.level === 'pre_primary' || plan.level === 'primary' ? 100 : country.gradingScales[0].markScale;
      byId.set(id, {
        id,
        code: subjectCode(country, seed),
        name: seed.name,
        nameEn: seed.name,
        nameBn: seed.name,
        shortName: seed.short,
        shortNameBn: seed.short,
        category: seed.category || 'compulsory',
        stream: 'general',
        hasPractical: Boolean(seed.practical),
        defaultFullMarks: markScale,
        defaultPassLogic: 'overall_simple',
        coefficient: seed.coef,
        isSystem: true,
        isActive: true,
        displayOrder: order++,
        applicableLevels: [plan.level],
      } as MasterSubject);
    }
  }
  return Array.from(byId.values());
}

/** All supported countries' subjects (used to keep a stable directory regardless of country) */
export function getAllCountryMasterSubjects(): MasterSubject[] {
  return COUNTRY_PROFILE_LIST.flatMap((c) => getCountryMasterSubjects(c.id));
}

export function getAllCountryCurriculumDefinitions(): CurriculumDefinition[] {
  return COUNTRY_PROFILE_LIST.flatMap((c) => getCountryCurriculumDefinitions(c.id));
}

/** Academic groups / streams for upper secondary in the given country */
export function getCountryAcademicGroups(countryId?: CountryProfileId): AcademicGroup[] {
  const country = getCountryProfile(countryId);
  const upper = PLANS[country.id].find((p) => p.level === 'higher_secondary');
  const streams = Object.keys(upper?.streams || {});
  return [
    { id: 'grp_general', name: 'General', nameBn: 'General', isDefault: true },
    ...streams.map((name) => ({
      id: `grp_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}`,
      name,
      nameBn: name,
      isDefault: true,
    })),
  ];
}

/**
 * Builds curriculum subject mappings (class × subject, with marks) for the given
 * country and the curricula that are active for the school.
 */
export function getCountryCurriculumMappings(
  countryId?: CountryProfileId,
  activeCurriculumIds?: string[]
): CurriculumSubjectMapping[] {
  const country = getCountryProfile(countryId);
  const out: CurriculumSubjectMapping[] = [];
  const scale = country.gradingScales[0];
  const split = country.assessmentSplit;

  for (const plan of PLANS[country.id]) {
    const curriculumId = curriculumIdFor(country.id, plan.level);
    if (activeCurriculumIds && !activeCurriculumIds.includes(curriculumId)) continue;
    const isCameroonSecondary = (country.id === 'CM_EN' || country.id === 'CM_FR') && (plan.level === 'secondary' || plan.level === 'higher_secondary');
    const fullMarks = isCameroonSecondary ? 20 : 100;
    const passMarks = isCameroonSecondary ? 10 : Math.round((scale.passMark / scale.markScale) * 100);

    const pushMapping = (seed: SubjectSeed, classId: string, groupName: string, type: SubjectCategoryType, order: number, optional = false) => {
      const allowed = plan.onlyFor?.[seed.key];
      if (allowed && !allowed.includes(classId)) return;
      const cls = country.classes.find((c) => c.id === classId);
      if (!cls) return;
      const continuous = isCameroonSecondary ? 0 : Math.round((fullMarks * split.continuous) / 100);
      const exam = fullMarks - continuous;
      const groupSlug = groupName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      out.push({
        id: `csm_${curriculumId}_${classId}_${groupSlug}_${seed.key}`,
        curriculumId,
        classId,
        className: cls.name,
        groupName,
        groupId: groupName === 'Common' ? undefined : `grp_${groupSlug.replace(/^_|_$/g, '')}`,
        subjectCode: seed.short,
        code: seed.short,
        name: seed.name,
        nameBn: seed.name,
        shortName: seed.short,
        shortNameBn: seed.short,
        fullMarks,
        passMarks,
        cqMarks: exam,
        mcqMarks: 0,
        practicalMarks: 0,
        continuousMarks: continuous,
        passLogic: 'overall_simple',
        cqMcqPassType: 'combined',
        coefficient: seed.coef,
        subjectType: type,
        category: type,
        isOptional: optional,
        isActive: true,
        displayOrder: order,
      } as CurriculumSubjectMapping);
    };

    for (const classId of plan.classIds) {
      let order = 1;
      plan.common.forEach((seed) => pushMapping(seed, classId, 'Common', seed.category || 'compulsory', order++));
      (plan.optional || []).forEach((seed) => pushMapping(seed, classId, 'Common', 'elective', order++, true));
      Object.entries(plan.streams || {}).forEach(([stream, seeds]) => {
        seeds.forEach((seed) => pushMapping(seed, classId, stream, 'group_compulsory', order++));
      });
    }
  }
  return out;
}

/** Curriculum ids that apply to a set of education levels in the active country */
export function getCurriculumIdsForLevels(levels: EducationLevel[], countryId?: CountryProfileId): string[] {
  const country = getCountryProfile(countryId);
  return PLANS[country.id].filter((p) => levels.includes(p.level)).map((p) => curriculumIdFor(country.id, p.level));
}

export function getActiveCountryCurriculumMappings(): CurriculumSubjectMapping[] {
  return getCountryCurriculumMappings(getActiveCountryProfile().id);
}
