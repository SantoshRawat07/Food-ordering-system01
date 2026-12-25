/** Nepali mobile number: exactly 10 digits, starting with 97 or 98. */
export const isValidPhone = (v: string) => /^9[78][0-9]{8}$/.test(v);
export const PHONE_ERROR = 'Enter a valid 10-digit mobile number starting with 97 or 98.';
