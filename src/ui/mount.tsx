// SPDX-License-Identifier: GPL-3.0-only
/**
 * Mounts the Entropía panel on a platform's page. Each content script
 * (claude.ai, chatgpt.com) only picks its adapter and calls this.
 */
import { render } from 'preact';
import type { ContentScriptContext } from '#imports';
import { createShadowRootUi } from '#imports';
import { App } from './App';
import { createChatTracker } from '@/lib/chat-tracker';
import type { PlatformAdapter } from '@/lib/platforms/types';
import { pausedSitesItem } from '@/lib/site-settings';
import type { Site } from '@/lib/toolbar';

export async function mountPanel(ctx: ContentScriptContext, adapter: PlatformAdapter) {
  // The platforms switch chats without reloading the page. WXT emits this
  // event when it detects the URL change (only when listened to through ctx).
  // It fires before location.href changes, hence newUrl. Polling every second
  // is a cheap safety net.
  const tracker = createChatTracker(adapter);
  ctx.addEventListener(window, 'wxt:locationchange', ({ newUrl }) => tracker.check(newUrl.href));
  ctx.setInterval(() => tracker.check(), 1000);

  const ui = await createShadowRootUi(ctx, {
    name: 'entropia-root',
    // Our own floating panel: nothing is injected into the platform's UI.
    position: 'inline',
    anchor: 'body',
    append: 'last',
    onMount(container) {
      render(<App tracker={tracker} adapter={adapter} />, container);
      return container;
    },
    onRemove(container) {
      if (container) render(null, container);
    },
  });
  // Pausing this AI from the toolbar menu hides the panel at once and activating it brings it back
  // (nothing is deleted: the folders and chats stay where they are).
  const isPaused = (list: Site[]) => list.includes(adapter.id as Site);
  let shown = false;
  const show = (on: boolean) => {
    if (on === shown) return;
    shown = on;
    if (on) ui.mount();
    else ui.remove();
  };
  show(!isPaused(await pausedSitesItem.getValue()));
  ctx.onInvalidated(pausedSitesItem.watch((list) => show(!isPaused(list ?? []))));
}
