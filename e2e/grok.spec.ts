// SPDX-License-Identifier: GPL-3.0-only
/**
 * Entropía on a local copy of grok.com: chats are /c/<uuid>, the tab carries
 * the title, list rows are draggable buttons, and the export reads the page.
 * The copy follows the markup read from a signed-in Grok page.
 */
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { type BrowserContext, expect, test } from '@playwright/test';
import { createFolder, folderRow, launch, openPanel, savedChats, serve } from './helpers';

const ID = '3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b';

const page_ = `
<style>body{margin:0} nav{position:fixed;left:0;top:0;width:260px}</style>
<nav><button id="chat" draggable="true" type="button">Trip ideas</button></nav>
<script>
  // Grok's list rows are draggable buttons with no link: the chat id travels in the drag data.
  document.getElementById('chat').addEventListener('dragstart', (e) => {
    e.dataTransfer.setData('application/x-grok-conversation-id', '${ID}');
    e.dataTransfer.effectAllowed = 'move';
    e.stopPropagation(); // Grok stops this event before it reaches the page's window
  });
</script>
<main>
  <div id="response-1"><div data-user-message-row=""><div><div role="article" data-testid="user-message" data-message-bubble="">
    <h2 data-no-copy="true">You</h2><span data-bubble-text=""><p>Plan a trip to Oaxaca</p></span>
  </div></div></div></div>
  <div id="response-2"><div role="article" data-testid="assistant-message" data-message-bubble="">
    <h2 data-no-copy="true">Grok</h2>
    <div data-testid="conversation-trace-slot" data-trace-slot=""><div data-testid="conversation-trace">Thought for 3s</div></div>
    <div><p>Sure! Here is a <strong>3-day</strong> plan:</p>
    <ol><li>Day 1: <a href="https://example.com/zocalo">Zócalo</a></li></ol>
    <pre><code class="language-python">print("hi")</code></pre></div>
    <section data-pdf-exclude="true"><div></div></section>
  </div></div>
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

test('works on Grok: folders, title from the tab, drag from it and an export', async () => {
  context = await launch([], false, withGrok());
  await serve(context, 'https://grok.com', 'Trip ideas', page_);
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
  expect(md).not.toContain('Thought for 3s');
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
