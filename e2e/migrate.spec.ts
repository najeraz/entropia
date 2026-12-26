// SPDX-License-Identifier: GPL-3.0-only
/**
 * Migrate chat on a local copy of claude.ai: the menu, the text that is built
 * (current branch only), the new tab that opens with the text in the message
 * box, and that nothing is sent.
 */
import { type BrowserContext, expect, test } from '@playwright/test';
import { launch, openPanel, serve } from './helpers';
import { CLAUDE_ID } from './sites';

const ROOT = '00000000-0000-4000-8000-000000000000';
const row = (uuid: string, parent: string, sender: string, text: string, n: number) => ({
  uuid,
  parent_message_uuid: parent,
  sender,
  created_at: `2026-12-24T10:0${n}:00Z`,
  content: [{ type: 'text', text }],
});
const conversation = {
  name: 'Trip to Oaxaca',
  current_leaf_message_uuid: 'b3',
  chat_messages: [
    row('a0', ROOT, 'human', 'Where should I eat?', 0),
    row('a1', 'a0', 'assistant', 'Try the mole.', 1),
    row('a2', 'a1', 'human', 'An edit I abandoned', 2),
    row('a3', 'a2', 'assistant', 'An answer I abandoned', 3),
    row('b2', 'a1', 'human', 'And for breakfast?', 4),
    row('b3', 'b2', 'assistant', 'Memelas.', 5),
  ],
};

/** A message box like claude.ai's: a rich editor that takes the text from a paste. */
const composer = `
<div id="box" contenteditable="true" data-testid="chat-input" style="min-height:30px"></div>
<script>
  box.addEventListener('paste', (e) => {
    e.preventDefault();
    box.textContent += e.clipboardData.getData('text/plain');
  });
  window.sent = 0;
  addEventListener('keydown', (e) => { if (e.key === 'Enter') window.sent++; });
</script>`;

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

test('claude.ai to a new claude.ai chat: current branch only, in the box, not sent', async () => {
  // A tab opened by the extension's background is created before Playwright can
  // route it, so its first load would reach the real site. Point the site at a
  // closed port: that load fails (no content script runs on an error page), and
  // the test then loads the same URL through the local copy.
  context = await launch(['--host-resolver-rules=MAP claude.ai 127.0.0.1:9']);
  await serve(context, 'https://claude.ai', 'Trip - Claude', composer);
  await context.route('https://claude.ai/api/**', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(
        route.request().url().includes('/chat_conversations/') ? conversation : [{ uuid: 'org-1' }],
      ),
    }),
  );
  const page = await context.newPage();
  await page.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  await openPanel(page);

  // Default: the site you are on. The menu lists the destinations, three are "soon".
  const main = page.locator('.split-main');
  await expect(main).toContainText(/Migrate chat · Claude|Migrar chat · Claude/);
  await page.locator('.split-arrow').click();
  const items = page.locator('.menu-item');
  await expect(items.filter({ hasText: 'ChatGPT' })).toBeEnabled();
  for (const name of ['Gemini', 'Copilot', 'Grok']) {
    await expect(items.filter({ hasText: name })).toBeDisabled();
  }
  await expect(page.locator('.menu')).toContainText(/Fits in Claude|Cabe en Claude/);
  await page.locator('.split-arrow').click();

  await main.click();
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  let url = '';
  await expect
    .poll(async () => {
      const urls: string[] = await worker.evaluate(async () => {
        const tabs = await (globalThis as unknown as { chrome: { tabs: { query: (q: object) => Promise<{ url?: string; pendingUrl?: string }[]> } } }).chrome.tabs.query({});
        return tabs.map((t) => t.pendingUrl ?? t.url ?? '');
      });
      url = urls.find((u) => /^https:\/\/claude\.ai\/new#entropia-/.test(u)) ?? '';
      return url;
    })
    .not.toBe('');
  // The hash is a one-time code; the text waits in storage for the tab that has it.
  const fresh = await context.newPage();
  await fresh.goto(url);
  const box = fresh.locator('#box');
  await expect(box).toContainText('And for breakfast?');
  const text = (await box.textContent()) ?? '';
  expect(text).toContain('Trip to Oaxaca');
  expect(text).toContain('Where should I eat?');
  expect(text).toContain('Memelas.');
  expect(text).not.toContain('abandoned');
  // Nothing was sent, and the panel there says what happened.
  expect(await fresh.evaluate(() => (window as unknown as { sent: number }).sent)).toBe(0);
  await expect(fresh.locator('.arrival')).toContainText(/Review it and press Send|Revísalo y da Enviar/);
});
