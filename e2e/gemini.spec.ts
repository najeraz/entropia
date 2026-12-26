// SPDX-License-Identifier: GPL-3.0-only
/**
 * Entropía on a local copy of gemini.google.com: the tab is titled just
 * "Google Gemini", the chat title lives in the side list, older turns load
 * only when the chat is scrolled to the top, and there is no readable API,
 * so the export reads the page.
 */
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
test.afterEach(async () => {
  await context?.close();
});

test('works on Gemini: folders, title from the side list, drag from it and a complete export', async () => {
  context = await launch();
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
