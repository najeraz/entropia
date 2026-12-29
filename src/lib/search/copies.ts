// SPDX-License-Identifier: GPL-3.0-only
/**
 * When and how a copy of a saved chat is taken. The rules live here and in
 * `COPY_POLICY` so they are easy to change; the panel only applies them.
 * A chat is copied only when the person saves it. Opening it or putting it in
 * a folder never reads it; a click that already reads a saved chat whole
 * (measure, export, continue) refreshes its copy.
 */
import { storage } from '#imports';
import type { Conversation } from '../conversation';
import type { ChatItem, EntropiaData, PlatformId } from '../model';
import type { StoredChat } from './model';

export const COPY_POLICY = {
  /** Delete the copy when its chat leaves the folders. */
  deleteWhenUnfiled: true,
} as const;

/** Set each time a copy is added or deleted, so every open panel looks the copies up again. */
export const copiesChangedItem = storage.defineItem<number>('local:copiesChangedAt', { fallback: 0 });

const chats = (data: EntropiaData | null) =>
  Object.values(data?.items ?? {}).filter((i): i is ChatItem => i.kind === 'chat');
const key = (c: ChatItem) => `${c.platform}:${c.externalId}`;

/** Chats that disappeared from the saved items between two snapshots. */
export function removedChats(prev: EntropiaData | null, next: EntropiaData): ChatItem[] {
  const after = new Set(chats(next).map(key));
  return chats(prev).filter((c) => !after.has(key(c)));
}

/** The platform's conversation in the extension's own format. */
export function toStoredChat(conv: Conversation, platform: PlatformId, externalId: string, fallbackTitle: string, now: number): StoredChat {
  return {
    platform,
    externalId,
    title: conv.title || fallbackTitle,
    url: conv.url,
    savedAt: now,
    messages: conv.messages
      .filter((m) => m.text.trim() !== '')
      .map((m) => ({ role: m.role, text: m.text, ...(m.createdAt ? { createdAt: m.createdAt } : {}) })),
  };
}
