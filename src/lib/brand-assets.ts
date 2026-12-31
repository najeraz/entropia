// SPDX-License-Identifier: GPL-3.0-only
/**
 * The textures of the logo animation (public/brand) are fetched by the
 * service worker and handed to the panel as base64 when the animation first
 * runs. The panel decodes them in memory, so the page's own security policy
 * (which could refuse images from the extension) never gets a say.
 */
import { browser } from '#imports';

export const BRAND_ASSETS_MESSAGE = 'entropia:brand-assets';

export interface BrandAssetsB64 {
  gas: string;
  vel: string;
  ref: string;
}

const FILES = { gas: '/brand/gas.jpg', vel: '/brand/vel.png', ref: '/brand/ref.jpg' } as const;

function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(out);
}

/** Service worker side. */
export async function readBrandAssets(): Promise<BrandAssetsB64> {
  const entries = await Promise.all(
    Object.entries(FILES).map(async ([key, path]) => {
      const res = await fetch(browser.runtime.getURL(path as never));
      return [key, toBase64(new Uint8Array(await res.arrayBuffer()))] as const;
    }),
  );
  return Object.fromEntries(entries) as unknown as BrandAssetsB64;
}

/** Panel side. */
export async function requestBrandAssets(): Promise<BrandAssetsB64> {
  const res = (await browser.runtime.sendMessage({ type: BRAND_ASSETS_MESSAGE })) as BrandAssetsB64 | undefined;
  if (!res?.gas) throw new Error('brand assets unavailable');
  return res;
}
