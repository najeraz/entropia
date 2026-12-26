// SPDX-License-Identifier: GPL-3.0-only
/**
 * Entropía on a local copy of gemini.google.com: the tab is titled just
 * "Google Gemini", the chat title lives in the side list, older turns load
 * only when the chat is scrolled to the top, and there is no readable API,
 * so the export reads the page.
 */
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { type BrowserContext, expect, test } from '@playwright/test';
import { createFolder, folderRow, launch, openPanel, savedChats, serve } from './helpers';

const ID = 'c1d2e3f4a5b6c7d8';

const turn = (q: string, a: string) => `
<div class="conversation-container">
  <user-query><div class="query-text"><p class="query-text-line">${q}</p></div></user-query>
  <model-response><message-content><div class="markdown">${a}</div></message-content></model-response>
</div>`;

const OLD = turn('Plan a trip to Oaxaca', '<p>Sure! Here is a <strong>3-day</strong> plan:</p><ol><li>Day 1: <a href="https://example.com/zocalo">Zócalo</a></li><li>Day 2: Monte Albán<ul><li>Take a taxi</li></ul></li></ol>');
const NEW = turn('Show me a script', '<p>Here:</p><code-block><div class="code-block-decoration"><span>Python</span><button>Copy</button></div><pre><code>print("hi")</code></pre></code-block><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>');

const page_ = `
<style>body{margin:0} nav{position:fixed;left:0;top:0;width:260px} infinite-scroller{display:block;position:fixed;left:270px;top:0;width:500px;height:300px;overflow:auto}</style>
<nav><conversations-list>
  <a data-test-id="conversation" class="conversation selected" id="chat" href="/app/${ID}"><div class="conversation-title">Trip ideas</div></a>
</conversations-list></nav>
<infinite-scroller id="scroller"><div id="turns">${NEW}${'<div style="height:600px"></div>'}</div></infinite-scroller>
<script>
  // Older turns are prepended once the chat is scrolled to the top, as the real page does.
  const s = document.getElementById('scroller');
  let loaded = false;
  s.scrollTop = s.scrollHeight;
  s.addEventListener('scroll', () => {
    if (s.scrollTop === 0 && !loaded) {
      loaded = true;
      setTimeout(() => document.getElementById('turns').insertAdjacentHTML('afterbegin', ${JSON.stringify(OLD)}), 100);
    }
  });
</script>`;

let context: BrowserContext;

/**
 * Chrome's permission prompt cannot be answered in a test, so Gemini is given
 * to a copy of the build as a host permission. The script that runs is the
 * same file the extension registers once the person allows the site.
 */
function withGemini(): string {
  const dir = mkdtempSync(join(tmpdir(), 'entropia-gemini-'));
  cpSync(resolve('.output/chrome-mv3'), dir, { recursive: true });
  const file = join(dir, 'manifest.json');
  const manifest = JSON.parse(readFileSync(file, 'utf8'));
  manifest.host_permissions.push('https://gemini.google.com/*');
  manifest.content_scripts.push({ matches: ['https://gemini.google.com/*'], js: ['content-scripts/gemini.js'] });
  writeFileSync(file, JSON.stringify(manifest));
  return dir;
}

test.afterEach(async () => {
  await context?.close();
});

test('works on Gemini: folders, title from the side list, drag from it and a complete export', async () => {
  context = await launch([], false, withGemini());
  await serve(context, 'https://gemini.google.com', 'Google Gemini', page_);
  const page = await context.newPage();
  await page.goto(`https://gemini.google.com/app/${ID}`);
  await openPanel(page);
  await createFolder(page, 'Travel');

  // The tab says "Google Gemini": the title comes from the open chat's row.
  await expect(page.locator('.panel .current-title')).toContainText('Trip ideas');

  // Drag the chat from Gemini's own list into the folder.
  await page.locator('#chat').dragTo(folderRow(page, 'Travel'));
  await expect(savedChats(page).first()).toHaveText('Trip ideas');

  // Export reads the page after scrolling to the top, so the older turn is in.
  const download = page.waitForEvent('download');
  await page.locator('.panel .export button', { hasText: /markdown|\.md/i }).first().click();
  const file = await (await download).path();
  const md = (await import('node:fs')).readFileSync(file!, 'utf8');
  expect(md.indexOf('Plan a trip to Oaxaca')).toBeGreaterThan(-1);
  expect(md.indexOf('Plan a trip to Oaxaca')).toBeLessThan(md.indexOf('Show me a script'));
  expect(md).toContain('**3-day**');
  expect(md).toContain('1. Day 1: [Zócalo](https://example.com/zocalo)');
  expect(md).toContain('   - Take a taxi');
  expect(md).toMatch(/```python\nprint\("hi"\)\n```/);
  expect(md).toContain('| A | B |');
  expect(md).toContain('Gemini');
  // The view is put back where it was.
  expect(await page.evaluate(() => document.getElementById('scroller')!.scrollTop)).toBeGreaterThan(0);
});

test('until Gemini is allowed, the other sites offer "Use Entropía on Gemini", which opens the permission page', async () => {
  context = await launch();
  await serve(context, 'https://claude.ai', 'Claude', '<p>hi</p>');
  const page = await context.newPage();
  await page.goto('https://claude.ai/');
  await openPanel(page);
  await page.getByRole('button', { name: /More actions|Más acciones/ }).click();
  const [enable] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('menuitem', { name: /Use Entropía on Gemini|Usar Entropía en Gemini/ }).click(),
  ]);
  await expect(enable).toHaveURL(/gemini-enable\.html$/);
  await expect(enable.locator('#allow')).toBeVisible();
  await expect(enable.locator('#status')).toContainText('gemini.google.com');
});

test('clicking a saved chat opens it in the same Google account and the panel comes back', async () => {
  context = await launch([], false, withGemini());
  await serve(context, 'https://gemini.google.com', 'Google Gemini', page_);
  const page = await context.newPage();
  // Second signed-in account: its chats live under /u/1/.
  await page.goto(`https://gemini.google.com/u/1/app/${ID}`);
  await openPanel(page);
  await createFolder(page, 'Travel');
  await page.locator('#chat').dragTo(folderRow(page, 'Travel'));
  await expect(savedChats(page).first()).toHaveText('Trip ideas');

  // Another chat of the same site, saved without the account prefix.
  await page.goto('https://gemini.google.com/u/1/app');
  // The panel remembers it was open.
  await expect(page.locator('.panel')).toBeVisible();
  const link = savedChats(page).first();
  await expect(link).toHaveAttribute('href', new RegExp(`/u/1/app/${ID}$`));
  await link.click();
  await expect(page).toHaveURL(`https://gemini.google.com/u/1/app/${ID}`);
  await page.locator('entropia-root').waitFor({ state: 'attached' });
  // The panel remembers it was open.
  await expect(page.locator('.panel')).toBeVisible();
});

test('switching chats never gives the new chat the previous chat\'s name, and a wrong name heals', async () => {
  const ID2 = 'a9b8c7d6e5f40312';
  context = await launch([], false, withGemini());
  // Gemini changes the URL first; the highlight and the tab title catch up late.
  await serve(
    context,
    'https://gemini.google.com',
    'Google Gemini',
    `<nav><conversations-list>
      <a data-test-id="conversation" class="conversation" id="a1" href="/app/${ID}"><div class="conversation-title">First chat</div></a>
      <a data-test-id="conversation" class="conversation" id="a2" href="/app/${ID2}"><div class="conversation-title">Second chat</div></a>
    </conversations-list></nav>
    <script>
      document.getElementById('a1').classList.add('selected');
      window.go = () => history.pushState({}, '', '/app/${ID2}');
      window.catchUp = () => { document.getElementById('a1').classList.remove('selected'); document.getElementById('a2').classList.add('selected'); document.title = 'Second chat - Gemini'; };
    </script>`,
  );
  const page = await context.newPage();
  await page.goto(`https://gemini.google.com/app/${ID}`);
  await openPanel(page);
  await createFolder(page, 'Travel');
  await page.locator('.panel select').selectOption({ label: 'Travel' });
  await expect(page.locator('.panel .current-title')).toContainText('First chat');

  await page.evaluate(() => (window as unknown as { go: () => void }).go());
  // Save it at once, while everything but the URL still says "First chat".
  await expect(page.locator('.panel select')).toHaveValue('');
  await page.locator('.panel select').selectOption({ label: 'Travel' });
  await page.waitForTimeout(2500);
  // Even before the page catches up, the name comes from the chat's own row.
  await expect(page.locator('.panel .chats li a')).toHaveText(['First chat', 'Second chat']);
  await page.evaluate(() => (window as unknown as { catchUp: () => void }).catchUp());
  await page.waitForTimeout(1500);
  const rows = page.locator('.panel .chats li a');
  await expect(rows).toHaveText(['First chat', 'Second chat']);
});

test('exporting a saved Gemini chat that is not open opens it and exports it once', async () => {
  const OTHER = 'a9b8c7d6e5f4a3b2';
  context = await launch([], false, withGemini());
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker');
  const now = 1_700_000_000_000;
  await sw.evaluate(
    ([d]) => (globalThis as any).chrome.storage.local.set({ entropia: d }),
    [
      {
        schemaVersion: 1,
        folders: { f1: { id: 'f1', name: 'Travel', parentId: null, order: 0, createdAt: now, updatedAt: now } },
        items: {
          c1: { id: 'c1', kind: 'chat', platform: 'gemini', externalId: OTHER, url: `https://gemini.google.com/app/${OTHER}`, title: 'Other trip', folderId: 'f1', order: 0, createdAt: now, updatedAt: now },
        },
      },
    ],
  );
  await serve(context, 'https://gemini.google.com', 'Google Gemini', page_);
  const page = await context.newPage();
  await page.goto(`https://gemini.google.com/app/${ID}`);
  await openPanel(page);
  await folderRow(page, 'Travel').click();

  await page.locator('.panel .chats li').first().locator('.chat-menu-wrap > button').click({ force: true });
  const item = page.getByRole('menuitem', { name: /^(Export|Exportar)$/ });
  await expect(item).toBeEnabled();
  await item.click();
  const download = page.waitForEvent('download');
  await page.locator('.panel .export-menu button', { hasText: /markdown|\.md/i }).first().click();
  const file = await (await download).path();
  expect(readFileSync(file!, 'utf8')).toContain('Plan a trip to Oaxaca');
  await expect(page).toHaveURL(new RegExp(`/app/${OTHER}$`));

  // The request is spent: loading the page again exports nothing.
  let again = false;
  page.on('download', () => (again = true));
  await page.reload();
  await openPanel(page).catch(() => {});
  await page.waitForTimeout(2500);
  expect(again).toBe(false);
});
