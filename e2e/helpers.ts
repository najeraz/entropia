// SPDX-License-Identifier: GPL-3.0-only
/**
 * Loads the built extension in Chromium and serves local copies of the
 * supported sites, so the content scripts run as they do on the real ones.
 */
import { type BrowserContext, type Page, chromium, expect } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const chrome: any;
const EXTENSION = resolve('.output/chrome-mv3');

/**
 * A fresh install seeds example folders and a hint (see src/lib/starter.ts).
 * Tests start from an empty document unless they ask for `keepStarter`.
 */
export async function launch(extraArgs: string[] = [], keepStarter = false, extension = EXTENSION): Promise<BrowserContext> {
  const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'entropia-e2e-')), {
    // The new headless mode ('chromium' channel) is the one that loads extensions.
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, ...extraArgs],
  });
  if (!keepStarter) {
    let [sw] = context.serviceWorkers();
    if (!sw) sw = await context.waitForEvent('serviceworker');
    // onInstalled writes the starter content; wait for it, then clear it.
    await expect
      .poll(() => sw.evaluate(async () => Object.keys((await chrome.storage.local.get('entropia')).entropia?.folders ?? {}).length))
      .toBeGreaterThan(0);
    await sw.evaluate(() => chrome.storage.local.remove(['entropia', 'entropia$', 'startHint', 'startHint$', 'startSeed', 'startSeed$']));
  }
  return context;
}

/** Serves `body` for every page of `origin` (e.g. https://claude.ai). */
export async function serve(context: BrowserContext, origin: string, title: string, body: string) {
  await context.route(`${origin}/**`, (route) => {
    if (route.request().resourceType() !== 'document') return route.abort();
    return route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body>${body}</body></html>`,
    });
  });
}

/** Waits for the panel and opens it. */
export async function openPanel(page: Page) {
  await page.locator('entropia-root').waitFor({ state: 'attached' });
  await page.locator('button.toggle').click();
  await expect(page.locator('.panel')).toBeVisible();
}

export async function createFolder(page: Page, name: string) {
  await page.getByRole('button', { name: /New folder|Nueva carpeta/ }).click();
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');
  await expect(folderRow(page, name)).toBeVisible();
}

export const folderRow = (page: Page, name: string | RegExp) =>
  page.locator('.panel .row', { hasText: name }).first();

/** Titles of the chats saved in the panel, in order. */
export const savedChats = (page: Page) => page.locator('.panel .chats li:not(.drop-preview) a');

/**
 * Presses on `from`, moves in small steps to `to` and stops there with the
 * button still down, like a person dragging with the mouse.
 */
export async function dragTo(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 20 });
}

export async function center(page: Page, selector: string) {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`no box for ${selector}`);
  return { x: box.x + Math.min(box.width / 2, 40), y: box.y + box.height / 2 };
}

/**
 * A tab opened by the extension's background is created before Playwright can
 * route it, so its first load would reach the real site. Launch with those
 * hosts pointed at a closed port: that load fails (no content script runs on
 * an error page) and `openedTab` then loads the same URL through the local copy.
 */
export const launchOffline = (...hosts: string[]) =>
  // `--no-proxy-server`: behind a proxy (some dev sandboxes) Chromium would hand
  // the host to the proxy and reach the real site, ignoring the resolver rules.
  launch([
    '--no-proxy-server',
    `--host-resolver-rules=${hosts.map((h) => `MAP ${h} 127.0.0.1:9`).join(', ')}`,
  ]);

/** Waits for the extension to open a tab whose URL matches, and loads it through the routes. */
export async function openedTab(context: BrowserContext, match: RegExp): Promise<Page> {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  let url = '';
  await expect
    .poll(async () => {
      const urls: string[] = await worker.evaluate(async () => {
        const chrome = (globalThis as unknown as {
          chrome: { tabs: { query: (q: object) => Promise<{ url?: string; pendingUrl?: string }[]> } };
        }).chrome;
        const tabs = await chrome.tabs.query({});
        return tabs.flatMap((t) => [t.pendingUrl ?? '', t.url ?? '']);
      });
      url = urls.find((u) => match.test(u)) ?? '';
      return url;
    })
    .not.toBe('');
  const page = await context.newPage();
  await page.goto(url);
  return page;
}

/** Opens the panel's "⋯" menu and chooses Help. */
export async function openHelp(page: Page) {
  await page.getByRole('button', { name: /More actions|Más acciones/ }).click();
  await page.getByRole('menuitem', { name: /^(Help|Ayuda)$/ }).click();
}

/** Exports the open chat from the footer's Export menu. */
export async function exportAs(page: Page, format: 'Markdown' | 'PDF') {
  await page.locator('.panel .foot-actions').getByRole('button', { name: /^(Export|Exportar)$/ }).click();
  await page.getByRole('menuitem', { name: format }).click();
}
