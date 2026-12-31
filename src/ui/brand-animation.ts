// SPDX-License-Identifier: GPL-3.0-only
/**
 * The logo animation of the panel's header. Click "Entropía" and cyan and pink
 * gas flows through the word, refracts in its facets and scrambles its letters
 * by how much matter has passed over each one, then leaves and the word is
 * alone again (4.1 s). The gas is a WebGL2 shader fed with three textures; the
 * letters are the word's image cut in strips and shifted by a 2D canvas on
 * top. Nothing runs while the word rests: the context is made on the click and
 * given back at the end.
 */
import { BRAND_FS, BRAND_VS } from './brand-shader';
import { WORD_PNG_BASE64 } from './brand-word-image';

/** Header canvas size in CSS px (the gas lives in this box, left of the buttons). */
export const BRAND_BOX = { width: 300, height: 55 };
const DURATION = 4.1;
const START = 0.5;
const FIN = 2.05;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};
const lin = (a: number, b: number, t: number) => clamp01((t - a) / (b - a));

// ---- the letters: bounds of each in the word image, and the strips that slide ----
const LETTERS: [number, number][] = [[90, 302], [302, 515], [515, 696], [696, 838], [838, 1065], [1065, 1301], [1301, 1405], [1405, 1640]];
// [y0, y1, shift, threshold]: heights in capital heights; a strip shows up once the letter's entropy passes the threshold.
const STRIPS: [number, number, number, number][] = [[0.143, 0.238, 0.14, 0.45], [0.286, 0.429, -0.15, 0.04], [0.667, 0.81, 0.15, 0.18]];
const azar = (a: number, b: number, c: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Matter flow: fast on entering, even, speeding up on leaving; it never goes back. */
export const flow = (t: number) => 175 * t + 420 * (1 - Math.exp(-Math.max(0, t - 0.5) / 0.6)) + 70 * Math.max(0, t - FIN) ** 2;
export const tail = (t: number) => -560 + 2.9 * (flow(Math.max(t, FIN)) - flow(FIN));
/** Entropy (0 to 1) of a letter at x: it rises once the flow reaches it and falls when the tail passes. */
export const entropy = (x: number, t: number) => {
  const arrives = 0.5 + (1.45 * (x + 300)) / 1680;
  const c = tail(t);
  return ease(lin(arrives, arrives + 1.35, t)) * 0.55 * ease((x - c - 60) / 520) + 0.07 * lin(arrives, arrives + 0.15, t) * ease((x - c - 60) / 200);
};
const shift = (t: number, strip: (typeof STRIPS)[number], i: number, e: number) => {
  const k = lin(strip[3], 1, e);
  if (!k) return 0;
  const step = Math.floor(t * 2.6 + azar(i, 3, 1)); // jumps in steps, each strip in its own time
  return strip[2] * (0.25 + 0.75 * k) * Math.min(1, k * 6) * (0.72 + 0.56 * azar(i, step, 2)) * (0.8 + 0.4 * azar(i, 0, step + 5));
};

/** Pure: how far each strip of each letter is shifted at second t (in capital heights). Tests read it. */
export function letterShifts(t: number): number[][] {
  const e = LETTERS.map(([a, z]) => entropy(292 + ((a + z) / 2 - 87) / 2, t));
  return LETTERS.map((_, j) => STRIPS.map((strip, i) => +shift(t, strip, i, e[j]!).toFixed(4)));
}

export interface BrandAssets {
  gas: ImageBitmap;
  vel: ImageBitmap;
  ref: ImageBitmap;
}

export function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const bitmap = (bytes: Uint8Array, type: string) =>
  createImageBitmap(new Blob([bytes as BlobPart], { type }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });

/** The word's image, the one thing needed while it rests. */
export const loadWord = () => bitmap(decodeBase64(WORD_PNG_BASE64), 'image/png');
export async function decodeAssets(b64: { gas: string; vel: string; ref: string }): Promise<BrandAssets> {
  const [gas, vel, ref] = await Promise.all([
    bitmap(decodeBase64(b64.gas), 'image/jpeg'),
    bitmap(decodeBase64(b64.vel), 'image/png'),
    bitmap(decodeBase64(b64.ref), 'image/jpeg'),
  ]);
  return { gas, vel, ref };
}

export interface Brand {
  /** Redraws the resting word (after a theme change or a resize). */
  rest(): void;
  /** Runs the animation once. Resolves when it ends or is stopped. */
  play(assets: BrandAssets): Promise<void>;
  /** Stops a run right away. */
  stop(): void;
  isPlaying(): boolean;
  destroy(): void;
}

/**
 * `word` is the 2D canvas that always shows the word; while it runs, a canvas
 * for the shader is added to `host` (a new one each time, since a canvas whose
 * WebGL context was given back cannot make another). `dark()` says which palette the panel has.
 */
export function createBrand(word: HTMLCanvasElement, host: HTMLElement, wordImage: ImageBitmap, dark: () => boolean): Brand {
  const ctx = word.getContext('2d');
  let lastKey = '';
  let rafId = 0;
  let playing = false;
  let finish: (() => void) | null = null;
  let gl: WebGL2RenderingContext | null = null;
  let gas: HTMLCanvasElement | null = null;

  /** The word at second t: each letter cut in full-width strips, the strips shifted by that letter's entropy. */
  const drawWord = (t: number, force = false) => {
    if (!ctx) return;
    const d = devicePixelRatio || 1;
    const W = Math.round(BRAND_BOX.width * Math.max(2, d));
    const H = Math.round(BRAND_BOX.height * Math.max(2, d));
    const D = letterShifts(t);
    const key = JSON.stringify(D) + W + dark();
    if (key === lastKey && !force) return;
    lastKey = key;
    word.width = W;
    word.height = H;
    ctx.imageSmoothingQuality = 'high';
    // The word image is 1700 x 460 (scale 2): capital height 262, word at (87, 340) there; it sits 82 px wide at x=12, baseline y=32.
    const s = (W / BRAND_BOX.width) * 82 / 1526;
    const X = (W / BRAND_BOX.width) * 12 - 87 * s;
    const Y = (W / BRAND_BOX.width) * 32 - 340 * s;
    const y = (v: number) => Math.round(Y + (78 + v * 262) * s);
    LETTERS.forEach(([a, z], j) => {
      const strip = (from: number, to: number, dx: number) => {
        if (to > from) ctx.drawImage(wordImage, a, (from - Y) / s, z - a, (to - from) / s, X + (a + dx * 262) * s, from, (z - a) * s, to - from);
      };
      let q = Math.ceil(Y);
      STRIPS.forEach((st, i) => {
        const u = y(st[0]);
        const v = y(st[1]);
        strip(q, u, 0);
        strip(u, v, D[j]![i]!);
        q = v;
      });
      strip(q, Math.floor(Y + 460 * s), 0);
    });
    // The image is white: on a light panel the word is ink.
    if (!dark()) {
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = '#1f1f1f';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
  };
  drawWord(0, true);

  const stopGl = () => {
    cancelAnimationFrame(rafId);
    rafId = 0;
    if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
    gl = null;
    gas?.remove();
    gas = null;
  };

  return {
    rest: () => drawWord(0, true),
    isPlaying: () => playing,
    stop() {
      if (!playing) return;
      playing = false;
      stopGl();
      drawWord(0, true);
      finish?.();
      finish = null;
    },
    play(assets) {
      if (playing) return Promise.resolve();
      const canvas = document.createElement('canvas');
      canvas.className = 'brand-gas';
      canvas.setAttribute('aria-hidden', 'true');
      const context = canvas.getContext('webgl2', { alpha: false, antialias: false });
      if (!context) return Promise.resolve();
      gas = canvas;
      host.prepend(canvas);
      gl = context;
      const g = context;
      const shader = (kind: number, src: string) => {
        const o = g.createShader(kind)!;
        g.shaderSource(o, src);
        g.compileShader(o);
        return o;
      };
      const P = g.createProgram()!;
      g.attachShader(P, shader(g.VERTEX_SHADER, BRAND_VS));
      g.attachShader(P, shader(g.FRAGMENT_SHADER, BRAND_FS));
      g.linkProgram(P);
      if (!g.getProgramParameter(P, g.LINK_STATUS)) {
        stopGl();
        return Promise.resolve();
      }
      g.useProgram(P);
      const U: Record<string, WebGLUniformLocation | null> = {};
      for (const n of ['res', 'claro', 'T', 'head', 'entra', 'va', 'S', 'cola', 'bg', 'gas', 'vel', 'ref']) U[n] = g.getUniformLocation(P, n);
      g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE);
      (['gas', 'vel', 'ref'] as const).forEach((n, i) => {
        g.activeTexture(g.TEXTURE0 + i);
        g.bindTexture(g.TEXTURE_2D, g.createTexture());
        g.texImage2D(g.TEXTURE_2D, 0, g.RGB8, g.RGB, g.UNSIGNED_BYTE, assets[n]);
        const mips = n !== 'vel';
        if (mips) g.generateMipmap(g.TEXTURE_2D);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mips ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
        g.uniform1i(U[n]!, i);
      });
      g.uniform1f(U.head!, 1);
      // Sharpness of the light: drops by itself when the machine cannot keep the pace.
      let sharp = 1;
      const light = !dark();
      const paint = (T: number) => {
        const k = Math.max(2, devicePixelRatio || 1) * sharp;
        const w = Math.round(BRAND_BOX.width * k);
        const h = Math.round(BRAND_BOX.height * k);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        g.viewport(0, 0, w, h);
        g.uniform2f(U.res!, w, h);
        g.uniform1f(U.T!, T);
        g.uniform1f(U.claro!, light ? 1 : 0);
        g.uniform3fv(U.bg!, light ? [1, 1, 1] : [31 / 255, 31 / 255, 31 / 255]);
        g.uniform1f(U.entra!, lin(0.5, 1.95, T));
        g.uniform1f(U.va!, lin(FIN, FIN + 2, T));
        g.uniform1f(U.S!, flow(T));
        g.uniform1f(U.cola!, tail(T));
        g.drawArrays(g.TRIANGLES, 0, 3);
        drawWord(T);
      };
      playing = true;
      return new Promise<void>((resolve) => {
        finish = resolve;
        let last: number | null = null;
        let T = START;
        let slow = 0;
        let frames = 0;
        const step = (now: number) => {
          if (!playing) return;
          const dt = last === null ? 16 : now - last;
          // The clock moves at most 100 ms per frame: if the machine stalls, no piece is skipped.
          if (last !== null) T = Math.min(DURATION, T + Math.min(100, dt) / 1000);
          last = now;
          frames++;
          if (frames > 6 && dt > 45) {
            slow++;
            if (slow === 3 && sharp > 0.6) {
              sharp = 0.6;
              slow = 0;
            } else if (slow === 6 && sharp > 0.45) {
              sharp = 0.45;
              slow = 0;
            }
          }
          paint(T);
          if (T >= DURATION) {
            playing = false;
            stopGl();
            drawWord(0, true);
            finish = null;
            resolve();
            return;
          }
          rafId = requestAnimationFrame(step);
        };
        paint(START);
        rafId = requestAnimationFrame(step);
      });
    },
    destroy() {
      playing = false;
      stopGl();
      finish?.();
    },
  };
}
