import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative paths let the built site run from any folder or static host.
  base: './',
  // Let tests read the stylesheets.
  test: { css: true },
  build: {
    // Three.js alone is larger than Vite's default warning size.
    chunkSizeWarningLimit: 900,
    rolldownOptions: { input: ['index.html', 'knight-bridge.html', 'ui-kit.html'] },
  },
})
