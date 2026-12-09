// SPDX-License-Identifier: GPL-3.0-only
import { render } from 'preact';
import { App } from './App';
import './style.css';

export default defineContentScript({
  matches: ['https://claude.ai/*'],
  cssInjectionMode: 'ui',
  async main(ctx) {
    const ui = await createShadowRootUi(ctx, {
      name: 'entropia-root',
      // Provisional: la UI se ancla al body hasta definir el layout.
      position: 'overlay',
      anchor: 'body',
      onMount(container) {
        render(<App />, container);
        return container;
      },
      onRemove(container) {
        if (container) render(null, container);
      },
    });
    ui.mount();
  },
});
