// SPDX-License-Identifier: GPL-3.0-only
/**
 * Entropía Bulk Download with Entropía itself: the companion asks for the
 * folders, reads two chats through a local copy of claude.ai and saves a zip.
 * Needs both builds (`npm run build` and `npm run bulk:build`).
 */
import { type BrowserContext, chromium, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { folderRow, openPanel, serve } from './helpers';
import { CLAUDE_ID, CLAUDE_ID_2 } from './sites';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const chrome: any;

const ENTROPIA = resolve('.output/chrome-mv3');
const BULK = resolve('.output/bulk-download/chrome-mv3');
const BULK_ID = 'hfogjhdlffkbngachekhdilkjmjkobif';
const ROOT = '00000000-0000-4000-8000-000000000000';
const conversation = (name: string) => ({
  name,
  current_leaf_message_uuid: 'a1',
  chat_messages: [
    { uuid: 'a0', parent_message_uuid: ROOT, sender: 'human', created_at: '2026-12-24T10:00:00Z', content: [{ type: 'text', text: `Question of ${name}` }] },
    { uuid: 'a1', parent_message_uuid: 'a0', sender: 'assistant', created_at: '2026-12-24T10:01:00Z', content: [{ type: 'text', text: `Answer of ${name}` }] },
  ],
});

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

async function setup() {
  context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'entropia-e2e-')), {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${ENTROPIA},${BULK}`, `--load-extension=${ENTROPIA},${BULK}`],
  });
  let sw = context.serviceWorkers().find((s) => !s.url().includes(BULK_ID));
  if (!sw) sw = await context.waitForEvent('serviceworker', (s) => !s.url().includes(BULK_ID));
  // onInstalled writes the starter folders; wait for them, then clear them.
  await expect
    .poll(() => sw.evaluate(async () => Object.keys((await chrome.storage.local.get('entropia')).entropia?.folders ?? {}).length))
    .toBeGreaterThan(0);
  await sw.evaluate(() => chrome.storage.local.remove(['entropia', 'entropia$', 'startHint', 'startHint$', 'startSeed', 'startSeed$']));
  const now = 1;
  const chat = (id: string, uuid: string, title: string, order: number) => ({
    id, kind: 'chat', folderId: 'f1', order, title, createdAt: now, updatedAt: now,
    platform: 'claude', externalId: uuid, url: `https://claude.ai/chat/${uuid}`,
  });
  await sw.evaluate(
    (d) => chrome.storage.local.set({ entropia: d, 'entropia$': { v: 1 } }),
    {
      schemaVersion: 1,
      folders: { f1: { id: 'f1', name: 'Trabajo', parentId: null, order: 0, createdAt: now, updatedAt: now } },
      items: { c1: chat('c1', CLAUDE_ID, 'Viaje a Oaxaca', 0), c2: chat('c2', CLAUDE_ID_2, 'Otro chat', 1) },
    },
  );
  await serve(context, 'https://claude.ai', 'Claude', '<div>site</div>');
  await context.route('https://claude.ai/api/**', (route) => {
    const url = route.request().url();
    const title = url.includes(CLAUDE_ID_2) ? 'Otro chat' : 'Viaje a Oaxaca';
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(url.includes('/chat_conversations/') ? conversation(title) : [{ uuid: 'org-1' }]),
    });
  });
  const site = await context.newPage();
  await site.goto('https://claude.ai/');

  return { site };
}

async function readZip(download: import('@playwright/test').Download) {
  const file = join(mkdtempSync(join(tmpdir(), 'bulk-')), 'out.zip');
  await download.saveAs(file);
  const names = execFileSync('unzip', ['-Z1', file]).toString().trim().split('\n').sort();
  expect(names).toEqual(['Otro chat.md', 'Viaje a Oaxaca.md']);
  expect(execFileSync('unzip', ['-p', file, 'Viaje a Oaxaca.md']).toString()).toContain('Answer of Viaje a Oaxaca');
}

test('lists the folders from Entropía and downloads them as a zip', async () => {
  await setup();
  const page = await context.newPage();
  await page.goto(`chrome-extension://${BULK_ID}/bulk.html`);
  await expect(page.locator('#notice')).toBeVisible();
  await expect(page.locator('#continue')).toBeDisabled();
  await page.check('#accept');
  await page.click('#continue');
  await expect(page.locator('#folder option')).toHaveText(['Trabajo (2)']);
  await page.click('#start');
  await expect(page.locator('#save')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#status')).toContainText('2');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
  await readZip(download);
});

test("Entropía's folder menu starts the download once the companion is there", async () => {
  const { site } = await setup();
  // The notice was accepted on an earlier run.
  const bulkWorker = context.serviceWorkers().find((s) => s.url().includes(BULK_ID));
  await bulkWorker?.evaluate(() => chrome.storage.local.set({ noticeAccepted: true }));
  await openPanel(site);
  await folderRow(site, 'Trabajo').hover();
  await folderRow(site, 'Trabajo').locator('button.chat-action').click();
  const [page] = await Promise.all([
    context.waitForEvent('page', (p) => p.url().includes(BULK_ID)),
    site.getByRole('menuitem', { name: 'Download folder' }).click(),
  ]);
  expect(page.url()).toContain('?folder=f1');
  await expect(page.locator('#save')).toBeVisible({ timeout: 20_000 });
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
  await readZip(download);
});
