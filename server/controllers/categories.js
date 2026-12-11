import { z } from 'zod';
import { query } from '../config/db.js';
import { id, HttpError } from '../utils/http.js';

const schema = z.object({ category_name: z.string().trim().min(1, 'Enter a category name.').max(80) });
export async function list(req, res) {
  const [rows] = await query('CALL contact_count_by_category(?)', [req.user.user_id]);
  res.json({ data: rows });
}
export async function create(req, res) {
  const { category_name } = schema.parse(req.body);
  const result = await query('INSERT INTO Category (category_name, user_id) VALUES (?, ?)', [category_name, req.user.user_id]);
  res.status(201).json({ data: { category_id: result.insertId, category_name } });
}
export async function update(req, res) {
  const category_id = id.parse(req.params.id);
  const { category_name } = schema.parse(req.body);
  const result = await query('UPDATE Category SET category_name = ? WHERE user_id = ? AND category_id = ?', [category_name, req.user.user_id, category_id]);
  if (!result.affectedRows) throw new HttpError(404, 'Category not found.');
  res.json({ data: { category_id, category_name } });
}
export async function remove(req, res) {
  const result = await query('DELETE FROM Category WHERE user_id = ? AND category_id = ?', [req.user.user_id, id.parse(req.params.id)]);
  if (!result.affectedRows) throw new HttpError(404, 'Category not found.');
  res.status(204).end();
}
