// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { LOGO_CYAN, LOGO_PINK, LOGO_WHITE, atHome, createLogoEntropy, seeded } from '../src/lib/logo-entropy';

describe('createLogoEntropy', () => {
  it('starts as the exact logo: every piece at home, in the logo colour', () => {
    const s = createLogoEntropy(seeded(1));
    expect(s.pieces.length).toBeGreaterThan(20);
    expect(s.pieces.every(atHome)).toBe(true);
    expect(s.bars()).toEqual({ dy: 0, grow: 1 });
  });

  it('is disordered in between, only in the three logo colours', () => {
    const s = createLogoEntropy(seeded(2));
    let away = 0;
    for (let n = 0; n < 400; n++) {
      s.step(0.016);
      for (const p of s.pieces) expect([LOGO_WHITE, LOGO_CYAN, LOGO_PINK]).toContain(p.color);
      if (s.pieces.some((p) => !atHome(p))) away++;
    }
    expect(away).toBeGreaterThan(50);
  });

  it('comes back to the exact logo before each run ends', () => {
    const s = createLogoEntropy(seeded(3));
    while (s.time < s.end - 0.05) s.step(0.016);
    for (const p of s.pieces) {
      expect(p.color).toBe(LOGO_WHITE);
      expect(Math.hypot(p.x, p.y)).toBeLessThan(1);
    }
    expect(s.bars().grow).toBe(1);
  });

  it('is repeatable with the same seed', () => {
    const run = (seed: number) => {
      const s = createLogoEntropy(seeded(seed));
      for (let n = 0; n < 150; n++) s.step(0.016);
      return s.pieces.map((p) => p.x.toFixed(3)).join();
    };
    expect(run(5)).toBe(run(5));
    expect(run(5)).not.toBe(run(6));
  });
});
