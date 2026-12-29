// SPDX-License-Identifier: GPL-3.0-only
/**
 * The "updating" mark: a pixel "E" that loses its digital signal and is
 * rebuilt row by row. Pure frames, so they can be tested; the canvas that
 * draws them is in src/ui/PixelSpinner.tsx. Exactly two colours.
 */
export const SIGNAL_CYAN = '#3FE3EE';
export const SIGNAL_PINK = '#F06BE0';
/** Milliseconds per step. */
export const SIGNAL_STEP_MS = 110;
/** Cells on each side of the square the E is drawn in. */
export const SIGNAL_GRID = 6;

const E = ['1111', '1000', '1110', '1000', '1111'];

function rnd(a: number, b: number, t: number): number {
  const v = Math.sin(a * 127.1 + b * 311.7 + t * 74.7) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * The 36 cells of step `t`: 0 empty, 1 cyan, 2 pink. A loop of 30 steps:
 * 0-8 clean, 9-19 growing noise, 20-29 rebuilt from the top.
 */
export function signalFrame(t: number): number[] {
  const k = t % 30;
  const cycle = Math.floor(t / 30);
  const noise = k < 9 ? 0 : k < 20 ? (k - 8) / 12 : 1;
  const fixedRow = k < 20 ? -1 : Math.floor((k - 20) / 2);
  const out: number[] = new Array(SIGNAL_GRID * SIGNAL_GRID).fill(0);
  for (let r = 0; r < 5; r++) {
    const ok = r <= fixedRow || noise === 0;
    let shift = 0;
    if (!ok && rnd(r, 3, t) < noise * 0.6) shift = rnd(r, 9, t) < 0.5 ? -1 : 1;
    for (let c = 0; c < 4; c++) {
      if (E[r]![c] !== '1') continue;
      let v = 1;
      const x = c + 1 + shift;
      if (!ok) {
        const q = rnd(c, r, t);
        if (q < noise * 0.35) v = 0;
        else if (q < noise * 0.75) v = 2;
      }
      if (v && x >= 0 && x < SIGNAL_GRID) out[r * SIGNAL_GRID + x] = v;
    }
    if (!ok)
      for (let c = 0; c < SIGNAL_GRID; c++)
        if (!out[r * SIGNAL_GRID + c] && rnd(c + 20, r, t + cycle) < noise * 0.2) out[r * SIGNAL_GRID + c] = 2;
  }
  return out;
}
