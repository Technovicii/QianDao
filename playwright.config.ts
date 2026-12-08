import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://127.0.0.1:3000' },
  webServer: {
    command: 'npm run start',
    url: 'http://127.0.0.1:3000',
    env: {
      QIANDAO_DEMO: '1',
      QIANDAO_HOST: '127.0.0.1',
      QIANDAO_PORT: '3000',
      // Every browser context shares the loopback address, so the per-address
      // request budget is raised for this isolated test server only.
      QIANDAO_RATE_LIMIT: '3000',
    },
    reuseExistingServer: false,
  },
  workers: 1,
});
