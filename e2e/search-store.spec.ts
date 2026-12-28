// SPDX-License-Identifier: GPL-3.0-only
/**
 * The chat-copy database (KAN-45) in a real browser: SQLite FTS5 in the
 * offscreen document's worker. Copies must survive the worker being destroyed
 * and Chromium being closed and opened again.
 */
import { type BrowserContext, chromium, expect, test } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const chrome: any;
const EXTENSION = resolve('.output/chrome-mv3');
const profile = mkdtempSync(join(tmpdir(), 'entropia-store-'));

async function start() {
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
  });
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker');
  return { context, sw, id: new URL(sw.url()).host };
}

// The service worker cannot message itself, so requests go from an extension page.
async function ask(context: BrowserContext, id: string, req: object) {
  let page = context.pages().find((p) => p.url().startsWith(`chrome-extension://${id}/`));
  if (!page) {
    page = await context.newPage();
    await page.goto(`chrome-extension://${id}/popup.html`);
  }
  return page.evaluate((r) => chrome.runtime.sendMessage({ type: 'entropia:store', req: r }), req) as Promise<{ ok: boolean; data?: any; error?: string }>;
}

const chat = (externalId: string, text: string) => ({
  platform: 'claude',
  externalId,
  title: `Chat ${externalId}`,
  url: `https://claude.ai/chat/${externalId}`,
  savedAt: Date.now(),
  messages: [{ role: 'user', text }],
});

test('copies persist across a worker restart and a browser restart', async () => {
  test.setTimeout(120_000);
  let { context, sw, id } = await start();

  await ask(context, id, { op: 'clear' });
  expect((await ask(context, id, { op: 'save', chat: chat('a1', 'Plan del viaje a Oaxaca') })).ok).toBe(true);
  expect((await ask(context, id, { op: 'save', chat: chat('a2', 'Notas de la reunión del lunes') })).ok).toBe(true);
  const hit = await ask(context, id, { op: 'search', filter: { query: 'reunion' } });
  expect(hit.data.hits.map((h: { externalId: string }) => h.externalId)).toEqual(['a2']);

  // Destroy the offscreen document and its worker; the next request creates them again.
  await sw.evaluate(() => chrome.offscreen.closeDocument());
  await expect.poll(() => sw.evaluate(async () => (await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })).length)).toBe(0);
  expect((await ask(context, id, { op: 'stats' })).data).toEqual({ chats: 2, messages: 2 });

  // Close Chromium and open it again with the same profile.
  await context.close();
  ({ context, sw, id } = await start());
  expect((await ask(context, id, { op: 'stats' })).data).toEqual({ chats: 2, messages: 2 });
  const again = await ask(context, id, { op: 'search', filter: { query: 'oaxaca' } });
  expect(again.data.hits[0].externalId).toBe('a1');
  expect((await ask(context, id, { op: 'remove', platform: 'claude', externalId: 'a1' })).data.removed).toBe(true);
  expect((await ask(context, id, { op: 'search', filter: { query: 'oaxaca' } })).data.hits).toEqual([]);
  await context.close();
});
