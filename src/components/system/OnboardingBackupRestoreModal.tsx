import React, { useState, useRef } from 'react';
import {
  Upload,
  ShieldCheck,
  Key,
  Eye,
  EyeOff,
  RefreshCw,
  AlertTriangle,
  FileArchive,
  CheckCircle2,
  X,
  User,
  Lock,
} from 'lucide-react';
import {
  previewBackupEnvelope,
  validateBackupArchive,
  backupHasSuperAdminCredentials,
  restoreInstitutionOnFreshInstall,
} from '../../services/backupService';
import { isDesktopApp } from '../../store/sqliteBridge';
import { BackupEnvelopeInspection, DryRunValidationResult } from '../../types/backup';
import { MIN_PASSWORD_LENGTH } from '../../security/passwordPolicy';
import { notifyBackupRestored, toast } from '../../utils/toast';

interface OnboardingBackupRestoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  isBn: boolean;
}

export const OnboardingBackupRestoreModal: React.FC<OnboardingBackupRestoreModalProps> = ({
  isOpen,
  onClose,
  isBn,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');
  const [fileContent, setFileContent] = useState('');
  const [inspection, setInspection] = useState<BackupEnvelopeInspection | null>(null);
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [validation, setValidation] = useState<DryRunValidationResult | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Optional/required admin login setup if migrating legacy archive or cross-engine SHA-512 -> browser
  const [overrideAdmin, setOverrideAdmin] = useState(false);
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  if (!isOpen) return null;

  const fmtNum = (n: number | string | undefined) =>
    isBn ? String(String(n ?? 0)) : String(n ?? 0);

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file) return;

    const text = await file.text();
    setFileName(file.name);
    setFileContent(text);
    setBackupPassphrase('');
    setValidation(null);
    setErrorMsg('');
    setOverrideAdmin(false);

    const env = previewBackupEnvelope(text);
    setInspection(env);

    if (env.isValidEnvelope && !env.requiresPassword) {
      setIsValidating(true);
      try {
        const val = await validateBackupArchive(text, '', { skipLiveConflictCheck: true });
        setValidation(val);
        if (val.isValid) {
          const credInfo = backupHasSuperAdminCredentials(val);
          setAdminUsername(credInfo.adminUsername || 'admin');
        } else {
          setErrorMsg(val.errors?.[0] || 'Backup File Verification failed.');
        }
      } finally {
        setIsValidating(false);
      }
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileContent) return;
    if (inspection?.requiresPassword && !backupPassphrase.trim()) {
      setErrorMsg(
        'Please enter the backup passphrase.'
      );
      return;
    }

    setIsValidating(true);
    setErrorMsg('');
    try {
      const val = await validateBackupArchive(fileContent, backupPassphrase.trim(), {
        skipLiveConflictCheck: true,
      });
      if (val.isValid) {
        setValidation(val);
        const credInfo = backupHasSuperAdminCredentials(val);
        setAdminUsername(credInfo.adminUsername || 'admin');
      } else {
        setValidation(null);
        setErrorMsg(
          isBn
            ? 'Enter the backup password or choose a backup file.'
            : val.errors?.[0] || 'Decryption failed.'
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Decryption failed.');
    } finally {
      setIsValidating(false);
    }
  };

  const credCheck = backupHasSuperAdminCredentials(validation);
  const archivedAdminHash =
    validation?.parsedPayload?.authData?.users?.find((u) => u.role === 'super_admin')?.passHash ||
    validation?.parsedPayload?.authData?.adminPassHash ||
    '';
  const requiresNewAdminCreds =
    !credCheck.hasAdminHash || (!isDesktopApp() && !archivedAdminHash.startsWith('pbkdf2:'));

  const handleExecuteOnboardingRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validation?.isValid) return;

    const shouldSetNewCreds = requiresNewAdminCreds || overrideAdmin;
    if (shouldSetNewCreds) {
      if (!adminUsername.trim() || adminPassword.trim().length < MIN_PASSWORD_LENGTH) {
        setErrorMsg(
          `Enter an admin username and a login password of at least ${MIN_PASSWORD_LENGTH} characters.`
        );
        return;
      }
    }

    setIsRestoring(true);
    setErrorMsg('');
    try {
      const res = await restoreInstitutionOnFreshInstall(
        validation,
        shouldSetNewCreds
          ? { username: adminUsername.trim(), password: adminPassword.trim() }
          : undefined
      );

      if (res.success) {
        notifyBackupRestored();
        toast.success(
          'Institution database restored successfully!'
        );
        onClose();
      } else {
        setErrorMsg(res.error || ('Restore failed.'));
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Restore failed.');
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="ewc-modal max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <FileArchive className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {'Restore Existing Institution from Backup'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {'Disaster recovery onto a fresh installation (.bdlk / .bak)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* File Selector */}
        <div>
          <input
            type="file"
            ref={fileInputRef}
            accept=".bdlk,.bak,.json"
            onChange={handleSelectFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-3 px-4 rounded-xl border-2 border-dashed border-indigo-300 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/20 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>
              {fileName
                ? `${fileName} (${'Change'})`
                : 'Choose Backup File (.bdlk / .bak / .json)'}
            </span>
          </button>
        </div>

        {inspection && !inspection.isValidEnvelope && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{inspection.error}</span>
          </div>
        )}

        {/* Envelope Header Preview & Passphrase Unlock */}
        {inspection?.isValidEnvelope && !validation?.isValid && (
          <form onSubmit={handleUnlock} className="space-y-3">
            {inspection.manifest && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-400 block">{'Institution'}</span>
                  <strong className="text-slate-800 dark:text-slate-100">
                    {inspection.manifest.institutionName}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block">{'Total Records'}</span>
                  <strong className="text-slate-800 dark:text-slate-100">
                    {fmtNum(inspection.manifest.totalRecords)}
                  </strong>
                </div>
              </div>
            )}

            {inspection.requiresPassword && (
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-indigo-600" />
                  <span>{'Backup Encryption Passphrase *'}</span>
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showPassphrase ? 'text' : 'password'}
                      required
                      value={backupPassphrase}
                      onChange={(e) => setBackupPassphrase(e.target.value)}
                      placeholder={'Enter passphrase...'}
                      className="w-full text-xs px-3 py-2.5 pr-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassphrase(!showPassphrase)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                    >
                      {showPassphrase ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={isValidating}
                    className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                  >
                    {isValidating ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    )}
                    <span>{'Verify'}</span>
                  </button>
                </div>
              </div>
            )}
          </form>
        )}

        {/* Verified Archive + Final Restore Step */}
        {validation?.isValid && (
          <form onSubmit={handleExecuteOnboardingRestore} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-1.5 text-xs">
              <div className="font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>
                  {'Archive Decrypted & Checksum Verified'}
                </span>
              </div>
              <p className="text-[11px] text-slate-700 dark:text-slate-300">
                <strong>{validation.manifest?.institutionName}</strong> •{' '}
                {fmtNum(validation.manifest?.totalRecords || 0)} {'records'}
              </p>
            </div>

            {!requiresNewAdminCreds && (
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={overrideAdmin}
                  onChange={(e) => setOverrideAdmin(e.target.checked)}
                  className="rounded text-indigo-600 cursor-pointer"
                />
                <span>
                  {`Set a new admin password instead of keeping archived login (${credCheck.adminUsername})`}
                </span>
              </label>
            )}

            {(requiresNewAdminCreds || overrideAdmin) && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  {'Configure Super Admin Login for This Device'}
                </p>
                <div className="space-y-2">
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={adminUsername}
                      onChange={(e) => setAdminUsername(e.target.value)}
                      placeholder={'Admin username'}
                      className="ewc-input ewc-input-sm w-full pl-8 font-mono"
                    />
                  </div>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showAdminPassword ? 'text' : 'password'}
                      required
                      minLength={MIN_PASSWORD_LENGTH}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder={
                        `New login password (min ${MIN_PASSWORD_LENGTH} chars)`
                      }
                      className="w-full text-xs pl-8 pr-9 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPassword(!showAdminPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                    >
                      {showAdminPassword ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isRestoring}
              className="ewc-btn ewc-btn-primary ewc-btn-sm w-full cursor-pointer"
            >
              {isRestoring ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{'Restoring Institution...'}</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {'Restore Complete Institution & Sign In'}
                  </span>
                </>
              )}
            </button>
          </form>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
};
