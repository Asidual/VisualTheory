import { defineConfig, devices } from '@playwright/test';

// E2E_PORT lets the tests run while another server (e.g. `astro dev`) is using the default port.
const port = Number(process.env.E2E_PORT ?? 4321);

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  // Every test opens its own page: tests of the same file can run on different workers. Without this,
  // the ~1100 tests of lesson.spec.ts ran one after the other on a single worker (13 of the 15 minutes).
  fullyParallel: true,
  // On CI a test that fails once is retried: a pass on retry is reported as flaky, not hidden.
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: `http://localhost:${port}`, trace: 'on-first-retry' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build && npm run preview -- --port ${port}`,
    url: `http://localhost:${port}/it/`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
});
