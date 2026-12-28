// SPDX-License-Identifier: GPL-3.0-only
/**
 * When and how a copy of a saved chat is taken. The rules live here and in
 * `COPY_POLICY` so they are easy to change; the panel only applies them.
 * A chat is never read just because it was opened: it is read when it is put
 * in a folder, or when the person's own click already reads it whole.
 */
import { storage } from '#imports';
import type { Conversation } from '../conversation';
import type { ChatItem, EntropiaData, PlatformId } from '../model';
import type { StoredChat } from './model';

/**
 * ask: not decided yet (the first saved chat shows a question); on: copy
 * chats that are in folders; off: never copy.
 */
export type CopyMode = 'ask' | 'on' | 'off';

export const COPY_POLICY = {
  /** Delete the copy when its chat leaves the folders. */
  deleteWhenUnfiled: true,
  /** Two tabs may react to the same change; ignore a save when the copy is this fresh. */
  duplicateWindowMs: 30_000,
} as const;

export const normalizeCopyMode = (raw: unknown): CopyMode => (raw === 'on' || raw === 'off' ? raw : 'ask');

export const copyModeItem = storage.defineItem<CopyMode>('local:copyMode', { fallback: 'ask' });

/** Set each time a copy is added or deleted, so every open panel looks the copies up again. */
export const copiesChangedItem = storage.defineItem<number>('local:copiesChangedAt', { fallback: 0 });

const chats = (data: EntropiaData | null) =>
  Object.values(data?.items ?? {}).filter((i): i is ChatItem => i.kind === 'chat');
const key = (c: ChatItem) => `${c.platform}:${c.externalId}`;

/** Chats that appeared in, or disappeared from, the saved items between two snapshots. */
export function diffChats(prev: EntropiaData | null, next: EntropiaData): { added: ChatItem[]; removed: ChatItem[] } {
  if (!prev) return { added: [], removed: [] };
  const before = new Map(chats(prev).map((c) => [key(c), c]));
  const after = new Map(chats(next).map((c) => [key(c), c]));
  return {
    added: [...after].filter(([k]) => !before.has(k)).map(([, c]) => c),
    removed: [...before].filter(([k]) => !after.has(k)).map(([, c]) => c),
  };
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
