import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The bakery's own timezone, so week math is also tested across its clock changes.
process.env.TZ = 'Europe/Amsterdam'

// Separate from vite.config.ts: tests need neither Tailwind nor the service worker build.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    maxWorkers: 2,
    testTimeout: 15_000,
  },
})
