// SPDX-License-Identifier: GPL-3.0-only
/**
 * Spike for chat search (KAN-44): SQLite FTS5 in an offscreen-document worker
 * with the opfs-sahpool VFS. Checks that data survives closing Chromium and
 * reloading the extension, and that search ignores accents.
 */
import { type BrowserContext, type Page, type Worker, chromium, expect, test } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const chrome: any;
const EXTENSION = resolve('.output/chrome-mv3');
const profile = mkdtempSync(join(tmpdir(), 'entropia-spike-'));

async function start(): Promise<{ context: BrowserContext; sw: Worker }> {
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
  });
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker');
  return { context, sw };
}

// The service worker cannot message itself, so requests go from an extension page.
async function send(context: BrowserContext, id: string, req: object) {
  let page = context.pages().find((p) => p.url().startsWith(`chrome-extension://${id}/`));
  if (!page) {
    page = await context.newPage();
    await page.goto(`chrome-extension://${id}/popup.html`);
  }
  return page.evaluate((r) => chrome.runtime.sendMessage({ type: 'entropia:spike', req: r }), req) as Promise<{ ok: boolean; data?: any; error?: string }>;
}

test('SQLite FTS5 persists across a browser restart and a worker restart', async () => {
  test.setTimeout(120_000);

  let { context, sw } = await start();
  const id = new URL(sw.url()).host;
  const info = await send(context, id, { op: 'info' });
  console.log('info', JSON.stringify(info));
  expect(info.ok, info.error).toBe(true);
  expect(info.data.fts5).toBe(true);
  expect(info.data.vfs).toBe('opfs-sahpool');

  await send(context, id, { op: 'insert', title: 'Viaje', text: 'Plan del viaje a Oaxaca: reservar hotel y comprar boletos' });
  const t0 = Date.now();
  await send(context, id, { op: 'bulk', count: 2000 });
  console.log('bulk 2000 conversations (≈2 MB of text) ms', Date.now() - t0);
  const hit = await send(context, id, { op: 'search', query: 'oaxaca' });
  expect(hit.data.rows[0].title).toBe('Viaje');
  const accents = await send(context, id, { op: 'search', query: 'reunion*' });
  expect(accents.data.rows.length).toBeGreaterThan(0); // text has "reunión"
  console.log('search ms', hit.data.ms, accents.data.ms);

  // 1) Tear the worker down.
  // chrome.runtime.reload() unloads command-line extensions in this harness, so
  // simulate what a reload does to the database: the offscreen document and its
  // worker are destroyed, and the next request must create them again.
  await sw.evaluate(() => chrome.offscreen.closeDocument());
  await expect.poll(() => sw.evaluate(async () => (await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })).length)).toBe(0);
  const afterReload = await send(context, id, { op: 'search', query: 'oaxaca' });
  console.log('after reload', JSON.stringify(afterReload).slice(0, 200));
  expect(afterReload.data.rows[0].title).toBe('Viaje');

  // 2) Close Chromium and open it again with the same profile.
  await context.close();
  ({ context, sw } = await start());
  const afterRestart = await send(context, id, { op: 'info' });
  console.log('after restart', JSON.stringify(afterRestart));
  expect(afterRestart.data.conversations).toBe(2001);
  const again = await send(context, id, { op: 'search', query: 'oaxaca' });
  expect(again.data.rows[0].title).toBe('Viaje');
  await context.close();
});
