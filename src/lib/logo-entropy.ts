// SPDX-License-Identifier: GPL-3.0-only
/**
 * The "updating" mark: Entropía's real logo goes into an entropic state. The
 * cyan and pink bars hit the E, disorder and colour spread through its pieces,
 * and everything returns to the exact logo. Pure simulation (the random source
 * is injected so tests can seed it); the canvas is in src/ui/LogoSpinner.tsx.
 * Geometry is the logo's own, in its 512-unit space.
 */
export const LOGO_WHITE = '#F7F9FB';
export const LOGO_CYAN = '#3FE3EE';
export const LOGO_PINK = '#F06BE0';
/** The part of the 512-unit logo space that holds the E and its bars. */
export const LOGO_BOX = { x: 106, y: 118, size: 300 };

type Rect = [number, number, number, number, number];
/** x0, y0, x1, y1, opacity: the solid parts of the letter, band by band, plus its echo lines. */
const RECTS: Rect[] = [
  [180.05, 144, 327.2, 180, 1], [180.05, 180, 219.93, 200, 1],
  [187.05, 200, 226.93, 231, 1], [187.05, 231, 226.93, 234, 0.1], [187.05, 234, 226.93, 240.75, 1],
  [187.05, 240.75, 324.98, 262, 1], [196.05, 262, 333.98, 276, 1], [187.05, 276, 324.98, 276.75, 1],
  [187.05, 276.75, 226.93, 339, 1], [187.05, 339, 335.85, 375, 1],
  [226.93, 282, 314, 287, 0.85], [219.93, 190, 234, 194, 0.6],
];
export const TOP_BAR: [number, number][] = [[150, 120], [300, 120], [270, 140], [150, 140]];
export const BOTTOM_BAR: [number, number][] = [[220, 396], [340, 396], [365, 416], [240, 416]];
export const BAR_ALPHA = { top: 0.85, bottom: 0.75 };
const CELL = 21;
const SLAM = 0.3;

export interface Piece {
  hx: number; hy: number; w: number; h: number; alpha: number;
  x: number; y: number; a: number; vx: number; vy: number; va: number;
  on: boolean; color: string; next: string; start: number; back: number;
}

export interface LogoEntropy {
  pieces: Piece[];
  /** Seconds since this run began, and when the bars hit and the run ends. */
  readonly time: number;
  readonly hit: number;
  readonly end: number;
  /** Advance by `t` seconds (capped by the caller). */
  step(t: number): void;
  /** Vertical kick of the bars (top; the bottom uses the opposite) and how much of them is left (0..1). */
  bars(): { dy: number; grow: number };
}

export function createLogoEntropy(rand: () => number = Math.random): LogoEntropy {
  const pieces: Piece[] = [];
  for (const [x0, y0, x1, y1, alpha] of RECTS) {
    const nx = Math.max(1, Math.round((x1 - x0) / CELL));
    const ny = Math.max(1, Math.round((y1 - y0) / CELL));
    const w = (x1 - x0) / nx;
    const h = (y1 - y0) / ny;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++)
        pieces.push({
          hx: x0 + (i + 0.5) * w, hy: y0 + (j + 0.5) * h, w, h, alpha,
          x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, on: false, color: LOGO_WHITE, next: LOGO_WHITE, start: 0, back: 0,
        });
  }
  let time = 0;
  let hit = 0;
  let end = 0;

  function reset() {
    time = 0;
    hit = 1.2 + rand() * 0.7;
    end = 0;
    for (const p of pieces) {
      const top = (p.hy - 144) / 45 + rand() * 1.5;
      const bottom = (375 - p.hy) / 45 + rand() * 1.5;
      Object.assign(p, { x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, on: false, color: LOGO_WHITE });
      p.next = top < bottom ? LOGO_CYAN : LOGO_PINK;
      p.start = hit + Math.min(top, bottom) * 0.14;
      p.back = p.start + 0.7 + rand() * 1.3;
      end = Math.max(end, p.back);
    }
    end += 1.2;
  }

  function step(t: number) {
    time += t;
    if (time > end) { reset(); return; }
    for (const p of pieces) {
      if (time < p.start) continue;
      if (!p.on) {
        p.on = true;
        p.color = p.next;
        const v = 60 + rand() * 190;
        const g = rand() * 6.283;
        p.vx = Math.cos(g) * v;
        p.vy = Math.sin(g) * v + (p.next === LOGO_CYAN ? 70 : -70);
        p.va = (rand() - 0.5) * 12;
      }
      if (time < p.back) {
        p.vx += (rand() - 0.5) * 2200 * t;
        p.vy += (rand() - 0.5) * 2200 * t;
        const z = Math.exp(-1.6 * t);
        p.vx *= z; p.vy *= z; p.va *= z;
      } else {
        const k = Math.exp(-11 * t);
        p.vx = (p.vx - p.x * 80 * t) * k;
        p.vy = (p.vy - p.y * 80 * t) * k;
        p.va = (p.va - p.a * 80 * t) * k;
        if (Math.hypot(p.x, p.y) < 5) p.color = LOGO_WHITE;
        if (Math.hypot(p.x, p.y) < 0.4 && Math.hypot(p.vx, p.vy) < 4) {
          p.x = p.y = p.a = p.vx = p.vy = p.va = 0; // lands exactly on the logo
        }
      }
      p.x += p.vx * t; p.y += p.vy * t; p.a += p.va * t;
      const X = p.hx + p.x;
      const Y = p.hy + p.y;
      if (X < 122 || X > 392) { p.vx *= -0.7; p.x = (X < 122 ? 122 : 392) - p.hx; }
      if (Y < 134 || Y > 402) { p.vy *= -0.7; p.y = (Y < 134 ? 134 : 402) - p.hy; }
    }
  }

  function bars() {
    const q = (time - hit + SLAM) / SLAM;
    let dy = 0;
    let grow = 1;
    if (q > 0 && q < 1) dy = -16 * Math.sin(q * Math.PI) + 26 * q * q * q;
    else if (q >= 1) grow = Math.max(0, Math.min(1, (time - end + 0.55) / 0.35));
    return { dy, grow };
  }

  reset();
  return { pieces, step, bars, get time() { return time; }, get hit() { return hit; }, get end() { return end; } };
}

/** True while a piece sits exactly in its place in the logo's own colour. */
export function atHome(p: Piece): boolean {
  return !p.x && !p.y && p.color === LOGO_WHITE;
}

/** A small seedable random source in [0, 1). */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}
