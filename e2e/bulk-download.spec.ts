// SPDX-License-Identifier: GPL-3.0-only
/**
 * "Download folder" with Entropía and the Bulk Download companion loaded
 * together, on a local copy of claude.ai: the notice, the progress, the zip,
 * and what happens when a site is not open or answers with an error.
 * Needs both builds (`npm run build` and `npm run bulk:build`).
 */
import { type BrowserContext, type Download, type Page, chromium, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { folderRow, openPanel, serve } from './helpers';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const chrome: any;

const ENTROPIA = resolve('.output/chrome-mv3');
const BULK = resolve('.output/bulk-download/chrome-mv3');
const BULK_ID = 'hfogjhdlffkbngachekhdilkjmjkobif';
const ROOT = '00000000-0000-4000-8000-000000000000';
const U = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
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

type Chat = { uuid: string; title: string; platform?: 'claude' | 'chatgpt'; folder?: string };

async function setup(chats: Chat[], { withCompanion = true, accepted = true, failOn }: { withCompanion?: boolean; accepted?: boolean; failOn?: string } = {}) {
  const exts = withCompanion ? `${ENTROPIA},${BULK}` : ENTROPIA;
  context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'entropia-e2e-')), {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${exts}`, `--load-extension=${exts}`],
  });
  let sw = context.serviceWorkers().find((s) => !s.url().includes(BULK_ID));
  if (!sw) sw = await context.waitForEvent('serviceworker', (s) => !s.url().includes(BULK_ID));
  // onInstalled writes the starter folders; wait for them, then clear them.
  await expect
    .poll(() => sw.evaluate(async () => Object.keys((await chrome.storage.local.get('entropia')).entropia?.folders ?? {}).length))
    .toBeGreaterThan(0);
  await sw.evaluate(() => chrome.storage.local.remove(['entropia', 'entropia$', 'startHint', 'startHint$', 'startSeed', 'startSeed$']));
  const now = 1;
  const item = (c: Chat, i: number) => ({
    id: `c${i}`, kind: 'chat', folderId: c.folder ?? 'f1', order: i, title: c.title, createdAt: now, updatedAt: now,
    platform: c.platform ?? 'claude', externalId: c.uuid, url: `https://claude.ai/chat/${c.uuid}`,
  });
  await sw.evaluate(
    (d) => chrome.storage.local.set({ entropia: d, 'entropia$': { v: 1 } }),
    {
      schemaVersion: 1,
      folders: {
        f1: { id: 'f1', name: 'Trabajo', parentId: null, order: 0, createdAt: now, updatedAt: now },
        f2: { id: 'f2', name: 'Informes', parentId: 'f1', order: 0, createdAt: now, updatedAt: now },
      },
      items: Object.fromEntries(chats.map((c, i) => [`c${i}`, item(c, i)])),
    },
  );
  if (withCompanion && accepted) {
    const bulk = context.serviceWorkers().find((s) => s.url().includes(BULK_ID)) ?? (await context.waitForEvent('serviceworker', (s) => s.url().includes(BULK_ID)));
    await bulk.evaluate(() => chrome.storage.local.set({ noticeAccepted: true }));
  }
  const titles = new Map(chats.map((c) => [c.uuid, c.title]));
  await serve(context, 'https://claude.ai', 'Claude', '<div>site</div>');
  await context.route('https://claude.ai/api/**', (route) => {
    const url = route.request().url();
    if (!url.includes('/chat_conversations/')) return route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ uuid: 'org-1' }]) });
    if (failOn && url.includes(failOn)) return route.fulfill({ status: 429, body: '{}' });
    const uuid = [...titles.keys()].find((k) => url.includes(k)) ?? '';
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(conversation(titles.get(uuid) ?? 'x')) });
  });
  const site = await context.newPage();
  await site.goto('https://claude.ai/');
  await openPanel(site);
  return site;
}

async function pressDownloadFolder(site: Page, folder = 'Trabajo') {
  await folderRow(site, folder).hover();
  await folderRow(site, folder).locator('button.chat-action').click();
  await site.getByRole('menuitem', { name: 'Download folder' }).click();
}

async function zipNames(download: Download) {
  const file = join(mkdtempSync(join(tmpdir(), 'bulk-')), 'out.zip');
  await download.saveAs(file);
  return { file, names: execFileSync('unzip', ['-Z1', file]).toString().trim().split('\n').sort() };
}

const chats: Chat[] = [
  { uuid: U(1), title: 'Viaje a Oaxaca' },
  { uuid: U(2), title: 'Otro chat' },
  { uuid: U(3), title: 'Reporte', folder: 'f2' },
];

test('shows the notice, downloads the folder with its subfolders and saves the zip', async () => {
  const site = await setup(chats, { accepted: false });
  await pressDownloadFolder(site);
  const bulk = site.locator('.bulk');
  await expect(bulk).toContainText('Read this before the first download');
  await expect(bulk.getByRole('button', { name: 'Continue' })).toBeDisabled();
  await bulk.getByRole('checkbox').check();
  await bulk.getByRole('button', { name: 'Continue' }).click();
  await expect(bulk).toContainText('Downloaded', { timeout: 10_000 });
  await expect(bulk).toContainText('Done: 3 of 3 chats saved', { timeout: 20_000 });
  const [download] = await Promise.all([site.waitForEvent('download'), bulk.getByRole('button', { name: 'Save the .zip' }).click()]);
  const { file, names } = await zipNames(download);
  expect(names).toEqual(['Informes/Reporte.md', 'Otro chat.md', 'Viaje a Oaxaca.md']);
  expect(execFileSync('unzip', ['-p', file, 'Viaje a Oaxaca.md']).toString()).toContain('Answer of Viaje a Oaxaca');
});

test('once the notice is accepted, the click alone starts the download', async () => {
  const site = await setup(chats.slice(0, 1));
  await pressDownloadFolder(site);
  await expect(site.locator('.bulk')).toContainText('Done: 1 of 1', { timeout: 15_000 });
});

test('says which chats were left out when their site is not open', async () => {
  const site = await setup([chats[0]!, { uuid: U(4), title: 'De ChatGPT', platform: 'chatgpt' }, chats[1]!]);
  await pressDownloadFolder(site);
  const bulk = site.locator('.bulk');
  await expect(bulk).toContainText('Done: 2 of 2', { timeout: 20_000 });
  await expect(bulk).toContainText('1 chats were left out because chatgpt.com is not open');
  const [download] = await Promise.all([site.waitForEvent('download'), bulk.getByRole('button', { name: 'Save the .zip' }).click()]);
  expect((await zipNames(download)).names).toEqual(['Otro chat.md', 'Viaje a Oaxaca.md']);
});

test('stops on an error from the site, says how many were not read, and keeps the first ones', async () => {
  const site = await setup(chats, { failOn: U(2) });
  await pressDownloadFolder(site);
  const bulk = site.locator('.bulk');
  await expect(bulk).toContainText('Stopped because the site answered with an error', { timeout: 20_000 });
  await expect(bulk).toContainText('1 of 3 chats were read and 2 were not');
  const [download] = await Promise.all([site.waitForEvent('download'), bulk.getByRole('button', { name: 'Save the .zip' }).click()]);
  expect((await zipNames(download)).names).toEqual(['Viaje a Oaxaca.md']);
});

test('the action is not offered without the companion', async () => {
  const site = await setup(chats, { withCompanion: false });
  await folderRow(site, 'Trabajo').hover();
  await folderRow(site, 'Trabajo').locator('button.chat-action').click();
  await expect(site.getByRole('menuitem', { name: 'Rename' })).toBeVisible();
  await expect(site.getByRole('menuitem', { name: 'Download folder' })).toHaveCount(0);
});
