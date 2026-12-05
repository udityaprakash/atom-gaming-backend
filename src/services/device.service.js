import { query } from '../config/db.js';
import { ApiError } from '../utils/apiError.js';

/**
 * Normalize raw JSONB device list into [{ device_id, logged_in_at }]
 */
const normalizeDevices = (rawDevices) => {
  if (!Array.isArray(rawDevices)) return [];
  return rawDevices.filter((item) => item && typeof item.device_id === 'string');
};

/**
 * Format device_info database row into client-safe object
 */
export const formatDeviceInfo = (row) => ({
  id: row.id,
  userId: row.user_id,
  devices: normalizeDevices(row.device_id),
  allowedDevices: row.allowed_devices,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

/**
 * Register or update device_id (with login timestamp) for a user in device_info.
 * - If no record exists: inserts [{ device_id, logged_in_at }] with allowed_devices = 1.
 * - If device_id already exists: refreshes its logged_in_at timestamp.
 * - If current devices < allowed_devices: appends { device_id, logged_in_at }.
 * - If allowed_devices limit is reached: throws 403 asking user to logout from previous device.
 */
export const upsertDeviceInfo = async (userId, deviceId) => {
  const now = new Date().toISOString();
  const newEntry = { device_id: deviceId, logged_in_at: now };

  const existingRes = await query(
    'SELECT * FROM device_info WHERE user_id = $1 LIMIT 1',
    [userId]
  );

  if (existingRes.rows.length === 0) {
    const insertRes = await query(
      `INSERT INTO device_info (user_id, device_id, allowed_devices)
       VALUES ($1, $2::jsonb, 1)
       RETURNING *`,
      [userId, JSON.stringify([newEntry])]
    );
    return formatDeviceInfo(insertRes.rows[0]);
  }

  const record = existingRes.rows[0];
  const allowedDevices = Number(record.allowed_devices) || 1;
  const currentDevices = normalizeDevices(record.device_id);

  const existingIndex = currentDevices.findIndex(
    (entry) => entry.device_id.toLowerCase() === deviceId.toLowerCase()
  );

  let updatedDevices;

  if (existingIndex !== -1) {
    updatedDevices = currentDevices.map((entry, idx) =>
      idx === existingIndex ? newEntry : entry
    );
  } else if (currentDevices.length < allowedDevices) {
    updatedDevices = [...currentDevices, newEntry];
  } else {
    throw ApiError.forbidden(
      'Please logout from your previous device to login into this device.'
    );
  }

  const updateRes = await query(
    `UPDATE device_info
     SET device_id = $1::jsonb, updated_at = NOW()
     WHERE id = $2
     RETURNING *`,
    [JSON.stringify(updatedDevices), record.id]
  );

  return formatDeviceInfo(updateRes.rows[0]);
};

/**
 * Remove a specific device_id entry from a user's device_info record on logout.
 */
export const removeDeviceInfo = async (userId, deviceId) => {
  const existingRes = await query(
    'SELECT * FROM device_info WHERE user_id = $1 LIMIT 1',
    [userId]
  );

  if (existingRes.rows.length === 0) {
    throw ApiError.notFound('No device session found for this account.');
  }

  const record = existingRes.rows[0];
  const currentDevices = normalizeDevices(record.device_id);

  const remainingDevices = currentDevices.filter(
    (entry) => entry.device_id.toLowerCase() !== deviceId.toLowerCase()
  );

  if (remainingDevices.length === currentDevices.length) {
    throw ApiError.notFound('Device not found in active devices list.');
  }

  const updateRes = await query(
    `UPDATE device_info
     SET device_id = $1::jsonb, updated_at = NOW()
     WHERE id = $2
     RETURNING *`,
    [JSON.stringify(remainingDevices), record.id]
  );

  return formatDeviceInfo(updateRes.rows[0]);
};
