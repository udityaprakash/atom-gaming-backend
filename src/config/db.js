import pg from 'pg';
import { config } from './env.js';

const { Pool } = pg;

// Neon database connection pool configuration
const poolConfig = {
  connectionString: config.databaseUrl,
  ssl: config.databaseUrl && !config.databaseUrl.includes('localhost')
    ? { rejectUnauthorized: false }
    : false,
  max: 10, // Maximum pool size
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
};

export const pool = new Pool(poolConfig);

pool.on('error', (err) => {
  console.error('[Database Pool Error]:', err.message);
});

/**
 * Execute a SQL query with parameters using the Neon connection pool
 * @param {string} text - SQL Query text
 * @param {Array} params - Array of parameters
 * @returns {Promise<pg.QueryResult>}
 */
export const query = async (text, params) => {
  const start = Date.now();
  const res = await pool.query(text, params);
  const duration = Date.now() - start;
  
  if (config.nodeEnv === 'development') {
    console.log('[DB Query]', { text: text.trim().replace(/\s+/g, ' '), duration: `${duration}ms`, rows: res.rowCount });
  }
  return res;
};

let schemaInitialized = false;

/**
 * Automatically ensure required tables and columns exist on Neon DB
 */
export const ensureSchema = async () => {
  if (schemaInitialized || !config.databaseUrl) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        owner_name VARCHAR(150) NOT NULL,
        shop_name VARCHAR(150) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        phone_number VARCHAR(30) NOT NULL,
        verbal_address TEXT NOT NULL,
        latitude DECIMAL(10, 8) NOT NULL,
        longitude DECIMAL(11, 8) NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        verified BOOLEAN NOT NULL DEFAULT FALSE,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

      CREATE TABLE IF NOT EXISTS otp_verifications (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) NOT NULL,
        otp_hash VARCHAR(255) NOT NULL,
        purpose VARCHAR(50) NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        used BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_otp_verifications_lookup ON otp_verifications(email, purpose, expires_at);
    `);
    schemaInitialized = true;
  } catch (error) {
    console.warn('[Auto-Schema Warning]:', error.message);
  }
};

/**
 * Verify DB connectivity
 */
export const testDbConnection = async () => {
  try {
    const res = await query('SELECT NOW() as current_time');
    console.log('[Database] Connected to Neon DB successfully at:', res.rows[0].current_time);
    await ensureSchema();
    return true;
  } catch (error) {
    console.error('[Database Connection Failed]:', error.message);
    return false;
  }
};
