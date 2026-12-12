// SPDX-License-Identifier: GPL-3.0-only
/**
 * Tracks the open chat from the URL. The platforms are SPAs (they switch
 * chats without reloading), so callers must call `check()` whenever the URL
 * changes. It never touches the platform's DOM: it only reads the URL.
 */
import type { PlatformAdapter } from './platforms/types';

export interface ChatTracker {
  /** Id of the open chat, or null if there is none. */
  current(): string | null;
  /**
   * Re-reads the URL (or uses `href` if given); notifies subscribers only if
   * the chat changed.
   */
  check(href?: string): void;
  subscribe(cb: (chatId: string | null) => void): () => void;
}

export function createChatTracker(
  adapter: PlatformAdapter,
  getHref: () => string = () => location.href,
): ChatTracker {
  const read = (href = getHref()) => adapter.chatIdFromUrl(new URL(href));
  let chatId = read();
  const listeners = new Set<(id: string | null) => void>();
  return {
    current: () => chatId,
    check(href) {
      const next = read(href);
      if (next === chatId) return;
      chatId = next;
      for (const cb of listeners) cb(chatId);
    },
    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}
