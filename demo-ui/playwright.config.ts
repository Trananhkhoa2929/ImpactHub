import { defineConfig, devices } from '@playwright/test';

// Dedicated servers: never reuse a running development or deployed application.
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }], ['junit', { outputFile: 'test-results/junit.xml' }]],
  use: {
    baseURL: 'http://127.0.0.1:34101',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{
    name: 'chromium',
    use: { ...devices['Desktop Chrome'], ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}) },
  }],
  webServer: [
    {
      command: 'node e2e/support/api-server.mjs',
      url: 'http://127.0.0.1:34102/api/health',
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: 'node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 34101',
      url: 'http://127.0.0.1:34101/login',
      reuseExistingServer: false,
      timeout: 120_000,
      // The hosted-sandbox run uses the default donation form; the other run also tests the optional VNPay choice.
      env: { NEXT_PUBLIC_SHOW_VNPAY_DONATION: String(process.env.IMPACTHUB_E2E_HOSTED_SANDBOX !== '1'), IMPACTHUB_API_URL: 'http://127.0.0.1:34102', IMPACTHUB_NEXT_DIST_DIR: '.next-playwright' },
    },
  ],
});
