// SPDX-License-Identifier: GPL-3.0-only
import { defineConfig } from 'wxt';
import preact from '@preact/preset-vite';

export default defineConfig({
  srcDir: 'src',
  manifest: {
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    // Local storage only: no server, no accounts, no telemetry.
    permissions: ['storage'],
    // Supported platforms only. Each new platform is added here and in its
    // content script.
    host_permissions: ['https://claude.ai/*', 'https://chatgpt.com/*'],
  },
  vite: () => ({
    plugins: [preact()],
  }),
});
