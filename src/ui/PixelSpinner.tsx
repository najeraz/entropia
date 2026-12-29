// SPDX-License-Identifier: GPL-3.0-only
/**
 * The "updating" mark: Entropía's E in pixels that loses its signal and is
 * rebuilt. Drawn on a canvas, sharp at any pixel ratio. The timer stops when
 * the tab is hidden and when the component goes away; with reduced motion the
 * E stays still.
 */
import { useEffect, useRef } from 'preact/hooks';
import { SIGNAL_CYAN, SIGNAL_GRID, SIGNAL_PINK, SIGNAL_STEP_MS, signalFrame } from '@/lib/signal-e';

function draw(canvas: HTMLCanvasElement, t: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const u = canvas.width / SIGNAL_GRID;
  const gap = Math.max(1, Math.round(u * 0.12));
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  signalFrame(t).forEach((v, i) => {
    if (!v) return;
    ctx.fillStyle = v === 1 ? SIGNAL_CYAN : SIGNAL_PINK;
    ctx.fillRect(
      Math.round((i % SIGNAL_GRID) * u),
      Math.round((Math.floor(i / SIGNAL_GRID) + 0.5) * u),
      Math.round(u) - gap,
      Math.round(u) - gap,
    );
  });
}

export function PixelSpinner({ size = 18 }: { size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ratio = Math.max(2, Math.ceil(window.devicePixelRatio || 1));
    canvas.width = canvas.height = size * ratio;
    draw(canvas, 0);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let t = 0;
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      if (timer === undefined) timer = setInterval(() => draw(canvas, ++t), SIGNAL_STEP_MS);
    };
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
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
