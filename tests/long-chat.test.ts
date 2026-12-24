// SPDX-License-Identifier: GPL-3.0-only
import fixture from './fixtures/long-chat-structure.json';
import { expect, it } from 'vitest';
import { parseClaudeConversation } from '@/lib/conversation';
import { formatTokens, levelFor, measureChat, measureConversation } from '@/lib/long-chat';

const doc = (texts: string[]) => ({
  querySelectorAll: () => texts.map((textContent) => ({ textContent })),
});

it('maps tokens to levels at 100K and 200K', () => {
  expect(levelFor(99_999)).toBe('green');
  expect(levelFor(100_000)).toBe('yellow');
  expect(levelFor(199_999)).toBe('yellow');
  expect(levelFor(200_000)).toBe('red');
});

it('estimates tokens as characters / 3.5', () => {
  const size = measureChat(doc(['a'.repeat(3500), 'b'.repeat(3500)]), 'x');
  expect(size).toEqual({ messages: 2, tokens: 2000, level: 'green' });
  expect(measureChat(doc(['a'.repeat(350_000)]), 'x')?.level).toBe('yellow');
  expect(measureChat(doc(['a'.repeat(700_000)]), 'x')?.level).toBe('red');
});

it('returns null (gray light) when no message is found', () => {
  expect(measureChat(doc([]), 'x')).toBeNull();
});

it('formats token counts', () => {
  expect(formatTokens(850)).toBe('850');
  expect(formatTokens(84_300)).toBe('84K');
  expect(formatTokens(1_240_000)).toBe('1.2M');
});

/** Real long chat (structure only): 246 messages, 5 sibling branches. */
it('reads the whole chat but takes the level from the current branch', () => {
  type Row = { sender: string; parent: string; created: string; len: number };
  const ROOT = '00000000-0000-4000-8000-000000000000';
  const response = (leaf: number) => ({
    current_leaf_message_uuid: `m${leaf}`,
    chat_messages: (fixture as Row[]).map((r, i) => ({
      uuid: `m${i}`,
      parent_message_uuid: r.parent === 'ROOT0' ? ROOT : `m${r.parent}`,
      sender: r.sender,
      created_at: r.created,
      content: [{ type: 'text', text: 'x'.repeat(Math.max(1, r.len)) }],
    })),
  });
  const url = 'https://claude.ai/chat/0f8fad5b-d9cb-469f-a165-70867728950e';
  const all = (fixture as Row[]).reduce((n, r) => n + Math.max(1, r.len), 0);
  const whole = measureConversation(parseClaudeConversation(response(244), url))!;
  expect(whole.messages).toBe(246);
  expect(whole.totalTokens).toBe(Math.round(all / 3.5));
  expect(whole.branchTokens).toBeLessThan(whole.totalTokens);
  // The level follows the branch, not the whole chat.
  expect(whole.level).toBe(levelFor(whole.branchTokens));
  // A leaf that does not exist: the whole chat counts as the current branch.
  const noLeaf = measureConversation(parseClaudeConversation({ ...response(0), current_leaf_message_uuid: 'gone' }, url))!;
  expect(noLeaf.branchTokens).toBe(noLeaf.totalTokens);
  expect(measureConversation({})).toBeNull();
});
