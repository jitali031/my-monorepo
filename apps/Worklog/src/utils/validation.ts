/**
 * Reusable utility functions for contact, email, and password validation.
 * Synchronized with the web application standards.
 */

// Email regex pattern (RFC 5322 compatible simplified)
export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

// 10-digit mobile number regex pattern
export const MOBILE_REGEX = /^[0-9]{10}$/;

// Indian mobile standard (starts with 6, 7, 8, or 9)
export const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

/**
 * Checks if a string is a valid email address.
 */
export function isValidEmail(email: string): boolean {
  if (!email || !email.trim()) return false;
  return EMAIL_REGEX.test(email.trim().toLowerCase());
}

/**
 * Checks if a string is a valid contact/mobile number.
 */
export function isValidMobile(mobile: string, dialCode: string = '+91'): boolean {
  if (!mobile || !mobile.trim()) return false;
  const cleanDigits = mobile.trim().replace(/\D/g, '');

  if (dialCode === '+91') {
    // If India (+91), must be exactly 10 digits and start with 6-9
    return cleanDigits.length === 10 && INDIAN_MOBILE_REGEX.test(cleanDigits);
  }

  // International numbers: 7 to 15 digits
  return cleanDigits.length >= 7 && cleanDigits.length <= 15;
}

/**
 * Checks password strength and validity (8 to 128 characters).
 */
export function isValidPassword(password: string): {
  isValid: boolean;
  message?: string;
  hasMinLength: boolean;
  hasUpperOrSpecial: boolean;
  hasNumber: boolean;
} {
  const hasMinLength = password.length >= 8 && password.length <= 128;
  const hasNumber = /[0-9]/.test(password);
  const hasUpperOrSpecial = /[A-Z]/.test(password) || /[^A-Za-z0-9]/.test(password);

  if (!password) {
    return {
      isValid: false,
      message: 'Password is required',
      hasMinLength: false,
      hasUpperOrSpecial: false,
      hasNumber: false,
    };
  }

  if (password.length < 8) {
    return {
      isValid: false,
      message: 'Password must be at least 8 characters',
      hasMinLength: false,
      hasUpperOrSpecial,
      hasNumber,
    };
  }

  if (password.length > 128) {
    return {
      isValid: false,
      message: 'Password cannot exceed 128 characters',
      hasMinLength: false,
      hasUpperOrSpecial,
      hasNumber,
    };
  }

  return {
    isValid: true,
    hasMinLength,
    hasUpperOrSpecial,
    hasNumber,
  };
}

