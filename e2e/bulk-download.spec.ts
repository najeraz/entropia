// SPDX-License-Identifier: GPL-3.0-only
/**
 * "Update chats" with Entropía and the Bulk Download companion loaded together,
 * on a local copy of claude.ai: the notice, the progress, the chats kept in
 * Entropía's store, and what happens when a site is not open or answers with
 * an error.
 * Needs both builds (`npm run build` and `npm run bulk:build`).
 */
import { type BrowserContext, type Page, chromium, expect, test } from '@playwright/test';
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
let entropiaId = '';
test.afterEach(async () => {
  await context?.close();
});

type Chat = { uuid: string; title: string; platform?: 'claude' | 'chatgpt'; folder?: string };

let other: Page;
async function setup(chats: Chat[], { withCompanion = true, accepted = true, failOn, hang, emptyOn, host = 'claude' }: { withCompanion?: boolean; accepted?: boolean; failOn?: string; hang?: string; emptyOn?: string; host?: 'claude' | 'chatgpt' | 'both' } = {}) {
  const exts = withCompanion ? `${ENTROPIA},${BULK}` : ENTROPIA;
  context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'entropia-e2e-')), {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${exts}`, `--load-extension=${exts}`],
  });
  let sw = context.serviceWorkers().find((s) => !s.url().includes(BULK_ID));
  if (!sw) sw = await context.waitForEvent('serviceworker', (s) => !s.url().includes(BULK_ID));
  entropiaId = new URL(sw.url()).host;
  // onInstalled writes the starter folders; wait for them, then clear them.
  await expect
    .poll(() => sw.evaluate(async () => Object.keys((await chrome.storage.local.get('entropia')).entropia?.folders ?? {}).length))
    .toBeGreaterThan(0);
  await sw.evaluate(() => chrome.storage.local.remove(['entropia', 'entropia$', 'startHint', 'startHint$', 'startSeed', 'startSeed$']));
  const now = 1;
  const item = (c: Chat, i: number) => ({
    id: `c${i}`, kind: 'chat', folderId: c.folder ?? 'f1', order: i, title: c.title, createdAt: now, updatedAt: now,
    platform: c.platform ?? 'claude', externalId: c.uuid,
    url: (c.platform ?? 'claude') === 'claude' ? `https://claude.ai/chat/${c.uuid}` : `https://chatgpt.com/c/${c.uuid}`,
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
    await bulk.evaluate(() => chrome.storage.local.set({ noticeAccepted: 2 }));
  }
  const titles = new Map(chats.map((c) => [c.uuid, c.title]));
  const gate = (url: string) => (hang && url.includes(hang) ? new Promise<void>(() => {}) : Promise.resolve());
  const chatgptSite = async () => {
    await serve(context, 'https://chatgpt.com', 'ChatGPT', '<div>site</div>');
    await context.route('https://chatgpt.com/api/auth/session', (r) =>
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ accessToken: 't' }) }),
    );
    await context.route('https://chatgpt.com/backend-api/**', async (r) => {
      const uuid = [...titles.keys()].find((k) => r.request().url().includes(k)) ?? '';
      if (failOn && r.request().url().includes(failOn)) return r.fulfill({ status: 429, body: '{}' });
      await gate(r.request().url());
      const title = titles.get(uuid) ?? 'x';
      if (emptyOn && uuid === emptyOn) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ title, current_node: 'root', mapping: { root: { id: 'root', parent: null, message: null } } }) });
      return r.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          title, current_node: 'n2',
          mapping: {
            root: { id: 'root', parent: null, message: null },
            n1: { id: 'n1', parent: 'root', message: { author: { role: 'user' }, content: { content_type: 'text', parts: [`Question of ${title}`] } } },
            n2: { id: 'n2', parent: 'n1', message: { author: { role: 'assistant' }, content: { content_type: 'text', parts: [`Answer of ${title}`] } } },
          },
        }),
      });
    });
    const page = await context.newPage();
    await page.goto('https://chatgpt.com/');
    // The panel's open state is shared across sites: if the other page already opened it, it is open here too.
    if (host === 'both') await expect(page.locator('.panel')).toBeVisible({ timeout: 10_000 });
    else await openPanel(page);
    return page;
  };
  const claudeSite = async () => {
    await serve(context, 'https://claude.ai', 'Claude', '<div>site</div>');
    await context.route('https://claude.ai/api/**', async (route) => {
      const url = route.request().url();
      if (!url.includes('/chat_conversations/')) return route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ uuid: 'org-1' }]) });
      if (failOn && url.includes(failOn)) return route.fulfill({ status: 429, body: '{}' });
      await gate(url);
      const uuid = [...titles.keys()].find((k) => url.includes(k)) ?? '';
      if (emptyOn && uuid === emptyOn) return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ...conversation(titles.get(uuid) ?? 'x'), chat_messages: [] }) });
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify(conversation(titles.get(uuid) ?? 'x')) });
    });
    const page = await context.newPage();
    await page.goto('https://claude.ai/');
    await openPanel(page);
    return page;
  };
  if (host === 'chatgpt') return chatgptSite();
  const site = await claudeSite();
  if (host === 'both') other = await chatgptSite();
  return site;
}

async function pressSaveFolder(site: Page, folder = 'Trabajo') {
  await folderRow(site, folder).hover();
  await folderRow(site, folder).locator('button.chat-action').click();
  await site.getByRole('menuitem', { name: 'Update chats' }).click();
}

/** The titles of the chats kept in Entropía's store, sorted. */
async function stored(): Promise<string[]> {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${entropiaId}/popup.html`);
  const reply = await page.evaluate(
    () => chrome.runtime.sendMessage({ type: 'entropia:store', req: { op: 'list', after: 0, count: 100 } }),
  );
  await page.close();
  return (reply as { data: { chats: { title: string; messages: { text: string }[] }[] } }).data.chats.map((c) => c.title).sort();
}

const chats: Chat[] = [
  { uuid: U(1), title: 'Viaje a Oaxaca' },
  { uuid: U(2), title: 'Otro chat' },
  { uuid: U(3), title: 'Reporte', folder: 'f2' },
];

test('shows the notice, then keeps the folder and its subfolders in Entropía', async () => {
  const site = await setup(chats, { accepted: false });
  await pressSaveFolder(site);
  const bulk = site.locator('.bulk');
  await expect(bulk).toContainText('Read this before the first save');
  await expect(bulk.getByRole('button', { name: 'Continue' })).toBeDisabled();
  await bulk.getByRole('checkbox').check();
  await bulk.getByRole('button', { name: 'Continue' }).click();
  // While it runs: a spinner next to the panel's name, and a click on it shows how far it is and why it is slow.
  await expect(site.locator('.panel-top .bulk-pill')).toBeVisible({ timeout: 10_000 });
  await expect(site.locator('.panel-top .bulk-pill')).toContainText(/\d (of|de) 3/);
  await site.locator('.panel-top .bulk-pill').click();
  await expect(site.locator('.help')).toContainText('Slow on purpose');
  // It takes the panel's place like the help does, and the same button goes back.
  await expect(site.locator('.panel .search, .panel input[type="search"]')).toHaveCount(0);
  await site.locator('.help').getByRole('button', { name: /Back to folders/ }).click();
  await expect(site.locator('.help')).toHaveCount(0);
  await expect(bulk).toContainText('Done, 3 chats saved', { timeout: 30_000 });
  expect(await stored()).toEqual(['Otro chat', 'Reporte', 'Viaje a Oaxaca']);
  // Each saved chat shows its mark without reloading the page.
  await expect(site.locator('.copy-mark:not(.unsaved)')).toHaveCount(3, { timeout: 10_000 });
  await expect(bulk.getByRole('button', { name: /zip/i })).toHaveCount(0);
});

test('once the notice is accepted, the click alone starts the save', async () => {
  const site = await setup(chats.slice(0, 1));
  await pressSaveFolder(site);
  await expect(site.locator('.bulk')).toContainText('Done, 1 chats saved', { timeout: 15_000 });
});

test('after Bulk Download is removed and installed again, it works with the same open Entropía', async () => {
  const site = await setup(chats.slice(0, 1));
  // A fresh install keeps nothing: not the id of this Entropía (an unpacked copy has its own), and the notice is new.
  const bulkWorker = context.serviceWorkers().find((s) => s.url().includes(BULK_ID))!;
  await bulkWorker.evaluate(() => chrome.storage.local.remove('entropiaId'));
  await pressSaveFolder(site);
  await expect(site.locator('.bulk')).toContainText('Done, 1 chats saved', { timeout: 15_000 });
  expect(await stored()).toEqual(['Viaje a Oaxaca']);
});

test('reads only the chats of the site the panel is on, and says apart how many are from the other', async () => {
  const site = await setup([chats[0]!, { uuid: U(4), title: 'De ChatGPT', platform: 'chatgpt' }, chats[1]!]);
  await pressSaveFolder(site);
  const bulk = site.locator('.bulk');
  await expect(site.locator('.panel-top .bulk-pill')).toContainText(/\d (of|de) 2/, { timeout: 10_000 });
  await expect(bulk).toContainText('Done, 2 chats saved', { timeout: 20_000 });
  await expect(bulk).toContainText('1 chats are from ChatGPT');
  expect(await stored()).toEqual(['Otro chat', 'Viaje a Oaxaca']);
});

test('stops on an error from the site, says how many were not read, and keeps the first ones saved', async () => {
  const site = await setup(chats, { failOn: U(2) });
  await pressSaveFolder(site);
  const bulk = site.locator('.bulk');
  await expect(bulk).toContainText('Stopped: 1 of 3 chats saved', { timeout: 20_000 });
  await expect(bulk).toContainText('1 chats were not tried');
  await bulk.getByRole('button', { name: 'Details' }).click();
  await expect(site.locator('.bulk-left li')).toHaveCount(2);
  await expect(site.locator('.bulk-left')).toContainText('Stopped here: the site asked to slow down');
  expect(await stored()).toEqual(['Viaje a Oaxaca']);
});

test('with the detail open when it ends, the result shows there and no separate notice appears', async () => {
  const site = await setup(chats, { failOn: U(2) });
  await pressSaveFolder(site);
  await site.locator('.panel-top .bulk-pill').click();
  await expect(site.locator('.help')).toContainText('Stopped: 1 of 3 chats saved', { timeout: 20_000 });
  await expect(site.locator('.help')).toContainText('Stopped here: the site asked to slow down');
  await expect(site.locator('.bulk')).toHaveCount(0);
});

test('works the same inside ChatGPT: a folder, and all folders from the top menu', async () => {
  const gpt: Chat[] = [
    { uuid: U(1), title: 'Plan de viaje', platform: 'chatgpt' },
    { uuid: U(2), title: 'Receta', platform: 'chatgpt' },
    { uuid: U(3), title: 'Informe', platform: 'chatgpt', folder: 'f2' },
  ];
  const site = await setup(gpt, { host: 'chatgpt' });
  await pressSaveFolder(site);
  await expect(site.locator('.bulk')).toContainText('Done, 3 chats saved', { timeout: 30_000 });
  expect(await stored()).toEqual(['Informe', 'Plan de viaje', 'Receta']);
  await site.locator('.bulk').getByRole('button', { name: /Close|×/ }).first().click().catch(() => {});
  await site.getByRole('button', { name: 'More actions' }).click();
  await expect(site.getByRole('menuitem', { name: 'Update all chats' })).toBeVisible();
});

test('says clearly that there is nothing to read here when every chat belongs to the other site', async () => {
  // The panel is on ChatGPT but every chat of the folder is a Claude chat.
  const site = await setup(chats, { host: 'chatgpt' });
  await pressSaveFolder(site);
  const bulk = site.locator('.bulk');
  await expect(bulk).toContainText('no chats of this site to update', { timeout: 15_000 });
  await expect(bulk).toContainText('3 chats are from Claude');
  // It stays until it is closed.
  await site.waitForTimeout(3000);
  await expect(bulk).toBeVisible();
  await expect(site.locator('.panel-top .bulk-pill')).toHaveCount(0);
});

test('the total of "Update all chats" is only what is read here, with 7 chats of this site and 5 of the other', async () => {
  const mix: Chat[] = [
    ...Array.from({ length: 7 }, (_, i) => ({ uuid: U(i + 1), title: `G${i + 1}`, platform: 'chatgpt' as const })),
    ...Array.from({ length: 5 }, (_, i) => ({ uuid: `00000000-0000-4000-8000-0000000001${i}0`, title: `C${i + 1}` })),
  ];
  const site = await setup(mix, { host: 'chatgpt' });
  await site.getByRole('button', { name: 'More actions' }).click();
  await site.getByRole('menuitem', { name: 'Update all chats' }).click();
  await expect(site.locator('.panel-top .bulk-pill')).toContainText(/\d (of|de) 7/, { timeout: 10_000 });
  await site.locator('.panel-top .bulk-pill').click();
  await expect(site.locator('.help')).toContainText(/of 7/);
  await site.locator('.help').getByRole('button', { name: 'Cancel' }).click();
  await expect(site.locator('.help')).toContainText('5 chats are from Claude', { timeout: 8000 });
});

test('Cancel answers at once, cuts the wait and keeps what was already saved', async () => {
  const site = await setup(chats);
  await pressSaveFolder(site);
  await site.locator('.panel-top .bulk-pill').click({ timeout: 10_000 });
  const cancel = site.locator('.help').getByRole('button', { name: 'Cancel' });
  await expect(cancel).toBeVisible();
  const started = Date.now();
  await cancel.click();
  await expect(site.locator('.help').getByRole('button', { name: 'Cancelling…' })).toBeDisabled();
  await expect(site.locator('.help')).toContainText('Cancelled:', { timeout: 5000 });
  expect(Date.now() - started).toBeLessThan(4000);
  await expect(site.locator('.help')).toContainText('The ones already saved stay saved.');
});

test('the action is not offered without the companion', async () => {
  const site = await setup(chats, { withCompanion: false });
  await folderRow(site, 'Trabajo').hover();
  await folderRow(site, 'Trabajo').locator('button.chat-action').click();
  await expect(site.getByRole('menuitem', { name: 'Rename' })).toBeVisible();
  await expect(site.getByRole('menuitem', { name: 'Update chats' })).toHaveCount(0);
});

test('"Update all chats" in the top menu saves the chats of every folder, and is not offered without the companion', async () => {
  const site = await setup(chats);
  await site.getByRole('button', { name: 'More actions' }).click();
  await site.getByRole('menuitem', { name: 'Update all chats' }).click();
  await expect(site.locator('.bulk')).toContainText('Done, 3 chats saved', { timeout: 30_000 });
  expect(await stored()).toEqual(['Otro chat', 'Reporte', 'Viaje a Oaxaca']);
  await context.close();
  const bare = await setup(chats, { withCompanion: false });
  await bare.getByRole('button', { name: 'More actions' }).click();
  await expect(bare.getByRole('menuitem', { name: 'Export' })).toBeVisible();
  await expect(bare.getByRole('menuitem', { name: 'Update all chats' })).toHaveCount(0);
  // Without the companion the menu offers the page of Entropía's site that explains it.
  await context.route('https://entropia.javiernajera.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<title>Bulk Download</title>' }));
  const opened = context.waitForEvent('page');
  await bare.getByRole('menuitem', { name: 'Get Bulk Download' }).click();
  expect((await opened).url()).toBe('https://entropia.javiernajera.com/bulk-download/');
});

const both: Chat[] = [
  { uuid: U(1), title: 'Claude uno' },
  { uuid: U(2), title: 'Claude dos' },
  { uuid: U(3), title: 'Claude tres', platform: 'claude' },
  { uuid: U(4), title: 'GPT uno', platform: 'chatgpt' },
  { uuid: U(5), title: 'GPT dos', platform: 'chatgpt' },
  { uuid: U(6), title: 'GPT tres', platform: 'chatgpt' },
];

test('Claude and ChatGPT can update at the same time, each with its own progress and notice', async () => {
  const site = await setup(both, { host: 'both' });
  await pressSaveFolder(site);
  await pressSaveFolder(other);
  await expect(site.locator('.bulk')).toContainText('Done, 3 chats saved', { timeout: 40_000 });
  await expect(other.locator('.bulk')).toContainText('Done, 3 chats saved', { timeout: 40_000 });
  expect(await stored()).toEqual(['Claude dos', 'Claude tres', 'Claude uno', 'GPT dos', 'GPT tres', 'GPT uno']);
});

test('a chat that never answers is marked as failed and the run ends, the other site keeps going', async () => {
  test.setTimeout(120_000);
  const site = await setup(both, { host: 'both', hang: U(5) });
  await pressSaveFolder(site);
  await pressSaveFolder(other);
  await expect(site.locator('.bulk')).toContainText('Done, 3 chats saved', { timeout: 40_000 });
  await expect(other.locator('.bulk')).toContainText('Stopped', { timeout: 60_000 });
  await expect(other.locator('.panel-top .bulk-pill')).toHaveCount(0);
});

test('if the companion restarts in the middle of a run, the panel says it was interrupted and stops spinning', async () => {
  const site = await setup(both, { host: 'both' });
  await pressSaveFolder(other);
  await expect(other.locator('.panel-top .bulk-pill')).toBeVisible({ timeout: 10_000 });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${BULK_ID}/bulk.html`);
  const cdp = await context.newCDPSession(page);
  await cdp.send('ServiceWorker.enable');
  await cdp.send('ServiceWorker.stopAllWorkers');
  await expect(other.locator('.bulk')).toContainText('Stopped', { timeout: 20_000 });
  await expect(other.locator('.panel-top .bulk-pill')).toHaveCount(0);
  void site;
});

test('a second run over the same chats ends like the first, even after the first one was closed', async () => {
  test.setTimeout(90_000);
  const site = await setup(chats);
  for (let round = 0; round < 2; round++) {
    await pressSaveFolder(site);
    await expect(site.locator('.bulk')).toContainText('Done, 3 chats saved', { timeout: 40_000 });
    await expect(site.locator('.panel-top .bulk-pill')).toHaveCount(0);
    await site.locator('.bulk').getByRole('button', { name: 'Close' }).click();
  }
});

test('Claude and ChatGPT keep ending correctly when run again and again while the person switches tabs', async () => {
  test.setTimeout(170_000);
  const many: Chat[] = [
    ...[1, 2, 3, 4].map((n) => ({ uuid: `00000000-0000-4000-8000-0000000000${10 + n}`, title: `C${n}`, platform: 'claude' as const })),
    ...[1, 2, 3, 4, 5].map((n) => ({ uuid: `00000000-0000-4000-8000-0000000000${30 + n}`, title: `G${n}`, platform: 'chatgpt' as const })),
  ];
  const site = await setup(many, { host: 'both' });
  for (let round = 0; round < 2; round++) {
    await pressSaveFolder(site);
    await pressSaveFolder(other);
    for (let i = 0; i < 6; i++) {
      await (i % 2 ? site : other).bringToFront();
      await site.waitForTimeout(1500);
    }
    await expect(site.locator('.bulk')).toContainText('Done, 4 chats saved', { timeout: 40_000 });
    await expect(other.locator('.bulk')).toContainText('Done, 5 chats saved', { timeout: 40_000 });
    await expect(site.locator('.panel-top .bulk-pill')).toHaveCount(0);
    await expect(other.locator('.panel-top .bulk-pill')).toHaveCount(0);
    await site.locator('.bulk').getByRole('button', { name: 'Close' }).click();
    await other.locator('.bulk').getByRole('button', { name: 'Close' }).click();
  }
});

test('reloading the companion in the middle of a run ends the run with a notice instead of waiting for ever', async () => {
  test.setTimeout(90_000);
  const site = await setup(chats);
  await pressSaveFolder(site);
  await expect(site.locator('.panel-top .bulk-pill')).toBeVisible({ timeout: 10_000 });
  const bsw = context.serviceWorkers().find((w) => w.url().includes(BULK_ID))!;
  await bsw.evaluate(() => chrome.runtime.reload()).catch(() => {});
  await expect(site.locator('.bulk')).toContainText(/Stopped|did not answer/, { timeout: 40_000 });
  await expect(site.locator('.panel-top .bulk-pill')).toHaveCount(0);
});

test('pressing update again while the last result is still open starts a new run', async () => {
  test.setTimeout(60_000);
  const site = await setup(chats.slice(0, 1));
  await pressSaveFolder(site);
  await expect(site.locator('.bulk')).toContainText('Done, 1 chats saved', { timeout: 20_000 });
  // The result stays open; press update again.
  await pressSaveFolder(site);
  await expect(site.locator('.panel-top .bulk-pill')).toBeVisible({ timeout: 10_000 });
  await expect(site.locator('.bulk')).toContainText('Done, 1 chats saved', { timeout: 20_000 });
  await expect(site.locator('.panel-top .bulk-pill')).toHaveCount(0);
});

test('pressing update again from the details window starts a new run there', async () => {
  test.setTimeout(100_000);
  const site = await setup(chats);
  await site.getByRole('button', { name: 'More actions' }).click();
  await site.getByRole('menuitem', { name: 'Update all chats' }).click();
  await site.locator('.panel-top .bulk-pill').click();
  await expect(site.locator('.help')).toContainText('Done, 3 chats saved', { timeout: 30_000 });
  // The same action again, with the result still open in the details window.
  await site.getByRole('button', { name: 'More actions' }).click();
  await site.getByRole('menuitem', { name: 'Update all chats' }).click();
  await expect(site.locator('.help progress')).toBeVisible({ timeout: 10_000 });
  await expect(site.locator('.help')).toContainText('Done, 3 chats saved', { timeout: 30_000 });
});

test('an empty chat is left out with its reason and the run goes on with the rest, on both sites', async () => {
  test.setTimeout(80_000);
  for (const host of ['claude', 'chatgpt'] as const) {
    const list: Chat[] = chats.map((c) => ({ ...c, platform: host }));
    const site = await setup(list, { host, emptyOn: U(1) });
    await pressSaveFolder(site);
    const bulk = site.locator('.bulk');
    await expect(bulk).toContainText('2 of 3 chats saved', { timeout: 40_000 });
    await expect(bulk).toContainText('1 chats were left out');
    await bulk.getByRole('button', { name: 'Details' }).click();
    await expect(site.locator('.bulk-left')).toContainText('the chat is empty');
    await context.close();
  }
});
