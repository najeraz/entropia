// SPDX-License-Identifier: GPL-3.0-only
/**
 * Search in the panel (KAN-47): matches by title and inside the copies,
 * filtered by platform and folder, with the matching words marked.
 */
import { type BrowserContext, expect, test } from '@playwright/test';
import { launch, openPanel, serve } from './helpers';
import { CLAUDE_ID } from './sites';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const chrome: any;

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

const NOW = 1_700_000_000_000;
const folder = (id: string, name: string, parentId: string | null, order: number) => ({ id, name, parentId, order, createdAt: NOW, updatedAt: NOW });
const chat = (id: string, platform: string, externalId: string, title: string, folderId: string, order: number) => ({
  id, kind: 'chat', platform, externalId, title, folderId, order, createdAt: NOW, updatedAt: NOW,
  url: platform === 'claude' ? `https://claude.ai/chat/${externalId}` : `https://chatgpt.com/c/${externalId}`,
});
const copy = (platform: string, externalId: string, title: string, text: string) => ({
  platform, externalId, title, url: `https://example.com/${externalId}`, savedAt: NOW, messages: [{ role: 'assistant', text }],
});

const UUID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

async function setup() {
  context = await launch();
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker');
  const id = new URL(sw.url()).host;
  const items = Object.fromEntries(
    [
      chat('c1', 'claude', UUID(1), 'Reintentos de webhook en Stripe', 'pay', 0),
      chat('c2', 'chatgpt', UUID(2), 'Firmar un webhook con HMAC', 'pay', 1),
      chat('c3', 'claude', UUID(3), 'Diseño de la API de cobros', 'pay', 2),
      chat('c4', 'chatgpt', UUID(4), 'Plan de migración', 'proy', 0),
    ].map((c) => [c.id, c]),
  );
  await sw.evaluate(
    (d) => chrome.storage.local.set({ entropia: d, copyMode: 'on' }),
    {
      schemaVersion: 1,
      folders: { work: folder('work', 'Trabajo', null, 0), pay: folder('pay', 'Pagos', 'work', 0), proy: folder('proy', 'Proyectos', null, 1) },
      items,
    },
  );
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/popup.html`);
  for (const c of [
    copy('claude', UUID(1), 'Reintentos de webhook en Stripe', 'Stripe reintenta el webhook.'),
    copy('chatgpt', UUID(2), 'Firmar un webhook con HMAC', 'Usa HMAC con el secreto.'),
    copy('claude', UUID(3), 'Diseño de la API de cobros', 'El webhook debe responder 200 antes de procesar el evento.'),
    copy('chatgpt', UUID(4), 'Plan de migración', 'Configurar un webhook de despliegue para cada push.'),
  ]) {
    await page.evaluate((r) => chrome.runtime.sendMessage({ type: 'entropia:store', req: r }), { op: 'save', chat: c });
  }
  await page.close();
  await serve(context, 'https://claude.ai', 'Chat - Claude', '<div data-testid="user-message">Hi</div>');
  const chatPage = await context.newPage();
  await chatPage.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  await openPanel(chatPage);
  return chatPage;
}

const type = async (page: import('@playwright/test').Page, q: string) => {
  await page.locator('.panel .search-input').fill(q);
};

test('finds titles first, then matches inside the chats, with the words marked', async () => {
  const page = await setup();
  await type(page, 'webhook');
  const headings = page.locator('.panel .result-heading');
  await expect(headings).toHaveText([/(Titles|Títulos) · 2/, /(Inside chats|Dentro de los chats) · 2/]);
  const inside = page.locator('.panel .search-results section').nth(1);
  await expect(inside.locator('.result-title').first()).toContainText(/Diseño de la API de cobros|Plan de migración/);
  await expect(inside.locator('mark').first()).toHaveText(/webhook/i);
  await expect(inside.locator('.result-path').first()).toContainText(/Pagos|Proyectos/);
  await page.locator('.panel').screenshot({ path: 'test-results/search-inside.png' });
});

test('expanded, the results use the whole right side', async () => {
  const page = await setup();
  await type(page, 'webhook');
  await page.getByRole('button', { name: /^(Expand|Expandir)$/ }).click();
  await expect(page.locator('.panel.expanded .result-heading')).toHaveCount(2);
  await page.screenshot({ path: 'test-results/search-expanded.png' });
});

test('narrows by platform and by folder', async () => {
  const page = await setup();
  await type(page, 'webhook');
  await page.locator('.panel .chip', { hasText: 'ChatGPT' }).click();
  await expect(page.locator('.panel .results li')).toHaveCount(2); // title: Firmar…, inside: Plan de migración
  await page.locator('.panel .chip', { hasText: /^(All|Todas)$/ }).click();
  await page.locator('.panel .search-folder').selectOption({ label: 'Proyectos' });
  await expect(page.locator('.panel .results li')).toHaveCount(1);
  await expect(page.locator('.panel .results li')).toContainText('Plan de migración');
  // The folder filter includes subfolders.
  await page.locator('.panel .search-folder').selectOption({ label: 'Trabajo' });
  await expect(page.locator('.panel .results li')).toHaveCount(3);
});

test('says so when nothing matches, and clearing the search clears the filters', async () => {
  const page = await setup();
  await type(page, 'zxqv');
  await expect(page.locator('.panel .empty')).toBeVisible();
  await expect(page.locator('.panel .search-results .hint').first()).toContainText(/Only chats saved|Solo se busca/);
  await page.locator('.panel .search-folder').selectOption({ label: 'Proyectos' });
  await page.locator('.panel .search .icon').click();
  await type(page, 'webhook');
  await expect(page.locator('.panel .search-folder')).toHaveValue('');
});

test('with copies off, the copies already saved are still searched and no hint is shown', async () => {
  const page = await setup();
  await context.serviceWorkers()[0]!.evaluate(() => chrome.storage.local.set({ copyMode: 'off' }));
  await type(page, 'webhook');
  await expect(page.locator('.panel .result-heading')).toHaveText([/(Titles|Títulos) · 2/, /(Inside chats|Dentro de los chats) · 2/]);
  await expect(page.locator('.panel .search-results .hint')).toHaveCount(0);
});

test('with copies off and none saved, only titles are searched and the menu switch is pointed to', async () => {
  const page = await setup();
  const sw = context.serviceWorkers()[0]!;
  await sw.evaluate(() => chrome.storage.local.set({ copyMode: 'off' }));
  const extension = new URL(sw.url()).host;
  const admin = await context.newPage();
  await admin.goto(`chrome-extension://${extension}/popup.html`);
  await admin.evaluate(() => chrome.runtime.sendMessage({ type: 'entropia:store', req: { op: 'clear' } }));
  await admin.close();
  await type(page, 'webhook');
  await expect(page.locator('.panel .result-heading')).toHaveText([/(Titles|Títulos) · 2/]);
  await expect(page.locator('.panel .search-results .hint')).toContainText(/⋯/);
});
