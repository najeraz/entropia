// SPDX-License-Identifier: GPL-3.0-only
import { expect, it } from 'vitest';
import { formatTokens, levelFor, measureChat } from '@/lib/long-chat';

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
