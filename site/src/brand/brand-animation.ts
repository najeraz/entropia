// SPDX-License-Identifier: GPL-3.0-only
/**
 * The logo animation for the website's header, the one of the extension's
 * panel (src/ui/brand-animation.ts) without the panel's light theme. Click
 * "Entropía" and cyan and pink gas flows through the word, refracts in its
 * facets and scrambles its letters, then leaves and the word is alone again
 * (4.1 s). The gas is a WebGL2 shader fed with three textures; the letters are
 * the word's image cut in strips and shifted by a 2D canvas on top. Nothing
 * runs while the word rests: the context is made on the click and given back
 * at the end. The gas is drawn on black and blended with "screen", so it adds
 * light to the page and leaves no box behind it.
 */
import { BRAND_FS, BRAND_VS } from './brand-shader';

/** The animation's scene is 300 x 55 units, with the word 82 wide at x=12; the canvas is that box scaled to the page. */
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
  word: ImageBitmap;
}

const bitmap = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url);
  return createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
};

/** Fetches and decodes the word and the three textures of `base` (a folder URL). */
export async function loadAssets(base: string): Promise<BrandAssets> {
  const [gas, vel, ref, word] = await Promise.all([bitmap(`${base}gas.jpg`), bitmap(`${base}vel.png`), bitmap(`${base}ref.jpg`), bitmap(`${base}word.png`)]);
  return { gas, vel, ref, word };
}

export interface Brand {
  /** Runs the animation once. Resolves when it ends or is stopped. */
  play(): Promise<void>;
  /** Stops a run right away. */
  stop(): void;
  isPlaying(): boolean;
  /** True once the machine could not keep the pace even at the lowest sharpness. */
  struggled(): boolean;
  destroy(): void;
}

/**
 * `word` is the 2D canvas that shows the word while the animation runs; while it runs, a canvas
 * for the shader is added to `host` (a new one each time, since a canvas whose
 * WebGL context was given back cannot make another).
 */
export function createBrand(word: HTMLCanvasElement, host: HTMLElement, assets: BrandAssets): Brand {
  const wordImage = assets.word;
  const ctx = word.getContext('2d');
  let lastKey = '';
  let rafId = 0;
  let playing = false;
  let struggled = false;
  let finish: (() => void) | null = null;
  let gl: WebGL2RenderingContext | null = null;
  let gas: HTMLCanvasElement | null = null;

  /** The word at second t: each letter cut in full-width strips, the strips shifted by that letter's entropy. */
  const drawWord = (t: number, force = false) => {
    if (!ctx) return;
    const d = devicePixelRatio || 1;
    const W = Math.round(word.clientWidth * Math.max(2, d));
    const H = Math.round((W * BRAND_BOX.height) / BRAND_BOX.width);
    const D = letterShifts(t);
    const key = JSON.stringify(D) + W;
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
  };
  
  const stopGl = () => {
    cancelAnimationFrame(rafId);
    rafId = 0;
    if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
    gl = null;
    gas?.remove();
    gas = null;
  };

  return {
    isPlaying: () => playing,
    struggled: () => struggled,
    stop() {
      if (!playing) return;
      playing = false;
      stopGl();
      finish?.();
      finish = null;
    },
    play() {
      if (playing) return Promise.resolve();
      const canvas = document.createElement('canvas');
      canvas.className = 'brand-gas';
      canvas.setAttribute('aria-hidden', 'true');
      const context = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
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
      const paint = (T: number) => {
        const w = Math.round(canvas.clientWidth * Math.max(2, devicePixelRatio || 1) * sharp);
        const h = Math.round((w * BRAND_BOX.height) / BRAND_BOX.width);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        g.viewport(0, 0, w, h);
        g.uniform2f(U.res!, w, h);
        g.uniform1f(U.T!, T);
        g.uniform1f(U.claro!, 0);
        g.uniform3fv(U.bg!, [0, 0, 0]);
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
            } else if (slow === 6 && sharp <= 0.45) {
              struggled = true;
            }
          }
          paint(T);
          if (T >= DURATION) {
            playing = false;
            stopGl();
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
