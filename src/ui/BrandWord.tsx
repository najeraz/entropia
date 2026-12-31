// SPDX-License-Identifier: GPL-3.0-only
/**
 * "Entropía" in the panel's header, drawn in the logo's lettering. At rest it
 * is just the word. Clicking it runs the logo animation (see
 * brand-animation.ts), which obeys the "Show animations" setting and the
 * system's request for less motion. The animation's textures are fetched the
 * first time the pointer or the keyboard comes near, so the click answers at once.
 */
import { useEffect, useRef } from 'preact/hooks';
import { requestBrandAssets } from '@/lib/brand-assets';
import { t } from '@/lib/i18n';
import { animationsItem } from '@/lib/site-settings';
import { type Brand, type BrandAssets, createBrand, decodeAssets, loadWord } from './brand-animation';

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
  // A theme change redraws the resting word in the other ink.
  useEffect(() => brand.current?.rest(), [dark]);

  const prepare = () => {
    assets.current ??= requestBrandAssets().then(decodeAssets);
    assets.current.catch(() => (assets.current = null));
    return assets.current;
  };
  // Fetch and decode the textures while the page is idle, so the first click does not wait for them.
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1500));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = idle(async () => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (await animationsItem.getValue()) void prepare();
    });
    return () => cancel(id);
  }, []);
  const run = async () => {
    const b = brand.current;
    if (!b || b.isPlaying()) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!(await animationsItem.getValue())) return;
    try {
      await b.play(await prepare());
    } catch {
      b.stop();
    }
  };

  return (
    <h1>
      <div class="brand-art" ref={art}>
        <canvas class="brand-word" ref={word} aria-hidden="true" />
      </div>
      <button type="button" class="brand" title={t('brandPlay')} onPointerEnter={prepare} onFocus={prepare} onClick={run}>
        {t('extName')}
      </button>
    </h1>
  );
}
