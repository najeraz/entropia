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
  await sw.evaluate((d) => chrome.storage.local.set({ entropia: d }), {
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
  await expect(page.locator('#help button', { hasText: /Help|Ayuda/ })).toHaveText(/Help|Ayuda/);
});

test('with nothing saved the search box is still there and says what to do', async () => {
  context = await launch();
  const [sw] = context.serviceWorkers();
  const page = await context.newPage();
  await page.goto(`chrome-extension://${new URL(sw!.url()).host}/popup.html`);
  await expect(page.locator('#q')).toBeVisible();
  await expect(page.locator('#help button', { hasText: /Help|Ayuda/ })).toBeVisible();
  await page.locator('#q').fill('webhook');
  await expect(page.locator('#sites .empty')).toHaveText(/Save a chat in a folder first|Primero guarda un chat en una carpeta/);
  await page.locator('#q').fill('');
  await expect(page.locator('#sites .name')).toHaveText(['Claude', 'ChatGPT', 'Gemini', 'Copilot', 'Grok']);
});

test('the site of the tab offers "Open panel", and "You are here" once it is open', async () => {
  context = await launch();
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker');
  const id = new URL(sw.url()).host;
  await serve(context, 'https://claude.ai', 'Claude', '<p>hi</p>');
  const site = await context.newPage();
  await site.goto('https://claude.ai/');
  await site.locator('entropia-root').waitFor({ state: 'attached' });

  // Opened as a tab, the menu would see itself as the current tab: answer with the given one.
  const openMenu = async (url: string) => {
    const page = await context.newPage();
    await page.addInitScript((u) => {
      const query = chrome.tabs.query.bind(chrome.tabs);
      chrome.tabs.query = async () => {
        const [tab] = await query({ url: `${u}*` });
        return tab ? [tab] : [{ id: 1, url: u }];
      };
    }, url);
    await page.goto(`chrome-extension://${id}/popup.html`);
    await expect(page.locator('#help button', { hasText: /Help|Ayuda/ })).toBeVisible();
    return page;
  };
  const action = /Open panel|Abrir panel/;

  // Anywhere else: just the sites.
  const other = await openMenu('https://example.com/');
  await expect(other.locator('#sites .name')).toHaveText(['Claude', 'ChatGPT', 'Gemini', 'Copilot', 'Grok']);
  await expect(other.locator('#sites')).not.toContainText(action);

  // Panel closed: the row of the site opens it.
  const closed = await openMenu('https://claude.ai/');
  const main = closed.locator('#sites button.main');
  await expect(main).toHaveText(/Claude/);
  await expect(main).toHaveText(action);
  await main.click();
  await expect(site.locator('.panel')).toBeVisible();

  // Panel open: same rows in the same order, nothing to open.
  const open = await openMenu('https://claude.ai/');
  await expect(open.locator('#sites .name')).toHaveText(['Claude', 'ChatGPT', 'Gemini', 'Copilot', 'Grok']);
  await expect(open.locator('#sites .here')).toHaveText(/You are here|Estás aquí/);
  await expect(open.locator('#sites')).not.toContainText(action);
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
  // The listener is registered a moment after the root element is attached: ask again until it answers.
  await expect(open).toPass();
  await expect(page.locator('.panel')).toBeVisible();
  await open();
  await expect(page.locator('.panel')).toBeVisible();
});

test('the toolbar menu saves the chat of the current tab, then shows its date', async () => {
  context = await launch();
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker');
  const id = new URL(sw.url()).host;
  const folders = { f: { id: 'f', name: 'Pagos', parentId: null, order: 0, createdAt: NOW, updatedAt: NOW } };
  const setItems = (items: object) =>
    sw.evaluate((d) => chrome.storage.local.set({ entropia: d }), { schemaVersion: 1, folders, items });
  await setItems({});
  await serve(context, 'https://claude.ai', 'Webhook - Claude', '<div data-testid="user-message">Hi</div>');
  await context.route('https://claude.ai/api/**', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(
        route.request().url().includes('/chat_conversations/')
          ? {
              name: 'Webhook', current_leaf_message_uuid: 'a0',
              chat_messages: [{ uuid: 'a0', parent_message_uuid: UUID(0), sender: 'human', created_at: '2026-12-24T10:00:00Z', content: [{ type: 'text', text: 'Hola' }] }],
            }
          : [{ uuid: 'org-1' }],
      ),
    }),
  );
  const site = await context.newPage();
  await site.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  await site.locator('entropia-root').waitFor({ state: 'attached' });

  // The popup runs in its own tab here, so tell it which tab is the current one.
  const popup = await context.newPage();
  await popup.addInitScript(() => {
    const query = chrome.tabs?.query.bind(chrome.tabs);
    if (query) chrome.tabs.query = () => query({ url: 'https://claude.ai/*' });
  });
  await popup.goto(`chrome-extension://${id}/popup.html`);
  const save = popup.getByRole('button', { name: /Save this chat|Guardar este chat/ });
  await expect(save).toBeDisabled();
  await expect(popup.locator('#sites .note')).toHaveText(/folder first|ponlo en una carpeta/);

  // The panel is closed all along: the menu does not need it.
  await setItems({ a: chat('a', CLAUDE_ID, 'Webhook') });
  await popup.reload();
  await save.click();
  await expect(popup.getByRole('button', { name: /Update this chat|Actualizar este chat/ }).locator('.ai')).toHaveText(/\d/);

  // No chat open: no entry.
  await site.goto('https://claude.ai/new');
  await site.locator('entropia-root').waitFor({ state: 'attached' });
  await popup.reload();
  await expect(popup.locator('#sites .main')).toBeVisible();
  await expect(popup.getByRole('button', { name: /this chat|este chat/ })).toHaveCount(0);
});
