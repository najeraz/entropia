// SPDX-License-Identifier: GPL-3.0-only
import { defineConfig } from 'vitest/config';
import { WxtVitest } from 'wxt/testing/vitest-plugin';

export default defineConfig({
  plugins: [WxtVitest()],
  // e2e/ holds Playwright tests (npm run e2e).
  test: { exclude: ['e2e/**', 'node_modules/**'] },
});
