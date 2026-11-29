import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { config } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { generateOtp, getOtpExpiryDate } from '../utils/otp.js';
import { sendPasswordResetEmail } from './mail.service.js';

const SALT_ROUNDS = 12;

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
    isActive: userRow.is_active,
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
 * Register a new merchant
 */
export const signupMerchant = async (signupData) => {
  const { ownerName, shopName, email, phoneNumber, address, password } = signupData;

  // Check if user already exists
  const existingUserRes = await query('SELECT id FROM users WHERE email = $1', [email]);
  if (existingUserRes.rows.length > 0) {
    throw ApiError.conflict('An account with this email already exists');
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // Insert into Neon DB
  const insertSql = `
    INSERT INTO users (
      owner_name,
      shop_name,
      email,
      phone_number,
      verbal_address,
      latitude,
      longitude,
      password_hash
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING id, owner_name, shop_name, email, phone_number, verbal_address, latitude, longitude, is_active, created_at, updated_at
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

  const formattedUser = formatUser(newUser);
  const authSession = generateToken(newUser);

  return {
    user: formattedUser,
    auth: authSession,
  };
};

/**
 * Authenticate merchant with email & password
 */
export const loginMerchant = async (loginData) => {
  const { email, password } = loginData;

  const result = await query(
    'SELECT * FROM users WHERE email = $1',
    [email]
  );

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
  const authSession = generateToken(user);

  return {
    user: formattedUser,
    auth: authSession,
  };
};

/**
 * Generate and dispatch OTP for password reset
 */
export const requestPasswordOtp = async (email) => {
  const userCheck = await query('SELECT id, email FROM users WHERE email = $1', [email]);
  
  if (userCheck.rows.length === 0) {
    throw ApiError.notFound('No account found associated with this email address');
  }

  const otp = generateOtp();
  const otpHashed = await bcrypt.hash(otp, 10);
  const expiresAt = getOtpExpiryDate(config.otp.expiryMinutes);

  // Invalidate any existing unused OTPs for this email
  await query(
    'UPDATE password_resets SET used = TRUE WHERE email = $1 AND used = FALSE',
    [email]
  );

  // Store new OTP hash
  await query(
    'INSERT INTO password_resets (email, otp_hash, expires_at) VALUES ($1, $2, $3)',
    [email, otpHashed, expiresAt]
  );

  // Send via email
  await sendPasswordResetEmail(email, otp, config.otp.expiryMinutes);

  return {
    email,
    expiresInMinutes: config.otp.expiryMinutes,
  };
};

/**
 * Verify OTP and reset password
 */
export const resetPasswordWithOtp = async ({ email, otp, newPassword }) => {
  // Find active, unexpired OTP for this email
  const otpRes = await query(
    `SELECT * FROM password_resets 
     WHERE email = $1 AND used = FALSE AND expires_at > NOW() 
     ORDER BY created_at DESC 
     LIMIT 1`,
    [email]
  );

  if (otpRes.rows.length === 0) {
    throw ApiError.badRequest('Invalid or expired OTP. Please request a new one.');
  }

  const resetRecord = otpRes.rows[0];

  const isOtpValid = await bcrypt.compare(otp, resetRecord.otp_hash);
  if (!isOtpValid) {
    throw ApiError.badRequest('Invalid or expired OTP');
  }

  // Hash new password
  const newPasswordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

  // Update user password
  await query(
    'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE email = $2',
    [newPasswordHash, email]
  );

  // Mark OTP as used
  await query('UPDATE password_resets SET used = TRUE WHERE id = $1', [resetRecord.id]);

  return { email };
};

/**
 * Retrieve user profile by ID
 */
export const getUserById = async (userId) => {
  const res = await query(
    'SELECT * FROM users WHERE id = $1',
    [userId]
  );

  if (res.rows.length === 0) {
    throw ApiError.notFound('User not found');
  }

  return formatUser(res.rows[0]);
};
