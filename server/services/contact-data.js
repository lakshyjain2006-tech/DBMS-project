import { z } from 'zod';
import { query } from '../config/db.js';
import { HttpError, id } from '../utils/http.js';

const optionalText = max => z.string().trim().max(max).optional().transform(value => value || null);
export const mobile = z.string().trim().regex(/^[6-9][0-9]{9}$/, 'Enter a valid 10-digit Indian mobile number.');
export const flag = z.preprocess(value => {
  if (value === 'true' || value === '1') return true;
  if (value === 'false' || value === '0' || value === '') return false;
  return value;
}, z.boolean().default(false));
const birthday = optionalText(10).refine(value => value === null ||
  (z.iso.date().safeParse(value).success && value >= '1000-01-01' && value <= new Date().toISOString().slice(0, 10)),
'Choose a valid birthday on or before today.');

export const contactFields = z.object({
  name: z.string().trim().min(1, 'Enter a full name.').max(100),
  phone: mobile,
  email: optionalText(254).refine(value => value === null || z.email().safeParse(value).success, 'Enter a valid email address.'),
  address: optionalText(255),
  notes: optionalText(5000),
  is_favourite: flag,
  birthday,
  category_id: id,
});

export const insert = (data, photoUrl, userId, connection) => query(
  'INSERT INTO Contact (name, phone, email, address, notes, is_favourite, birthday, photo_url, user_id, category_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  [...values(data, photoUrl), userId, data.category_id], connection,
);

export function values(data, photoUrl) {
  return [data.name, data.phone, data.email, data.address, data.notes, data.is_favourite, data.birthday, photoUrl];
}

export async function find(userId, contactId, { connection, lock = false } = {}) {
  const [contact] = await query(
    lock ? 'SELECT * FROM Contact WHERE user_id = ? AND contact_id = ? FOR UPDATE'
      : 'SELECT * FROM vw_contact_summary WHERE user_id = ? AND contact_id = ?',
    [userId, contactId], connection,
  );
  if (!contact) throw new HttpError(404, 'Contact not found.');
  return contact;
}
