/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// VITE_BASE sets the public base path, e.g. '/fantasy-schedule/' for GitHub Pages.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    base: process.env.VITE_BASE ?? env.VITE_BASE ?? '/',
    plugins: [react()],
    test: { environment: 'node', include: ['src/**/*.test.ts'] },
  }
})
