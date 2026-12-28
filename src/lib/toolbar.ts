// SPDX-License-Identifier: GPL-3.0-only
/**
 * Toolbar menu: asks the content script of a tab to open the panel, and asks
 * the service worker to go to a site and open its panel there. No extra
 * permissions: the tab URL is readable because the supported sites are
 * already in host_permissions.
 */
import { browser } from '#imports';

export const OPEN_PANEL_MESSAGE = 'entropia:open-panel';
/** Popup to content script: is the panel open in this tab? Answers a boolean. */
export const PANEL_STATUS_MESSAGE = 'entropia:panel-status';
/** Popup to service worker: open a site in a new tab and its panel once it has loaded. */
export const GO_SITE_MESSAGE = 'entropia:go-site';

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
export function onOpenPanel(cb: () => void): () => void {
  const listener = (msg: unknown) => {
    if ((msg as { type?: string } | undefined)?.type === OPEN_PANEL_MESSAGE) cb();
  };
  browser.runtime.onMessage.addListener(listener);
  return () => browser.runtime.onMessage.removeListener(listener);
}

/** Content script side: answers whether the panel is open. Returns an unsubscribe function. */
export function onPanelStatus(isOpen: () => boolean): () => void {
  const listener = (msg: unknown, _sender: unknown, sendResponse: (open: boolean) => void) => {
    if ((msg as { type?: string } | undefined)?.type === PANEL_STATUS_MESSAGE) sendResponse(isOpen());
  };
  browser.runtime.onMessage.addListener(listener);
  return () => browser.runtime.onMessage.removeListener(listener);
}

export type Site = 'claude' | 'chatgpt' | 'gemini';

export const SITE_URLS: Record<Site, string> = {
  claude: 'https://claude.ai/',
  chatgpt: 'https://chatgpt.com/',
  gemini: 'https://gemini.google.com/',
};

const HOST_SITE: Record<string, Site> = {
  'claude.ai': 'claude',
  'chatgpt.com': 'chatgpt',
  'gemini.google.com': 'gemini',
};

/** The supported site a tab is on, or null. */
export function siteOf(url: string | undefined): Site | null {
  return isSupportedUrl(url) ? (HOST_SITE[new URL(url!).hostname] ?? null) : null;
}
