/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { RollbackSnapshot, RollbackExecutionResult } from '../types/update';
import { useAppStore } from '../store/useAppStore';
import { CURRENT_SCHEMA_VERSION, APP_VERSION } from '../version';
import { computeFileSha256 } from './updateManifestService';

// In-memory / storage key for rollback snapshots
const ROLLBACK_STORAGE_KEY = 'ewebcity-edu_rollback_snapshot_v1';

/**
 * Creates a complete, verified snapshot before an update or migration starts.
 */
export async function createPreUpdateRollbackSnapshot(
  targetVersion: string
): Promise<RollbackSnapshot> {
  const store = useAppStore.getState();
  const backupJson = store.exportBackupJSON();

  const encoder = new TextEncoder();
  const sha256 = await computeFileSha256(encoder.encode(backupJson).buffer as ArrayBuffer);

  const snapshot: RollbackSnapshot = {
    snapshotId: `rb_${APP_VERSION}_to_${targetVersion}_${Date.now()}`,
    sourceVersion: APP_VERSION,
    targetVersion,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    totalRecords: (store.students?.length || 0) + (store.staff?.length || 0) + (store.examResults?.length || 0),
    backupDataJson: backupJson,
    sha256
  };

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ROLLBACK_STORAGE_KEY, JSON.stringify(snapshot));
    }
  } catch (err) {
    console.warn('Could not cache rollback snapshot in localStorage:', err);
  }

  return snapshot;
}

/**
 * Retrieves the stored rollback snapshot if available.
 */
export function getLatestRollbackSnapshot(): RollbackSnapshot | null {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(ROLLBACK_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    }
  } catch {
    // Ignore parse error
  }
  return null;
}

/**
 * Executes an atomic database rollback to the verified pre-update snapshot.
 */
export async function executeDatabaseRollback(
  snapshot?: RollbackSnapshot | null
): Promise<RollbackExecutionResult> {
  const targetSnapshot = snapshot || getLatestRollbackSnapshot();

  if (!targetSnapshot || !targetSnapshot.backupDataJson) {
    return {
      success: false,
      restoredVersion: APP_VERSION,
      restoredRecords: 0,
      message: 'No rollback snapshot available to restore.',

      messageBn: 'RollBanners For Any Previous snapshot and which.'

    };
  }

  try {
    // Verify SHA-256 integrity of the snapshot payload
    const encoder = new TextEncoder();
    const currentSha = await computeFileSha256(encoder.encode(targetSnapshot.backupDataJson).buffer as ArrayBuffer);
    if (currentSha !== targetSnapshot.sha256) {
      return {
        success: false,
        restoredVersion: targetSnapshot.sourceVersion,
        restoredRecords: 0,
        message: 'Rollback snapshot integrity check failed. SHA-256 mismatch.',

        messageBn: 'RollBanner to snapshot Verification Failed . data Done From can.'

      };
    }

    // Restore data via store
    const store = useAppStore.getState();
    const restored = store.importBackupJSON(targetSnapshot.backupDataJson);

    if (!restored) {
      return {
        success: false,
        restoredVersion: targetSnapshot.sourceVersion,
        restoredRecords: 0,
        message: 'Store failed to restore backup data.',

        messageBn: 'dataBase Restore  Complete Done which.'

      };
    }

    return {
      success: true,
      restoredVersion: targetSnapshot.sourceVersion,
      restoredRecords: targetSnapshot.totalRecords,
      message: `Database rolled back safely to version ${targetSnapshot.sourceVersion}.`,
      messageBn: `dataBase successfully Previous  ${targetSnapshot.sourceVersion}- RollBanner to Done  (${targetSnapshot.totalRecords}  Record ).`
    };
  } catch (err: any) {
    return {
      success: false,
      restoredVersion: targetSnapshot.sourceVersion,
      restoredRecords: 0,
      message: err?.message || 'Unexpected error during database rollback.',

      messageBn: 'RollBanner to Period which Error  .'

    };
  }
}

/**
 * Generates an actionable App Binary Rollback Guide if executable fails to run after an update.
 */
export function generateBinaryRollbackPlan(
  previousVersion: string = APP_VERSION,
  installerFileName?: string
): {
  steps: string[];
  stepsBn: string[];
  safetyNotes: string[];
  safetyNotesBn: string[];
} {
  return {
    steps: [
      '1. Exit and terminate any running eWebCity Edu application process.',
      `2. Download or locate the verified previous installer: ${installerFileName || `eWebCity Edu-Setup-${previousVersion}.exe`}.`,
      '3. Run the installer in "Upgrade / Keep Data" mode.',

      '4. Do NOT select "Clean Install / Wipe Data" so that existing student database is preserved.',

      `5. Launch eWebCity Edu and verify that version displays v${previousVersion}.`
    ],
    stepsBn: [
      '1. Close eWebCity Edu if it is running.',
      `2. Before after Stables Offices : ${installerFileName || `eWebCity Edu-Setup-${previousVersion}.exe`}.`,
      '3. During setup choose the option to keep all existing data (Keep Data).',
      '4. Any Status in "Fresh Install / Wipe Data" Select Base No, which Students dataBase  remains.',

      `5. eWebCity Edu and And  v${previousVersion} successfully active   No Confirm.`
    ],
    safetyNotes: [
      'Your IndexedDB & institutional database will remain intact in %APPDATA%\\eWebCity Edu.',

      'Never run third-party cleaner tools or delete the AppData directory manually.'
    ],
    safetyNotesBn: [
      'Your school database is kept in %APPDATA%\\eWebCity Edu.',
      'The school data is never deleted during this process.'

    ]
  };
}
