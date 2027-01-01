// SPDX-License-Identifier: GPL-3.0-only
/**
 * The logo animation on a light panel: cyan and pink gas flows through the
 * word, refracts in its facets and scrambles its letters by how much matter has
 * passed over each one, then leaves (3.6 s). The gas is a WebGL2 shader fed
 * with three textures. On a dark panel it is the nebula (brand-nebula.ts).
 */
import { type Cut, LETTERS } from '@/lib/word-glitch';
import { BRAND_BOX, type Scene, bitmap, decodeBase64 } from './brand-animation';
import { BRAND_FS, BRAND_VS } from './brand-shader';

const DURATION = 4.1;
const START = 0.5;
const FIN = 2.05;
/** Resolution of the gas at each quality level. */
const SHARPNESS = [1, 0.6, 0.45];

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};
const lin = (a: number, b: number, t: number) => clamp01((t - a) / (b - a));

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

export async function decodeAssets(b64: { gas: string; vel: string; ref: string }): Promise<BrandAssets> {
  const [gas, vel, ref] = await Promise.all([
    bitmap(decodeBase64(b64.gas), 'image/jpeg'),
    bitmap(decodeBase64(b64.vel), 'image/png'),
    bitmap(decodeBase64(b64.ref), 'image/jpeg'),
  ]);
  return { gas, vel, ref };
}

/** The gas on `canvas`, or null without WebGL2. Second 0 of the scene is the instant the gas enters. */
export function createGasScene(canvas: HTMLCanvasElement, assets: BrandAssets): Scene | null {
  const g = canvas.getContext('webgl2', { alpha: false, antialias: false });
  if (!g) return null;
  const release = () => g.getExtension('WEBGL_lose_context')?.loseContext();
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
    release();
    return null;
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
  const paint = (T: number, level: number) => {
    const k = Math.max(2, devicePixelRatio || 1) * SHARPNESS[level]!;
    const w = Math.round(BRAND_BOX.width * k);
    const h = Math.round(BRAND_BOX.height * k);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    g.viewport(0, 0, w, h);
    g.uniform2f(U.res!, w, h);
    g.uniform1f(U.T!, T);
    g.uniform1f(U.claro!, 1);
    g.uniform3fv(U.bg!, [1, 1, 1]);
    g.uniform1f(U.entra!, lin(0.5, 1.95, T));
    g.uniform1f(U.va!, lin(FIN, FIN + 2, T));
    g.uniform1f(U.S!, flow(T));
    g.uniform1f(U.cola!, tail(T));
    g.drawArrays(g.TRIANGLES, 0, 3);
  };
  return {
    seconds: DURATION - START,
    frameMs: 0,
    paint: (s, level) => paint(START + s, level),
    cuts: (s) => letterShifts(START + s).map((shifts) => STRIPS.map(([from, to], i): Cut => [from, to, shifts[i]!])),
    destroy: release,
  };
}
