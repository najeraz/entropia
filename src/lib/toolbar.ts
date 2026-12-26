// SPDX-License-Identifier: GPL-3.0-only
/**
 * Toolbar icon click: the service worker tells the content script of the
 * active tab to toggle the panel. No extra permissions: the tab URL is
 * readable because the supported sites are already in host_permissions.
 */
import { browser } from '#imports';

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
