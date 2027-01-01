// SPDX-License-Identifier: GPL-3.0-only
import { grok } from '@/lib/platforms/grok';
import { mountPanel } from '@/ui/mount';
import '@/ui/style.css';

export default defineContentScript({
  matches: ['https://grok.com/*'],
  // Not in the manifest: registered once the person allows the site.
  registration: 'runtime',
  cssInjectionMode: 'ui',
  main: (ctx) => mountPanel(ctx, grok),
});
