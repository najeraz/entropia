// SPDX-License-Identifier: GPL-3.0-only
/**
 * Toolbar icon click: the service worker tells the content script of the
 * active tab to toggle the panel. No extra permissions: the tab URL is
 * readable because the supported sites are already in host_permissions.
 */
import { browser, storage } from '#imports';

export const TOGGLE_PANEL_MESSAGE = 'entropia:toggle-panel';

const SUPPORTED_HOSTS = new Set(['claude.ai', 'chatgpt.com', 'gemini.google.com']);

export function isSupportedUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && SUPPORTED_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

export function isGeminiUrl(url: string | undefined): boolean {
  try {
    return !!url && new URL(url).hostname === 'gemini.google.com';
  } catch {
    return false;
  }
}

/** Content script side. Returns an unsubscribe function. */
export function onTogglePanel(cb: () => void): () => void {
  const listener = (msg: unknown) => {
    if ((msg as { type?: string } | undefined)?.type === TOGGLE_PANEL_MESSAGE) cb();
  };
  browser.runtime.onMessage.addListener(listener);
  return () => browser.runtime.onMessage.removeListener(listener);
}

export type Site = 'claude' | 'chatgpt' | 'gemini';

const SITE_URLS: Record<Site, string> = {
  claude: 'https://claude.ai/',
  chatgpt: 'https://chatgpt.com/',
  gemini: 'https://gemini.google.com/',
};

const HOST_SITE: Record<string, Site> = {
  'claude.ai': 'claude',
  'chatgpt.com': 'chatgpt',
  'gemini.google.com': 'gemini',
};

/** Only the site is remembered, never the address of a chat. */
export const lastSiteItem = storage.defineItem<Site | null>('local:lastSite', { fallback: null });

export function siteOf(url: string | undefined): Site | null {
  if (!isSupportedUrl(url)) return null;
  return HOST_SITE[new URL(url as string).hostname] ?? null;
}

/**
 * Where the toolbar icon goes from a page without a panel: the last site the
 * person used, Claude when there is none or when it was Gemini and Gemini is
 * no longer allowed.
 */
export function lastSiteUrl(last: Site | null, geminiAllowed: boolean): string {
  if (last === 'gemini' && !geminiAllowed) return SITE_URLS.claude;
  return SITE_URLS[last ?? 'claude'];
}
