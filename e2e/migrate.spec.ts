// SPDX-License-Identifier: GPL-3.0-only
/**
 * Migrate chat on a local copy of claude.ai: the menu, the text that is built
 * (current branch only), the new tab that opens with the text in the message
 * box, and that nothing is sent.
 */
import { type BrowserContext, expect, test } from '@playwright/test';
import { launchOffline, openPanel, openedTab, serve } from './helpers';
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

/** A Claude chat with the panel open, in a browser where tabs opened by the extension load offline. */
async function openChat() {
  context = await launchOffline('claude.ai');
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

  return page;
}

test('claude.ai to a new claude.ai chat: current branch only, in the box, not sent', async () => {
  const page = await openChat();

  // Default: the site you are on. The menu lists every destination.
  const main = page.locator('.split-main');
  await expect(main).toContainText(/Continue in a new chat|Seguir en un chat nuevo/);
  await page.locator('.split-arrow').click();
  const items = page.locator('.menu-item');
  await expect(items.filter({ hasText: 'ChatGPT' })).toBeEnabled();
  for (const name of ['Gemini', 'Copilot', 'Grok']) {
    await expect(items.filter({ hasText: name })).toBeEnabled();
  }
  await expect(page.locator('.menu')).toContainText(/Fits in Claude|Cabe en Claude/);
  await page.locator('.split-arrow').click();

  await main.click();
  // The hash is a one-time code; the text waits in storage for the tab that has it.
  const fresh = await openedTab(context, /^https:\/\/claude\.ai\/new#entropia-/);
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
  // The confirmation closes by itself, after 10 seconds at most.
  await expect(fresh.locator('.arrival')).toHaveCount(0, { timeout: 12_000 });
});

test('the confirmation also goes away when the person moves to another chat', async () => {
  const page = await openChat();
  await page.locator('.split-main').click();
  const fresh = await openedTab(context, /^https:\/\/claude\.ai\/new#entropia-/);
  await expect(fresh.locator('.arrival')).toContainText(/Review it and press Send|Revísalo y da Enviar/);
  // Sending the message makes the site move to the new chat's address.
  await fresh.evaluate((id) => history.pushState({}, '', `/chat/${id}`), CLAUDE_ID);
  await expect(fresh.locator('.arrival')).toHaveCount(0, { timeout: 4000 });
});

test('summary: the request is written in the chat box, never sent, and the AI answer is carried', async () => {
  const page = await openChat();
  await page.locator('.split-arrow').click();
  await page.locator('.menu-item').filter({ hasText: /Summary|Resumen/ }).click();
  await page.locator('.split-arrow').click();
  await page.locator('.split-main').click();

  // The request waits in this chat's box. Nothing is sent.
  const box = page.locator('#box');
  await expect(box).toContainText(/I want to continue this conversation|Quiero seguir esta conversación/);
  expect(await page.evaluate(() => (window as unknown as { sent: number }).sent)).toBe(0);
  await expect(page.locator('.split-main')).toContainText(/Take the summary|Llevar el resumen/);

  // Taking it before the AI answered says so and opens nothing.
  await page.locator('.split-main').click();
  await expect(page.getByText(/No summary yet|Aún no hay resumen/)).toBeVisible();

  // The person sends it and the AI answers: the chat now ends with request + answer.
  const asked = (await box.textContent()) ?? '';
  const withAnswer = {
    ...conversation,
    current_leaf_message_uuid: 'c1',
    chat_messages: [
      ...conversation.chat_messages,
      row('c0', 'b3', 'human', asked, 6),
      row('c1', 'c0', 'assistant', 'THE SUMMARY OF THE TRIP', 7),
    ],
  };
  await context.route('https://claude.ai/api/**', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(
        route.request().url().includes('/chat_conversations/') ? withAnswer : [{ uuid: 'org-1' }],
      ),
    }),
  );
  await page.locator('.split-main').click();
  const fresh = await openedTab(context, /^https:\/\/claude\.ai\/new#entropia-/);
  await expect(fresh.locator('#box')).toContainText('THE SUMMARY OF THE TRIP');
  const text = (await fresh.locator('#box').textContent()) ?? '';
  expect(text).not.toContain('Where should I eat?');
  expect(await fresh.evaluate(() => (window as unknown as { sent: number }).sent)).toBe(0);
});
