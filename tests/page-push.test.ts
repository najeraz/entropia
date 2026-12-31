// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { EXPANDED_WIDTH, MIN_PAGE_WIDTH, MIN_PANEL_WIDTH, clampPanelWidth, pushAmount } from '../src/lib/page-push';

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

describe('clampPanelWidth', () => {
  it('keeps the width between the minimum and what leaves the page its minimum', () => {
    expect(clampPanelWidth(100, 1440)).toBe(MIN_PANEL_WIDTH);
    expect(clampPanelWidth(500, 1440)).toBe(500);
    expect(clampPanelWidth(2000, 1440)).toBe(1440 - MIN_PAGE_WIDTH);
    expect(clampPanelWidth(500, 700)).toBe(MIN_PANEL_WIDTH);
  });
  it('pushAmount uses the given width', () => {
    expect(pushAmount(1440, 600)).toBe(600);
    expect(pushAmount(1000, 600)).toBe(0);
  });
});
