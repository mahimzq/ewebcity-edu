import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { decryptBackupPayload, encryptBackupPayload, inspectBackupEnvelope } from '../src/security/backupCrypto';
import type { BackupManifest, BackupPayload } from '../src/types/backup';
import { encryptBackupData, decryptBackupData } from '../src/utils/security';

const payload = { students: [], institution: { name: 'Synthetic Test School' } } as unknown as BackupPayload;
const manifest: Omit<BackupManifest, 'checksumSha256' | 'encryptionMetadata' | 'verification'> = {
  manifestVersion: 1, appVersion: '2.1.0', schemaVersion: 6,
  createdAtUTC: '2026-12-28T00:00:00Z', institutionIdentifier: 'synthetic',
  institutionName: 'Synthetic Test School', tableCounts: { students: 0 }, totalRecords: 0,
  snapshotMarker: { snapshotId: 'synthetic', timestampUTC: '2026-12-28T00:00:00Z', isConsistent: true },
  featureFlags: { hasFinance: false, hasFollowup: false, hasTestimonials: false, hasAuthUsers: false },
};

// Synthetic legacy fixture for interoperability only; no historic application key is used.
function legacyArchive(key: string): string {
  const text = encodeURIComponent(JSON.stringify(payload));
  return btoa(Array.from(text, (char, i) => String.fromCharCode(char.charCodeAt(0) ^ key.charCodeAt(i % key.length))).join(''));
}

describe('backup import requires caller-supplied credentials', () => {
  it('refuses new exports through the obsolete synchronous backup API', () => {
    expect(() => encryptBackupData(JSON.stringify(payload))).toThrow(/LEGACY_BACKUP_EXPORT_DISABLED/);
  });

  it('supports explicitly keyed imports through the legacy synchronous adapter', () => {
    const key = randomUUID();
    expect(JSON.parse(decryptBackupData(legacyArchive(key), key))).toEqual(payload);
  });

  it('round-trips an authenticated backup with a generated test passphrase', async () => {
    const passphrase = randomUUID();
    const backup = await encryptBackupPayload(payload, manifest, passphrase);
    expect((await decryptBackupPayload(backup.serialized, passphrase)).payload).toEqual(payload);
  });

  it('rejects an empty export passphrase', async () => {
    await expect(encryptBackupPayload(payload, manifest, '')).rejects.toThrow(/BACKUP_PASSPHRASE_REQUIRED/);
  });

  it('never substitutes an embedded passphrase when the deprecated fallback flag is set', async () => {
    const backup = await encryptBackupPayload(payload, manifest, randomUUID());
    await expect(decryptBackupPayload(backup.serialized, undefined, { allowLegacyFallback: true }))
      .rejects.toThrow(/BACKUP_PASSPHRASE_REQUIRED/);
  });

  it('rejects the wrong passphrase for an authenticated archive', async () => {
    const backup = await encryptBackupPayload(payload, manifest, randomUUID());
    await expect(decryptBackupPayload(backup.serialized, randomUUID())).rejects.toThrow();
  });

  it('imports a synthetic legacy archive only with its supplied key', async () => {
    const key = randomUUID();
    const result = await decryptBackupPayload(legacyArchive(key), key);
    expect(result.payload).toEqual(payload);
    expect(result.isLegacy).toBe(true);
  });

  it('requires a key before trying a legacy encrypted import', async () => {
    await expect(decryptBackupPayload(legacyArchive(randomUUID())))
      .rejects.toThrow(/BACKUP_PASSPHRASE_REQUIRED/);
  });

  it('asks for the legacy key during envelope inspection without decrypting the contents', () => {
    const inspection = inspectBackupEnvelope(legacyArchive(randomUUID()));
    expect(inspection.format).toBe('legacy_xor');
    expect(inspection.requiresPassword).toBe(true);
  });

  it('preserves import of plaintext legacy JSON records', async () => {
    const result = await decryptBackupPayload(JSON.stringify(payload));
    expect(result.payload).toEqual(payload);
    expect(result.isLegacy).toBe(true);
  });
});
