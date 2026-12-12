// SPDX-License-Identifier: GPL-3.0-only
import { defineConfig } from 'wxt';
import preact from '@preact/preset-vite';

export default defineConfig({
  srcDir: 'src',
  manifest: {
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    // Solo almacenamiento local: sin servidor, sin cuentas, sin telemetría.
    permissions: ['storage'],
    // Solo las plataformas soportadas. Cada plataforma nueva se añade aquí y en
    // su content script.
    host_permissions: ['https://claude.ai/*', 'https://chatgpt.com/*'],
  },
  vite: () => ({
    plugins: [preact()],
  }),
});
