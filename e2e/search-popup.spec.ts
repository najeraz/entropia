// SPDX-License-Identifier: GPL-3.0-only
/**
 * The toolbar menu's search (KAN-47): matches by title first, then matches
 * inside the saved copies with the words marked.
 */
import { type BrowserContext, expect, test } from '@playwright/test';
import { launch, serve } from './helpers';
import { CLAUDE_ID } from './sites';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const chrome: any;

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

const NOW = 1_700_000_000_000;
const UUID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const chat = (id: string, externalId: string, title: string) => ({
  id, kind: 'chat', platform: 'claude', externalId, title, folderId: 'f', order: 0, createdAt: NOW, updatedAt: NOW,
  url: `https://claude.ai/chat/${externalId}`,
});

test('toolbar search finds titles and text inside chats', async () => {
  context = await launch();
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker');
  const id = new URL(sw.url()).host;
  await sw.evaluate((d) => chrome.storage.local.set({ entropia: d, copyMode: 'on' }), {
    schemaVersion: 1,
    folders: { f: { id: 'f', name: 'Pagos', parentId: null, order: 0, createdAt: NOW, updatedAt: NOW } },
    items: {
      a: chat('a', UUID(1), 'Webhook de Stripe'),
      b: chat('b', UUID(2), 'Diseño de la API'),
    },
  });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/popup.html`);
  await page.evaluate(
    (c) => chrome.runtime.sendMessage({ type: 'entropia:store', req: { op: 'save', chat: c } }),
    {
      platform: 'claude', externalId: UUID(2), title: 'Diseño de la API', url: `https://claude.ai/chat/${UUID(2)}`,
      savedAt: NOW, messages: [{ role: 'assistant', text: 'Responde 200 antes de procesar el webhook del evento.' }],
    },
  );

  await page.reload();
  await page.locator('#q').fill('webhook');
  // Title match first; the other chat only matches by its text.
  await expect(page.locator('#sites li .name').first()).toHaveText('Webhook de Stripe');
  await expect(page.locator('#sites .heading')).toBeVisible();
  await expect(page.locator('#sites mark')).toHaveText('webhook');
  await expect(page.locator('#sites li .name').nth(1)).toHaveText('Diseño de la API');
  // Help stays at the bottom, below the results.
  await expect(page.locator('#help button')).toHaveText(/Help|Ayuda/);
});

test('the open-panel message opens a closed panel and leaves an open one open', async () => {
  context = await launch();
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker');
  await serve(context, 'https://claude.ai', 'Chat - Claude', '<div data-testid="user-message">Hi</div>');
  const page = await context.newPage();
  await page.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  await page.locator('entropia-root').waitFor({ state: 'attached' });
  await expect(page.locator('.panel')).toHaveCount(0);
  const open = () =>
    sw.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ url: 'https://claude.ai/*' });
      await chrome.tabs.sendMessage(tab.id, { type: 'entropia:open-panel' });
    });
  await open();
  await expect(page.locator('.panel')).toBeVisible();
  await open();
  await expect(page.locator('.panel')).toBeVisible();
});
