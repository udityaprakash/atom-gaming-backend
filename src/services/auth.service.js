import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, ensureSchema } from '../config/db.js';
import { config } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { generateOtp, getOtpExpiryDate } from '../utils/otp.js';
import { sendOtpEmail, sendAccountDeletionEmail } from './mail.service.js';
import { upsertDeviceInfo, removeDeviceInfo } from './device.service.js';
import { createDefaultAccessInfo } from './access.service.js';

const SALT_ROUNDS = 12;

export const OTP_PURPOSE = {
  EMAIL_VERIFICATION: 'email_verification',
  PASSWORD_RESET: 'password_reset',
};

/**
 * Convert a Date/timestamp to IST ISO-8601 string (+05:30)
 */
const toIstIsoString = (dateInput) => {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istDate = new Date(d.getTime() + istOffsetMs);
  return istDate.toISOString().replace('Z', '+05:30');
};

/**
 * Format user database row into sanitized client-safe object
 */
const formatUser = (userRow) => {
  return {
    id: userRow.id,
    ownerName: userRow.owner_name,
    shopName: userRow.shop_name,
    email: userRow.email,
    phoneNumber: userRow.phone_number,
    address: {
      verbalAddress: userRow.verbal_address,
      latitude: parseFloat(userRow.latitude),
      longitude: parseFloat(userRow.longitude),
    },
    verified: Boolean(userRow.verified),
    isActive: userRow.is_active,
    validity: toIstIsoString(userRow.validity),
    createdAt: userRow.created_at,
    updatedAt: userRow.updated_at,
  };
};

/**
 * Generate a signed JWT token
 */
export const generateToken = (user) => {
  const payload = {
    id: user.id,
    email: user.email,
    shopName: user.shop_name || user.shopName,
    ownerName: user.owner_name || user.ownerName,
  };

  const signOptions = {};
  const expVal = (config.jwt.expiresIn || '').toString().trim().toLowerCase();
  const isNeverExpiring =
    !expVal || expVal === 'never' || expVal === 'false' || expVal === 'none' || expVal === '0';

  // Only attach expiresIn option if an expiration duration is provided
  if (!isNeverExpiring) {
    signOptions.expiresIn = config.jwt.expiresIn;
  }

  const token = jwt.sign(payload, config.jwt.secret, signOptions);

  return {
    token,
    expiresIn: isNeverExpiring ? 'never' : config.jwt.expiresIn,
    tokenType: 'Bearer',
  };
};

/**
 * Generate, store, and email an OTP for the specified purpose
 */
const issueOtp = async (email, purpose) => {
  const otp = generateOtp();
  const otpHashed = await bcrypt.hash(otp, 10);
  const expiryMinutes = config.otp.expiryMinutes;
  const expiresAt = getOtpExpiryDate(expiryMinutes);

  // Invalidate any existing unused OTPs for this email & purpose
  await query(
    'UPDATE otp_verifications SET used = TRUE WHERE email = $1 AND purpose = $2 AND used = FALSE',
    [email, purpose]
  );

  // Store new OTP hash
  await query(
    'INSERT INTO otp_verifications (email, otp_hash, purpose, expires_at) VALUES ($1, $2, $3, $4)',
    [email, otpHashed, purpose, expiresAt]
  );

  // Dispatch via email
  await sendOtpEmail(email, otp, expiryMinutes, purpose);

  return {
    expiresInMinutes: expiryMinutes,
    expiresInSeconds: expiryMinutes * 60,
    expiresAt: expiresAt.toISOString(),
  };
};

/**
 * Verify the latest active, unexpired OTP for a given email & purpose
 */
const verifyOtpRecord = async (email, otp, purpose) => {
  const otpRes = await query(
    `SELECT * FROM otp_verifications
     WHERE email = $1 AND purpose = $2 AND used = FALSE AND expires_at > NOW()
     ORDER BY created_at DESC
     LIMIT 1`,
    [email, purpose]
  );

  if (otpRes.rows.length === 0) {
    throw ApiError.badRequest('Invalid or expired OTP. Please request a new one.');
  }

  const otpRecord = otpRes.rows[0];
  const isOtpValid = await bcrypt.compare(otp, otpRecord.otp_hash);

  if (!isOtpValid) {
    throw ApiError.badRequest('Invalid or expired OTP.');
  }

  return otpRecord;
};

/**
 * Register a new merchant and send email verification OTP (JWT issued after OTP verification)
 */
export const signupMerchant = async (signupData) => {
  await ensureSchema();
  const { ownerName, shopName, email, phoneNumber, address, password, device_id } = signupData;

  const existingUserRes = await query('SELECT id, verified FROM users WHERE email = $1', [email]);
  if (existingUserRes.rows.length > 0) {
    const existing = existingUserRes.rows[0];
    if (!existing.verified) {
      throw ApiError.conflict(
        'An account with this email is already registered and pending email verification. Please verify your email with the OTP or request a new OTP.'
      );
    }
    throw ApiError.conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const insertSql = `
    INSERT INTO users (
      owner_name,
      shop_name,
      email,
      phone_number,
      verbal_address,
      latitude,
      longitude,
      password_hash,
      verified
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE)
    RETURNING id, owner_name, shop_name, email, phone_number, verbal_address, latitude, longitude, verified, is_active, validity, created_at, updated_at
  `;

  const values = [
    ownerName,
    shopName,
    email,
    phoneNumber,
    address.verbalAddress,
    address.latitude,
    address.longitude,
    passwordHash,
  ];

  const result = await query(insertSql, values);
  const newUser = result.rows[0];

  await upsertDeviceInfo(newUser.id, device_id);
  await createDefaultAccessInfo(newUser.id);
  const otpTimer = await issueOtp(email, OTP_PURPOSE.EMAIL_VERIFICATION);

  return {
    user: formatUser(newUser),
    otpTimer,
  };
};

/**
 * Verify signup OTP, mark user as verified, and issue signed JWT Bearer token
 */
export const verifySignupOtp = async ({ email, otp }) => {
  await ensureSchema();

  const userRes = await query('SELECT * FROM users WHERE email = $1', [email]);
  if (userRes.rows.length === 0) {
    throw ApiError.notFound('No account found associated with this email address');
  }

  const user = userRes.rows[0];
  if (user.verified) {
    throw ApiError.badRequest('Email is already verified. Please login.');
  }

  const otpRecord = await verifyOtpRecord(email, otp, OTP_PURPOSE.EMAIL_VERIFICATION);

  // Mark OTP as used
  await query('UPDATE otp_verifications SET used = TRUE WHERE id = $1', [otpRecord.id]);

  // Mark user verified = true
  const updatedRes = await query(
    `UPDATE users SET verified = TRUE, updated_at = NOW()
     WHERE id = $1
     RETURNING id, owner_name, shop_name, email, phone_number, verbal_address, latitude, longitude, verified, is_active, validity, created_at, updated_at`,
    [user.id]
  );

  const updatedUser = updatedRes.rows[0];
  const authSession = generateToken(updatedUser);

  return {
    user: formatUser(updatedUser),
    auth: authSession,
  };
};

/**
 * Resend email verification OTP for unverified accounts
 */
export const resendVerificationOtp = async (email) => {
  await ensureSchema();

  const userRes = await query('SELECT id, email, verified FROM users WHERE email = $1', [email]);
  if (userRes.rows.length === 0) {
    throw ApiError.notFound('No account found associated with this email address');
  }

  if (userRes.rows[0].verified) {
    throw ApiError.badRequest('Email is already verified. Please login.');
  }

  const otpTimer = await issueOtp(email, OTP_PURPOSE.EMAIL_VERIFICATION);

  return {
    email,
    ...otpTimer,
  };
};

/**
 * Authenticate merchant with email & password.
 * Issues auth token only if verified = true; otherwise returns user data without auth data.
 */
export const loginMerchant = async (loginData) => {
  await ensureSchema();
  const { email, password, device_id } = loginData;

  const result = await query('SELECT * FROM users WHERE email = $1', [email]);

  if (result.rows.length === 0) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const user = result.rows[0];

  if (!user.is_active) {
    throw ApiError.forbidden('This account has been deactivated. Please contact support.');
  }

  const isPasswordValid = await bcrypt.compare(password, user.password_hash);
  if (!isPasswordValid) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const formattedUser = formatUser(user);
  const deviceInfo = await upsertDeviceInfo(user.id, device_id);

  if (!user.verified) {
    const otpTimer = await issueOtp(user.email, OTP_PURPOSE.EMAIL_VERIFICATION);
    return {
      user: formattedUser,
      otpTimer,
    };
  }

  const authSession = generateToken(user);

  return {
    user: formattedUser,
    auth: authSession,
  };
};

/**
 * Mark user as unverified (verified = false), generate & dispatch OTP for password reset, and return expiration timer
 */
export const requestPasswordOtp = async (email) => {
  await ensureSchema();
  const userCheck = await query('SELECT id, email FROM users WHERE email = $1', [email]);

  if (userCheck.rows.length === 0) {
    throw ApiError.notFound('No account found associated with this email address');
  }

  // Mark verified as false until password reset OTP verification succeeds
  await query('UPDATE users SET verified = FALSE, updated_at = NOW() WHERE email = $1', [email]);

  const otpTimer = await issueOtp(email, OTP_PURPOSE.PASSWORD_RESET);

  return {
    email,
    verified: false,
    ...otpTimer,
  };
};

/**
 * Verify OTP, update password, mark user verified = true, and prompt user to login again
 */
export const resetPasswordWithOtp = async ({ email, otp, newPassword }) => {
  await ensureSchema();
  const userCheck = await query('SELECT id, email FROM users WHERE email = $1', [email]);

  if (userCheck.rows.length === 0) {
    throw ApiError.notFound('No account found associated with this email address');
  }

  const otpRecord = await verifyOtpRecord(email, otp, OTP_PURPOSE.PASSWORD_RESET);

  const newPasswordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

  // Update password and restore verified = true
  await query(
    'UPDATE users SET password_hash = $1, verified = TRUE, updated_at = NOW() WHERE email = $2',
    [newPasswordHash, email]
  );

  // Mark OTP as used
  await query('UPDATE otp_verifications SET used = TRUE WHERE id = $1', [otpRecord.id]);

  return { email };
};

/**
 * Retrieve user profile by ID
 */
export const getUserById = async (userId) => {
  await ensureSchema();
  const res = await query('SELECT * FROM users WHERE id = $1', [userId]);

  if (res.rows.length === 0) {
    throw ApiError.notFound('User not found');
  }

  return formatUser(res.rows[0]);
};

/**
 * Logout a user from a specific device by removing device_id from device_info
 */
export const logoutDevice = async (userId, deviceId) => {
  await ensureSchema();
  return removeDeviceInfo(userId, deviceId);
};

/**
 * Request account deletion: mark is_active = false in users table and email confirmation
 */
export const requestAccountDeletion = async (userId) => {
  await ensureSchema();

  const userRes = await query(
    'SELECT id, owner_name, email, is_active FROM users WHERE id = $1',
    [userId]
  );

  if (userRes.rows.length === 0) {
    throw ApiError.notFound('User not found');
  }

  const user = userRes.rows[0];
  if (!user.is_active) {
    throw ApiError.badRequest('Account is already deactivated.');
  }

  await query(
    'UPDATE users SET is_active = FALSE, updated_at = NOW() WHERE id = $1',
    [user.id]
  );

  await sendAccountDeletionEmail(user.email, user.owner_name);

  return {
    email: user.email,
    isActive: false,
  };
};
