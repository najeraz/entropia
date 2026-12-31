// SPDX-License-Identifier: GPL-3.0-only
/**
 * The nebula behind the toolbar menu: a 24 s cycle (a star shakes, flashes, its
 * gas spreads, turns into stars and drifts away) drawn with WebGL2 into the
 * menu's own canvas. It looks after itself: it never draws more than 30 frames
 * per second, lowers its quality when the machine cannot keep up, and stays
 * still (one nice frame) when the person turned animations off, the system asks
 * for less motion, the battery is low, there is no graphics acceleration, or
 * even the lowest quality is too slow.
 */
import { FS_BLIT, FS_GAS, FS_STARS, VS_QUAD, VS_STARS } from './nebula-shaders';

const CYCLE = 24;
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

/** Starts the nebula on `canvas`. Returns null when WebGL2 is not available (the menu then has a plain background). */
export function startNebula(
  canvas: HTMLCanvasElement,
  opts: { animated: boolean; onState?: (why: StillReason) => void },
): Nebula | null {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;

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
  const uG = uni(pGas, ['uRes', 'uView', 'uS', 'uGas', 'uThr', 'uQ', 'uTurb', 'uTear', 'uT', 'uMo', 'uB', 'uInv']);
  const uBl = uni(pBlit, ['uTex', 'uRes', 'uView', 'uC', 'uFlash']);
  const uSt = uni(pStars, ['uB', 'uS', 'uAspect', 'uView', 'uE', 'uTime', 'uDpr']);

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
  const sd = new Float32Array(NSTARS * 7);
  for (let i = 0; i < NSTARS; i++) {
    let x: number;
    let y: number;
    do {
      x = rnd() * 2.1 - 1.05;
      y = rnd() * 2.1 - 1.05;
    } while (x * x + y * y > 1.1);
    const z = (rnd() + rnd() - 1) * 0.33;
    sd.set([x, y, z, rnd(), rnd() * rnd(), rnd(), rnd()], i * 7);
  }
  for (let i = 0; i < NSTARS; i++) sd[i * 7 + 4] = Math.min(1, sd[i * 7 + 4]! * 1.6);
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
  let gscale = 0.5;
  let nstars = NSTARS;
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
    const view = Math.max(1, 0.95 / aspect);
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
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.useProgram(pBlit);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(uBl.uTex!, 0);
    gl.uniform2f(uBl.uRes!, W, H);
    gl.uniform1f(uBl.uView!, view);
    gl.uniform1f(uBl.uC!, P.C * 0.7);
    gl.uniform1f(uBl.uFlash!, P.flash * 0.35); // softer inside the menu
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
      gl.drawArrays(gl.POINTS, 0, nstars);
      gl.disable(gl.BLEND);
    }
  };

  // ---- the animation looks after itself ----
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  const noGpu = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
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
    if (noGpu) return 'no-gpu';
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
        gscale = 0.35;
        nstars = 20000;
      } else if (level === 1) {
        level = 2;
        gscale = 0.3;
        nstars = 12000;
      } else {
        slowFrozen = true;
        apply();
        return;
      }
      cool = 15;
      ema = TARGET_MS;
      resize();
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
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
