// SPDX-License-Identifier: GPL-3.0-only
/**
 * "Migrate chat" on a local copy of chatgpt.com: reads the open chat through
 * ChatGPT's API, opens a new chat and leaves the text in its message box
 * (a ProseMirror-like editor, with no #prompt-textarea id as on the real site).
 * The text is never sent.
 */
import { type BrowserContext, expect, test } from '@playwright/test';
import { launch, openPanel, serve } from './helpers';
import { CHATGPT_ID } from './sites';

const conversation = {
  title: 'Best iPads',
  current_node: 'n2',
  mapping: {
    root: { id: 'root', parent: null, message: null },
    n1: {
      id: 'n1',
      parent: 'root',
      message: { author: { role: 'user' }, content: { content_type: 'text', parts: ['Which iPad should I buy?'] } },
    },
    n2: {
      id: 'n2',
      parent: 'n1',
      message: { author: { role: 'assistant' }, content: { content_type: 'text', parts: ['The **iPad Air** is the best value.'] } },
    },
  },
};

/** Message box like the real one: a contenteditable that takes a paste as literal text. */
const composer = `
<form>
  <div contenteditable="true" class="ProseMirror" role="textbox"><p data-placeholder="Ask anything"><br></p></div>
  <button type="button" data-testid="send-button">Send</button>
</form>
<script>
  window.sent = 0;
  document.querySelector('[data-testid=send-button]').addEventListener('click', () => window.sent++);
  const box = document.querySelector('.ProseMirror');
  box.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    const p = document.createElement('p');
    const span = document.createElement('span');
    span.dataset.promptLiteralPaste = '';
    text.split('\\n').forEach((line, i) => { if (i) span.append(document.createElement('br')); span.append(line); });
    p.append(span);
    box.replaceChildren(p);
  });
</script>`;

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

test('carries the open ChatGPT chat to a new ChatGPT chat without sending it', async () => {
  context = await launch();
  await serve(context, 'https://chatgpt.com', 'Best iPads - ChatGPT', composer);
  await context.route('https://chatgpt.com/api/auth/session', (r) =>
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ accessToken: 't' }) }),
  );
  await context.route('https://chatgpt.com/backend-api/**', (r) =>
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(conversation) }),
  );
  const page = await context.newPage();
  await page.goto(`https://chatgpt.com/c/${CHATGPT_ID}`);
  await openPanel(page);

  await page.locator('.migrate .split-main').click();
  // The new tab may first show about:blank (or an extension page): wait for the chat.
  const isNewChat = () => context.pages().find((p) => p !== page && p.url().startsWith('https://chatgpt.com/'));
  await expect.poll(isNewChat, { timeout: 15_000 }).toBeTruthy();
  const fresh = isNewChat()!;
  await fresh.waitForLoadState();

  const box = fresh.locator('.ProseMirror');
  await expect(box).toContainText('Which iPad should I buy?', { timeout: 15_000 });
  await expect(box).toContainText('The **iPad Air** is the best value.');
  await expect(fresh.locator('.arrival.ok')).toBeVisible();
  // Never sent, and the code is gone from the URL.
  expect(await fresh.evaluate(() => (window as unknown as { sent: number }).sent)).toBe(0);
  expect(fresh.url()).not.toContain('#entropia-');
});
