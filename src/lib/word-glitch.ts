// SPDX-License-Identifier: GPL-3.0-only
/**
 * The scramble of the word "Entropía": each letter is cut in strips that slide
 * sideways. The cuts are random (how many, how tall, how far, when), every
 * letter keeps its own uneven clock, and each run gets a new seed, so no two
 * runs look alike. Tall strips slide less: the word can always be read.
 */

/** Left and right edge of each letter in the word's image (1700 x 460). */
export const LETTERS: [number, number][] = [[90, 302], [302, 515], [515, 696], [696, 838], [838, 1065], [1065, 1301], [1301, 1405], [1405, 1640]];
/** The word's image: its size, the top of the capital E and a capital's height. */
export const WORD_IMAGE = { width: 1700, height: 460, top: 78, capital: 262 };

/** A strip of a letter: from, to and how far it slides, all in capital heights from the top of the E. */
export type Cut = [from: number, to: number, shift: number];

export interface Glitch {
  /** 0 to 1: how late letter `j` starts and ends its scramble in this run. */
  delay(j: number): number;
  /** The strips of letter `j` at second `t`, top to bottom and never overlapping; `k` is its entropy, 0 to 1. */
  cuts(j: number, t: number, k: number): Cut[];
}

/** One run of the scramble. The same seed gives the same run. */
export function createGlitch(seed = Math.random() * 997): Glitch {
  const random = (a: number, b: number, c: number) => {
    const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + seed * 53.3) * 43758.5453;
    return v - Math.floor(v);
  };
  // Every clock (one per letter, two for cuts across the word) ticks out of step: short bursts, then pauses.
  const clocks: number[][] = [];
  const tick = (q: number, t: number) => {
    const ticks = (clocks[q] ??= [0]);
    while (ticks[ticks.length - 1]! <= t) {
      const n = ticks.length;
      const wait = random(q, n, 2);
      ticks.push(ticks[n - 1]! + (random(q, n, 1) < 0.45 ? 0.06 + 0.1 * wait : 0.18 + 0.75 * wait ** 2));
    }
    let i = ticks.length - 1;
    while (i > 0 && ticks[i]! > t) i--;
    return i;
  };
  const strip = (q: number, n: number, i: number, k: number): Cut => {
    const from = -0.08 + 1.34 * random(q, n, 10 + i);
    const tall = 0.03 + 0.25 * random(q, n, 30 + i) ** 2;
    const side = random(q, n, 50 + i) < 0.5 ? -1 : 1;
    const far = (0.05 + 0.27 * random(q, n, 70 + i) ** 1.6) * (0.35 + 0.65 * k) * Math.min(1, 0.11 / tall + 0.45);
    return [from, from + tall, side * far];
  };
  return {
    delay: (j) => random(j, 7, 3),
    cuts(j, t, k) {
      if (k <= 0.01) return [];
      const found: Cut[] = [];
      const n = tick(j, t);
      const life = k * (0.55 + 0.75 * random(j, n, 4));
      const count = random(j, n, 5) < 0.16 ? 0 : Math.round(life * 3.6 * random(j, n, 6) + k * 0.9);
      for (let i = 0; i < count; i++) found.push(strip(j, n, i, k));
      // Now and then one thin cut goes through several letters in a row.
      for (const q of [20, 21]) {
        const w = tick(q, t);
        if (random(q, w, 4) >= 0.42 * k) continue;
        const first = Math.floor(random(q, w, 5) * 7);
        const last = first + 1 + Math.floor(random(q, w, 6) * 5);
        if (j < first || j > last) continue;
        const [from, to, shift] = strip(q, w, 0, k);
        found.push([from, from + Math.min(0.09, to - from), shift]);
      }
      // No overlaps: at each height the last cut wins.
      const edges = [...new Set(found.flatMap(([from, to]) => [from, to]))].sort((a, b) => a - b);
      const out: Cut[] = [];
      for (let i = 0; i < edges.length - 1; i++) {
        const middle = (edges[i]! + edges[i + 1]!) / 2;
        const top = found.filter(([from, to]) => from <= middle && to > middle).pop();
        if (top) out.push([edges[i]!, edges[i + 1]!, +top[2].toFixed(3)]);
      }
      return out;
    },
  };
}

/** Draws the word with its letters cut. `scale` and `x`, `y` place the word's image on the canvas, in its pixels. */
export function drawWord(ctx: CanvasRenderingContext2D, image: CanvasImageSource, cuts: Cut[][], scale: number, x = 0, y = 0) {
  const { height, top, capital } = WORD_IMAGE;
  const start = Math.ceil(y);
  const end = Math.floor(y + height * scale);
  const at = (v: number) => Math.min(end, Math.max(start, Math.round(y + (top + v * capital) * scale)));
  ctx.imageSmoothingQuality = 'high';
  LETTERS.forEach(([left, right], j) => {
    const piece = (from: number, to: number, shift: number) => {
      if (to <= from) return;
      ctx.drawImage(image, left, (from - y) / scale, right - left, (to - from) / scale, x + (left + shift * capital) * scale, from, (right - left) * scale, to - from);
    };
    let done = start;
    for (const [from, to, shift] of cuts[j] ?? []) {
      const a = Math.max(done, at(from));
      const b = Math.max(a, at(to));
      piece(done, a, 0);
      piece(a, b, shift);
      done = b;
    }
    piece(done, end, 0);
  });
}
