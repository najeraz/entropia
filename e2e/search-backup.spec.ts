// SPDX-License-Identifier: GPL-3.0-only
/**
 * Backup of the chat copies (KAN-48): the same JSON file that holds the
 * folders carries the copies, and importing it brings them back.
 */
import { type BrowserContext, expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { launch, openPanel, serve } from './helpers';
import { CLAUDE_ID } from './sites';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const chrome: any;

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

const NOW = 1_700_000_000_000;

test('export carries the copies and import restores them, turning copies on', async () => {
  context = await launch();
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker');
  const id = new URL(sw.url()).host;
  await sw.evaluate(
    (d) => chrome.storage.local.set({ entropia: d }),
    {
      schemaVersion: 1,
      folders: { f1: { id: 'f1', name: 'Trabajo', parentId: null, order: 0, createdAt: NOW, updatedAt: NOW } },
      items: { c1: { id: 'c1', kind: 'chat', platform: 'claude', externalId: CLAUDE_ID, url: `https://claude.ai/chat/${CLAUDE_ID}`, title: 'Viaje', folderId: 'f1', order: 0, createdAt: NOW, updatedAt: NOW } },
    },
  );
  const ext = await context.newPage();
  await ext.goto(`chrome-extension://${id}/popup.html`);
  const ask = (req: object) => ext.evaluate((r) => chrome.runtime.sendMessage({ type: 'entropia:store', req: r }), req) as Promise<{ data: any }>;
  await ask({ op: 'save', chat: { platform: 'claude', externalId: CLAUDE_ID, title: 'Viaje', url: `https://claude.ai/chat/${CLAUDE_ID}`, savedAt: NOW, messages: [{ role: 'user', text: 'Plan del viaje a Oaxaca' }] } });

  await serve(context, 'https://claude.ai', 'Viaje - Claude', '<div data-testid="user-message">Hi</div>');
  const page = await context.newPage();
  await page.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  await openPanel(page);

  // Export.
  await page.locator('.backup .more-button').click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.more-menu button', { hasText: /export|exportar/i }).click(),
  ]);
  const file = JSON.parse(readFileSync((await download.path())!, 'utf8'));
  expect(file.copies).toHaveLength(1);
  expect(file.copies[0].messages[0].text).toBe('Plan del viaje a Oaxaca');

  // Lose the copies, then restore them from the file.
  await ask({ op: 'clear' });
  expect((await ask({ op: 'stats' })).data.chats).toBe(0);
  await page.locator('.backup input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await expect(page.locator('.toast')).toContainText(/1 (saved )?cop|1 copia/);
  await page.screenshot({ path: 'test-results/backup-copies.png' });
  expect((await ask({ op: 'stats' })).data.chats).toBe(1);
  expect((await ask({ op: 'search', filter: { query: 'oaxaca' } })).data.hits).toHaveLength(1);
  expect(await sw.evaluate(async () => (await chrome.storage.local.get('copyMode')).copyMode)).toBe('on');
});
