/**
 * Utility functions for WhatsApp messaging integration
 */

import { toInternationalPhone } from '../constants/countryProfiles';

/**
 * Formats a mobile number into a WhatsApp URL. Local numbers get the dialling
 * code of the active country (e.g. 677 12 34 56 → +237677123456). Numbers that
 * already start with + or the country code are kept.
 */
export function getWhatsAppUrl(mobileNumber?: string, defaultMessage?: string): string | null {
  if (!mobileNumber) return null;
  const intl = toInternationalPhone(mobileNumber);
  const clean = intl.replace(/\D/g, '');
  if (clean.length < 9) return null;

  const base = `https://wa.me/${clean}`;
  if (defaultMessage) {
    return `${base}?text=${encodeURIComponent(defaultMessage)}`;
  }
  return base;
}
