// SPDX-License-Identifier: GPL-3.0-only
import { render } from 'preact';
import { App } from './App';
import { claude } from '@/lib/platforms/claude';
import { createChatTracker } from '@/lib/chat-tracker';
import './style.css';

export default defineContentScript({
  matches: ['https://claude.ai/*'],
  cssInjectionMode: 'ui',
  async main(ctx) {
    // claude.ai cambia de chat sin recargar la página. WXT emite este evento
    // al detectar el cambio de URL (solo si se escucha a través de ctx). Llega
    // antes de que location.href cambie, por eso se usa newUrl. El sondeo cada
    // segundo es una red de seguridad barata.
    const tracker = createChatTracker(claude);
    ctx.addEventListener(window, 'wxt:locationchange', ({ newUrl }) => tracker.check(newUrl.href));
    ctx.setInterval(() => tracker.check(), 1000);

    const ui = await createShadowRootUi(ctx, {
      name: 'entropia-root',
      // Panel flotante propio: no se inyecta nada en la interfaz de claude.ai.
      position: 'inline',
      anchor: 'body',
      append: 'last',
      onMount(container) {
        render(<App tracker={tracker} adapter={claude} />, container);
        return container;
      },
      onRemove(container) {
        if (container) render(null, container);
      },
    });
    ui.mount();
  },
});
