/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { svelteTesting } from '@testing-library/svelte/vite';
import { defineConfig } from 'vite';

/**
 * Exact copy of `FamilyLedgerSecurityHeadersPolicy` (backend/infrastructure/sam/template.yaml).
 * `vite preview` serves the production build behind it, so CSP regressions show up locally.
 */
const CLOUDFRONT_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "connect-src 'self' https://*.execute-api.*.amazonaws.com https://cognito-idp.*.amazonaws.com https://*.amazoncognito.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

export default defineConfig({
  // svelteTesting(): browser export conditions + auto-cleanup, active only under Vitest.
  plugins: [tailwindcss(), svelte(), ...(process.env['VITEST'] ? [svelteTesting()] : [])],
  resolve: {
    alias: {
      $lib: fileURLToPath(new URL('./src/lib', import.meta.url)),
      '@app': fileURLToPath(new URL('./src/app', import.meta.url)),
    },
  },
  server: { port: 4200, strictPort: true },
  preview: {
    port: 4200,
    strictPort: true,
    headers: { 'Content-Security-Policy': CLOUDFRONT_CSP },
  },
  build: {
    target: 'es2023',
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.spec.ts'],
  },
});
