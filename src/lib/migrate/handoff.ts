// SPDX-License-Identifier: GPL-3.0-only
/**
 * Hand-off of the text to the new chat's tab.
 *
 * Panel -> background (OPEN_MESSAGE) -> new tab. For destinations that run
 * Entropía as a content script (Claude, ChatGPT) the background keeps the text
 * in local storage for a few minutes and opens the new chat with a one-time
 * code in the URL hash; the panel there reads it, fills the message box and
 * deletes the text. Destinations with `origins` get their `fill` injected by
 * the background instead. Nothing is sent anywhere; the text is never sent
 * for the person.
 */
import { browser, storage } from '#imports';
import { type Destination, destinationById } from './destinations';

export const OPEN_MESSAGE = 'entropia:migrate-open';
/** How long a text waits for its tab. */
export const PENDING_TTL_MS = 5 * 60_000;

export interface OpenRequest {
  type: typeof OPEN_MESSAGE;
  dest: string;
  text: string;
}

export interface Pending {
  dest: string;
  text: string;
  nonce: string;
  createdAt: number;
}

export const pendingItem = storage.defineItem<Pending | null>('local:pendingMigration', {
  fallback: null,
});

const HASH = /#entropia-([a-z0-9]{8,})/;

/** Page URL for a new chat that is waiting for a text. */
export const arrivalUrl = (dest: Destination, nonce: string) => `${dest.newChatUrl}#entropia-${nonce}`;

/** Code in the URL this page was opened with, if it is a migration arrival. */
export function readArrival(href = location.href): string | null {
  return HASH.exec(href)?.[1] ?? null;
}

/** Read once, when the content script starts: the site may rewrite the hash later. */
export const arrivalNonce: string | null = typeof location === 'undefined' ? null : readArrival();

export const isFresh = (p: Pending, now = Date.now()) => now - p.createdAt < PENDING_TTL_MS;

/** Panel side: asks the background to open the new chat with this text. */
export async function startMigration(dest: Destination, text: string): Promise<void> {
  const req: OpenRequest = { type: OPEN_MESSAGE, dest: dest.id, text };
  await browser.runtime.sendMessage(req);
}

/** Background side. */
export async function openMigration(req: OpenRequest): Promise<void> {
  const dest = destinationById(req.dest);
  if (!dest?.ready) throw new Error('unknown destination');
  const scripted = !!dest.origins?.length;
  if (!scripted) {
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join('');
    await pendingItem.setValue({ dest: dest.id, text: req.text, nonce, createdAt: Date.now() });
    await browser.tabs.create({ url: arrivalUrl(dest, nonce) });
    return;
  }
  const tab = await browser.tabs.create({ url: dest.newChatUrl });
  if (tab.id !== undefined) injectWhenLoaded(tab.id, dest, req.text);
}

function injectWhenLoaded(tabId: number, dest: Destination, text: string) {
  const run = async () => {
    for (let i = 0; i < 30; i++) {
      try {
        const [res] = await browser.scripting.executeScript({
          target: { tabId },
          func: dest.fill!,
          args: [text],
        });
        if (res?.result === true) return;
      } catch {
        // Page not ready or permission missing: try again shortly.
      }
      await new Promise((r) => setTimeout(r, 500));
    }
  };
  const onUpdated = (id: number, info: { status?: string }) => {
    if (id !== tabId || info.status !== 'complete') return;
    browser.tabs.onUpdated.removeListener(onUpdated);
    void run();
  };
  browser.tabs.onUpdated.addListener(onUpdated);
}
