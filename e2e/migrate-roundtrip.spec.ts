// SPDX-License-Identifier: GPL-3.0-only
/**
 * Round trip between sites on local copies: a Claude chat goes to ChatGPT, and
 * a ChatGPT chat goes to Claude. Each time the text lands in the other site's
 * message box, is not sent, and does not stay in storage.
 */
import { type BrowserContext, expect, test } from '@playwright/test';
import { launchOffline, openPanel, openedTab, serve } from './helpers';
import { CHATGPT_ID, CLAUDE_ID } from './sites';

const ROOT = '00000000-0000-4000-8000-000000000000';
const claudeChat = {
  name: 'Tacos',
  current_leaf_message_uuid: 'a1',
  chat_messages: [
    { uuid: 'a0', parent_message_uuid: ROOT, sender: 'human', created_at: '2026-12-24T10:00:00Z', content: [{ type: 'text', text: 'Best tacos in CDMX?' }] },
    { uuid: 'a1', parent_message_uuid: 'a0', sender: 'assistant', created_at: '2026-12-24T10:01:00Z', content: [{ type: 'text', text: 'Try al pastor.' }] },
  ],
};
const gptChat = {
  title: 'Best iPads',
  current_node: 'n2',
  mapping: {
    root: { id: 'root', parent: null, message: null },
    n1: { id: 'n1', parent: 'root', message: { author: { role: 'user' }, content: { content_type: 'text', parts: ['Which iPad should I buy?'] } } },
    n2: { id: 'n2', parent: 'n1', message: { author: { role: 'assistant' }, content: { content_type: 'text', parts: ['The iPad Air.'] } } },
  },
};

/** A message box that takes a paste, plus a counter of sends. */
const composer = (box: string) => `
${box}
<script>
  window.sent = 0;
  addEventListener('keydown', (e) => { if (e.key === 'Enter') window.sent++; });
  document.querySelector('[contenteditable]').addEventListener('paste', (e) => {
    e.preventDefault();
    e.target.closest('[contenteditable]').textContent += e.clipboardData.getData('text/plain');
  });
</script>`;

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

test('Claude to ChatGPT and ChatGPT to Claude', async () => {
  context = await launchOffline('claude.ai', 'chatgpt.com');
  await serve(
    context,
    'https://claude.ai',
    'Tacos - Claude',
    composer('<div contenteditable="true" data-testid="chat-input"></div>'),
  );
  await serve(
    context,
    'https://chatgpt.com',
    'Best iPads - ChatGPT',
    composer('<form><div contenteditable="true" class="ProseMirror" role="textbox"></div></form>'),
  );
  await context.route('https://claude.ai/api/**', (r) =>
    r.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(r.request().url().includes('/chat_conversations/') ? claudeChat : [{ uuid: 'org-1' }]),
    }),
  );
  await context.route('https://chatgpt.com/api/auth/session', (r) =>
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ accessToken: 't' }) }),
  );
  await context.route('https://chatgpt.com/backend-api/**', (r) =>
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(gptChat) }),
  );

  // Claude -> ChatGPT: pick ChatGPT in the menu, then the main button.
  const claude = await context.newPage();
  await claude.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  await openPanel(claude);
  await claude.locator('.split-arrow').click();
  await claude.locator('.menu-item', { hasText: 'ChatGPT' }).click();
  await expect(claude.locator('.split-main')).toContainText('ChatGPT');
  await claude.locator('.split-main').click();
  const gpt = await openedTab(context, /^https:\/\/chatgpt\.com\/#entropia-/);
  await expect(gpt.locator('.ProseMirror')).toContainText('Best tacos in CDMX?', { timeout: 15_000 });
  await expect(gpt.locator('.ProseMirror')).toContainText('Try al pastor.');
  expect(await gpt.evaluate(() => (window as unknown as { sent: number }).sent)).toBe(0);

  // ChatGPT -> Claude, from a ChatGPT chat.
  const chat = await context.newPage();
  await chat.goto(`https://chatgpt.com/c/${CHATGPT_ID}`);
  // The panel was left open by the first page (it is remembered across pages).
  await chat.locator('entropia-root').waitFor({ state: 'attached' });
  await expect(chat.locator('.panel')).toBeVisible();
  await chat.locator('.split-arrow').click();
  await chat.locator('.menu-item', { hasText: 'Claude' }).click();
  await chat.locator('.split-main').click();
  const back = await openedTab(context, /^https:\/\/claude\.ai\/new#entropia-/);
  await expect(back.locator('[data-testid=chat-input]')).toContainText('Which iPad should I buy?', { timeout: 15_000 });
  await expect(back.locator('[data-testid=chat-input]')).toContainText('The iPad Air.');
  expect(await back.evaluate(() => (window as unknown as { sent: number }).sent)).toBe(0);
});
