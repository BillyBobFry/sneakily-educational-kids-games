import { defineConfig } from 'vite'

export default defineConfig({
  // Relative paths let the built site run from any folder or static host.
  base: './',
  // Three.js alone is larger than Vite's default warning size.
  build: { chunkSizeWarningLimit: 900 },
})
