// SPDX-License-Identifier: GPL-3.0-only
import { claude } from '@/lib/platforms/claude';
import { mountPanel } from '@/ui/mount';
import '@/ui/style.css';

export default defineContentScript({
  matches: ['https://claude.ai/*'],
  cssInjectionMode: 'ui',
  main: (ctx) => mountPanel(ctx, claude),
});
