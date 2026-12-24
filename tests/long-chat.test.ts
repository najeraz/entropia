// SPDX-License-Identifier: GPL-3.0-only
import fixture from './fixtures/long-chat-structure.json';
import { expect, it } from 'vitest';
import { parseClaudeConversation } from '@/lib/conversation';
import { formatTokens, keepHighest, levelFor, measureChat, measureConversation } from '@/lib/long-chat';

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
  expect(formatTokens(2_536)).toBe('2.5K');
  expect(formatTokens(84_300)).toBe('84K');
  expect(formatTokens(1_240_000)).toBe('1.2M');
});

/**
 * Real long chat (structure only): 246 messages in 5 sibling branches, 59,312
 * characters in all, 8,877 on the branch ending at m244, and one message with
 * no text (it is not counted, so 245 messages have text).
 */
it('reads the whole chat but takes the level from the current branch', () => {
  type Row = { sender: string; parent: string; created: string; len: number };
  const ROOT = '00000000-0000-4000-8000-000000000000';
  const response = (leaf: string) => ({
    current_leaf_message_uuid: leaf,
    chat_messages: (fixture as Row[]).map((r, i) => ({
      uuid: `m${i}`,
      parent_message_uuid: r.parent === 'ROOT0' ? ROOT : `m${r.parent}`,
      sender: r.sender,
      created_at: r.created,
      content: [{ type: 'text', text: 'x'.repeat(r.len) }],
    })),
  });
  const url = 'https://claude.ai/chat/0f8fad5b-d9cb-469f-a165-70867728950e';
  const whole = measureConversation(parseClaudeConversation(response('m244'), url))!;
  expect(whole.messages).toBe(245);
  expect(whole.totalTokens).toBe(16_946); // 59,312 / 3.5
  expect(whole.branchTokens).toBe(2_536); // 8,877 / 3.5
  expect(whole.level).toBe('green');
  // A leaf that does not exist: the whole chat counts as the current branch.
  const noLeaf = measureConversation(parseClaudeConversation(response('gone'), url))!;
  expect(noLeaf.branchTokens).toBe(16_946);
  expect(measureConversation({})).toBeNull();
});

it('keeps the highest estimate while the site unloads messages', () => {
  const seen = (tokens: number) => ({ messages: 1, tokens, level: levelFor(tokens) });
  const peak = seen(120_000);
  expect(keepHighest(peak, seen(40_000))).toBe(peak); // scrolled up: fewer messages in the page
  expect(keepHighest(peak, null)).toBe(peak);
  const more = seen(150_000);
  expect(keepHighest(peak, more)).toBe(more);
  expect(keepHighest(null, peak)).toBe(peak);
  expect(keepHighest(null, null)).toBeNull();
});
