// SPDX-License-Identifier: GPL-3.0-only
import { chatgpt } from '@/lib/platforms/chatgpt';
import { mountPanel } from '@/ui/mount';
import '@/ui/style.css';

export default defineContentScript({
  matches: ['https://chatgpt.com/*'],
  cssInjectionMode: 'ui',
  main: (ctx) => mountPanel(ctx, chatgpt),
});
