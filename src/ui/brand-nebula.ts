// SPDX-License-Identifier: GPL-3.0-only
/**
 * The logo animation on a dark panel: the nebula of the toolbar menu grows
 * behind the word, cyan above and pink below, turns into stars and drifts away
 * while the letters scramble at random and come back (8 s). On a light panel it
 * is the gas (brand-gas.ts).
 */
import { type NebulaLook, createNebulaRenderer } from '@/lib/nebula-renderer';
import { LETTERS, createGlitch } from '@/lib/word-glitch';
import type { Scene } from './brand-animation';

const DURATION = 8;
/** The stretch of the nebula's own 24 s clock that fits in a run: from the birth of the gas to the last stars. */
const FROM = 1.8;
const TO = 21.5;
const LOOK: NebulaLook = {
  view: () => 0.315, // close: the cloud is taller than the header, which crops it
  background: [31 / 255, 31 / 255, 31 / 255], // --bg of the dark panel
  hue: 'vertical',
  flash: 0,
  gasScale: 1,
  stars: 10000, // few, so the small word stays readable
};
/** Gas resolution and stars at each quality level. */
const QUALITY: [number, number][] = [[1, 10000], [0.6, 7000], [0.45, 5000]];

const ease = (from: number, to: number, t: number) => {
  const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return u * u * (3 - 2 * u);
};
/** Pure: entropy (0 to 1) of a letter at second `s`; `delay` (0 to 1) is how late that letter goes. */
export const nebulaEntropy = (s: number, delay: number) => ease(0.22 + delay, 3.11 + delay, s) * (1 - ease(5.33 + delay, 6.78 + delay, s));

/** The nebula on `canvas`, or null without WebGL2. */
export function createNebulaScene(canvas: HTMLCanvasElement): Scene | null {
  const nebula = createNebulaRenderer(canvas, LOOK);
  if (!nebula) return null;
  const glitch = createGlitch();
  let quality = 0;
  nebula.resize();
  return {
    seconds: DURATION,
    frameMs: 30, // 30 frames per second, like the menu's nebula
    paint(s, level) {
      if (level !== quality) nebula.quality(...QUALITY[(quality = level)]!);
      nebula.draw(FROM + ((TO - FROM) * s) / DURATION);
    },
    cuts: (s) => LETTERS.map((_, j) => glitch.cuts(j, s, nebulaEntropy(s, glitch.delay(j)))),
    destroy: nebula.destroy,
  };
}
