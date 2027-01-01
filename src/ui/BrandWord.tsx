// SPDX-License-Identifier: GPL-3.0-only
/**
 * "Entropía" in the panel's header, drawn in the logo's lettering. At rest it
 * is just the word. Clicking it runs the logo animation (see
 * brand-animation.ts), which obeys the "Show animations" setting and the
 * system's request for less motion. On a light panel the animation needs
 * textures: they are fetched the first time the pointer or the keyboard comes
 * near, so the click answers at once.
 */
import { useEffect, useRef } from 'preact/hooks';
import { requestBrandAssets } from '@/lib/brand-assets';
import { t } from '@/lib/i18n';
import { animationsItem } from '@/lib/site-settings';
import { type Brand, createBrand, loadWord } from './brand-animation';
import { type BrandAssets, createGasScene, decodeAssets } from './brand-gas';
import { createNebulaScene } from './brand-nebula';

export function BrandWord({ dark }: { dark: boolean }) {
  const art = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLCanvasElement>(null);
  const brand = useRef<Brand | null>(null);
  const assets = useRef<Promise<BrandAssets> | null>(null);
  const darkNow = useRef(dark);
  darkNow.current = dark;

  useEffect(() => {
    let gone = false;
    void loadWord().then((image) => {
      if (gone || !word.current || !art.current) return;
      brand.current = createBrand(word.current, art.current, image, () => darkNow.current);
    });
    return () => {
      gone = true;
      brand.current?.destroy();
      brand.current = null;
    };
  }, []);
  // A theme change ends a run (each theme has its own) and redraws the word in the other ink.
  useEffect(() => {
    brand.current?.stop();
    brand.current?.rest();
  }, [dark]);

  /** The textures of the light panel's animation; the dark one needs none. */
  const prepare = () => {
    assets.current ??= requestBrandAssets().then(decodeAssets);
    assets.current.catch(() => (assets.current = null));
    return assets.current;
  };
  const getReady = () => void (darkNow.current || prepare());
  // Fetch and decode the textures while the page is idle, so the first click does not wait for them.
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1500));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = idle(async () => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (await animationsItem.getValue()) getReady();
    });
    return () => cancel(id);
  }, [dark]);
  const run = async () => {
    const b = brand.current;
    if (!b || b.isPlaying()) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!(await animationsItem.getValue())) return;
    try {
      if (darkNow.current) return await b.play(createNebulaScene);
      const textures = await prepare();
      // The theme may have changed while they arrived.
      await b.play((canvas) => (darkNow.current ? createNebulaScene(canvas) : createGasScene(canvas, textures)));
    } catch {
      b.stop();
    }
  };

  return (
    <h1>
      <div class="brand-art" ref={art}>
        <canvas class="brand-word" ref={word} aria-hidden="true" />
      </div>
      <button type="button" class="brand" title={t('brandPlay')} onPointerEnter={getReady} onFocus={getReady} onClick={run}>
        {t('extName')}
      </button>
    </h1>
  );
}
