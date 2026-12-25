import { defineConfig, devices } from '@playwright/test';

// Its own ports and database, so a running development server is left alone.
const API = 3190;
const SITE = 3191;

export default defineConfig({
  testDir: 'e2e',
  // Only the demo is served from a folder. See playwright.demo.config.ts.
  testIgnore: 'pages.spec.ts',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  use: { baseURL: `http://localhost:${SITE}`, trace: 'on-first-retry', reducedMotion: 'reduce' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] }, testMatch: 'browse.spec.ts' },
  ],
  webServer: [
    {
      command: 'node e2e/server.ts',
      port: API,
      env: { PORT: String(API), CLIENT_ORIGINS: `http://localhost:${SITE}`, AUTH_RATE_LIMIT: '1000' },
    },
    {
      command: `npm run build -w client && npm run preview -w client -- --port ${SITE}`,
      port: SITE,
      timeout: 120_000,
      env: { API_PROXY: `http://localhost:${API}` },
    },
  ],
});
