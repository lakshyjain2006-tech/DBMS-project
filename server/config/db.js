import 'dotenv/config';
import mysql from 'mysql2/promise';
import { readFileSync } from 'node:fs';

const host = process.env.DB_HOST || '127.0.0.1';
const ca = process.env.DB_SSL_CA;
const serverKey = process.env.DB_SERVER_PUBLIC_KEY_PEM
  || (process.env.DB_SERVER_PUBLIC_KEY && readFileSync(process.env.DB_SERVER_PUBLIC_KEY));
export const pool = mysql.createPool({
  host,
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME || 'connectly',
  user: process.env.DB_USER || 'connectly_app',
  password: process.env.DB_PASSWORD,
  ssl: ca ? { ca: readFileSync(ca), rejectUnauthorized: true, verifyIdentity: true } : undefined,
  serverPublicKey: serverKey || undefined,
  allowPublicKeyRetrieval: !ca && !serverKey && host === '127.0.0.1',
  dateStrings: ['DATE'],
  timezone: 'Z',
  connectionLimit: 10,
});

pool.on('connection', connection => {
  connection.query("SET time_zone = '+00:00'");
});

export async function query(sql, params = [], connection = pool) {
  const [rows] = await connection.execute(sql, params);
  return rows;
}

export async function transaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
