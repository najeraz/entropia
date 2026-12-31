// SPDX-License-Identifier: GPL-3.0-only
/**
 * Grok is an optional site: Chrome would disable the extension for current
 * users if it became a fixed host permission. Once the person allows it (one
 * click on "Use on Grok"), the panel's content script is registered with
 * chrome.scripting, which keeps it across browser restarts. People who
 * already allowed Grok to migrate a chat get the panel with no new prompt.
 */
import { browser } from '#imports';

export const GROK_ORIGINS = ['https://grok.com/*'];
export const GROK_SCRIPT_ID = 'entropia-grok';
/** Built file of the Grok content script (entrypoints/grok.content). */
export const GROK_SCRIPT_FILE = 'content-scripts/grok.js';
export const GROK_STATUS_MESSAGE = 'entropia:grok-status';
export const GROK_OPEN_MESSAGE = 'entropia:grok-open';

export const hasGrok = () => browser.permissions.contains({ origins: GROK_ORIGINS });

/** Registers the panel on Grok when the site is allowed. Returns true if it is registered. */
export async function ensureGrokScript(): Promise<boolean> {
  if (!(await hasGrok())) return false;
  const found = await browser.scripting.getRegisteredContentScripts({ ids: [GROK_SCRIPT_ID] });
  if (found.length) return true;
  await browser.scripting.registerContentScripts([
    {
      id: GROK_SCRIPT_ID,
      matches: GROK_ORIGINS,
      js: [GROK_SCRIPT_FILE],
      runAt: 'document_idle',
      persistAcrossSessions: true,
    },
  ]);
  return true;
}

export async function dropGrokScript(): Promise<void> {
  const found = await browser.scripting.getRegisteredContentScripts({ ids: [GROK_SCRIPT_ID] });
  if (found.length) await browser.scripting.unregisterContentScripts({ ids: [GROK_SCRIPT_ID] });
}
