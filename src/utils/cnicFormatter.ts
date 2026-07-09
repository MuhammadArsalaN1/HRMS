/**
 * CNIC Formatting and Validation Utilities
 * Format: 12345-1234567-1
 * - First 5 digits
 * - 7 middle digits
 * - 1 check digit
 */

/**
 * Format CNIC by removing non-digits and adding dashes
 * @param value - Raw CNIC input
 * @returns Formatted CNIC (e.g., 12345-1234567-1)
 */
export const formatCNIC = (value: string): string => {
  // Remove all non-digits
  const digits = value.replace(/\D/g, '');

  // Return formatted CNIC
  if (digits.length <= 5) {
    return digits;
  } else if (digits.length <= 12) {
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  } else {
    return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12, 13)}`;
  }
};

/**
 * Validate CNIC format and length
 * @param cnic - CNIC to validate
 * @returns true if valid, false otherwise
 */
export const isValidCNIC = (cnic: string): boolean => {
  // Remove dashes
  const digits = cnic.replace(/\D/g, '');

  // Must be exactly 13 digits
  if (digits.length !== 13) {
    return false;
  }

  // All characters must be digits
  if (!/^\d{13}$/.test(digits)) {
    return false;
  }

  return true;
};

/**
 * Get CNIC error message
 * @param cnic - CNIC to check
 * @returns Error message or empty string if valid
 */
export const getCNICError = (cnic: string): string => {
  if (!cnic) {
    return 'CNIC is required';
  }

  const digits = cnic.replace(/\D/g, '');

  if (digits.length < 13) {
    return `CNIC must be 13 digits (${digits.length}/13)`;
  }

  if (digits.length > 13) {
    return 'CNIC cannot exceed 13 digits';
  }

  if (!/^\d{13}$/.test(digits)) {
    return 'CNIC must contain only digits';
  }

  return '';
};

/**
 * Strip formatting from CNIC
 * @param cnic - Formatted CNIC
 * @returns Unformatted CNIC (digits only)
 */
export const stripCNICFormatting = (cnic: string): string => {
  return cnic.replace(/\D/g, '');
};
