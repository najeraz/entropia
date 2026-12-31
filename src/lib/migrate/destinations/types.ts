// SPDX-License-Identifier: GPL-3.0-only
export type DestinationId = 'claude' | 'chatgpt' | 'gemini' | 'copilot' | 'grok';

/**
 * Where a chat can be carried to. One file per destination in this folder;
 * the menu and the hand-off read the registry in ./index.ts.
 */
export interface Destination {
  id: DestinationId;
  /** Brand name, not translated. */
  name: string;
  /** Page where a new chat starts. */
  newChatUrl: string;
  /** Most tokens of text it is safe to carry there (our own estimate). */
  fitTokens: number;
  /** false: shown as "soon" in the menu and not selectable. */
  ready: boolean;
  /**
   * Optional host permissions needed to reach the site (Claude and ChatGPT
   * are already in host_permissions, so they leave this out). When set, the
   * panel asks for them on the click and the background injects `fill` into
   * the new tab with chrome.scripting.
   */
  origins?: string[];
  /**
   * Candidate selectors of the message box, most specific first. For the
   * destinations reached with `origins` the background injects the shared
   * fillPrompt (../fill.ts) with them, so they need no `fill`. Claude and
   * ChatGPT also list them: the summary option finds the box of the open chat.
   */
  selectors?: string[];
  /**
   * Puts the text in the empty message box of a new chat on that site,
   * without sending it. Resolves true when the text is in the box. It uses
   * the global `document` and must be self-contained (no imports, no outside
   * references) when `origins` is set, because the background injects it.
   */
  fill?: (text: string) => Promise<boolean>;
}
