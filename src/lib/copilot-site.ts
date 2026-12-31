// SPDX-License-Identifier: GPL-3.0-only
/**
 * Copilot is an optional site: Chrome would disable the extension for current
 * users if it became a fixed host permission. Once the person allows it (one
 * click on "Use on Copilot"), the panel's content script is registered with
 * chrome.scripting, which keeps it across browser restarts. People who
 * already allowed Copilot to migrate a chat get the panel with no new prompt.
 */
import { browser } from '#imports';

export const COPILOT_ORIGINS = ['https://copilot.microsoft.com/*', 'https://copilot.com/*'];
export const COPILOT_SCRIPT_ID = 'entropia-copilot';
/** Built file of the Copilot content script (entrypoints/copilot.content). */
export const COPILOT_SCRIPT_FILE = 'content-scripts/copilot.js';
export const COPILOT_STATUS_MESSAGE = 'entropia:copilot-status';
export const COPILOT_OPEN_MESSAGE = 'entropia:copilot-open';

export const hasCopilot = () => browser.permissions.contains({ origins: COPILOT_ORIGINS });

/** Registers the panel on Copilot when the site is allowed. Returns true if it is registered. */
export async function ensureCopilotScript(): Promise<boolean> {
  if (!(await hasCopilot())) return false;
  const found = await browser.scripting.getRegisteredContentScripts({ ids: [COPILOT_SCRIPT_ID] });
  if (found.length) return true;
  await browser.scripting.registerContentScripts([
    {
      id: COPILOT_SCRIPT_ID,
      matches: COPILOT_ORIGINS,
      js: [COPILOT_SCRIPT_FILE],
      runAt: 'document_idle',
      persistAcrossSessions: true,
    },
  ]);
  return true;
}

export async function dropCopilotScript(): Promise<void> {
  const found = await browser.scripting.getRegisteredContentScripts({ ids: [COPILOT_SCRIPT_ID] });
  if (found.length) await browser.scripting.unregisterContentScripts({ ids: [COPILOT_SCRIPT_ID] });
}
