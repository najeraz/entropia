// SPDX-License-Identifier: GPL-3.0-only
/**
 * Entropía on a local copy of grok.com: chats are /c/<uuid>, the title lives
 * in the side list, and the export reads the page. The copy follows the
 * markup the adapter expects; it has not been checked on a signed-in session.
 */
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { type BrowserContext, expect, test } from '@playwright/test';
import { createFolder, folderRow, launch, openPanel, savedChats, serve } from './helpers';

const ID = '3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b';

const page_ = `
<style>body{margin:0} nav{position:fixed;left:0;top:0;width:260px}</style>
<nav><a id="chat" href="/c/${ID}">Trip ideas</a></nav>
<main>
  <div id="response-1" class="items-end"><div class="message-bubble"><p>Plan a trip to Oaxaca</p></div></div>
  <div id="response-2" class="items-start"><div class="message-bubble"><div class="response-content-markdown">
    <p>Sure! Here is a <strong>3-day</strong> plan:</p>
    <ol><li>Day 1: <a href="https://example.com/zocalo">Zócalo</a></li></ol>
    <pre><code class="language-python">print("hi")</code></pre>
  </div></div></div>
</main>`;

let context: BrowserContext;

/** Chrome's permission prompt cannot be answered in a test: Grok is given to a copy of the build. */
function withGrok(): string {
  const dir = mkdtempSync(join(tmpdir(), 'entropia-grok-'));
  cpSync(resolve('.output/chrome-mv3'), dir, { recursive: true });
  const file = join(dir, 'manifest.json');
  const manifest = JSON.parse(readFileSync(file, 'utf8'));
  manifest.host_permissions.push('https://grok.com/*');
  manifest.content_scripts.push({ matches: ['https://grok.com/*'], js: ['content-scripts/grok.js'] });
  writeFileSync(file, JSON.stringify(manifest));
  return dir;
}

test.afterEach(async () => {
  await context?.close();
});

test('works on Grok: folders, title from the side list, drag from it and an export', async () => {
  context = await launch([], false, withGrok());
  await serve(context, 'https://grok.com', 'Grok', page_);
  const page = await context.newPage();
  await page.goto(`https://grok.com/c/${ID}`);
  await openPanel(page);
  await createFolder(page, 'Travel');
  await expect(page.locator('.panel .current-title')).toContainText('Trip ideas');
  await page.locator('#chat').dragTo(folderRow(page, 'Travel'));
  await expect(savedChats(page).first()).toHaveText('Trip ideas');

  const download = page.waitForEvent('download');
  await page.locator('.panel .export button', { hasText: /markdown|\.md/i }).first().click();
  const md = readFileSync((await (await download).path())!, 'utf8');
  expect(md).toContain('Plan a trip to Oaxaca');
  expect(md).toContain('**3-day**');
  expect(md).toContain('1. Day 1: [Zócalo](https://example.com/zocalo)');
  expect(md).toMatch(/```python\nprint\("hi"\)\n```/);
  expect(md).toContain('Grok');
});

test('until Grok is allowed, the other sites offer "Enable Grok", which opens the permission page', async () => {
  context = await launch();
  await serve(context, 'https://claude.ai', 'Claude', '<p>hi</p>');
  const page = await context.newPage();
  await page.goto('https://claude.ai/');
  await openPanel(page);
  await page.getByRole('button', { name: /More actions|Más acciones/ }).click();
  const [enable] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('menuitem', { name: /Enable Grok|Activar Grok/ }).click(),
  ]);
  await expect(enable).toHaveURL(/grok-enable\.html$/);
  await expect(enable.locator('#status')).toContainText('grok.com');
});
