import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import sharp from 'sharp';
import { pool, query } from '../server/config/db.js';
import { createApp } from '../server/app.js';

const password = 'Test-' + randomBytes(16).toString('hex');
const suffix = randomBytes(5).toString('hex');
process.env.JWT_SECRET ||= randomBytes(40).toString('hex');
let server;
let origin;
const owners = [];

before(async () => {
  process.env.APP_ORIGIN = 'http://localhost:5173,https://connectly.example';
  await new Promise(resolve => { server = createApp().listen(0, '127.0.0.1', resolve); });
  origin = 'http://127.0.0.1:' + server.address().port + '/api';
});
after(async () => {
  try {
    for (const owner of owners) {
      // Remove any remnants if an assertion interrupted the cascade test.
      await query('DELETE FROM Contact WHERE user_id = ?', [owner]);
      await query('DELETE FROM `User` WHERE user_id = ?', [owner]);
    }
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    await pool.end();
  }
});

async function request(method, path, body, session, extraHeaders) {
  const headers = { ...extraHeaders };
  if (session) headers.Cookie = session;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const response = await fetch(origin + path, { method, body, headers });
  const content = response.headers.get('content-type') || '';
  return {
    status: response.status,
    cookie: response.headers.get('set-cookie'),
    allowedOrigin: response.headers.get('access-control-allow-origin'),
    value: content.includes('application/json') ? await response.json() :
      content.startsWith('image/') ? Buffer.from(await response.arrayBuffer()) : await response.text(),
  };
}

async function register(label, browserOrigin) {
  const email = label.toLowerCase() + '-' + suffix + '@example.test';
  const result = await request('POST', '/auth/register', { name: 'Test ' + label, email, password },
    null, browserOrigin ? { Origin: browserOrigin } : undefined);
  assert.equal(result.status, 201, JSON.stringify(result.value));
  if (browserOrigin) assert.equal(result.allowedOrigin, browserOrigin);
  assert.match(result.cookie, /HttpOnly/i);
  assert.match(result.cookie, /SameSite=Lax/i);
  const userId = result.value.data.user_id;
  owners.push(userId);
  assert.equal(result.value.data.password, undefined);
  const session = result.cookie.split(';')[0];
  const categories = await request('GET', '/categories', null, session);
  assert.equal(categories.status, 200);
  assert.deepEqual(categories.value.data.map(row => row.category_name).sort(),
    ['College', 'Family', 'Friends', 'Other', 'Work']);
  return { userId, session, email, category: categories.value.data[0].category_id };
}

test('authenticated API and real MySQL invariants', async t => {
  let a, b, contact, secondId, photoUrl, newCategory;
  const form = () => ({ name: 'Ananya Integration', phone: '9000000001', email: 'ananya@example.test', category_id: a.category, address: 'Indore', birthday: '2000-01-20', notes: 'Example' });

  await t.test('registration, password hashing, default categories, login and denied sessions', async () => {
    assert.equal((await request('GET', '/contacts')).status, 401);
    assert.equal((await request('POST', '/auth/login', { email: 'invalid@example.test', password }, null, { Origin: 'https://foreign.example' })).status, 403);
    for (const Origin of ['http://127.0.0.1:5174', 'https://127.0.0.1:5173']) {
      const rejected = await request('POST', '/auth/register', {}, null, { Origin });
      assert.equal(rejected.status, 403);
      assert.equal(rejected.allowedOrigin, null);
    }
    a = await register('Alpha', 'http://127.0.0.1:5173');
    b = await register('Beta');
    const [stored] = await query('SELECT password FROM `User` WHERE user_id = ?', [a.userId]);
    assert.match(stored.password, /^\$2b\$/);
    assert.notEqual(stored.password, password);
    assert.equal((await request('POST', '/auth/register', { name: 'Duplicate', email: a.email, password })).status, 409);
    assert.equal((await request('POST', '/auth/login', { email: a.email, password: 'wrong' })).status, 401);
    assert.equal((await request('POST', '/auth/login', { email: a.email, password })).status, 200);
    const expired = jwt.sign({}, process.env.JWT_SECRET, { subject: String(a.userId), issuer: 'connectly', expiresIn: -20 });
    assert.equal((await request('GET', '/auth/me', null, null, { Authorization: 'Bearer ' + expired })).status, 401);
    assert.equal((await request('GET', '/auth/me', null, a.session)).value.data.email, a.email);
  });

  await t.test('table constraints reject invalid values, duplicates and cross-owner categories', async () => {
    const direct = 'INSERT INTO Contact (name, phone, email, birthday, user_id, category_id) VALUES (?, ?, ?, ?, ?, ?)';
    await assert.rejects(query(direct, ['Invalid', '1234567890', null, null, a.userId, a.category]), { code: 'ER_CHECK_CONSTRAINT_VIOLATED' });
    await assert.rejects(query(direct, ['Invalid', '9000000002', 'invalid', null, a.userId, a.category]), { code: 'ER_CHECK_CONSTRAINT_VIOLATED' });
    await assert.rejects(query(direct, ['Invalid', '9000000002', null, '2100-01-01', a.userId, a.category]), { code: 'ER_SIGNAL_EXCEPTION' });
    await assert.rejects(query(direct, ['Invalid', '9000000002', null, null, a.userId, b.category]), { code: 'ER_NO_REFERENCED_ROW_2' });
    await assert.rejects(query(direct, ['Invalid', '9000000002', null, null, a.userId, null]), { code: 'ER_BAD_NULL_ERROR' });
    assert.equal((await request('POST', '/contacts', { ...form(), birthday: '2100-01-01' }, a.session)).status, 422);
  });

  await t.test('contact CRUD, paging, pinned favourites and isolation', async () => {
    const created = await request('POST', '/contacts', { ...form(), user_id: b.userId }, a.session);
    assert.equal(created.status, 201, JSON.stringify(created.value));
    contact = created.value.data;
    assert.equal(contact.user_id, a.userId);
    assert.equal((await request('POST', '/contacts', form(), a.session)).status, 409);
    assert.equal((await request('POST', '/contacts', { ...form(), phone: '9000000099', category_id: b.category }, a.session)).status, 422);
    const other = await request('POST', '/contacts', { ...form(), name: 'Second', phone: '9000000002' }, a.session);
    secondId = other.value.data.contact_id;
    const path = '/contacts/' + contact.contact_id;
    assert.equal((await request('GET', path, null, b.session)).status, 404);
    assert.equal((await request('PUT', path, form(), b.session)).status, 404);
    assert.equal((await request('DELETE', path, null, b.session)).status, 404);
    assert.equal((await request('PATCH', path + '/favorite', null, b.session)).status, 404);
    assert.equal((await request('POST', '/contacts', { ...form(), category_id: b.category }, b.session)).status, 201);
    const old = contact.updated_at;
    await assert.rejects(query("UPDATE Contact SET birthday = '2100-01-01' WHERE user_id = ? AND contact_id = ?", [a.userId, contact.contact_id]), { code: 'ER_SIGNAL_EXCEPTION' });
    const updated = await request('PUT', path, { ...form(), name: 'Ananya Edited' }, a.session);
    assert.equal(updated.status, 200);
    assert.notEqual(updated.value.data.updated_at, old);
    const star = await request('PATCH', path + '/favorite', null, a.session);
    assert.equal(star.value.data.is_favourite, 1);
    assert.equal((await request('GET', '/contacts?limit=1&sort=name-desc', null, a.session)).value.data[0].contact_id, contact.contact_id);
    assert.equal((await request('GET', '/contacts?limit=1&page=2', null, a.session)).value.data[0].contact_id, secondId);
    assert.equal((await request('GET', '/contacts?search=ananya%40example.test', null, a.session)).value.data.length, 2);
    assert.equal((await request('GET', '/contacts?search=9000000002', null, a.session)).value.data[0].contact_id, secondId);
    assert.equal((await request('GET', '/contacts?search=%25', null, a.session)).value.meta.total, 0);
    const initial = await request('GET', '/contacts?initial=a&search=ananya%40example.test&favourite=true', null, a.session);
    assert.equal(initial.status, 200);
    assert.equal(initial.value.meta.total, 1);
    assert.match(initial.value.data[0].name, /^A/);
    assert.equal((await request('GET', '/contacts?initial=S&favourite=true', null, a.session)).value.meta.total, 0);
    assert.equal((await request('GET', '/contacts?initial=%25', null, a.session)).status, 422);
  });

  await t.test('category CRUD, uniqueness and deletion restriction', async () => {
    const created = await request('POST', '/categories', { category_name: 'Integration Team' }, a.session);
    assert.equal(created.status, 201);
    newCategory = created.value.data.category_id;
    assert.equal((await request('POST', '/categories', { category_name: 'Integration Team' }, a.session)).status, 409);
    assert.equal((await request('PUT', '/categories/' + newCategory, { category_name: 'Renamed Team' }, a.session)).status, 200);
    assert.equal((await request('DELETE', '/categories/' + newCategory, null, b.session)).status, 404);
    assert.equal((await request('DELETE', '/categories/' + a.category, null, a.session)).status, 409);
    assert.equal((await request('DELETE', '/categories/' + newCategory, null, a.session)).status, 204);
  });

  await t.test('photo upload, validated content, ownership and removal', async () => {
    const makeBody = (bytes, remove = false) => {
      const body = new FormData();
      for (const [key, value] of Object.entries(form())) body.append(key, String(value));
      if (bytes) body.append('photo', new Blob([bytes], { type: 'image/png' }), 'photo.png');
      if (remove) body.append('remove_photo', 'true');
      return body;
    };
    const path = '/contacts/' + contact.contact_id;
    assert.equal((await request('PUT', path, makeBody('not an image'), a.session)).status, 422);
    assert.equal((await request('PUT', path, makeBody(Buffer.alloc(5 * 1024 * 1024 + 1)), a.session)).status, 413);
    const png = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#2563eb' } }).png().toBuffer();
    const updated = await request('PUT', path, makeBody(png), a.session);
    assert.equal(updated.status, 200, JSON.stringify(updated.value));
    photoUrl = updated.value.data.photo_url.replace(/^\/api/, '');
    assert.equal((await request('GET', photoUrl, null, b.session)).status, 404);
    const image = await request('GET', photoUrl, null, a.session);
    assert.equal(image.status, 200);
    assert.equal((await sharp(image.value).metadata()).format, 'webp');
    assert.equal((await request('PUT', path, makeBody(null, true), a.session)).value.data.photo_url, null);
    assert.equal((await request('GET', photoUrl, null, a.session)).status, 404);
  });

  await t.test('all live reports, SQL objects, birthdays and indexes', async () => {
    await query('UPDATE Contact SET birthday = CURRENT_DATE() - INTERVAL 20 YEAR WHERE user_id = ? AND contact_id = ?', [a.userId, contact.contact_id]);
    const dashboard = await request('GET', '/dashboard/stats', null, a.session);
    assert.equal(dashboard.status, 200);
    assert.equal(Number(dashboard.value.data.contacts), 2);
    assert.equal((await request('GET', '/dashboard/recent', null, a.session)).value.data.length, 2);
    assert.equal((await request('GET', '/dashboard/birthdays', null, a.session)).value.data[0].days_until, 0);
    const analytics = await request('GET', '/analytics', null, a.session);
    assert.equal(analytics.status, 200, JSON.stringify(analytics.value));
    assert.equal(analytics.value.data.monthly.length, 12);
    assert.equal(analytics.value.data.monthly.at(-1).cumulative, 2);
    for (const report of ['category-count', 'monthly-contacts', 'missing-email', 'stale-contacts', 'upcoming-birthdays', 'favourites', 'activity', 'active-days']) {
      const result = await request('GET', '/reports/' + report, null, a.session);
      assert.equal(result.status, 200, report + ' ' + JSON.stringify(result.value));
      assert.ok(Array.isArray(result.value.data));
    }
    const [view] = await query('SELECT category_name FROM vw_contact_summary WHERE user_id = ? AND contact_id = ?', [a.userId, contact.contact_id]);
    assert.ok(view.category_name);
    const [counts] = await query('CALL contact_count_by_category(?)', [a.userId]);
    assert.equal(counts.reduce((sum, item) => sum + Number(item.contact_count), 0), 2);
    const indexes = await query('SHOW INDEX FROM Contact');
    for (const name of ['ix_contact_user_name', 'ix_contact_category', 'ix_contact_user_birthday']) assert.ok(indexes.some(index => index.Key_name === name));
  });

  await t.test('CSV import and bulk removal roll back, export escapes formulas, trigger history survives deletion', async () => {
    const csv = lines => {
      const data = new FormData();
      data.append('file', new Blob([lines.join('\n')], { type: 'text/csv' }), 'contacts.csv');
      return data;
    };
    const header = 'name,phone,email,address,category,birthday,is_favourite';
    const first = '=Example,9000000003,,Indore,College,,false';
    const bad = 'Duplicate,9000000001,,Indore,College,,false';
    assert.equal((await request('POST', '/contacts/import', csv([header, first, bad]), a.session)).status, 409);
    assert.equal((await request('GET', '/contacts?search=9000000003', null, a.session)).value.meta.total, 0);
    assert.equal((await request('POST', '/contacts/import', csv([header, first]), a.session)).status, 201);
    assert.match((await request('GET', '/contacts/export', null, a.session)).value, /"'=Example"/);
    const foreign = (await request('GET', '/contacts', null, b.session)).value.data[0];
    assert.equal((await request('POST', '/contacts/bulk-delete', { ids: [secondId, foreign.contact_id] }, a.session)).status, 404);
    assert.equal((await request('GET', '/contacts/' + secondId, null, a.session)).status, 200);
    assert.equal((await request('POST', '/contacts/bulk-delete', { ids: [secondId, contact.contact_id] }, a.session)).status, 204);
    const history = (await request('GET', '/activity', null, a.session)).value.data;
    for (const action of ['INSERT', 'UPDATE', 'DELETE']) assert.ok(history.some(row => row.contact_id === contact.contact_id && row.action === action));
    assert.ok(history.some(row => row.contact_name === 'Second' && row.action === 'DELETE'));
    assert.equal((await request('GET', '/contacts/' + contact.contact_id, null, a.session)).status, 404);
  });

  await t.test('profile, password session revocation, logout and user cascades', async () => {
    assert.equal((await request('PATCH', '/auth/me', { name: 'New Name' }, a.session)).value.data.name, 'New Name');
    const updated = await request('PATCH', '/auth/password', { current_password: password, password: password + 'new' }, a.session);
    assert.equal(updated.status, 204);
    assert.equal((await request('GET', '/auth/me', null, a.session)).status, 401);
    const logout = await request('POST', '/auth/logout', null, updated.cookie.split(';')[0]);
    assert.equal(logout.status, 204);
    assert.match(logout.cookie, /Expires=Thu, 01 Jan 1970/);
    await query('DELETE FROM `User` WHERE user_id = ?', [b.userId]);
    for (const table of ['Contact', 'Category', 'Activity_Log']) {
      const [row] = await query('SELECT COUNT(*) AS total FROM ' + table + ' WHERE user_id = ?', [b.userId]);
      assert.equal(Number(row.total), 0);
    }
  });

  await t.test('one-click demos start with 100 editable contacts and isolated data', async () => {
    const openDemo = async () => {
      const response = await request('POST', '/auth/demo');
      assert.equal(response.status, 201, JSON.stringify(response.value));
      const owner = response.value.data;
      owners.push(owner.user_id);
      assert.equal(owner.password, undefined);
      return { owner, session: response.cookie.split(';')[0] };
    };
    const first = await openDemo();
    const second = await openDemo();
    assert.notEqual(first.owner.user_id, second.owner.user_id);
    const me = await request('GET', '/auth/me', null, first.session);
    assert.equal(me.value.data.user_id, first.owner.user_id);

    const firstPage = await request('GET', '/contacts?limit=100', null, first.session);
    assert.equal(firstPage.status, 200);
    assert.equal(firstPage.value.meta.total, 100);
    assert.equal(firstPage.value.data.length, 100);
    const numbers = firstPage.value.data.map(row => row.phone);
    assert.equal(new Set(numbers).size, 100);
    assert.ok(numbers.every(phone => /^[6-9][0-9]{9}$/.test(phone)));
    assert.ok(firstPage.value.data.some(row => row.name === 'Aarav Sharma'));
    assert.ok(firstPage.value.data.some(row => row.name === 'Zoya Mirza'));
    const sample = firstPage.value.data[0];
    const detailPath = '/contacts/' + sample.contact_id;
    assert.equal((await request('GET', detailPath, null, second.session)).status, 404);
    const counts = await request('GET', '/dashboard/stats', null, first.session);
    assert.equal(Number(counts.value.data.contacts), 100);
    assert.equal(Number(counts.value.data.categories), 5);
    assert.ok(Number(counts.value.data.favourites) > 0);
    assert.ok((await request('GET', '/dashboard/birthdays', null, first.session)).value.data.length > 0);
    assert.equal((await request('DELETE', detailPath, null, first.session)).status, 204);
    assert.equal((await request('GET', '/contacts', null, first.session)).value.meta.total, 99);
    assert.equal((await request('GET', '/contacts', null, second.session)).value.meta.total, 100);
    assert.equal((await request('POST', '/contacts', {
      name: 'Demo Edit Check', phone: '9000000088', category_id: sample.category_id,
    }, first.session)).status, 201);
    assert.equal((await request('GET', '/contacts', null, first.session)).value.meta.total, 100);
  });
});
