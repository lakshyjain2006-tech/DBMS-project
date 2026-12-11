import { query } from '../config/db.js';

const currentMonth = "CAST(DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01') AS DATE)";
const contactOrder = ' ORDER BY created_at DESC, contact_id DESC';
const contactRows = 'SELECT * FROM vw_contact_summary WHERE user_id = ?';
const birthdays = `WITH candidates AS (
  SELECT contact_id, name, birthday, category_name, photo_url,
    DATE_ADD(birthday, INTERVAL (YEAR(CURRENT_DATE()) - YEAR(birthday)) YEAR) AS this_year,
    DATE_ADD(birthday, INTERVAL (YEAR(CURRENT_DATE()) + 1 - YEAR(birthday)) YEAR) AS next_year
  FROM vw_contact_summary WHERE user_id = ? AND birthday IS NOT NULL
), recurrence AS (
  SELECT contact_id, name, birthday, category_name, photo_url,
    IF(this_year < CURRENT_DATE(), next_year, this_year) AS next_birthday
  FROM candidates
)
SELECT *, DATEDIFF(next_birthday, CURRENT_DATE()) AS days_until FROM recurrence
WHERE next_birthday >= CURRENT_DATE() AND next_birthday < DATE_ADD(CURRENT_DATE(), INTERVAL 7 DAY)
ORDER BY next_birthday, name, contact_id`;

export const reports = {
  'category-count': 'CALL contact_count_by_category(?)',
  'monthly-contacts': contactRows + ' AND created_at >= ' + currentMonth + contactOrder,
  'missing-email': contactRows + ' AND email IS NULL' + contactOrder,
  'stale-contacts': contactRows + ' AND updated_at < CURRENT_TIMESTAMP - INTERVAL 90 DAY ORDER BY updated_at, contact_id',
  'upcoming-birthdays': birthdays,
  favourites: contactRows + ' AND is_favourite = TRUE ORDER BY name, contact_id',
  activity: 'SELECT log_id, contact_id, contact_name, action, action_time FROM Activity_Log WHERE user_id = ? ORDER BY action_time DESC, log_id DESC',
  'active-days': 'SELECT DATE(action_time) AS activity_day, COUNT(*) AS actions FROM Activity_Log WHERE user_id = ? GROUP BY DATE(action_time) ORDER BY actions DESC, activity_day DESC',
};

export const limitedReports = new Set(['monthly-contacts', 'missing-email', 'stale-contacts', 'favourites', 'activity', 'active-days']);
export async function reportRows(key, owner, offset = 0, limit = 50) {
  const paged = limitedReports.has(key);
  const rows = await query(reports[key] + (paged ? ' LIMIT ? OFFSET ?' : ''), paged ? [owner, limit, offset] : [owner]);
  return key === 'category-count' ? rows[0] : rows;
}

const monthSeries = `WITH RECURSIVE months AS (
  SELECT ${currentMonth} - INTERVAL 11 MONTH AS month_start
  UNION ALL
  SELECT month_start + INTERVAL 1 MONTH FROM months WHERE month_start < ${currentMonth}
), counts AS (
  SELECT DATE_FORMAT(created_at, '%Y-%m') AS month_key, COUNT(*) AS added
  FROM Contact WHERE user_id = ? AND created_at >= ${currentMonth} - INTERVAL 11 MONTH
  GROUP BY DATE_FORMAT(created_at, '%Y-%m')
), baseline AS (
  SELECT COUNT(*) AS earlier FROM Contact WHERE user_id = ? AND created_at < ${currentMonth} - INTERVAL 11 MONTH
)
SELECT DATE_FORMAT(m.month_start, '%Y-%m') AS month, COALESCE(c.added, 0) AS added,
  CAST(b.earlier + SUM(COALESCE(c.added, 0)) OVER (ORDER BY m.month_start) AS UNSIGNED) AS cumulative
FROM months m LEFT JOIN counts c ON c.month_key = DATE_FORMAT(m.month_start, '%Y-%m')
CROSS JOIN baseline b ORDER BY m.month_start`;

export async function stats(owner) {
  const [[counts], [categories]] = await Promise.all([
    query(`SELECT COUNT(*) AS contacts, COUNT(CASE WHEN is_favourite THEN 1 END) AS favourites,
      COUNT(CASE WHEN created_at >= ${currentMonth} THEN 1 END) AS this_month,
      COUNT(birthday) AS with_birthday FROM Contact WHERE user_id = ?`, [owner]),
    query('SELECT COUNT(*) AS categories FROM Category WHERE user_id = ?', [owner]),
  ]);
  return { ...counts, ...categories };
}

export async function analytics(owner) {
  const [summary, categories, monthly, birthdayMonths] = await Promise.all([
    stats(owner), reportRows('category-count', owner), query(monthSeries, [owner, owner]),
    query('SELECT MONTH(birthday) AS month, COUNT(*) AS total FROM Contact WHERE user_id = ? AND birthday IS NOT NULL GROUP BY MONTH(birthday) ORDER BY month', [owner]),
  ]);
  return { summary, categories, monthly, birthdayMonths };
}

export const recent = owner => query(contactRows + contactOrder + ' LIMIT 5', [owner]);
