// SPDX-License-Identifier: GPL-3.0-only
/**
 * Copies of saved chats (KAN-46) on a local copy of claude.ai: the copy made
 * when the person saves a chat, how other clicks refresh it, and its deletion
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

const more = (page: Page) => page.getByRole('button', { name: /More actions|Más acciones/ });

/** Saves the open chat from the panel's ⋯ menu, which stays open. */
const saveOpenChat = async (page: Page) => {
  await more(page).click();
  await page.getByRole('menuitem', { name: /Save this chat|Guardar este chat/ }).click();
  await expect(page.getByRole('menuitem', { name: /Update this chat|Actualizar este chat/ })).toBeVisible();
  await page.keyboard.press('Escape');
};

const measure = (page: Page) => page.locator('.panel .long-chat');

test('putting a chat in a folder, or measuring it, does not save it', async () => {
  const { page, id } = await setup();
  await saveInFolder(page);
  await measure(page).click();
  await expect(measure(page)).not.toHaveText(/Measure size|Medir tamaño/);
  await page.waitForTimeout(500);
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect((await store(id, { op: 'stats' })).chats).toBe(0);

  // The faint mark of the unsaved chat is a button that saves it, once.
  const faint = page.locator('.panel .chats li .copy-mark-button.unsaved');
  await expect(faint).toHaveAttribute('title', /Save for searching|Guardar para buscar/);
  await faint.click();
  await expect(page.locator('.panel .chats li .copy-mark-button')).toHaveText('✓');
  await expect.poll(async () => (await store(id, { op: 'stats' })).chats).toBe(1);

  // The menu says how many are ready, and has no switch.
  await more(page).click();
  await expect(page.locator('.more-menu .menu-note')).toHaveText(/^1 (of|de) 1 /);
  await expect(page.getByRole('menuitemcheckbox')).toHaveCount(0);
});

test('a saved chat is searchable, and its copy is deleted when it leaves the folders', async () => {
  const { page, id } = await setup();
  await saveInFolder(page);
  await saveOpenChat(page);
  const found = await store(id, { op: 'search', filter: { query: 'mercado' } });
  expect(found.hits.map((h: { externalId: string }) => h.externalId)).toEqual([CLAUDE_ID]);
  // Its row says so, without reopening the panel.
  // On its own site the mark is a button: pressing it updates that chat and shows a check.
  const mark = page.locator('.panel .chats li .copy-mark-button');
  await expect(mark).toHaveAttribute('title', /Update this chat|Actualizar este chat/);
  await mark.click();
  await expect(mark).toHaveText('✓');
  await expect(mark).toHaveAttribute('title', /saved just now|guardado ahora mismo/);
  await expect(mark).not.toHaveText('✓', { timeout: 5000 });
  await mark.click();
  await mark.click({ force: true });
  await expect(mark).toHaveText('✓');

  await page.locator('.panel .assign select').selectOption({ index: 0 });
  await expect.poll(async () => (await store(id, { op: 'stats' })).chats).toBe(0);
});

test('measuring a chat that is already saved refreshes its copy', async () => {
  const { page, id } = await setup();
  await saveInFolder(page);
  await saveOpenChat(page);
  const savedAt = async () => (await store(id, { op: 'savedAt', platform: 'claude', externalId: CLAUDE_ID })).savedAt;
  const before = await savedAt();
  await measure(page).click();
  await expect.poll(savedAt).toBeGreaterThan(before);
});

test('the ⋯ menu counts the saved chats; the help window shows their number and deletes them', async () => {
  const { page, id } = await setup();
  await saveInFolder(page);
  await saveOpenChat(page);

  await more(page).click();
  await expect(page.locator('.more-menu .menu-note')).toHaveText(/^1 (of|de) 1 /);
  await page.screenshot({ path: 'test-results/copy-menu.png' });
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /Help and features|Ayuda y funciones/ }).click();
  await expect(page.locator('.copy-settings')).toContainText(/1 chats? (saved|guardados)/);
  await page.getByRole('button', { name: /Delete all copies|Borrar todas las copias/ }).click();
  await page.locator('.copy-settings').getByRole('button', { name: /^(Delete|Borrar|Eliminar)$/ }).click();
  await expect.poll(async () => (await store(id, { op: 'stats' })).chats).toBe(0);
  await expect(page.locator('.copy-mark:not(.unsaved)')).toHaveCount(0);
});

test('"Save for searching" in the menu of a chat saves it; the menu then offers to update', async () => {
  const { page, id } = await setup();
  await saveInFolder(page);
  const row = page.locator('.panel .chats li').first();
  const menu = row.locator('.chat-menu-wrap > button');
  await row.hover();
  await menu.click();
  await expect(page.locator('.copy-mark:not(.unsaved)')).toHaveCount(0);
  await page.getByRole('menuitem', { name: /Save for searching|Guardar para buscar/ }).click();
  await expect(page.locator('.copy-mark:not(.unsaved)')).toHaveCount(1);
  expect((await store(id, { op: 'stats' })).chats).toBe(1);

  await row.hover();
  await menu.click();
  await expect(page.getByRole('menuitem', { name: /Update this chat|Actualizar este chat/ })).toBeVisible();
});

test('the ⋯ menu of the panel saves the open chat once it is in a folder, then offers to update it', async () => {
  const { page, id } = await setup();
  const more = page.getByRole('button', { name: /More actions|Más acciones/ });
  const save = page.getByRole('menuitem', { name: /Save this chat|Guardar este chat/ });
  // A click right after the menu closed can land on a menu that is still closing: press again until it shows.
  const openMenu = () =>
    expect(async () => {
      if (!(await page.locator('.more-menu').isVisible())) await more.click();
      await expect(save).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
  await openMenu();
  await expect(save).toBeDisabled();
  await expect(page.locator('.more-menu .menu-note')).toHaveText(/folder first|ponlo en una carpeta/);
  await page.keyboard.press('Escape');

  await saveInFolder(page);
  await openMenu();
  await save.click();
  // The menu stays open and shows the date of the new copy.
  await expect(page.getByRole('menuitem', { name: /Update this chat|Actualizar este chat/ }).locator('small')).toHaveText(/\d/);
  await expect(page.locator('.copy-mark:not(.unsaved)')).toHaveCount(1);
  expect((await store(id, { op: 'stats' })).chats).toBe(1);
  // Updating again shows a message, since the time may read the same.
  await page.getByRole('menuitem', { name: /Update this chat|Actualizar este chat/ }).click();
  await expect(page.locator('.toast')).toHaveText(/saved just now|guardado ahora mismo/);

  // No chat open: nothing to save.
  await page.goto('https://claude.ai/new');
  await expect(page.locator('.panel')).toBeVisible();
  await more.click();
  await expect(page.locator('.more-menu')).toBeVisible();
  await expect(page.getByRole('menuitem', { name: /this chat|este chat/ })).toHaveCount(0);
});
