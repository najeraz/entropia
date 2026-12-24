// SPDX-License-Identifier: GPL-3.0-only
import { defineConfig } from 'wxt';
import preact from '@preact/preset-vite';

export default defineConfig({
  srcDir: 'src',
  manifest: {
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    // Without an `action` Chrome draws the toolbar icon greyed out as a
    // disabled entry; declaring one makes it render in full colour.
    action: {
      default_title: '__MSG_extName__',
      default_icon: {
        16: 'icon/16.png',
        32: 'icon/32.png',
        48: 'icon/48.png',
        128: 'icon/128.png',
      },
    },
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
