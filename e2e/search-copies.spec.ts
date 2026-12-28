// SPDX-License-Identifier: GPL-3.0-only
/**
 * Copies of saved chats (KAN-46) on a local copy of claude.ai: the one-time
 * question, the copy made when a chat goes into a folder, and its deletion
 * when the chat leaves the folders.
 */
import { type BrowserContext, type Page, expect, test } from '@playwright/test';
import { launch, openPanel, serve } from './helpers';
import { CLAUDE_ID } from './sites';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const chrome: any;

const ROOT = '00000000-0000-4000-8000-000000000000';
const conversation = {
  name: 'Viaje a Oaxaca',
  current_leaf_message_uuid: 'a1',
  chat_messages: [
    { uuid: 'a0', parent_message_uuid: ROOT, sender: 'human', created_at: '2026-12-24T10:00:00Z', content: [{ type: 'text', text: '¿Dónde puedo comer mole?' }] },
    { uuid: 'a1', parent_message_uuid: 'a0', sender: 'assistant', created_at: '2026-12-24T10:01:00Z', content: [{ type: 'text', text: 'Prueba el mole negro en el mercado.' }] },
  ],
};

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

async function setup() {
  context = await launch();
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker');
  const now = 1_700_000_000_000;
  await sw.evaluate(
    (d) => chrome.storage.local.set({ entropia: d }),
    { schemaVersion: 1, folders: { f1: { id: 'f1', name: 'Trabajo', parentId: null, order: 0, createdAt: now, updatedAt: now } }, items: {} },
  );
  await serve(context, 'https://claude.ai', 'Viaje a Oaxaca - Claude', '<div data-testid="user-message">Hi</div>');
  await context.route('https://claude.ai/api/**', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(route.request().url().includes('/chat_conversations/') ? conversation : [{ uuid: 'org-1' }]),
    }),
  );
  const page = await context.newPage();
  await page.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  await openPanel(page);
  return { page, id: new URL(sw.url()).host };
}

/** Asks the database from an extension page. */
async function store(id: string, req: object) {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/popup.html`);
  const reply = await page.evaluate((r) => chrome.runtime.sendMessage({ type: 'entropia:store', req: r }), req);
  await page.close();
  return (reply as { ok: boolean; data: any }).data;
}

const saveInFolder = (page: Page) => page.locator('.panel .assign select').selectOption({ label: 'Trabajo' });

test('after one yes, a chat put in a folder is copied, searchable, and deleted when it leaves', async () => {
  const { page, id } = await setup();
  await saveInFolder(page);
  const prompt = page.locator('.copy-prompt');
  await expect(prompt).toBeVisible();
  await page.screenshot({ path: 'test-results/copy-prompt.png' });
  await prompt.getByRole('button', { name: /Yes, save copies|Sí, guardar copias/ }).click();
  await expect(prompt).toHaveCount(0);

  await expect.poll(async () => (await store(id, { op: 'stats' })).chats).toBe(1);
  const found = await store(id, { op: 'search', filter: { query: 'mercado' } });
  expect(found.hits.map((h: { externalId: string }) => h.externalId)).toEqual([CLAUDE_ID]);

  await page.locator('.panel .assign select').selectOption({ index: 0 });
  await expect.poll(async () => (await store(id, { op: 'stats' })).chats).toBe(0);
});

test('saying no keeps copies off and the question does not come back', async () => {
  const { page, id } = await setup();
  await saveInFolder(page);
  await page.locator('.copy-prompt').getByRole('button', { name: /No, thanks|No, gracias/ }).click();
  await expect(page.locator('.copy-prompt')).toHaveCount(0);
  await page.locator('.panel .assign select').selectOption({ index: 0 });
  await saveInFolder(page);
  await expect(page.locator('.copy-prompt')).toHaveCount(0);
  await page.waitForTimeout(500);
  expect((await store(id, { op: 'stats' })).chats).toBe(0);
});

test('the help window shows the copies switch, their number, and deletes them after a confirmation', async () => {
  const { page, id } = await setup();
  await saveInFolder(page);
  await page.locator('.copy-prompt').getByRole('button', { name: /Yes, save copies|Sí, guardar copias/ }).click();
  await expect.poll(async () => (await store(id, { op: 'stats' })).chats).toBe(1);

  await page.getByRole('button', { name: /Help and features|Ayuda y funciones/ }).click();
  const sw = page.getByRole('switch', { name: /Copies for searching|Copias para buscar/ });
  await expect(sw).toBeChecked();
  await expect(page.locator('.copy-settings')).toContainText(/1 chats? (saved|guardados)/);
  await page.screenshot({ path: 'test-results/copy-help.png' });
  await page.getByRole('button', { name: /Delete all copies|Borrar todas las copias/ }).click();
  await page.locator('.copy-settings').getByRole('button', { name: /^(Delete|Borrar|Eliminar)$/ }).click();
  await expect.poll(async () => (await store(id, { op: 'stats' })).chats).toBe(0);
  await sw.uncheck();
  await expect(sw).not.toBeChecked();
});
