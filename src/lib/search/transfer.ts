// SPDX-License-Identifier: GPL-3.0-only
/** Moving every chat copy in or out of the database, for backups. */
import { copyModeItem, normalizeCopyMode } from './copies';
import { storeRequest } from './client';
import type { StoredChat } from './model';

const PAGE = 25;

/** Every saved copy, read page by page so no single message is huge. */
export async function exportAllCopies(): Promise<StoredChat[]> {
  const out: StoredChat[] = [];
  let cursor: number | null = 0;
  while (cursor !== null) {
    const page: { chats: StoredChat[]; cursor: number | null } = await storeRequest({ op: 'list', after: cursor, count: PAGE });
    out.push(...page.chats);
    cursor = page.cursor;
  }
  return out;
}

/**
 * Adds copies from a backup (a newer copy already here wins). Restoring copies
 * is the person's own choice, so it also turns copies on if nobody answered yet.
 */
export async function importAllCopies(chats: StoredChat[]): Promise<{ added: number; updated: number; skipped: number }> {
  const total = { added: 0, updated: 0, skipped: 0 };
  for (let i = 0; i < chats.length; i += PAGE) {
    const r = await storeRequest({ op: 'import', chats: chats.slice(i, i + PAGE) });
    total.added += r.added;
    total.updated += r.updated;
    total.skipped += r.skipped;
  }
  if (chats.length && normalizeCopyMode(await copyModeItem.getValue()) === 'ask') await copyModeItem.setValue('on');
  return total;
}
