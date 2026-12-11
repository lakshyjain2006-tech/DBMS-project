import { expect, test } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { pool, query } from '../server/config/db.js';
import { createApp } from '../server/app.js';

const stamp = randomBytes(5).toString('hex');
const email = 'browser-' + stamp + '@example.test';
const password = 'Browser-' + stamp + '8';
const screenshotDir = process.env.CONNECTLY_SCREENSHOTS;
const owners = [];
let server;

test.beforeAll(async () => {
  process.env.COOKIE_SECURE = 'false';
  const url = new URL(process.env.APP_ORIGIN);
  await new Promise((resolve, reject) => {
    server = createApp().listen(Number(url.port), url.hostname, resolve);
    server.on('error', reject);
  });
});

test.afterAll(async () => {
  try {
    for (const email of owners) {
      await query('DELETE FROM `User` WHERE email = ?', [email]);
    }
  } finally {
    try {
      if (server) {
        const closed = new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        server.closeAllConnections();
        await closed;
      }
    } finally {
      await pool.end();
    }
  }
});

async function snapshot(page, file) {
  if (!screenshotDir) return;
  await mkdir(screenshotDir, { recursive: true });
  await page.mouse.move(1, 1);
  await page.evaluate(async () => { await document.fonts.ready; });
  await page.screenshot({ path: screenshotDir + '/' + file + '.png', animations: 'disabled', style: '.toast-stack { visibility: hidden }' });
}

test('desktop contact workflows, all pages, and mobile navigation', async ({ page }) => {
  const clientErrors = [];
  page.on('pageerror', error => clientErrors.push(error.message));
  owners.push(email);
  await page.goto('/register');
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await page.getByLabel('Full name').fill('Manthan Bhawsar');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back, Manthan' })).toBeVisible();

  await page.getByRole('link', { name: 'All Contacts', exact: true }).click();
  await expect(page.getByText('No contacts yet')).toBeVisible();
  await page.getByRole('button', { name: 'Add contact', exact: true }).first().click();
  let modal = page.getByRole('dialog');
  await modal.getByLabel('Full name').fill('Ananya Shah');
  await modal.getByLabel('Phone number').fill('123');
  await modal.getByRole('button', { name: 'Add contact' }).click();
  await expect(modal.getByText('Enter a valid 10-digit Indian mobile number.')).toBeVisible();
  await modal.getByLabel('Phone number').fill('9000000201');
  await modal.getByLabel('Email', { exact: true }).fill('ananya@example.test');
  await modal.getByLabel('Category').selectOption({ label: 'Friends' });
  await modal.getByLabel('Birthday').fill(new Date().toISOString().slice(0, 10));
  await modal.getByLabel('Notes').fill('Met at the Indore book fair.');
  await snapshot(page, 'add-contact');
  await modal.getByRole('button', { name: 'Add contact' }).click();
  await expect(page.getByRole('link', { name: /Ananya Shah/ })).toBeVisible();

  await page.getByLabel('Search contacts', { exact: true }).fill('9000000201');
  await expect(page.getByRole('link', { name: /Ananya Shah/ })).toBeVisible();
  await page.getByLabel('Filter by category').selectOption({ label: 'Family' });
  await expect(page.getByText('No matching contacts')).toBeVisible();
  await page.getByLabel('Filter by category').selectOption('');
  await page.getByRole('button', { name: 'Grid view' }).click();
  await expect(page.getByRole('article').getByRole('link', { name: 'Ananya Shah' })).toBeVisible();
  await page.getByRole('button', { name: 'Mark as favourite: Ananya Shah' }).click();
  await page.getByRole('link', { name: 'Favourites', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Ananya Shah' })).toBeVisible();
  await page.getByRole('link', { name: 'Ananya Shah' }).click();
  await expect(page.getByText('Met at the Indore book fair.')).toBeVisible();
  await snapshot(page, 'contact-details');
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  modal = page.getByRole('dialog');
  await modal.getByLabel('Full name').fill('Ananya Shah Updated');
  await snapshot(page, 'edit-contact');
  await modal.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Ananya Shah Updated' })).toBeVisible();

  await page.getByRole('link', { name: 'Categories', exact: true }).click();
  await page.getByRole('button', { name: 'Delete Friends' }).click();
  modal = page.getByRole('dialog');
  await modal.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(modal.getByRole('alert')).toContainText('Move or delete the contacts');
  await modal.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Add category' }).click();
  modal = page.getByRole('dialog');
  await modal.getByLabel('Category name').fill('Neighbours');
  await modal.getByRole('button', { name: 'Create category' }).click();
  await expect(page.getByRole('link', { name: 'Neighbours', exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Analytics', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Contact growth' })).toBeVisible();
  await page.getByRole('link', { name: 'Reports', exact: true }).click();
  await page.getByRole('button', { name: 'Upcoming birthdays' }).click();
  await expect(page.getByRole('row', { name: /Ananya Shah Updated/ })).toContainText('Today');
  await page.getByRole('button', { name: 'Show SQL' }).click();
  await expect(page.locator('pre')).toContainText('WHERE user_id = ?');
  await page.getByRole('button', { name: 'Hide SQL' }).click();

  await page.getByRole('button', { name: 'Notifications' }).click();
  await page.getByRole('link', { name: /Ananya Shah Updated/ }).first().click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  modal = page.getByRole('dialog');
  await snapshot(page, 'delete-contact');
  await modal.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('No contacts yet')).toBeVisible();

  await page.getByRole('link', { name: 'Activity History', exact: true }).click();
  await expect(page.getByText('Deleted Ananya Shah Updated')).toBeVisible();
  await snapshot(page, 'activity');
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Light', exact: true }).click();
  await page.getByRole('button', { name: 'Table', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Table', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back, Manthan' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  expect(clientErrors).toEqual([]);
});

test('one-click demo, compact contact tables, and responsive navigation', async ({ page }) => {
  await page.goto('/login');
  const signIn = page.getByRole('button', { name: 'Sign in', exact: true });
  const demo = page.getByRole('button', { name: 'Try demo account' });
  await expect(demo).toBeVisible();
  expect((await demo.boundingBox()).y).toBeGreaterThan((await signIn.boundingBox()).y);
  await snapshot(page, 'login');
  const demoResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/auth/demo');
  await demo.click();
  const response = await demoResponse;
  expect(response.status()).toBe(201);
  owners.push((await response.json()).data.email);
  await expect(page.getByRole('link', { name: /100 Total contacts/ })).toBeVisible();
  await expect(page.getByText('Birthday today').first()).toBeVisible();
  await expect(page.locator('.recent-table').getByRole('columnheader', { name: 'Added' })).toBeVisible();
  await expect(page.locator('.overview-grid .distribution-list').getByText('Friends', { exact: true })).toBeVisible();
  await snapshot(page, 'dashboard');
  await page.getByRole('link', { name: 'All Contacts', exact: true }).click();
  await expect(page.getByText('Showing 1–12 of 100')).toBeVisible();
  const contactTable = page.locator('.contacts-table');
  for (const column of ['Name', 'Email', 'Phone', 'Category', 'Favourite', 'Last updated']) {
    await expect(contactTable.getByRole('columnheader', { name: column, exact: true })).toBeVisible();
  }
  await snapshot(page, 'contacts');
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText('Showing 13–24 of 100')).toBeVisible();
  const firstLetter = page.getByLabel('Filter by first letter');
  await firstLetter.selectOption('Z');
  await expect(page.getByText('Showing 1–2 of 2')).toBeVisible();
  await expect(contactTable.getByRole('link', { name: 'Zoya Mirza' })).toBeVisible();
  await firstLetter.selectOption('');
  await expect(page.getByText('Showing 1–12 of 100')).toBeVisible();
  await page.getByLabel('Sort contacts').selectOption('newest');
  await expect(page.getByText('Showing 1–12 of 100')).toBeVisible();
  await page.getByLabel('Global search').fill('Aarav');
  await expect(page.locator('.popover.search').getByRole('link', { name: /Aarav Sharma/ })).toBeVisible();
  await page.getByRole('textbox', { name: 'Global search', exact: true }).press('Escape');
  await page.getByRole('button', { name: 'Clear global search' }).click();
  await page.getByRole('link', { name: 'Favourites', exact: true }).click();
  const favouriteList = page.locator('.favourite-list');
  await expect(favouriteList.getByRole('link', { name: 'Call Aarav Sharma' })).toHaveAttribute('href', /^tel:\+91\d{10}$/);
  await expect(favouriteList.getByRole('link', { name: /Email / }).first()).toHaveAttribute('href', /^mailto:/);
  await snapshot(page, 'favourites');
  await page.getByRole('link', { name: 'Reports', exact: true }).click();
  await expect(page.getByRole('row', { name: /Friends/ })).toBeVisible();
  await snapshot(page, 'reports');
  await page.getByRole('link', { name: 'Show SQL' }).click();
  await expect(page.locator('.sql-code')).toContainText('CALL contact_count_by_category');
  await page.getByRole('link', { name: 'Live SQL Query', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Live SQL Query' })).toBeVisible();
  await expect(page.getByLabel('SQL statement')).toContainText('CALL contact_count_by_category');
  await expect(page.locator('.sql-status')).toHaveText('5 rows');
  await page.getByRole('navigation', { name: 'Preset queries' }).getByRole('button', { name: 'Missing email' }).click();
  await expect(page.getByLabel('SQL statement')).toContainText('email IS NULL');
  const rerun = page.waitForResponse(response => new URL(response.url()).pathname === '/api/reports/missing-email');
  await page.getByRole('button', { name: 'Run query' }).click();
  expect((await rerun).status()).toBe(200);
  await expect(page.getByRole('table').getByRole('row', { name: /Aarav Sharma/ })).toBeVisible();
  await page.getByRole('link', { name: 'Analytics', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Contact growth' })).toBeVisible();
  await snapshot(page, 'analytics');
  await page.setViewportSize({ width: 820, height: 850 });
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(820);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  const birthdayChart = page.locator('.chart-panel').filter({ has: page.getByRole('heading', { name: 'Birthdays by month' }) });
  await birthdayChart.scrollIntoViewIfNeeded();
  await expect(birthdayChart.locator('.recharts-bar')).toBeVisible();
  await page.getByRole('button', { name: 'Back to top' }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('button', { name: 'Close menu' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(page.getByRole('link', { name: /100 Total contacts/ })).toBeVisible();
  await snapshot(page, 'mobile-dashboard');

  await page.setViewportSize({ width: 320, height: 640 });
  await page.getByRole('button', { name: 'Add contact', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.locator('.form-grid').evaluate(form => getComputedStyle(form).gridTemplateColumns.split(' ').length)).toBe(1);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('link', { name: 'All Contacts', exact: true }).click();
  await expect(page.getByText('Showing 1–12 of 100')).toBeVisible();
  const narrowTable = page.locator('.table-scroll');
  expect(await narrowTable.evaluate(table => table.scrollWidth)).toBeLessThanOrEqual(await narrowTable.evaluate(table => table.clientWidth));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await expect(narrowTable.locator('.contact-phone').first()).toBeVisible();
  await expect(narrowTable.locator('.contact-mobile-category').first()).toBeVisible();
  await page.getByRole('button', { name: 'Grid view' }).click();
  const firstCard = page.locator('.contact-card').first();
  await firstCard.getByLabel(/Actions for/).click();
  const actions = firstCard.locator('.row-menu .popover');
  await expect(actions).toBeVisible();
  await expect.poll(async () => (await actions.boundingBox()).x).toBeGreaterThanOrEqual(8);
  const actionBounds = await actions.boundingBox();
  expect(actionBounds.x + actionBounds.width).toBeLessThanOrEqual(320);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Notifications' }).click();
  const reminders = await page.locator('.popover.notifications').boundingBox();
  expect(reminders.x).toBeGreaterThanOrEqual(0);
  expect(reminders.x + reminders.width).toBeLessThanOrEqual(320);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/analytics');
  await expect(birthdayChart.locator('.recharts-bar')).toBeVisible();
  await page.goto('/sql?query=active-days');
  await expect(page.getByLabel('SQL statement')).toContainText('GROUP BY DATE(action_time)');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
