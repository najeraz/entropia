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
