import jwt from 'jsonwebtoken';
import { query, ensureSchema } from '../config/db.js';
import { config } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';

export const DEFAULT_ACCESS_INFO = {
  limits: {
    maxRooms: 4,
    maxCustomers: 20,
    maxGames: 5,
  },
  features: {
    analytics: false,
    dailyCashClosing: false,
    reservations: false,
    gamesCatalog: false,
    customersDirectory: false,
    roomTransfer: false,
    sessionDiscount: false,
    unpaidLedger: false,
    receiptImageShare: false,
    businessProfile: false,
    dataExport: false,
    localBackupRestore: false,
    securityPin: false,
  },
};

/**
 * Insert default access_info JSON for a newly registered user if not already present.
 */
export const createDefaultAccessInfo = async (userId) => {
  const existing = await query(
    'SELECT access_info FROM access_info WHERE user_id = $1 LIMIT 1',
    [userId]
  );

  if (existing.rows.length > 0) {
    return existing.rows[0].access_info;
  }

  const insertRes = await query(
    `INSERT INTO access_info (user_id, access_info)
     VALUES ($1, $2::jsonb)
     RETURNING access_info`,
    [userId, JSON.stringify(DEFAULT_ACCESS_INFO)]
  );

  return insertRes.rows[0].access_info;
};

/**
 * Retrieve access_info JSON for a user, provisioning defaults if missing.
 */
export const getAccessInfoForUser = async (userId) => {
  const res = await query(
    'SELECT access_info FROM access_info WHERE user_id = $1 LIMIT 1',
    [userId]
  );

  if (res.rows.length === 0) {
    return createDefaultAccessInfo(userId);
  }

  return res.rows[0].access_info;
};

/**
 * Sign an RS256 JWT containing user limits and feature permissions using the private key.
 * Frontend verifies this token using the corresponding RSA public key.
 */
export const generateAccessToken = (user, accessInfo) => {
  if (!config.accessJwt.privateKey) {
    throw ApiError.internal('Access JWT private key is not configured.');
  }

  const payload = {
    email: user.email,
    limits: accessInfo.limits || DEFAULT_ACCESS_INFO.limits,
    features: accessInfo.features || DEFAULT_ACCESS_INFO.features,
  };

  const token = jwt.sign(payload, config.accessJwt.privateKey, {
    algorithm: 'RS256',
    expiresIn: config.accessJwt.expiresIn,
    subject: String(user.id),
  });

  return {
    token,
    algorithm: 'RS256',
    expiresIn: config.accessJwt.expiresIn,
    tokenType: 'Bearer',
    accessInfo: {
      limits: payload.limits,
      features: payload.features,
    },
  };
};

/**
 * Fetch user & access_info from Neon DB and return an RS256-signed access permissions token.
 */
export const getSignedAccessPermissions = async (userId) => {
  await ensureSchema();

  const userRes = await query('SELECT id, email FROM users WHERE id = $1', [userId]);
  if (userRes.rows.length === 0) {
    throw ApiError.notFound('User not found');
  }

  const user = userRes.rows[0];
  const accessInfo = await getAccessInfoForUser(user.id);

  return generateAccessToken(user, accessInfo);
};
