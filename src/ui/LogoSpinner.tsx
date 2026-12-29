// SPDX-License-Identifier: GPL-3.0-only
/**
 * The "updating" mark: Entropía's logo going into an entropic state and back.
 * Drawn on a canvas, sharp at any pixel ratio, on a transparent background.
 * It stops when the tab is hidden or the component goes away; with reduced
 * motion the exact logo stays still.
 */
import { useEffect, useRef } from 'preact/hooks';
import {
  BAR_ALPHA, BOTTOM_BAR, LOGO_BOX, LOGO_CYAN, LOGO_PINK, LOGO_WHITE, TOP_BAR,
  atHome, createLogoEntropy, type LogoEntropy,
} from '@/lib/logo-entropy';

function bar(
  x: CanvasRenderingContext2D, points: [number, number][], color: string, alpha: number,
  dy: number, grow: number, fromRight: boolean,
) {
  const xs = points.map((q) => q[0]);
  const a = Math.min(...xs);
  const b = Math.max(...xs);
  x.save();
  x.beginPath();
  x.rect(fromRight ? b - (b - a) * grow : a, 0, (b - a) * grow, 512);
  if (grow < 1) x.clip();
  x.beginPath();
  points.forEach(([px, py], i) => (i ? x.lineTo(px, py + dy) : x.moveTo(px, py + dy)));
  x.closePath();
  x.globalAlpha = alpha;
  x.fillStyle = color;
  x.fill();
  x.restore();
}

function draw(canvas: HTMLCanvasElement, sim: LogoEntropy) {
  const x = canvas.getContext('2d');
  if (!x) return;
  const k = canvas.width / LOGO_BOX.size;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, canvas.width, canvas.height);
  x.setTransform(k, 0, 0, k, -LOGO_BOX.x * k, -LOGO_BOX.y * k);
  const { dy, grow } = sim.bars();
  if (grow > 0) {
    bar(x, TOP_BAR, LOGO_CYAN, BAR_ALPHA.top, dy, grow, false);
    bar(x, BOTTOM_BAR, LOGO_PINK, BAR_ALPHA.bottom, -dy, grow, true);
  }
  // Pieces at home share one path per opacity, so no seams show and the logo stays exact.
  for (const alpha of [1, 0.85, 0.6, 0.1]) {
    x.beginPath();
    for (const p of sim.pieces) if (p.alpha === alpha && atHome(p)) x.rect(p.hx - p.w / 2, p.hy - p.h / 2, p.w, p.h);
    x.globalAlpha = alpha;
    x.fillStyle = LOGO_WHITE;
    x.fill();
  }
  for (const p of sim.pieces) {
    if (atHome(p)) continue;
    x.save();
    x.translate(p.hx + p.x, p.hy + p.y);
    x.rotate(p.a);
    x.globalAlpha = p.alpha;
    x.fillStyle = p.color;
    x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    x.restore();
  }
  x.globalAlpha = 1;
}

export function LogoSpinner({ size = 16, still = false }: { size?: number; still?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ratio = Math.max(2, Math.ceil(window.devicePixelRatio || 1));
    canvas.width = canvas.height = size * ratio;
    const sim = createLogoEntropy();
    draw(canvas, sim);
    if (still || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    let last = 0;
    const tick = (ms: number) => {
      sim.step(Math.min(0.03, last ? (ms - last) / 1000 : 0.016));
      last = ms;
      draw(canvas, sim);
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (!frame) {
        last = 0;
        frame = requestAnimationFrame(tick);
      }
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    if (!document.hidden) start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [size, still]);
  return <canvas ref={ref} class="logo-spinner" style={{ width: `${size}px`, height: `${size}px` }} aria-hidden="true" />;
}
