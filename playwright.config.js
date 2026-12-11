import { defineConfig } from '@playwright/test';
import { randomBytes } from 'node:crypto';

const port = Number(process.env.BROWSER_TEST_PORT || 4175);
const url = 'http://127.0.0.1:' + port;
process.env.APP_ORIGIN = url;
process.env.JWT_SECRET ||= randomBytes(40).toString('hex');

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  workers: 1,
  use: {
    baseURL: url,
    trace: 'retain-on-failure',
    channel: process.env.BROWSER_CHANNEL || undefined,
    viewport: { width: 1440, height: 1000 },
  },
});
