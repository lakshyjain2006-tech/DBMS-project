import { z } from 'zod';
import { analytics, limitedReports, recent, reportRows, reports, stats } from '../services/reports.js';
import { HttpError, page } from '../utils/http.js';

export async function dashboard(req, res) {
  const owner = req.user.user_id;
  const [summary, categories] = await Promise.all([stats(owner), reportRows('category-count', owner)]);
  res.json({ data: { ...summary, category_breakdown: categories } });
}
export async function dashboardRecent(req, res) {
  res.json({ data: await recent(req.user.user_id) });
}
export async function dashboardBirthdays(req, res) {
  res.json({ data: await reportRows('upcoming-birthdays', req.user.user_id) });
}
export async function getAnalytics(req, res) {
  res.json({ data: await analytics(req.user.user_id) });
}
export async function getReport(req, res) {
  const key = req.params.report || 'activity';
  if (!Object.hasOwn(reports, key)) throw new HttpError(404, 'Report not found.');
  const pageNumber = page.parse(req.query.page);
  const limit = z.coerce.number().int().min(1).max(99).default(25).parse(req.query.limit);
  const paged = limitedReports.has(key);
  const rows = await reportRows(key, req.user.user_id, (pageNumber - 1) * limit, limit + 1);
  res.json({
    data: paged ? rows.slice(0, limit) : rows,
    meta: { page: pageNumber, hasMore: paged && rows.length > limit, sql: reports[key] + (paged ? ' LIMIT ? OFFSET ?' : '') },
  });
}
