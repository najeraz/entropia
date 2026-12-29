// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { SIGNAL_GRID, signalFrame } from '../src/lib/signal-e';

describe('signalFrame', () => {
  const clean = signalFrame(0);

  it('starts as a clean E in one colour', () => {
    expect(clean).toHaveLength(SIGNAL_GRID * SIGNAL_GRID);
    expect(new Set(clean)).toEqual(new Set([0, 1]));
    // 4 + 1 + 3 + 1 + 4 pixels
    expect(clean.filter(Boolean)).toHaveLength(13);
  });

  it('uses only empty, cyan and pink, and the noise really changes the picture', () => {
    let differs = false;
    for (let t = 0; t < 90; t++) {
      const f = signalFrame(t);
      expect(f.every((v) => v === 0 || v === 1 || v === 2)).toBe(true);
      if (t % 30 === 18 && f.join() !== clean.join()) differs = true;
    }
    expect(differs).toBe(true);
  });

  it('is rebuilt to the clean E at the end of each loop and starts the next one clean', () => {
    expect(signalFrame(29)).toEqual(clean);
    expect(signalFrame(30)).toEqual(clean);
    expect(signalFrame(59)).toEqual(clean);
  });
});
