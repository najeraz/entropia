// SPDX-License-Identifier: GPL-3.0-only
import { defineConfig } from 'wxt';

// Companion extension of Entropía: downloads the chats of one folder as
// Markdown. Built and published on its own (see docs/features/bulk-download.md).
export default defineConfig({
  srcDir: 'src',
  outDir: '../../.output/bulk-download',
  vite: () => ({
    define: { __BUILD__: JSON.stringify(process.env.BUILD_ID ?? '') },
  }),
  manifest: {
    name: '__MSG_extName__',
    short_name: '__MSG_extShortName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    // Fixes the extension id (hfogjhdlffkbngachekhdilkjmjkobif) of test builds. The
    // Chrome Web Store rejects a `key` on the first upload and assigns its own id, so
    // the store build (BULK_STORE_BUILD=1) leaves it out.
    ...(process.env.BULK_STORE_BUILD ? {} : { key: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAtegpOH/Ywys0d2jHKtYbkszD/4gBPrLe5rVfI+t5EADn0H68rUlOEd/7V6vRy6MBy+ykUp5AyQyqXaWpF9dZyKFmCHQyegviVnvKHxMHlze15E+PzuXEWKKDmkerQ0iiie/2d3V6YJjdSgqvouMzsKZIRxCmmskMMFWoVwOkvZg0XKH70pAXd4bGjCzEh1LPXclMamJpuArBI7oZgmKg5z4LM+tBnc0XGcr2zFXjIxDIf5wqVKlh/aNE/Y3EF/xDst6UE8IKu4V+KPZF4tF73A0RTyDb9sozNyDFDnl2MxCHU6cjgM9u2pD3isPyrMHIgcHyum0HCAB78vnJv+qCzQIDAQAB' }),
    action: {
      default_title: '__MSG_extShortName__',
      default_icon: { 16: 'icon/16.png', 32: 'icon/32.png', 48: 'icon/48.png', 128: 'icon/128.png' },
    },
    // `storage` remembers that the person accepted the notice; `scripting` puts the
    // reader into a claude.ai / chatgpt.com tab that was open before the install.
    permissions: ["storage", "scripting"],
    host_permissions: ['https://claude.ai/*', 'https://chatgpt.com/*'],
  },
});
