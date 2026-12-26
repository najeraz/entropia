// SPDX-License-Identifier: GPL-3.0-only
import { gemini } from '@/lib/platforms/gemini';
import { mountPanel } from '@/ui/mount';
import '@/ui/style.css';

export default defineContentScript({
  matches: ['https://gemini.google.com/*'],
  // Not in the manifest: registered once the person allows the site.
  registration: 'runtime',
  cssInjectionMode: 'ui',
  main: (ctx) => mountPanel(ctx, gemini),
});
