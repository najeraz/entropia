// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { SCATTER_CYAN, SCATTER_PINK, createScatter, pieceColor, seeded } from '../src/lib/scatter-e';

describe('createScatter', () => {
  it('starts as a still E of 13 cyan pieces', () => {
    const s = createScatter(seeded(1));
    expect(s.pieces).toHaveLength(13);
    expect(new Set(s.pieces.map(pieceColor))).toEqual(new Set([SCATTER_CYAN]));
  });

  it('breaks loose, uses only the two colours, stays inside the area and never repeats', () => {
    const s = createScatter(seeded(7));
    let pink = 0;
    const seen = new Set<string>();
    for (let n = 0; n < 600; n++) {
      s.step(0.016);
      for (const p of s.pieces) {
        expect([SCATTER_CYAN, SCATTER_PINK]).toContain(pieceColor(p));
        expect(Math.abs(p.hx + p.x)).toBeLessThanOrEqual(3 + 1e-9);
        expect(Math.abs(p.hy + p.y)).toBeLessThanOrEqual(3 + 1e-9);
      }
      if (s.pieces.some((p) => pieceColor(p) === SCATTER_PINK)) pink++;
      if (n % 20 === 0) seen.add(s.pieces.map((p) => p.x.toFixed(2)).join());
    }
    expect(pink).toBeGreaterThan(30);
    expect(seen.size).toBeGreaterThan(20);
  });

  it('is repeatable with the same seed', () => {
    const run = (seed: number) => {
      const s = createScatter(seeded(seed));
      for (let n = 0; n < 200; n++) s.step(0.016);
      return s.pieces.map((p) => p.x.toFixed(4)).join();
    };
    expect(run(3)).toBe(run(3));
    expect(run(3)).not.toBe(run(4));
  });
});
