import crypto from 'crypto';

/**
 * Generate a 6-digit numeric OTP
 * @returns {string} 6-digit string
 */
export const generateOtp = () => {
  return crypto.randomInt(100000, 999999).toString();
};

/**
 * Calculate OTP expiration timestamp based on minutes
 * @param {number} minutes
 * @returns {Date}
 */
export const getOtpExpiryDate = (minutes = 10) => {
  const expiry = new Date();
  expiry.setMinutes(expiry.getMinutes() + minutes);
  return expiry;
};
