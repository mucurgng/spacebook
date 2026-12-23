import {defineConfig} from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173';
export default defineConfig({
  testDir: './tests',
  use: {baseURL, browserName: 'chromium', locale: 'ru-RU', trace: 'retain-on-failure'},
  workers: 1,
  webServer: {
    command: process.env.SPACEBOOK_DIST === '1' ? 'npm start' : 'npm run dev',
    url: baseURL + '/api/meta',
    reuseExistingServer: false,
    timeout: 15000,
  },
});
