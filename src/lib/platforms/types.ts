// SPDX-License-Identifier: GPL-3.0-only
import type { PlatformId } from '../model';
import type { Conversation } from '../conversation';

/** What each platform (Claude, ChatGPT, Gemini) must be able to resolve. */
export interface PlatformAdapter {
  id: PlatformId;
  /** Platform name as displayed (a brand: not translated). */
  name: string;
  /** Site it lives on, for error messages ("claude.ai"). */
  site: string;
  matches: string[];
  /** Id of the open chat from the URL, or null if no chat is open. */
  chatIdFromUrl(url: URL): string | null;
  chatUrl(externalId: string): string;
  /**
   * Address to open a saved chat from the page that is showing. Defaults to
   * the saved URL. Gemini uses it to stay in the Google account that is open.
   */
  openUrl?(savedUrl: string): string;
  /** Title of the open chat, read from the DOM. */
  currentTitle(doc: Document): string | null;
  /**
   * CSS selector for the message elements in the open chat, to estimate its
   * length from the page itself. Absent when the platform is not supported.
   */
  messageSelector?: string;
  /**
   * Downloads the full conversation (visible branch) for export. Uses the
   * session the person already has open on the site; nothing goes to third
   * parties.
   */
  /**
   * True when the chat can only be read from the page that shows it (no API),
   * so a saved chat cannot be exported unless it is the one that is open.
   */
  readsOpenChatOnly?: boolean;
  /** True once the open chat's messages are on the page (for platforms that read the page). */
  isChatLoaded?(doc: Document): boolean;
  fetchConversation(externalId: string): Promise<Conversation>;
}
