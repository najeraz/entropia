// SPDX-License-Identifier: GPL-3.0-only
/**
 * Draws the nebula at any second of its 24 s cycle: a star shakes, flashes, its
 * gas spreads, turns into stars and drifts away. This file only knows how to
 * paint; when to paint, and how well, belongs to whoever uses it: the toolbar
 * menu (nebula.ts), the word in the panel's header (src/ui/brand-nebula.ts) and
 * the cover of the website.
 */
import { FS_BLIT, FS_GAS, FS_STARS, VS_QUAD, VS_STARS } from './nebula-shaders';

/** Length of the cycle, in seconds. */
export const CYCLE = 24;

export interface NebulaLook {
  /** Half the height of the scene that the canvas shows, for its width / height: smaller is closer. */
  view(aspect: number): number;
  /** Colour behind the gas, 0 to 1. */
  background: [number, number, number];
  /** 'along': the colours share the length of the cloud. 'vertical': cyan above, pink below. */
  hue: 'along' | 'vertical';
  /** Strength of the flash when the star bursts (0: none). */
  flash: number;
  /** Resolution of the gas relative to the canvas. */
  gasScale: number;
  /** Candidate stars. */
  stars: number;
}

export interface NebulaRenderer {
  /** Fits the canvas's pixels to its size on the page. */
  resize(): void;
  /** Paints second `t` of the cycle. */
  draw(t: number): void;
  /** Lowers (or restores) the cost of a frame. */
  quality(gasScale: number, stars: number): void;
  /** True when a program, not a graphics card, would do the drawing. */
  software: boolean;
  /** Gives the WebGL context back. */
  destroy(): void;
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};
function lerpTable(table: [number, number][], t: number): number {
  if (t <= table[0]![0]) return table[0]![1];
  for (let i = 1; i < table.length; i++) {
    if (t <= table[i]![0]) {
      const a = table[i - 1]!;
      const b = table[i]!;
      return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]);
    }
  }
  return table[table.length - 1]![1];
}
const GAS: [number, number][] = [[10, 1], [12, 0.9], [14, 0.7], [16, 0.45], [18, 0.2], [20, 0]];

/** What happens at second `t` of the cycle. */
export function nebulaParams(t: number) {
  const e = Math.max(0, t - 1.8);
  // 0-1.5 a tiny star shakes and almost goes out; 23-24 it is back, so the loop has no jump.
  const trem = 0.55 + 0.45 * Math.sin((2 * Math.PI * 29 * t) / CYCLE);
  const C = t < 1.5 ? 0.9 * trem * (1 - 0.82 * smooth(0.4, 1.45, t)) : t > 23 ? 0.9 * trem * smooth(23, 23.8, t) : 0;
  const flash = t < 1.5 || t > 1.95 ? 0 : smooth(1.5, 1.6, t) * (1 - smooth(1.64, 1.95, t));
  const S = t < 1.8 ? 0 : 1.05 * (0.02 + 0.98 * (1 - Math.exp(-e / 1.7)) + 0.35 * clamp((t - 3) / 15, 0, 1));
  const g = lerpTable(GAS, t);
  const u = smooth(16, 23, t);
  return {
    C,
    flash,
    S,
    morph: smooth(2.0, 6.8, t),
    turb: 0.55 * Math.exp(-e / 1.1),
    tear: 0.55 * Math.exp(-e / 1.4),
    Q: 1.5 * smooth(3.0, 7.2, t),
    thr: (1 - g) * 1.25,
    gas: t < 1.8 ? 0 : (0.3 + 0.7 * g) * smooth(0, 0.1, g),
    E: 7.8 * u * u * u,
  };
}

function basis(t: number) {
  const spin = 0.055 * t;
  const tilt = 0.5;
  const c = Math.cos;
  const s = Math.sin;
  const Rz = [[c(spin), -s(spin), 0], [s(spin), c(spin), 0], [0, 0, 1]];
  const Rx = [[1, 0, 0], [0, c(tilt), -s(tilt)], [0, s(tilt), c(tilt)]];
  const B = Rx.map((_, i) => [0, 1, 2].map((j) => Rx[i]![0]! * Rz[0]![j]! + Rx[i]![1]! * Rz[1]![j]! + Rx[i]![2]! * Rz[2]![j]!));
  const B3 = new Float32Array([B[0]![0]!, B[1]![0]!, B[2]![0]!, B[0]![1]!, B[1]![1]!, B[2]![1]!, B[0]![2]!, B[1]![2]!, B[2]![2]!]);
  const a = B[0]![0]!;
  const b = B[0]![1]!;
  const cc = B[1]![0]!;
  const d = B[1]![1]!;
  const det = a * d - b * cc;
  const inv = new Float32Array([d / det, -cc / det, -b / det, a / det]);
  return { B3, inv };
}

/** Prepares the nebula on `canvas`. Returns null when WebGL2 is not available. */
export function createNebulaRenderer(canvas: HTMLCanvasElement, look: NebulaLook): NebulaRenderer | null {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const maxStars = look.stars;

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const program = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    return p;
  };
  const pGas = program(VS_QUAD, FS_GAS);
  const pBlit = program(VS_QUAD, FS_BLIT);
  const pStars = program(VS_STARS, FS_STARS);
  if (!gl.getProgramParameter(pGas, gl.LINK_STATUS) || !gl.getProgramParameter(pBlit, gl.LINK_STATUS) || !gl.getProgramParameter(pStars, gl.LINK_STATUS)) return null;
  const uni = (p: WebGLProgram, names: string[]) => Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)])) as Record<string, WebGLUniformLocation | null>;
  const uG = uni(pGas, ['uRes', 'uView', 'uS', 'uGas', 'uThr', 'uQ', 'uTurb', 'uTear', 'uT', 'uMo', 'uB', 'uInv', 'uHue']);
  const uBl = uni(pBlit, ['uTex', 'uBg', 'uRes', 'uView', 'uC', 'uFlash']);
  const uSt = uni(pStars, ['uB', 'uS', 'uAspect', 'uView', 'uE', 'uTime', 'uDpr', 'uHue']);

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const vaoQuad = gl.createVertexArray();
  gl.bindVertexArray(vaoQuad);
  for (const p of [pGas, pBlit]) {
    const l = gl.getAttribLocation(p, 'p');
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  }

  // Candidate stars: fixed points inside the gas (the vertex shader drops the ones that fall where there is none).
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const sd = new Float32Array(maxStars * 7);
  for (let i = 0; i < maxStars; i++) {
    let x: number;
    let y: number;
    do {
      x = rnd() * 2.1 - 1.05;
      y = rnd() * 2.1 - 1.05;
    } while (x * x + y * y > 1.1);
    const z = (rnd() + rnd() - 1) * 0.33;
    sd.set([x, y, z, rnd(), rnd() * rnd(), rnd(), rnd()], i * 7);
  }
  for (let i = 0; i < maxStars; i++) sd[i * 7 + 4] = Math.min(1, sd[i * 7 + 4]! * 1.6);
  const vaoStars = gl.createVertexArray();
  gl.bindVertexArray(vaoStars);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, sd, gl.STATIC_DRAW);
  {
    const a = gl.getAttribLocation(pStars, 'aM');
    const b = gl.getAttribLocation(pStars, 'aR');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(b);
    gl.vertexAttribPointer(b, 4, gl.FLOAT, false, 28, 12);
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let gscale = look.gasScale;
  let nstars = maxStars;
  let W = 0;
  let H = 0;
  let GW = 0;
  let GH = 0;
  const fbo = gl.createFramebuffer();
  const tex = gl.createTexture();
  const resize = () => {
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    const gw = Math.max(2, Math.floor(w * gscale));
    const gh = Math.max(2, Math.floor(h * gscale));
    if (w !== W || h !== H) {
      W = canvas.width = w;
      H = canvas.height = h;
    }
    if (gw !== GW || gh !== GH) {
      GW = gw;
      GH = gh;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    }
  };

  const draw = (t: number) => {
    const P = nebulaParams(t);
    const { B3, inv } = basis(t);
    const aspect = W / H;
    const view = look.view(aspect);
    // Row 2 of the basis is "up" on the screen, in the gas's own axes.
    const hue = look.hue === 'vertical' ? [-1.35 * B3[1]!, -1.35 * B3[4]!, 0.1] : [0.5146, 0.3472, 0];
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, GW, GH);
    gl.disable(gl.BLEND);
    gl.useProgram(pGas);
    gl.bindVertexArray(vaoQuad);
    gl.uniform2f(uG.uRes!, GW, GH);
    gl.uniform1f(uG.uView!, view);
    gl.uniform1f(uG.uS!, P.S * Math.exp(P.E));
    gl.uniform1f(uG.uGas!, P.gas);
    gl.uniform1f(uG.uThr!, P.thr);
    gl.uniform1f(uG.uQ!, P.Q);
    gl.uniform1f(uG.uTurb!, P.turb);
    gl.uniform1f(uG.uTear!, P.tear);
    gl.uniform1f(uG.uT!, t);
    gl.uniform1f(uG.uMo!, P.morph);
    gl.uniformMatrix3fv(uG.uB!, false, B3);
    gl.uniformMatrix2fv(uG.uInv!, false, inv);
    gl.uniform3fv(uG.uHue!, hue);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.useProgram(pBlit);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(uBl.uTex!, 0);
    gl.uniform3fv(uBl.uBg!, look.background);
    gl.uniform2f(uBl.uRes!, W, H);
    gl.uniform1f(uBl.uView!, view);
    gl.uniform1f(uBl.uC!, P.C * 0.7);
    gl.uniform1f(uBl.uFlash!, P.flash * look.flash);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (t >= 8 && t < 23.5) {
      gl.useProgram(pStars);
      gl.bindVertexArray(vaoStars);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniformMatrix3fv(uSt.uB!, false, B3);
      gl.uniform1f(uSt.uS!, P.S * Math.exp(P.E));
      gl.uniform1f(uSt.uAspect!, aspect);
      gl.uniform1f(uSt.uView!, view);
      gl.uniform1f(uSt.uE!, P.E);
      gl.uniform1f(uSt.uTime!, t);
      gl.uniform1f(uSt.uDpr!, dpr);
      gl.uniform3fv(uSt.uHue!, hue);
      gl.drawArrays(gl.POINTS, 0, nstars);
      gl.disable(gl.BLEND);
    }
  };

  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  return {
    resize,
    draw,
    quality(gasScale, stars) {
      gscale = gasScale;
      nstars = Math.min(stars, maxStars);
      resize();
    },
    software: /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name),
    destroy: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}
