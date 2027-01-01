// SPDX-License-Identifier: GPL-3.0-only
/**
 * Whether the page the panel sits on looks dark, so the panel can match it.
 * Every site marks its theme in its own way, so the page's actual background
 * is read instead: the body's, then the root's, and when both are see-through
 * the colour scheme the page declares, then the system's.
 */

/** Pure: is a CSS colour dark? Null when it is see-through or not an rgb colour. */
export function isDarkColor(css: string): boolean | null {
  const m = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(css.trim());
  if (!m) return null;
  const alpha = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  if (alpha < 0.5) return null;
  const [r, g, b] = [m[1], m[2], m[3]].map((v) => parseFloat(v!) / 255) as [number, number, number];
  // Relative luminance (sRGB), close enough to tell a dark page from a light one.
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) < 0.18;
}

export function siteIsDark(doc: Document = document): boolean {
  const win = doc.defaultView;
  if (!win) return true;
  for (const el of [doc.body, doc.documentElement]) {
    if (!el) continue;
    const dark = isDarkColor(win.getComputedStyle(el).backgroundColor);
    if (dark !== null) return dark;
  }
  const scheme = win.getComputedStyle(doc.documentElement).colorScheme;
  if (/\bdark\b/.test(scheme) && !/\blight\b/.test(scheme)) return true;
  if (/\blight\b/.test(scheme) && !/\bdark\b/.test(scheme)) return false;
  return win.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Calls `cb` with the page's theme now and each time it may have changed. Returns a function that stops it. */
export function watchSiteTheme(cb: (dark: boolean) => void, doc: Document = document): () => void {
  let last: boolean | null = null;
  const check = () => {
    const dark = siteIsDark(doc);
    if (dark !== last) cb((last = dark));
  };
  check();
  const watcher = new MutationObserver(check);
  const opts = { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-mode', 'data-color-scheme', 'color-scheme'] };
  watcher.observe(doc.documentElement, opts);
  if (doc.body) watcher.observe(doc.body, opts);
  const mq = doc.defaultView?.matchMedia('(prefers-color-scheme: dark)');
  mq?.addEventListener('change', check);
  // A page that changes theme with a stylesheet leaves no attribute to watch: look now and then.
  const timer = setInterval(check, 3000);
  return () => {
    watcher.disconnect();
    mq?.removeEventListener('change', check);
    clearInterval(timer);
  };
}
