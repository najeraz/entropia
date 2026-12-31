// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { decodeBase64, entropy, flow, letterShifts, tail } from '@/ui/brand-animation';

describe('the matter flow', () => {
  it('never goes back', () => {
    let before = -Infinity;
    for (let t = 0; t <= 4.1; t += 0.05) {
      expect(flow(t)).toBeGreaterThanOrEqual(before);
      before = flow(t);
    }
  });
  it('lets the tail follow the flow once the source is cut', () => {
    expect(tail(1)).toBe(tail(2.05));
    expect(tail(4)).toBeGreaterThan(tail(3));
  });
});

describe('the letters', () => {
  it('rest at second 0: no strip is shifted', () => {
    expect(letterShifts(0).flat().every((v) => v === 0)).toBe(true);
    expect(letterShifts(0)).toHaveLength(8);
  });
  it('are shifted while the gas flows over them, but every strip stays within a letter height', () => {
    const mid = letterShifts(1.8).flat();
    expect(mid.some((v) => v !== 0)).toBe(true);
    expect(mid.every((v) => Math.abs(v) < 0.4)).toBe(true);
  });
  it('the gas reaches the left letters before the right ones', () => {
    expect(entropy(300, 1.5)).toBeGreaterThan(entropy(1500, 1.5));
  });
  it('are back to rest at the end of the run', () => {
    expect(letterShifts(4.1).flat().every((v) => v === 0)).toBe(true);
  });
});

describe('decodeBase64', () => {
  it('turns base64 into the bytes', () => {
    expect([...decodeBase64('AQID')]).toEqual([1, 2, 3]);
  });
});
