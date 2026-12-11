import bcrypt from 'bcrypt';
import { randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { query } from '../config/db.js';
import { createSession, closeSession } from '../middleware/auth.js';
import { HttpError } from '../utils/http.js';
import { createSeededAccount, DEMO_CONTACT_COUNT, DEMO_EMAIL_DOMAIN } from '../services/demo.js';

const name = z.string().trim().min(2, 'Enter at least two characters.').max(100);
const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address.'));
const currentPassword = z.string().min(1, 'Enter your password.').refine(value => Buffer.byteLength(value) <= 72, 'Use up to 72 bytes.');
const password = currentPassword.refine(value => value.length >= 8 && /[a-z]/i.test(value) && /\d/.test(value), 'Use at least eight characters with a letter and a number.');
const dummyHash = bcrypt.hash(randomBytes(32).toString('hex'), 12);

function profile(user) {
  return { user_id: user.user_id, name: user.name, email: user.email, created_at: user.created_at };
}

export async function register(req, res) {
  const form = z.object({ name, email, password }).parse(req.body);
  if (form.email.endsWith(DEMO_EMAIL_DOMAIN)) throw new HttpError(422, 'Choose an email address outside the demo domain.');
  const hash = await bcrypt.hash(form.password, 12);
  const { insertId } = await query('INSERT INTO `User` (name, email, password) VALUES (?, ?, ?)', [form.name, form.email, hash]);
  const [user] = await query('SELECT * FROM `User` WHERE user_id = ?', [insertId]);
  createSession(res, user);
  res.status(201).json({ data: profile(user) });
}
export async function demo(req, res) {
  const user = await createSeededAccount({
    name: 'Demo User',
    email: randomUUID() + DEMO_EMAIL_DOMAIN,
    password: randomBytes(32).toString('base64url'),
  }, DEMO_CONTACT_COUNT);
  createSession(res, user);
  res.status(201).json({ data: profile(user) });
}
export async function login(req, res) {
  const form = z.object({ email, password: currentPassword }).parse(req.body);
  const [user] = await query('SELECT * FROM `User` WHERE email = ?', [form.email]);
  const valid = await bcrypt.compare(form.password, user?.password || await dummyHash);
  if (!user || !valid) throw new HttpError(401, 'Email or password is incorrect.');
  createSession(res, user);
  res.json({ data: profile(user) });
}
export function me(req, res) {
  res.json({ data: profile(req.user) });
}
export function logout(req, res) {
  closeSession(res);
  res.status(204).end();
}
export async function updateProfile(req, res) {
  const form = z.object({ name }).parse(req.body);
  await query('UPDATE `User` SET name = ? WHERE user_id = ?', [form.name, req.user.user_id]);
  res.json({ data: profile({ ...req.user, ...form }) });
}
export async function changePassword(req, res) {
  const form = z.object({ current_password: currentPassword, password }).parse(req.body);
  if (!await bcrypt.compare(form.current_password, req.user.password)) throw new HttpError(422, 'The current password is incorrect.');
  const hash = await bcrypt.hash(form.password, 12);
  const { affectedRows } = await query('UPDATE `User` SET password = ? WHERE user_id = ? AND password = ?', [hash, req.user.user_id, req.user.password]);
  if (!affectedRows) throw new HttpError(409, 'The password changed in another session. Sign in again.');
  createSession(res, { ...req.user, password: hash });
  res.status(204).end();
}
