// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { EXPANDED_WIDTH, MIN_PAGE_WIDTH, pushAmount } from '../src/lib/page-push';

describe('pushAmount', () => {
  it('narrows the page when enough is left for the chat', () => {
    expect(pushAmount(1440)).toBe(EXPANDED_WIDTH);
    expect(pushAmount(EXPANDED_WIDTH + MIN_PAGE_WIDTH)).toBe(EXPANDED_WIDTH);
  });
  it('covers the page instead on a narrow window', () => {
    expect(pushAmount(EXPANDED_WIDTH + MIN_PAGE_WIDTH - 1)).toBe(0);
    expect(pushAmount(800)).toBe(0);
  });
});
