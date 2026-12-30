import { defineConfig } from '@playwright/test'

const address = 'http://localhost:4174'

/**
 * Opens the built site in a real browser. Keep the version of @playwright/test
 * in step with the browser in Claude Code's cloud sessions, which can't download another.
 */
export default defineConfig({
  testDir: 'browser-tests',
  outputDir: 'test-results',
  forbidOnly: Boolean(process.env.CI),
  // Without a graphics card, drawing in 3D is slow.
  timeout: 90_000,
  expect: { timeout: 45_000 },
  fullyParallel: true,
  workers: 2,
  use: {
    baseURL: address,
    // The smallest phone in UX-38.
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npx vite build && npx vite preview --port 4174 --strictPort',
    url: address,
    timeout: 120_000,
  },
})
