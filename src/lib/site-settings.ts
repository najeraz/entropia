// SPDX-License-Identifier: GPL-3.0-only
/**
 * Which AIs Entropía is active on, and whether its animations run. Pausing an
 * AI hides the panel there and keeps its folders and chats (nothing in the
 * saved data changes: the choice has its own storage key). On the sites that
 * need a permission (Gemini, Copilot, Grok) pausing also takes the permission
 * back, and activating asks for it again.
 */
import { browser, storage } from '#imports';
import { COPILOT_ORIGINS, dropCopilotScript, ensureCopilotScript } from './copilot-site';
import { GEMINI_ORIGINS, dropGeminiScript, ensureGeminiScript } from './gemini-site';
import { GROK_ORIGINS, dropGrokScript, ensureGrokScript } from './grok-site';
import type { Site } from './toolbar';

export const SITES: Site[] = ['claude', 'chatgpt', 'gemini', 'copilot', 'grok'];

/** Sites that need the person's permission before the panel can appear there. */
const OPTIONAL: Partial<Record<Site, string[]>> = {
  gemini: GEMINI_ORIGINS,
  copilot: COPILOT_ORIGINS,
  grok: GROK_ORIGINS,
};

export const pausedSitesItem = storage.defineItem<Site[]>('local:pausedSites', { fallback: [] });

/** Whether the nebula and the logo animation may move (the person's choice; the machine may still decide against it). */
export const animationsItem = storage.defineItem<boolean>('local:animations', { fallback: true });

/** The sites that need a permission and are covered by these origins (what a permission event reports). */
export function sitesOfOrigins(origins: string[] | undefined): Site[] {
  return (Object.entries(OPTIONAL) as [Site, string[]][]).filter(([, o]) => o.some((x) => origins?.includes(x))).map(([s]) => s);
}

export const needsPermission = (site: Site) => site in OPTIONAL;

/** Pure: the paused list with `site` paused or not. */
export function withPaused(list: Site[], site: Site, paused: boolean): Site[] {
  const rest = list.filter((s) => s !== site);
  return paused ? [...rest, site] : rest;
}

/** Pure: the panel shows on a site that is not paused and, where one is needed, has its permission. */
export function isActive(site: Site, paused: Site[], allowed: Record<Site, boolean>): boolean {
  return !paused.includes(site) && (!needsPermission(site) || allowed[site]);
}

/** Which of the optional sites the browser has been given access to. */
export async function readAllowed(): Promise<Record<Site, boolean>> {
  const out = { claude: true, chatgpt: true, gemini: false, copilot: false, grok: false } as Record<Site, boolean>;
  for (const [site, origins] of Object.entries(OPTIONAL)) {
    out[site as Site] = await browser.permissions.contains({ origins }).catch(() => false);
  }
  return out;
}

const SCRIPTS: Partial<Record<Site, { ensure: () => Promise<boolean>; drop: () => Promise<void> }>> = {
  gemini: { ensure: ensureGeminiScript, drop: dropGeminiScript },
  copilot: { ensure: ensureCopilotScript, drop: dropCopilotScript },
  grok: { ensure: ensureGrokScript, drop: dropGrokScript },
};

/**
 * Turns the given sites on or off. Must run from a click: turning on a site
 * that needs a permission asks for it, and the browser only asks from a click.
 * Returns the sites that are on afterwards among those asked for.
 */
export async function setSitesActive(sites: Site[], on: boolean): Promise<Site[]> {
  let paused = await pausedSitesItem.getValue();
  if (on) {
    const wanted = sites.filter(needsPermission);
    const origins = wanted.flatMap((s) => OPTIONAL[s] ?? []);
    const granted = origins.length ? await browser.permissions.request({ origins }).catch(() => false) : true;
    if (!granted) {
      // One prompt covers all of them; a refusal leaves the optional ones off.
      sites = sites.filter((s) => !needsPermission(s));
    }
    for (const s of sites) {
      paused = withPaused(paused, s, false);
      await SCRIPTS[s]?.ensure().catch(() => false);
    }
  } else {
    for (const s of sites) {
      paused = withPaused(paused, s, true);
      const origins = OPTIONAL[s];
      if (origins) {
        await SCRIPTS[s]?.drop().catch(() => {});
        await browser.permissions.remove({ origins }).catch(() => false);
      }
    }
  }
  await pausedSitesItem.setValue(paused);
  return sites;
}
