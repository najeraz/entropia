// SPDX-License-Identifier: GPL-3.0-only
import { defineConfig } from 'wxt';

// Companion extension of Entropía: downloads the chats of one folder as
// Markdown. Built and published on its own (see docs/features/bulk-download.md).
export default defineConfig({
  srcDir: 'src',
  outDir: '../../.output/bulk-download',
  manifest: {
    name: '__MSG_extName__',
    short_name: '__MSG_extShortName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    action: {
      default_title: '__MSG_extShortName__',
      default_icon: { 16: 'icon/16.png', 32: 'icon/32.png', 48: 'icon/48.png', 128: 'icon/128.png' },
    },
    // `storage` only remembers that the person accepted the notice.
    permissions: ['storage'],
    host_permissions: ['https://claude.ai/*', 'https://chatgpt.com/*'],
  },
});
