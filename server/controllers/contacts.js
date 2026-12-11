import { z } from 'zod';
import { parse } from 'csv-parse/sync';
import { query, transaction } from '../config/db.js';
import { HttpError, id, page, pageSize } from '../utils/http.js';
import { contactFields, find, flag, insert, values } from '../services/contact-data.js';
import { discardPhoto, photoUrl, readPhoto, savePhoto } from '../services/photos.js';

const sorts = {
  name: 'name ASC, contact_id ASC',
  'name-desc': 'name DESC, contact_id DESC',
  newest: 'created_at DESC, contact_id DESC',
  oldest: 'created_at ASC, contact_id ASC',
};
const filters = z.object({
  search: z.string().trim().max(100).default(''),
  initial: z.string().regex(/^[a-z]$/i, 'Choose a letter from A to Z.').optional(),
  category: id.optional(),
  favourite: z.enum(['true', 'false']).optional(),
  sort: z.enum(['name', 'name-desc', 'newest', 'oldest']).default('name'),
  page,
  limit: pageSize,
});

export async function list(req, res) {
  const options = filters.parse(req.query);
  const conditions = ['user_id = ?'];
  const params = [req.user.user_id];
  if (options.search) {
    const pattern = '%' + options.search.replace(/[!%_]/g, '!$&') + '%';
    conditions.push("(name LIKE ? ESCAPE '!' OR phone LIKE ? ESCAPE '!' OR email LIKE ? ESCAPE '!')");
    params.push(pattern, pattern, pattern);
  }
  if (options.initial) {
    conditions.push('name LIKE ?');
    params.push(options.initial + '%');
  }
  if (options.category) {
    conditions.push('category_id = ?');
    params.push(options.category);
  }
  if (options.favourite) {
    conditions.push('is_favourite = ?');
    params.push(options.favourite === 'true' ? 1 : 0);
  }
  const where = conditions.join(' AND ');
  const [{ total }] = await query('SELECT COUNT(*) AS total FROM vw_contact_summary WHERE ' + where, params);
  const rows = await query('SELECT * FROM vw_contact_summary WHERE ' + where
    + ' ORDER BY is_favourite DESC, ' + sorts[options.sort] + ' LIMIT ? OFFSET ?',
  [...params, options.limit, (options.page - 1) * options.limit]);
  res.json({ data: rows, meta: { total, page: options.page, limit: options.limit } });
}

export async function detail(req, res) {
  res.json({ data: await find(req.user.user_id, id.parse(req.params.id)) });
}
export async function create(req, res) {
  const data = contactFields.parse(req.body);
  const photo = await savePhoto(req.file);
  let contact;
  try {
    contact = await transaction(async connection => {
      const { insertId } = await insert(data, photo, req.user.user_id, connection);
      return find(req.user.user_id, insertId, { connection });
    });
  } catch (error) {
    await discardPhoto(photo);
    throw error;
  }
  res.status(201).json({ data: contact });
}
export async function update(req, res) {
  const owner = req.user.user_id;
  const contactId = id.parse(req.params.id);
  const data = contactFields.parse(req.body);
  const removePhoto = flag.parse(req.body.remove_photo);
  const photo = await savePhoto(req.file);
  let result;
  try {
    result = await transaction(async connection => {
      const old = await find(owner, contactId, { connection, lock: true });
      const newPhoto = photo || (removePhoto ? null : old.photo_url);
      await query(
        'UPDATE Contact SET name = ?, phone = ?, email = ?, address = ?, notes = ?, is_favourite = ?, birthday = ?, photo_url = ?, category_id = ? WHERE user_id = ? AND contact_id = ?',
        [...values(data, newPhoto), data.category_id, owner, contactId], connection,
      );
      return { contact: await find(owner, contactId, { connection }), obsolete: newPhoto !== old.photo_url ? old.photo_url : null };
    });
  } catch (error) {
    await discardPhoto(photo);
    throw error;
  }
  await discardPhoto(result.obsolete);
  res.json({ data: result.contact });
}
export async function favorite(req, res) {
  const owner = req.user.user_id;
  const contactId = id.parse(req.params.id);
  const contact = await transaction(async connection => {
    const { affectedRows } = await query('UPDATE Contact SET is_favourite = NOT is_favourite WHERE user_id = ? AND contact_id = ?', [owner, contactId], connection);
    if (!affectedRows) throw new HttpError(404, 'Contact not found.');
    return find(owner, contactId, { connection });
  });
  res.json({ data: contact });
}

async function removeContacts(owner, ids) {
  const placeholders = ids.map(() => '?').join(', ');
  const photos = await transaction(async connection => {
    const rows = await query('SELECT photo_url FROM Contact WHERE user_id = ? AND contact_id IN (' + placeholders + ') FOR UPDATE', [owner, ...ids], connection);
    if (rows.length !== ids.length) throw new HttpError(404, 'One or more contacts could not be found.');
    await query('DELETE FROM Contact WHERE user_id = ? AND contact_id IN (' + placeholders + ')', [owner, ...ids], connection);
    return rows.map(row => row.photo_url);
  });
  await Promise.all(photos.map(discardPhoto));
}
export async function remove(req, res) {
  await removeContacts(req.user.user_id, [id.parse(req.params.id)]);
  res.status(204).end();
}
export async function bulkRemove(req, res) {
  const ids = z.array(id).min(1).max(100).parse(req.body?.ids);
  await removeContacts(req.user.user_id, [...new Set(ids)]);
  res.status(204).end();
}
export async function sendPhoto(req, res) {
  const filename = req.params.name;
  const url = photoUrl(filename);
  const [row] = url ? await query('SELECT contact_id FROM Contact WHERE user_id = ? AND photo_url = ? LIMIT 1', [req.user.user_id, url]) : [];
  if (!row) throw new HttpError(404, 'Photo not found.');
  res.set('Cache-Control', 'private, no-store');
  res.type('webp').send(await readPhoto(filename));
}

const headers = ['name', 'phone', 'email', 'address', 'category', 'birthday', 'is_favourite'];
function csvCell(value) {
  const plain = String(value ?? '');
  const safe = /^[\s\uFEFF]*[=+\-@\t\r\n]/.test(plain) ? "'" + plain : plain;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export async function exportCsv(req, res) {
  const rows = await query(
    'SELECT name, phone, email, address, category_name AS category, birthday, is_favourite FROM vw_contact_summary WHERE user_id = ? ORDER BY name, contact_id', [req.user.user_id],
  );
  const csv = [headers.join(','), ...rows.map(row => headers.map(key => csvCell(row[key])).join(','))].join('\r\n');
  res.attachment('connectly-contacts.csv').type('text/csv').send(csv + '\r\n');
}

export async function importCsv(req, res) {
  if (!req.file) throw new HttpError(422, 'Choose a CSV file.');
  let records;
  let numbers;
  try {
    const parsed = parse(new TextDecoder('utf-8', { fatal: true }).decode(req.file.buffer), {
      bom: true, skip_empty_lines: true, trim: true, max_record_size: 8000, info: true,
      columns: input => {
        if (input.length !== headers.length || new Set(input).size !== headers.length || !headers.every(key => input.includes(key))) {
          throw new HttpError(422, 'Expected CSV columns: ' + headers.join(', ') + '.');
        }
        return input;
      },
    });
    records = parsed.map(item => item.record);
    numbers = parsed.map(item => item.info.lines);
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(422, 'The file must be a well-formed UTF-8 CSV.');
  }
  if (!records.length || records.length > 1000) throw new HttpError(422, 'Import 1 to 1,000 rows at a time.');
  const owner = req.user.user_id;
  await transaction(async connection => {
    const seen = new Set();
    for (const [index, record] of records.entries()) {
      const line = numbers[index];
      const [category] = await query('SELECT category_id FROM Category WHERE user_id = ? AND category_name = ?', [owner, record.category], connection);
      if (!category) throw new HttpError(422, 'Line ' + line + ': category is missing or does not belong to your account.');
      const input = contactFields.safeParse({ ...record, category_id: category.category_id });
      if (!input.success) throw new HttpError(422, 'Line ' + line + ': ' + input.error.issues[0].message);
      if (seen.has(input.data.phone)) throw new HttpError(409, 'Line ' + line + ': duplicate phone number in the file.');
      seen.add(input.data.phone);
      try {
        await insert(input.data, null, owner, connection);
      } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Line ' + line + ': this phone number already exists.');
        throw error;
      }
    }
  });
  res.status(201).json({ data: { imported: records.length } });
}
