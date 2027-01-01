// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { type Cut, LETTERS, createGlitch } from '@/lib/word-glitch';

/** Every frame of an 8 s run at full entropy, which is the worst case. */
const run = (seed: number, k = 1): Cut[][] => {
  const glitch = createGlitch(seed);
  const frames: Cut[][] = [];
  for (let t = 0; t < 8; t += 1 / 30) LETTERS.forEach((_, j) => frames.push(glitch.cuts(j, t, k)));
  return frames;
};

describe('the scramble of the word', () => {
  it('is the same for the same seed and different for another', () => {
    expect(run(1)).toEqual(run(1));
    expect(run(1)).not.toEqual(run(2));
  });
  it('leaves the letters alone without entropy', () => {
    expect(run(3, 0).every((cuts) => cuts.length === 0)).toBe(true);
  });
  it('keeps the word readable: no strip strays from its letter', () => {
    for (let seed = 0; seed < 10; seed++) {
      for (const [from, to, shift] of run(seed).flat()) {
        expect(Math.abs(shift)).toBeLessThanOrEqual(0.321);
        expect(to).toBeGreaterThan(from);
      }
    }
  });
  it('gives strips from top to bottom that never overlap', () => {
    for (const cuts of run(4)) for (let i = 1; i < cuts.length; i++) expect(cuts[i]![0]).toBeGreaterThanOrEqual(cuts[i - 1]![1]);
  });
  it('does not move all the letters at once', () => {
    const glitch = createGlitch(5);
    const before = LETTERS.map((_, j) => JSON.stringify(glitch.cuts(j, 3, 1)));
    const after = LETTERS.map((_, j) => JSON.stringify(glitch.cuts(j, 3.1, 1)));
    expect(after.some((cuts, j) => cuts === before[j])).toBe(true);
  });
});
