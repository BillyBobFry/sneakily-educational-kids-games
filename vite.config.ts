import { readdirSync } from 'node:fs'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative paths let the built site run from any folder or static host.
  base: './',
  // Let tests read the stylesheets.
  test: { css: true },
  build: {
    // Three.js alone is larger than Vite's default warning size.
    chunkSizeWarningLimit: 900,
    // Every page here is built, so a new game only has to add its own.
    rolldownOptions: { input: readdirSync('.').filter((file) => file.endsWith('.html')) },
  },
})
