// SPDX-License-Identifier: GPL-3.0-only
/**
 * Sigue el chat abierto a partir de la URL. Las plataformas son SPAs (cambian
 * de chat sin recargar), así que quien lo use debe llamar a `check()` cuando
 * cambie la URL. No toca el DOM de la plataforma: solo lee la URL.
 */
import type { PlatformAdapter } from './platforms/types';

export interface ChatTracker {
  /** Id del chat abierto, o null si no hay ninguno. */
  current(): string | null;
  /**
   * Relee la URL (o usa `href` si se pasa); avisa a los suscriptores solo si
   * cambió el chat.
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
