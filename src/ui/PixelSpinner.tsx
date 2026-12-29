// SPDX-License-Identifier: GPL-3.0-only
/**
 * The "updating" mark: Entropía's E in pixels whose pieces break loose at
 * random. Drawn on a canvas, sharp at any pixel ratio. It stops when the tab is
 * hidden or the component goes away; with reduced motion the E stays still.
 */
import { useEffect, useRef } from 'preact/hooks';
import { SCATTER_GRID, createScatter, pieceColor, type Scatter } from '@/lib/scatter-e';

function draw(canvas: HTMLCanvasElement, scatter: Scatter) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const u = canvas.width / SCATTER_GRID;
  const s = u * 0.86;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const p of scatter.pieces) {
    ctx.setTransform(1, 0, 0, 1, canvas.width / 2 + (p.hx + p.x) * u, canvas.height / 2 + (p.hy + p.y) * u);
    ctx.rotate(p.a);
    ctx.fillStyle = pieceColor(p);
    ctx.fillRect(-s / 2, -s / 2, s, s);
  }
}

export function PixelSpinner({ size = 20 }: { size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ratio = Math.max(2, Math.ceil(window.devicePixelRatio || 1));
    canvas.width = canvas.height = size * ratio;
    const scatter = createScatter();
    draw(canvas, scatter);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    let last = 0;
    const tick = (ms: number) => {
      const t = Math.min(0.04, last ? (ms - last) / 1000 : 0.016);
      last = ms;
      scatter.step(t);
      draw(canvas, scatter);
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
  }, [size]);
  return <canvas ref={ref} class="pixel-spinner" style={{ width: `${size}px`, height: `${size}px` }} aria-hidden="true" />;
}
