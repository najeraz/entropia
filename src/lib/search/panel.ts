// SPDX-License-Identifier: GPL-3.0-only
/** What the panel's search shows: title matches and matches inside copies, narrowed by platform and folder. */
import type { ChatItem, EntropiaData, Id, PlatformId } from '../model';
import { findChat, isWithin, searchChats } from '../tree';
import { type SearchHit, chatKey } from './model';

export interface Scope {
  platform: PlatformId | null;
  folderId: Id | null;
}

export const emptyScope: Scope = { platform: null, folderId: null };

const inScope = (data: EntropiaData, c: ChatItem, scope: Scope) =>
  (scope.platform === null || c.platform === scope.platform) &&
  (scope.folderId === null || isWithin(data, c.folderId, scope.folderId));

/** Saved chats whose title matches, inside the scope. */
export function titleMatches(data: EntropiaData, query: string, scope: Scope): ChatItem[] {
  return searchChats(data, scope.platform, query).filter((c) => inScope(data, c, scope));
}

/** Keys of the saved chats in a folder and its subfolders; undefined means no folder limit. */
export function scopedKeys(data: EntropiaData, scope: Scope): string[] | undefined {
  if (scope.folderId === null) return undefined;
  return Object.values(data.items)
    .filter((i): i is ChatItem => i.kind === 'chat' && inScope(data, i, scope))
    .map((c) => chatKey(c.platform, c.externalId));
}

export interface ContentResult {
  chat: ChatItem;
  snippet: string;
}

/**
 * Matches inside copies, as chats of the saved data. A copy whose chat is not
 * in the folders (an old copy, or one restored from a backup) is shown too,
 * without a folder. Chats in `skip` (already listed by title) are left out.
 */
export function contentResults(data: EntropiaData, hits: SearchHit[], skip: Set<string>): ContentResult[] {
  const out: ContentResult[] = [];
  for (const h of hits) {
    const key = chatKey(h.platform, h.externalId);
    if (skip.has(key)) continue;
    const saved = findChat(data, h.platform, h.externalId);
    out.push({
      chat: saved ?? { id: key, kind: 'chat', platform: h.platform, externalId: h.externalId, url: h.url, title: h.title, folderId: null, order: 0, createdAt: 0, updatedAt: 0 },
      snippet: h.snippet,
    });
  }
  return out;
}
