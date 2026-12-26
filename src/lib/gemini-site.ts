// SPDX-License-Identifier: GPL-3.0-only
/**
 * Gemini is an optional site: Chrome would disable the extension for current
 * users if it became a fixed host permission. Once the person allows it (one
 * click on "Use on Gemini"), the panel's content script is registered with
 * chrome.scripting, which keeps it across browser restarts. People who
 * already allowed Gemini to migrate a chat get the panel with no new prompt.
 */
import { browser } from '#imports';

export const GEMINI_ORIGINS = ['https://gemini.google.com/*'];
export const GEMINI_SCRIPT_ID = 'entropia-gemini';
/** Built file of the Gemini content script (entrypoints/gemini.content). */
export const GEMINI_SCRIPT_FILE = 'content-scripts/gemini.js';
export const GEMINI_STATUS_MESSAGE = 'entropia:gemini-status';
export const GEMINI_OPEN_MESSAGE = 'entropia:gemini-open';

export const hasGemini = () => browser.permissions.contains({ origins: GEMINI_ORIGINS });

/** Registers the panel on Gemini when the site is allowed. Returns true if it is registered. */
export async function ensureGeminiScript(): Promise<boolean> {
  if (!(await hasGemini())) return false;
  const found = await browser.scripting.getRegisteredContentScripts({ ids: [GEMINI_SCRIPT_ID] });
  if (found.length) return true;
  await browser.scripting.registerContentScripts([
    {
      id: GEMINI_SCRIPT_ID,
      matches: GEMINI_ORIGINS,
      js: [GEMINI_SCRIPT_FILE],
      runAt: 'document_idle',
      persistAcrossSessions: true,
    },
  ]);
  return true;
}

export async function dropGeminiScript(): Promise<void> {
  const found = await browser.scripting.getRegisteredContentScripts({ ids: [GEMINI_SCRIPT_ID] });
  if (found.length) await browser.scripting.unregisterContentScripts({ ids: [GEMINI_SCRIPT_ID] });
}
