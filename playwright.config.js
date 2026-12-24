import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  testIgnore: '**/passwordless.spec.js',
  fullyParallel: true,
  workers: 2,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4178', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } },
  ],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4178 --strictPort',
    url: 'http://127.0.0.1:4178',
    reuseExistingServer: false,
    env: { VITE_PROMO_CODES_ENABLED: 'true', VITE_MAKERS_ENABLED: 'true', VITE_MAKER_CHECKOUT_ENABLED: 'true', VITE_PASSWORDLESS_ENABLED: 'false', VITE_SUPABASE_URL: 'http://127.0.0.1:54321', VITE_SUPABASE_ANON_KEY: 'local-browser-test-key', VITE_BLOOM_ENABLED: 'true', VITE_GROWTH_ENABLED: 'true', VITE_ACTIVITY_REPORTS_ENABLED: 'true', VITE_BLOOM_SANDBOX_CHECKOUT: 'false', VITE_BUSINESS_JOURNEY_ENABLED: 'true' },
  },
});
