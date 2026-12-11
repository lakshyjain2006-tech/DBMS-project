import 'dotenv/config';
import { pool } from '../server/config/db.js';
import { createSeededAccount } from '../server/services/demo.js';
const email = (process.env.DEMO_EMAIL || 'demo@example.test').toLowerCase();
const password = process.env.DEMO_PASSWORD;

try {
  if (!password || password.length < 8 || !/[a-z]/i.test(password) || !/\d/.test(password) || Buffer.byteLength(password) > 72) {
    throw new Error('Set a DEMO_PASSWORD with at least eight characters, a letter and a number.');
  }
  await createSeededAccount({ name: 'Manthan Bhawsar', email, password }, 50);
  console.log('Created a demo account and 50 synthetic contacts for ' + email + '.');
} catch (error) {
  console.error('Seed failed:', error.code === 'ER_DUP_ENTRY' ? 'The demo account already exists. Use a new DEMO_EMAIL.' : error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
