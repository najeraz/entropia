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

const turnOn = async (page: Page) => {
  await page.getByRole('button', { name: /More actions|Más acciones/ }).click();
  await page.getByRole('menuitemcheckbox', { name: /Save the chats you put|Guardar los chats que metas/ }).click();
  // The menu stays open so the switch is seen moving.
  await page.keyboard.press('Escape');
};

test('nothing is asked and nothing is copied until copies are turned on', async () => {
  const { page, id } = await setup();
  await saveInFolder(page);
  await page.waitForTimeout(500);
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect((await store(id, { op: 'stats' })).chats).toBe(0);
});

test('with copies on, a chat put in a folder is copied, searchable, and deleted when it leaves', async () => {
  const { page, id } = await setup();
  await turnOn(page);
  await saveInFolder(page);
  await expect.poll(async () => (await store(id, { op: 'stats' })).chats).toBe(1);
  const found = await store(id, { op: 'search', filter: { query: 'mercado' } });
  expect(found.hits.map((h: { externalId: string }) => h.externalId)).toEqual([CLAUDE_ID]);
  // Its row says so, without reopening the panel.
  await expect(page.locator('.panel .chats li .copy-mark')).toHaveAttribute('title', /search inside|buscar por dentro/);

  await page.locator('.panel .assign select').selectOption({ index: 0 });
  await expect.poll(async () => (await store(id, { op: 'stats' })).chats).toBe(0);
});

test('the ⋯ menu holds the copies switch; the help window shows their number and deletes them', async () => {
  const { page, id } = await setup();
  await turnOn(page);
  await saveInFolder(page);
  await expect.poll(async () => (await store(id, { op: 'stats' })).chats).toBe(1);

  await page.getByRole('button', { name: /More actions|Más acciones/ }).click();
  const sw = page.getByRole('menuitemcheckbox', { name: /Save the chats you put|Guardar los chats que metas/ });
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.more-menu .menu-note')).toHaveText(/^1 (of|de) 1 /);
  await page.screenshot({ path: 'test-results/copy-menu.png' });
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /Help and features|Ayuda y funciones/ }).click();
  await expect(page.locator('.copy-settings')).toContainText(/1 chats? (saved|guardados)/);
  await page.getByRole('button', { name: /Delete all copies|Borrar todas las copias/ }).click();
  await page.locator('.copy-settings').getByRole('button', { name: /^(Delete|Borrar|Eliminar)$/ }).click();
  await expect.poll(async () => (await store(id, { op: 'stats' })).chats).toBe(0);
  await expect(page.locator('.copy-mark')).toHaveCount(0);

  // Turning it off from the menu, and it stays off.
  await turnOn(page);
  await page.getByRole('button', { name: /More actions|Más acciones/ }).click();
  await expect(page.getByRole('menuitemcheckbox', { name: /Save the chats you put|Guardar los chats que metas/ })).toHaveAttribute('aria-checked', 'false');
});

test('the first "Save for searching" on a chat saves it and turns copies on; the menu then offers to update', async () => {
  const { page, id } = await setup();
  await saveInFolder(page);
  // Copies are off: opening the chat must not read it.
  await page.waitForTimeout(500);
  expect((await store(id, { op: 'stats' })).chats).toBe(0);

  const menu = page.locator('.panel .chats li').first().locator('.chat-menu-wrap > button');
  await page.locator('.panel .chats li').first().hover();
  await menu.click();
  await expect(page.locator('.copy-mark')).toHaveCount(0);
  await page.getByRole('menuitem', { name: /Save for searching|Guardar para buscar/ }).click();
  await expect(page.locator('.copy-mark')).toHaveCount(1);
  await expect.poll(async () => (await store(id, { op: 'stats' })).chats).toBe(1);

  await page.locator('.panel .chats li').first().hover();
  await menu.click();
  await expect(page.getByRole('menuitem', { name: /Update this chat|Actualizar este chat/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /More actions|Más acciones/ }).click();
  await expect(page.getByRole('menuitemcheckbox', { name: /Save the chats you put|Guardar los chats que metas/ })).toHaveAttribute('aria-checked', 'true');
});

test('a chat that leaves the folders loses its copy even with copies off', async () => {
  const { page, id } = await setup();
  await turnOn(page);
  await saveInFolder(page);
  await expect.poll(async () => (await store(id, { op: 'stats' })).chats).toBe(1);
  // Turn copies off (the menu may or may not still be open), then take the chat out of its folder.
  const sw = page.getByRole('menuitemcheckbox', { name: /Save the chats you put|Guardar los chats que metas/ });
  if (!(await sw.isVisible())) await page.getByRole('button', { name: /More actions|Más acciones/ }).click();
  await sw.click();
  await page.keyboard.press('Escape');
  await page.locator('.panel .assign select').selectOption({ index: 0 });
  await expect.poll(async () => (await store(id, { op: 'stats' })).chats).toBe(0);
});

test('the ⋯ menu of the panel saves the open chat once it is in a folder, then offers to update it', async () => {
  const { page, id } = await setup();
  const more = page.getByRole('button', { name: /More actions|Más acciones/ });
  const save = page.getByRole('menuitem', { name: /Save this chat|Guardar este chat/ });
  await more.click();
  await expect(save).toBeDisabled();
  await expect(page.locator('.more-menu .menu-note')).toHaveText(/folder first|ponlo en una carpeta/);
  await page.keyboard.press('Escape');

  await saveInFolder(page);
  await more.click();
  await save.click();
  // The menu stays open and shows the date of the new copy.
  await expect(page.getByRole('menuitem', { name: /Update this chat|Actualizar este chat/ }).locator('small')).toHaveText(/\d/);
  await expect(page.locator('.copy-mark')).toHaveCount(1);
  expect((await store(id, { op: 'stats' })).chats).toBe(1);

  // No chat open: nothing to save.
  await page.goto('https://claude.ai/new');
  await expect(page.locator('.panel')).toBeVisible();
  await more.click();
  await expect(page.locator('.more-menu')).toBeVisible();
  await expect(page.getByRole('menuitem', { name: /this chat|este chat/ })).toHaveCount(0);
});
