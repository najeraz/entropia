// SPDX-License-Identifier: GPL-3.0-only
import { defineConfig } from 'wxt';
import preact from '@preact/preset-vite';

export default defineConfig({
  srcDir: 'src',
  hooks: {
    // WXT adds a runtime-registered content script's sites to host_permissions.
    // Gemini must stay optional (a new fixed host would disable the extension
    // for current users until they accept), so take it out again.
    'build:manifestGenerated': (_wxt, manifest) => {
      manifest.host_permissions = (manifest.host_permissions ?? []).filter(
        (h: string) => !h.includes('gemini.google.com') && !h.includes('copilot.') && !h.includes('grok.com'),
      );
    },
  },
  manifest: {
    name: '__MSG_extStoreName__',
    short_name: '__MSG_extName__',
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
    // `scripting` has no install warning; it types the migration text into the
    // destination's prompt box once the person has allowed that site.
    permissions: ['storage', 'scripting', 'activeTab', 'offscreen', 'unlimitedStorage'],
    // WebAssembly (SQLite for chat search) needs 'wasm-unsafe-eval'; scripts stay limited to the extension's own files.
    content_security_policy: { extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'" },
    // Supported platforms only. Each new platform is added here and in its
    // content script.
    host_permissions: ['https://claude.ai/*', 'https://chatgpt.com/*'],
    // Chat-migration destinations. Optional on purpose: a new fixed host would
    // make Chrome disable the extension for current users until they accept.
    // Each one is requested the first time the person picks that destination.
    // Gemini's panel is a content script registered at runtime once the person
    // allows the site (see lib/gemini-site.ts).
    optional_host_permissions: [
      'https://gemini.google.com/*',
      'https://copilot.microsoft.com/*',
      'https://copilot.com/*',
      'https://grok.com/*',
    ],
  },
  vite: () => ({
    plugins: [preact()],
    // Set by the test deliveries so the two extensions can tell whether they come from the same build.
    define: { __BUILD__: JSON.stringify(process.env.BUILD_ID ?? '') },
  }),
});
