import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e',
  use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:3130', trace: 'retain-on-failure' },
  webServer: { command: 'npm run start -- --port 3130 --hostname localhost', url: 'http://localhost:3130', timeout: 40_000 },
});
