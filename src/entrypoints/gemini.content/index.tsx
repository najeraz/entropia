// SPDX-License-Identifier: GPL-3.0-only
import { gemini } from '@/lib/platforms/gemini';
import { mountPanel } from '@/ui/mount';
import '@/ui/style.css';

export default defineContentScript({
  matches: ['https://gemini.google.com/*'],
  cssInjectionMode: 'ui',
  main: (ctx) => mountPanel(ctx, gemini),
});
