import { defineConfig, devices } from '@playwright/test';

// E2E_PORT lets the tests run while another server (e.g. `astro dev`) is using the default port.
const port = Number(process.env.E2E_PORT ?? 4321);

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  use: { baseURL: `http://localhost:${port}`, trace: 'on-first-retry' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build && npm run preview -- --port ${port}`,
    url: `http://localhost:${port}/it/`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
});
