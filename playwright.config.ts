// SPDX-License-Identifier: GPL-3.0-only
import { defineConfig } from '@playwright/test';

/**
 * End-to-end tests: load the built extension (.output/chrome-mv3, run
 * `npm run build` first) in Chromium and drive it on local copies of
 * claude.ai and chatgpt.com that reproduce the real sites' markup.
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  workers: 1,
  reporter: 'list',
  use: { trace: 'off' },
});
