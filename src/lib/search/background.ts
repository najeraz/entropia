// SPDX-License-Identifier: GPL-3.0-only
/**
 * Background side of the chat-copy store: creates the offscreen document that
 * hosts the database worker, and relays requests to it.
 */
import { STORE_MESSAGE, type StoreEnvelope, type StoreReply, type StoreRequest } from './protocol';

async function ensureOffscreen() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chrome = (globalThis as any).chrome;
  const url = browser.runtime.getURL('/offscreen.html');
  const existing = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [url] });
  if (existing.length === 0) {
    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: ['WORKERS'],
      justification: 'Hosts the worker that keeps the local copies of saved chats searchable.',
    });
  }
}

/** Runs a request on the store from the background itself. */
export async function storeCall(req: StoreRequest): Promise<unknown> {
  await ensureOffscreen();
  const reply = (await browser.runtime.sendMessage({ type: STORE_MESSAGE, target: 'offscreen', req })) as StoreReply | undefined;
  if (!reply?.ok) throw new Error(reply && !reply.ok ? reply.error : 'store unavailable');
  return reply.data;
}

export function registerStore() {
  browser.runtime.onMessage.addListener((msg: Partial<StoreEnvelope>, _sender, sendResponse) => {
    if (msg?.type !== STORE_MESSAGE || msg.target === 'offscreen') return;
    ensureOffscreen()
      .then(() => browser.runtime.sendMessage({ ...msg, target: 'offscreen' }))
      .then((r) => sendResponse(r as StoreReply))
      .catch((e) => sendResponse({ ok: false, error: String(e) } satisfies StoreReply));
    return true;
  });
}
