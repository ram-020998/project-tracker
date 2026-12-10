import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: '.', testMatch: ['probe.spec.ts', 'harness.spec.ts'], timeout: 900000, expect: { timeout: 4000 }, reporter: 'line', use: { headless: true } });
