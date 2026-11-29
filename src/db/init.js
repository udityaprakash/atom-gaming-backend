import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from '../config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const runMigrations = async () => {
  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    console.log('[Migration] Running database schema migration on Neon DB...');
    await pool.query(schemaSql);
    console.log('[Migration] Schema migration completed successfully.');
  } catch (error) {
    console.error('[Migration Error]:', error.message);
    throw error;
  }
};

// If run directly via CLI: `node src/db/init.js`
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runMigrations()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}
