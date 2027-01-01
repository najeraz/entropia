// SPDX-License-Identifier: GPL-3.0-only
/**
 * The logo animation of the panel's header. Click "Entropía" and light grows
 * behind the word while its letters scramble, then it leaves and the word is
 * alone again. What the light is depends on the panel: a nebula on a dark one
 * (brand-nebula.ts), gas on a light one (brand-gas.ts). This file draws the
 * word, keeps the clock and watches the pace. Nothing runs while the word
 * rests: the WebGL context is made on the click and given back at the end.
 */
import { type Cut, drawWord } from '@/lib/word-glitch';
import { WORD_PNG_BASE64 } from './brand-word-image';

/** Header canvas size in CSS px (the light lives in this box, left of the buttons). */
export const BRAND_BOX = { width: 300, height: 55 };
const WORST_LEVEL = 2;

/** The light of one run. Seconds count from its start. */
export interface Scene {
  seconds: number;
  /** Least milliseconds between two frames. */
  frameMs: number;
  /** Paints second `s`. `level` is the quality: 0 is the best, 2 the cheapest. */
  paint(s: number, level: number): void;
  /** The strips of each letter at second `s`. */
  cuts(s: number): Cut[][];
  /** Gives the WebGL context back. */
  destroy(): void;
}

export function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export const bitmap = (bytes: Uint8Array, type: string) =>
  createImageBitmap(new Blob([bytes as BlobPart], { type }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });

/** The word's image, the one thing needed while it rests. */
export const loadWord = () => bitmap(decodeBase64(WORD_PNG_BASE64), 'image/png');

export interface Brand {
  /** Redraws the resting word (after a theme change or a resize). */
  rest(): void;
  /** Runs `start`'s scene once. Resolves when it ends or is stopped. */
  play(start: (canvas: HTMLCanvasElement) => Scene | null): Promise<void>;
  /** Stops a run right away. */
  stop(): void;
  isPlaying(): boolean;
  destroy(): void;
}

/**
 * `word` is the 2D canvas that always shows the word; while it runs, a canvas
 * for the light is added to `host` (a new one each time, since a canvas whose
 * WebGL context was given back cannot make another). `dark()` says which palette the panel has.
 */
export function createBrand(word: HTMLCanvasElement, host: HTMLElement, wordImage: ImageBitmap, dark: () => boolean): Brand {
  const ctx = word.getContext('2d');
  let lastKey = '';
  let rafId = 0;
  let finish: (() => void) | null = null;
  let scene: Scene | null = null;
  let light: HTMLCanvasElement | null = null;

  const paintWord = (cuts: Cut[][], force = false) => {
    if (!ctx) return;
    const px = Math.max(2, devicePixelRatio || 1);
    const W = Math.round(BRAND_BOX.width * px);
    const H = Math.round(BRAND_BOX.height * px);
    const key = JSON.stringify(cuts) + W + dark();
    if (key === lastKey && !force) return;
    lastKey = key;
    word.width = W;
    word.height = H;
    // The letters take 1526 of the image's 1700 px, from (87, 340); here they are 82 px wide at x=12, baseline y=32.
    const unit = W / BRAND_BOX.width;
    const s = (unit * 82) / 1526;
    drawWord(ctx, wordImage, cuts, s, unit * 12 - 87 * s, unit * 32 - 340 * s);
    // The image is white: on a light panel the word is ink.
    if (!dark()) {
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = '#1f1f1f';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
  };
  const rest = () => paintWord([], true);
  rest();

  const end = () => {
    cancelAnimationFrame(rafId);
    scene?.destroy();
    scene = null;
    light?.remove();
    light = null;
    finish?.();
    finish = null;
  };

  return {
    rest,
    isPlaying: () => !!scene,
    stop() {
      if (!scene) return;
      end();
      rest();
    },
    play(start) {
      if (scene) return Promise.resolve();
      const canvas = document.createElement('canvas');
      canvas.className = dark() ? 'brand-nebula' : 'brand-gas';
      canvas.setAttribute('aria-hidden', 'true');
      host.prepend(canvas);
      const current = start(canvas);
      if (!current) {
        canvas.remove();
        return Promise.resolve();
      }
      scene = current;
      light = canvas;
      return new Promise<void>((resolve) => {
        finish = resolve;
        let last: number | null = null;
        let s = 0;
        let level = 0;
        let slow = 0;
        let frames = 0;
        const step = (now: number) => {
          rafId = requestAnimationFrame(step);
          if (last !== null && now - last < current.frameMs) return;
          const dt = last === null ? 0 : now - last;
          last = now;
          // The clock moves at most 100 ms per frame: if the machine stalls, no piece is skipped.
          s += Math.min(100, dt) / 1000;
          // The quality drops by itself when the machine cannot keep the pace.
          if (++frames > 6 && dt > 45 && level < WORST_LEVEL && ++slow === (level ? 6 : 3)) {
            level++;
            slow = 0;
          }
          if (s >= current.seconds) {
            end();
            rest();
            return;
          }
          current.paint(s, level);
          paintWord(current.cuts(s));
        };
        current.paint(0, level);
        rafId = requestAnimationFrame(step);
      });
    },
    destroy: end,
  };
}
