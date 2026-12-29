// SPDX-License-Identifier: GPL-3.0-only
/**
 * The "updating" mark: a pixel "E" whose pieces break loose at random times and
 * drift back out of step, so it never repeats. Pure simulation (the random
 * source is injected so tests can seed it); the canvas is in src/ui/PixelSpinner.tsx.
 * Exactly two colours: cyan in place, pink when a piece is away from home.
 */
export const SCATTER_CYAN = '#3FE3EE';
export const SCATTER_PINK = '#F06BE0';
/** Cells on each side of the drawing area. */
export const SCATTER_GRID = 7;
/** Half of the drawing area, in cells. */
const LIMIT = 3;
/** Distance from home (in cells) beyond which a piece turns pink. */
const AWAY = 0.45;

const E = ['1111', '1000', '1110', '1000', '1111'];

export interface Piece {
  hx: number; hy: number; // home
  x: number; y: number; a: number; // offset and angle
  vx: number; vy: number; va: number;
  free: number; // seconds left drifting
}

export interface Scatter {
  pieces: Piece[];
  /** Advance by `t` seconds (capped by the caller). */
  step(t: number): void;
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

export function createScatter(rand: () => number = Math.random): Scatter {
  const pieces: Piece[] = [];
  E.forEach((row, r) => {
    for (let c = 0; c < 4; c++)
      if (row[c] === '1') pieces.push({ hx: c - 1.5, hy: r - 2, x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, free: 0 });
  });
  let nextKick = 0.6;

  function kick() {
    const count = rand() < 0.25 ? pieces.length : 1 + Math.floor(rand() * 6);
    const o = pieces[Math.floor(rand() * pieces.length)]!;
    const force = 2 + rand() * 6;
    const dist = (p: Piece) => Math.hypot(p.hx - o.hx, p.hy - o.hy);
    pieces
      .slice()
      .sort((p, q) => dist(p) - dist(q))
      .slice(0, count)
      .forEach((p) => {
        const angle = rand() * 6.283;
        const v = force * (0.4 + rand());
        p.vx += Math.cos(angle) * v;
        p.vy += Math.sin(angle) * v;
        p.va += (rand() - 0.5) * 12;
        p.free = 0.2 + rand() * 1.3;
      });
    nextKick = 0.25 + rand() * rand() * 2.6;
  }

  function step(t: number) {
    nextKick -= t;
    if (nextKick < 0) kick();
    for (const p of pieces) {
      if (p.free > 0) {
        p.free -= t;
        p.vx += (rand() - 0.5) * 50 * t;
        p.vy += (rand() - 0.5) * 50 * t;
        const z = Math.exp(-1.6 * t);
        p.vx *= z; p.vy *= z; p.va *= z;
      } else {
        const k = Math.exp(-6 * t);
        p.vx = (p.vx - p.x * 38 * t) * k;
        p.vy = (p.vy - p.y * 38 * t) * k;
        p.va = (p.va - p.a * 38 * t) * k;
      }
      p.x += p.vx * t; p.y += p.vy * t; p.a += p.va * t;
      const X = p.hx + p.x;
      const Y = p.hy + p.y;
      if (Math.abs(X) > LIMIT) { p.vx *= -0.7; p.x = Math.sign(X) * LIMIT - p.hx; }
      if (Math.abs(Y) > LIMIT) { p.vy *= -0.7; p.y = Math.sign(Y) * LIMIT - p.hy; }
    }
  }
  return { pieces, step };
}

/** Cyan in place, pink when away. */
export function pieceColor(p: Piece): string {
  return Math.hypot(p.x, p.y) > AWAY ? SCATTER_PINK : SCATTER_CYAN;
}
