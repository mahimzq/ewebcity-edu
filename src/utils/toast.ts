import toast from 'react-hot-toast';

const enhancedToast = Object.assign(toast, {
  info: (message: any, opts?: any) => toast(message, { icon: 'ℹ️', ...opts })
});

export { enhancedToast as toast };

/**
 * Standard Toast Notification System for Bidyalok
 * Provides uniform feedback for critical actions across all modules.
 */

export const notifySuccess = (message: string, duration = 3000) => {
  return toast.success(message, { duration });
};

export const notifyError = (message: string, duration = 4000) => {
  return toast.error(message, { duration });
};

export const notifyInfo = (message: string, duration = 3000) => {
  return toast(message, {
    icon: 'ℹ️',

    duration,
  });
};

/**
 * Module-specific notification helpers
 */

// HR / Teachers
export const notifyTeacherAdded = (name?: string) => {
  const msg = name 
    ? `Teacher/staff "${name}" added successfully` 
    : 'Teacher/staff added successfully';
  return toast.success(msg);
};

export const notifyTeacherUpdated = (name?: string) => {
  const msg = name 
    ? `Details of "${name}" updated successfully` 
    : 'Teacher/staff details updated successfully';
  return toast.success(msg);
};

export const notifyTeacherDeleted = (name?: string) => {
  const msg = name 
    ? `"${name}"-'s Information deleted completed successfully` 
    : 'Teacher/Staffs Information deleted completed successfully';
  return toast.success(msg);
};

// ID Cards
export const notifyIdCardGenerated = (details?: string | number) => {
  let msg = 'ID card successfully create Done (ID Card Generated)';
  if (typeof details === 'number') {
    msg = `${details}  ID card successfully create Done (ID Cards Generated)`;
  } else if (typeof details === 'string' && details) {
    msg = `${details} - ID Card Generator Done`;
  }
  return toast.success(msg);
};

// Data & System Sync
export const notifyDataSynced = (details?: string) => {
  const msg = details 
    ? `data successfully  to Done: ${details} (Data Synced)` 
    : 'dataBase successfully  to and Preserved Done (Data Synced)';
  return toast.success(msg);
};

export const notifyBackupSaved = () => {
  return toast.success('dataBase Backup successfully Preserved Done (Backup Created)');
};

export const notifyBackupRestored = () => {
  return toast.success('dataBase Backup successfully Restore and  to Done (Data Restored)');
};

// Student Actions
export const notifyStudentAdded = (name?: string) => {
  const msg = name 
    ? `Student "${name}" admitted and registered successfully` 
    : 'Student admitted successfully';
  return toast.success(msg);
};

export const notifyStudentUpdated = (name?: string) => {
  const msg = name 
    ? `Student "${name}"-'s Information Update Done` 
    : 'Students Information preserved completed successfully';
  return toast.success(msg);
};
