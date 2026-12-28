/**
 * Curriculum catalogue — all supported country systems.
 */
import { CurriculumDefinition, MasterSubject } from '../types';
import { getAllCountryCurriculumDefinitions, getAllCountryMasterSubjects } from './africaCurriculum';

export const CURRICULUM_CATALOG_VERSION = 3;

export const ALL_CURRICULUM_DEFINITIONS: CurriculumDefinition[] = getAllCountryCurriculumDefinitions();

export const COMPLETE_MASTER_SUBJECT_DIRECTORY: MasterSubject[] = getAllCountryMasterSubjects();

/** Subjects where each student takes exactly one variant (none in the supported systems) */
export const RELIGION_VARIANT_SUBJECT_CODES: readonly string[] = [];
