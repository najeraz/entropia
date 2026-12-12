// SPDX-License-Identifier: GPL-3.0-only
/**
 * Monta el panel de Entropía en la página de una plataforma. Cada content
 * script (claude.ai, chatgpt.com) solo elige su adaptador y llama a esto.
 */
import { render } from 'preact';
import type { ContentScriptContext } from '#imports';
import { createShadowRootUi } from '#imports';
import { App } from './App';
import { createChatTracker } from '@/lib/chat-tracker';
import type { PlatformAdapter } from '@/lib/platforms/types';

export async function mountPanel(ctx: ContentScriptContext, adapter: PlatformAdapter) {
  // Las plataformas cambian de chat sin recargar la página. WXT emite este
  // evento al detectar el cambio de URL (solo si se escucha a través de ctx).
  // Llega antes de que location.href cambie, por eso se usa newUrl. El sondeo
  // cada segundo es una red de seguridad barata.
  const tracker = createChatTracker(adapter);
  ctx.addEventListener(window, 'wxt:locationchange', ({ newUrl }) => tracker.check(newUrl.href));
  ctx.setInterval(() => tracker.check(), 1000);

  const ui = await createShadowRootUi(ctx, {
    name: 'entropia-root',
    // Panel flotante propio: no se inyecta nada en la interfaz de la plataforma.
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
  ui.mount();
}
