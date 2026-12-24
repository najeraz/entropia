// SPDX-License-Identifier: GPL-3.0-only
/**
 * Long-chat light on a local copy of claude.ai: gray (unknown) until the
 * person clicks, then both figures from reading the whole chat. The chat is
 * the structure of a real one: 246 messages in 5 sibling branches.
 */
import { type BrowserContext, expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { launch, openPanel, serve } from './helpers';
import { CLAUDE_ID } from './sites';

type Row = { sender: string; parent: string; created: string; len: number };
const fixture: Row[] = JSON.parse(
  readFileSync(new URL('../tests/fixtures/long-chat-structure.json', import.meta.url), 'utf8'),
);
const ROOT = '00000000-0000-4000-8000-000000000000';

const conversation = {
  name: 'Long',
  current_leaf_message_uuid: 'm244',
  chat_messages: fixture.map((r, i) => ({
    uuid: `m${i}`,
    parent_message_uuid: r.parent === 'ROOT0' ? ROOT : `m${r.parent}`,
    sender: r.sender,
    created_at: r.created,
    content: [{ type: 'text', text: 'x'.repeat(r.len) }],
  })),
};

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

test('gray until clicked, then shows the branch and the whole chat', async () => {
  context = await launch();
  await serve(
    context,
    'https://claude.ai',
    'Long - Claude',
    '<div data-testid="user-message">Hello</div><div class="font-claude-response">Hi</div>',
  );
  let requests = 0;
  // Registered after serve(), so it takes priority for the API paths.
  await context.route('https://claude.ai/api/**', (route) => {
    requests += 1;
    const url = route.request().url();
    const body = url.includes('/chat_conversations/') ? conversation : [{ uuid: 'org-1' }];
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
  });
  const page = await context.newPage();
  await page.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  await openPanel(page);

  const light = page.locator('.long-chat');
  await expect(light).toContainText(/Click to measure|Haz clic para medirlo/);
  await expect(light.locator('.light')).toHaveClass(/light-gray/);
  // Nothing is requested without a click.
  expect(requests).toBe(0);

  await light.click();
  await expect(light).toContainText(/in this branch|en esta rama/);
  // Exact: 8,877 characters on the branch and 59,312 in all, at 3.5 per token.
  await expect(light).toContainText(/~2\.5K tokens in this branch, ~17K in the whole chat \(245 messages\)|~2\.5K tokens en esta rama, ~17K en todo el chat \(245 mensajes\)/);
  await expect(light.locator('.light')).not.toHaveClass(/light-gray/);
  expect(requests).toBeGreaterThan(0);
});

/** A small chat the page renders itself, to watch the figure grow after a full read. */
test('grows with new messages after a full read, ignoring scrolling and streaming, and resets on an edit', async () => {
  test.setTimeout(90_000);
  const ROOT = '00000000-0000-4000-8000-000000000000';
  const texts: [string, string][] = [
    ['human', 'How do I sort a list in Python?'],
    ['assistant', 'Use the **sorted** function, or [the docs](https://docs.python.org/3/howto/sorting.html).'],
    ['human', 'And in reverse order, please'],
    ['assistant', 'Pass reverse equals True to either of them.'],
  ];
  const api = {
    current_leaf_message_uuid: 'a3',
    chat_messages: texts.map(([sender, text], i) => ({
      uuid: `a${i}`,
      parent_message_uuid: i === 0 ? ROOT : `a${i - 1}`,
      sender,
      created_at: `2026-12-24T10:0${i}:00Z`,
      content: [{ type: 'text', text }],
    })),
  };
  context = await launch();
  await serve(context, 'https://claude.ai', 'Small - Claude', '<main id="chat"></main>');
  await context.route('https://claude.ai/api/**', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(route.request().url().includes('/chat_conversations/') ? api : [{ uuid: 'org-1' }]),
    }),
  );
  const page = await context.newPage();
  await page.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  // The page renders markdown and only keeps the last two messages loaded.
  await page.evaluate(() => {
    const w = window as unknown as Record<string, unknown>;
    const chat = document.getElementById('chat')!;
    const user = (t: string) => `<div data-testid="user-message">${t}</div>`;
    const reply = (html: string, streaming = false) =>
      `<div data-is-streaming="${streaming}"><div class="font-claude-response">${html}</div></div>`;
    const all = [
      user('How do I sort a list in Python?'),
      reply('<p>Use the <strong>sorted</strong> function, or <a href="#">the docs</a>.</p>'),
      user('And in reverse order, please'),
      reply('<p>Pass reverse equals True to either of them.</p>'),
    ];
    w.show = (from: number, extra: string[] = []) => (chat.innerHTML = [...all.slice(from), ...extra].join(''));
    w.user = user;
    w.reply = reply;
    (w.show as (n: number) => void)(2);
  });
  await openPanel(page);
  const light = page.locator('.long-chat');
  await expect(light).toContainText(/Click to measure|Haz clic para medirlo/);
  await light.click();
  await expect(light).toContainText(/\(4 messages\)|\(4 mensajes\)/);

  // A new question and a reply that is still streaming: only the question counts.
  const addTurn = (streaming: boolean, replyHtml: string) =>
    page.evaluate(
      ([s, html]) => {
        const w = window as unknown as Record<string, (...a: unknown[]) => unknown>;
        (w.show as (n: number, e: string[]) => void)(2, [
          (w.user as (t: string) => string)('Thanks, and how about a dictionary?'),
          (w.reply as (h: string, s: boolean) => string)(html as string, s as boolean),
        ]);
      },
      [streaming, replyHtml] as const,
    );
  await addTurn(true, '<p>Dictionaries are sor</p>');
  await expect(light).toContainText(/\(5 messages\)|\(5 mensajes\)/, { timeout: 15_000 });
  // The reply ends: it is added once, at its final length.
  await addTurn(false, '<p>Dictionaries are sorted by key with <code>sorted(d)</code>.</p>');
  await expect(light).toContainText(/\(6 messages\)|\(6 mensajes\)/, { timeout: 15_000 });

  // Scrolling up loads old messages and drops the new ones, then back down: still 6.
  await page.evaluate(() => (window as unknown as { show: (n: number) => void }).show(0));
  await page.waitForTimeout(7000);
  await expect(light).toContainText(/\(6 messages\)|\(6 mensajes\)/);
  await addTurn(false, '<p>Dictionaries are sorted by key with <code>sorted(d)</code>.</p>');
  await page.waitForTimeout(7000);
  await expect(light).toContainText(/\(6 messages\)|\(6 mensajes\)/);

  // The last question is edited: the figure is out of date.
  await page.evaluate(() => {
    const w = window as unknown as Record<string, (...a: unknown[]) => unknown>;
    (w.show as (n: number, e: string[]) => void)(2, [
      (w.user as (t: string) => string)('Actually, how about sets?'),
      (w.reply as (h: string, s: boolean) => string)('<p>Sets are unordered collections.</p>', false),
    ]);
  });
  await expect(light).toContainText(/Click to measure|Haz clic para medirlo/, { timeout: 15_000 });
  await expect(light).toContainText(/edit or retry|edición o reintento/);
  await expect(light.locator('.light')).toHaveClass(/light-gray/);
});

test('keeps the figure after a reload, and counts a chat from its first message without a click', async () => {
  test.setTimeout(60_000);
  context = await launch();
  await serve(context, 'https://claude.ai', 'Small - Claude', '<main id="chat"></main>');
  let requests = 0;
  await context.route('https://claude.ai/api/**', (route) => {
    requests += 1;
    return route.fulfill({ contentType: 'application/json', body: '[]' });
  });
  const page = await context.newPage();
  // A blank page, then the first message is sent and the URL becomes the chat's.
  await page.goto('https://claude.ai/new');
  await openPanel(page);
  await page.evaluate((id) => {
    document.getElementById('chat')!.innerHTML =
      '<div data-testid="user-message">Hello there, can you help me?</div>' +
      '<div data-is-streaming="true"><div class="font-claude-response">Of cou</div></div>';
    history.pushState({}, '', `/chat/${id}`);
  }, CLAUDE_ID);
  const light = page.locator('.long-chat');
  // No click and no request: the question is counted at once, the reply when it ends.
  await expect(light).toContainText(/\(1 messages\)|\(1 mensajes\)/, { timeout: 15_000 });
  await page.evaluate(() => {
    document.getElementById('chat')!.innerHTML =
      '<div data-testid="user-message">Hello there, can you help me?</div>' +
      '<div data-is-streaming="false"><div class="font-claude-response">Of course, what do you need?</div></div>';
  });
  await expect(light).toContainText(/\(2 messages\)|\(2 mensajes\)/, { timeout: 15_000 });
  expect(requests).toBe(0);

  // Reload: the last figure comes back from local storage and is checked against the page.
  await page.evaluate(() => (document.getElementById('chat')!.innerHTML = ''));
  await page.waitForTimeout(500);
  await page.reload();
  await page.evaluate(() => {
    document.getElementById('chat')!.innerHTML =
      '<div data-testid="user-message">Hello there, can you help me?</div>' +
      '<div data-is-streaming="false"><div class="font-claude-response">Of course, what do you need?</div></div>';
  });
  // The panel remembers it was open.
  await expect(page.locator('.panel')).toBeVisible();
  await expect(light).toContainText(/\(2 messages\)|\(2 mensajes\)/);
  await expect(light).not.toContainText(/may be out of date|puede estar desactualizado/, { timeout: 10_000 });
});
