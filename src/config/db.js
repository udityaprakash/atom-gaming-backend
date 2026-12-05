import fs from 'fs';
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
    const schemaSql = fs.readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8');
    await pool.query(schemaSql);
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
