// SPDX-License-Identifier: GPL-3.0-only
/**
 * The nebula behind the toolbar menu: a 24 s cycle (a star shakes, flashes, its
 * gas spreads, turns into stars and drifts away) drawn by nebula-renderer.ts
 * into the menu's own canvas. It looks after itself: it never draws more than 30 frames
 * per second, lowers its quality when the machine cannot keep up, and stays
 * still (one nice frame) when the person turned animations off, the system asks
 * for less motion, the battery is low, there is no graphics acceleration, or
 * even the lowest quality is too slow.
 */
import { CYCLE, createNebulaRenderer } from './nebula-renderer';

/** The most photogenic instant of the cycle, shown while the nebula stands still. */
const STILL_AT = 7;
const TARGET_MS = 1000 / 30;
const NSTARS = 36000;

/** Why the nebula is not moving, or null when it is. */
export type StillReason = 'user' | 'reduced-motion' | 'slow' | 'battery' | 'no-gpu' | null;

export interface Nebula {
  /** The person's choice ("Show animations"). */
  setAnimated(on: boolean): void;
  /** Call when the canvas changed size. */
  resize(): void;
  why(): StillReason;
  destroy(): void;
}

/** Starts the nebula on `canvas`. Returns null when WebGL2 is not available (the menu then has a plain background). */
export function startNebula(
  canvas: HTMLCanvasElement,
  opts: { animated: boolean; onState?: (why: StillReason) => void },
): Nebula | null {
  const renderer = createNebulaRenderer(canvas, {
    view: (aspect) => Math.max(1, 0.95 / aspect),
    background: [0.0431, 0.051, 0.0667], // #0B0D11
    hue: 'along',
    flash: 0.35, // softer inside the menu
    gasScale: 0.5,
    stars: NSTARS,
  });
  if (!renderer) return null;
  const { resize, draw } = renderer;

  // ---- the animation looks after itself ----
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let userAnim = opts.animated;
  let slowFrozen = false;
  let lowBattery = false;
  let level = 0;
  let frames = 0;
  let cool = 60;
  let ema = TARGET_MS;
  let lastDraw = 0;
  let raf = 0;
  let start = performance.now();
  let lastWhy: StillReason = '--' as unknown as StillReason;
  let dead = false;

  const why = (): StillReason => {
    if (!userAnim) return 'user';
    if (reduced.matches) return 'reduced-motion';
    if (slowFrozen) return 'slow';
    if (lowBattery) return 'battery';
    if (renderer.software) return 'no-gpu';
    return null;
  };

  const adapt = (dt: number) => {
    frames++;
    ema = ema * 0.9 + dt * 0.1;
    if (frames < 8) return;
    if (cool > 0) {
      cool--;
      return;
    }
    if (ema > 42) {
      // Under about 24 frames per second: lower the quality, and when nothing is left, stand still.
      if (level === 0) {
        level = 1;
        renderer.quality(0.35, 20000);
      } else if (level === 1) {
        level = 2;
        renderer.quality(0.3, 12000);
      } else {
        slowFrozen = true;
        apply();
        return;
      }
      cool = 15;
      ema = TARGET_MS;
    }
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (now - lastDraw < 30) return;
    const dt = lastDraw ? now - lastDraw : TARGET_MS;
    lastDraw = now;
    adapt(Math.min(dt, 200));
    if (slowFrozen) return;
    draw(((now - start) / 1000) % CYCLE);
  };

  function apply() {
    const w = why();
    cancelAnimationFrame(raf);
    raf = 0;
    if (w !== lastWhy) {
      lastWhy = w;
      opts.onState?.(w);
    }
    if (dead) return;
    if (w) {
      resize();
      draw(STILL_AT);
    } else {
      lastDraw = 0;
      start = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  const onReduced = () => apply();
  reduced.addEventListener('change', onReduced);
  const nav = navigator as Navigator & { getBattery?: () => Promise<{ charging: boolean; level: number; addEventListener: (t: string, f: () => void) => void }> };
  void nav.getBattery?.().then((b) => {
    const update = () => {
      const low = !b.charging && b.level <= 0.2;
      if (low !== lowBattery) {
        lowBattery = low;
        apply();
      }
    };
    b.addEventListener('chargingchange', update);
    b.addEventListener('levelchange', update);
    update();
  }).catch(() => {});

  resize();
  apply();
  return {
    setAnimated(on) {
      userAnim = on;
      apply();
    },
    resize() {
      resize();
      if (why()) draw(STILL_AT);
    },
    why,
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      reduced.removeEventListener('change', onReduced);
      renderer.destroy();
    },
  };
}
