// SPDX-License-Identifier: GPL-3.0-only
/** Background side of the spike: creates the offscreen document and relays requests to it. */
import { SPIKE_MESSAGE, type SpikeReply, type SpikeRequest } from './protocol';

async function ensureOffscreen() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const off = (browser as any).offscreen ?? (globalThis as any).chrome.offscreen;
  const url = browser.runtime.getURL('/offscreen.html');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const existing = await (globalThis as any).chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [url] });
  if (existing.length === 0) {
    await off.createDocument({ url: 'offscreen.html', reasons: ['WORKERS'], justification: 'Hosts the local chat-search database worker.' });
  }
}

export function registerSearchSpike() {
  browser.runtime.onMessage.addListener((msg: { type?: string; target?: string; req?: SpikeRequest }, _sender, sendResponse) => {
    if (msg?.type !== SPIKE_MESSAGE || msg.target === 'offscreen') return;
    ensureOffscreen()
      .then(() => browser.runtime.sendMessage({ type: SPIKE_MESSAGE, target: 'offscreen', req: msg.req }))
      .then((r) => sendResponse(r as SpikeReply))
      .catch((e) => sendResponse({ ok: false, error: String(e) } satisfies SpikeReply));
    return true;
  });
}
