import bcrypt from 'bcrypt';
import { readFile } from 'node:fs/promises';
import { query, transaction } from '../config/db.js';

export const DEMO_EMAIL_DOMAIN = '@demo.connectly.invalid';
export const DEMO_CONTACT_COUNT = 100;
const seedSqlPath = new URL('../../database/seed-contacts.sql', import.meta.url);

export async function createSeededAccount({ name, email, password }, contactCount) {
  const [hash, seedSql] = await Promise.all([bcrypt.hash(password, 12), readFile(seedSqlPath, 'utf8')]);
  return transaction(async connection => {
    const { insertId } = await query('INSERT INTO `User` (name, email, password) VALUES (?, ?, ?)', [name, email, hash], connection);
    await query('SET @demo_owner = ?, @demo_limit = ?', [insertId, contactCount], connection);
    const result = await query(seedSql, [], connection);
    if (result.affectedRows !== contactCount) throw new Error('The demo contact set is incomplete.');
    const [user] = await query('SELECT user_id, name, email, password, created_at FROM `User` WHERE user_id = ?', [insertId], connection);
    return user;
  });
}
