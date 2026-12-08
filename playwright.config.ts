import { defineConfig, devices } from '@playwright/test';

// PW_CHANNEL=chrome runs the tests in an installed Chrome instead of Playwright's Chromium.
const channel = process.env.PW_CHANNEL || 'chromium';

export default defineConfig({
  testDir: './tests',
  // One worker. Parallel headless WebGL contexts fight over the GPU, frame time
  // collapses, and timed gameplay tests start to flake.
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // Tests run against the production build. The dev server is not what players get.
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  projects: [
    {
      name: 'desktop',
      // The 'chromium' channel is the full browser, which renders headless on the GPU.
      // Playwright's default headless shell falls back to slow CPU rendering.
      use: { ...devices['Desktop Chrome'], channel, viewport: { width: 1280, height: 720 } },
    },
    {
      // Phone size, pixel ratio and touch, on the same Chromium. Check Safari itself on a real iPhone.
      name: 'phone',
      use: { ...devices['iPhone 13 landscape'], defaultBrowserType: 'chromium', channel },
    },
  ],
});
