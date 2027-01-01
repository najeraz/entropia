// SPDX-License-Identifier: GPL-3.0-only
import { copilot } from '@/lib/platforms/copilot';
import { mountPanel } from '@/ui/mount';
import '@/ui/style.css';

export default defineContentScript({
  matches: ['https://copilot.microsoft.com/*', 'https://copilot.com/*'],
  // Not in the manifest: registered once the person allows the site.
  registration: 'runtime',
  cssInjectionMode: 'ui',
  main: (ctx) => mountPanel(ctx, copilot),
});
