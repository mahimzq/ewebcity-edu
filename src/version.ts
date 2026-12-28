/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import packageJson from '../package.json';

/**
 * Canonical Single Source of Truth for Application Versioning & Identity.
 * Follows Semantic Versioning (SemVer 2.0.0).
 */
export const APP_VERSION = packageJson.version; // Canonical SemVer SSoT (e.g. "1.1.1")
export const APP_CANONICAL_NAME = 'eWebCity Edu';
export const APP_CANONICAL_NAME_EN = 'eWebCity Edu';
export const APP_TECHNICAL_NAME = 'ewebcity-edu';
export const APP_ID = 'com.ewebcity.edu';
export const APP_AUTHOR = 'Mahim / eWebCity';
export const APP_WEBSITE = 'https://github.com/mahimzq/ewebcity-edu';
export const APP_CONTACT_PHONE = '+447716765922';
export const APP_CONTACT_EMAIL = 'mahimzq@gmail.com';

/**
 * Canonical Schema Versioning for Migration & Compatibility Gates
 */
export const CURRENT_SCHEMA_VERSION = 6;
export const MIN_COMPATIBLE_SCHEMA_VERSION = 4;
export const MIN_SUPPORTED_APP_VERSION = '1.0.0';

/**
 * Migration-safe Canonical App-Owned File & Directory Paths (Windows/Electron)
 */
export const CANONICAL_APP_DATA_DIR = 'eWebCity Edu';
export const CANONICAL_UNINSTALL_REG_KEY = 'Software\\eWebCity Edu';
