// SPDX-License-Identifier: GPL-3.0-only
/**
 * The chat-copy database: schema, migrations and every query. It only needs a
 * SQLite connection, so it runs the same in the extension's worker and in the
 * Node tests.
 */
import { HIGHLIGHT_END, HIGHLIGHT_START, type CopyDate, type SearchFilter, type SearchHit, type StoreStats, type StoredChat, type StoredMessage, chatKey } from './model';
import { toMatchQuery } from './query';
import type { PlatformId } from '../model';

/** The part of sqlite-wasm's `oo1.DB` that is used here. */
export interface Db {
  exec(arg: string | { sql: string; bind?: unknown[]; rowMode?: 'object'; returnValue?: 'resultRows'; callback?: (row: any) => void }): unknown;
  selectValue(sql: string, bind?: unknown[]): unknown;
  selectObjects(sql: string, bind?: unknown[]): Record<string, any>[];
}

/**
 * Each entry upgrades the database by one version (`PRAGMA user_version`).
 * Never edit an entry that has shipped: add a new one.
 */
export const MIGRATIONS: string[] = [
  `CREATE TABLE chat (
     id INTEGER PRIMARY KEY,
     platform TEXT NOT NULL,
     external_id TEXT NOT NULL,
     title TEXT NOT NULL,
     url TEXT NOT NULL,
     saved_at INTEGER NOT NULL,
     UNIQUE (platform, external_id)
   );
   CREATE TABLE message (
     id INTEGER PRIMARY KEY,
     chat_id INTEGER NOT NULL REFERENCES chat(id) ON DELETE CASCADE,
     pos INTEGER NOT NULL,
     role TEXT NOT NULL,
     text TEXT NOT NULL,
     created_at TEXT
   );
   CREATE INDEX message_chat ON message (chat_id, pos);
   CREATE VIRTUAL TABLE message_fts USING fts5(
     text, content = 'message', content_rowid = 'id', tokenize = 'unicode61 remove_diacritics 2'
   );
   CREATE TRIGGER message_ai AFTER INSERT ON message BEGIN
     INSERT INTO message_fts (rowid, text) VALUES (new.id, new.text);
   END;
   CREATE TRIGGER message_ad AFTER DELETE ON message BEGIN
     INSERT INTO message_fts (message_fts, rowid, text) VALUES ('delete', old.id, old.text);
   END;`,
];

export class StoreError extends Error {}

/** Brings a database to the latest version. Throws if it comes from a newer Entropía. */
export function migrate(db: Db) {
  db.exec('PRAGMA foreign_keys = ON');
  const version = Number(db.selectValue('PRAGMA user_version'));
  if (version > MIGRATIONS.length) throw new StoreError('newer-version');
  for (let v = version; v < MIGRATIONS.length; v++) {
    db.exec('BEGIN');
    try {
      db.exec(MIGRATIONS[v]!);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
}

function inTransaction<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

const chatId = (db: Db, platform: string, externalId: string) =>
  db.selectValue('SELECT id FROM chat WHERE platform = ? AND external_id = ?', [platform, externalId]) as number | undefined;

/** Inserts or replaces the copy of one chat (all its messages). */
export function saveChat(db: Db, chat: StoredChat) {
  inTransaction(db, () => {
    const existing = chatId(db, chat.platform, chat.externalId);
    let id: number;
    if (existing === undefined) {
      db.exec({
        sql: 'INSERT INTO chat (platform, external_id, title, url, saved_at) VALUES (?, ?, ?, ?, ?)',
        bind: [chat.platform, chat.externalId, chat.title, chat.url, chat.savedAt],
      });
      id = Number(db.selectValue('SELECT last_insert_rowid()'));
    } else {
      id = existing;
      db.exec({ sql: 'DELETE FROM message WHERE chat_id = ?', bind: [id] });
      db.exec({
        sql: 'UPDATE chat SET title = ?, url = ?, saved_at = ? WHERE id = ?',
        bind: [chat.title, chat.url, chat.savedAt, id],
      });
    }
    chat.messages.forEach((m, pos) =>
      db.exec({
        sql: 'INSERT INTO message (chat_id, pos, role, text, created_at) VALUES (?, ?, ?, ?, ?)',
        bind: [id, pos, m.role, m.text, m.createdAt ?? null],
      }),
    );
  });
}

export function removeChat(db: Db, platform: string, externalId: string): boolean {
  const id = chatId(db, platform, externalId);
  if (id === undefined) return false;
  db.exec({ sql: 'DELETE FROM chat WHERE id = ?', bind: [id] });
  return true;
}

/** When the copy of a chat was taken, or null if there is none. */
export function savedAt(db: Db, platform: string, externalId: string): number | null {
  const v = db.selectValue('SELECT saved_at FROM chat WHERE platform = ? AND external_id = ?', [platform, externalId]);
  return typeof v === 'number' ? v : null;
}

/** When every copy was taken. */
export function copyDates(db: Db): CopyDate[] {
  return db.selectObjects('SELECT platform, external_id AS externalId, saved_at AS savedAt FROM chat') as unknown as CopyDate[];
}

/** The copy of one chat, or null if there is none. */
export function getChat(db: Db, platform: string, externalId: string): StoredChat | null {
  const [r] = db.selectObjects('SELECT id, title, url, saved_at AS savedAt FROM chat WHERE platform = ? AND external_id = ?', [platform, externalId]);
  if (!r) return null;
  const messages = db
    .selectObjects('SELECT role, text, created_at AS createdAt FROM message WHERE chat_id = ? ORDER BY pos', [r.id])
    .map((m): StoredMessage => ({ role: m.role, text: m.text, ...(m.createdAt ? { createdAt: m.createdAt } : {}) }));
  return { platform: platform as PlatformId, externalId, title: r.title, url: r.url, savedAt: r.savedAt, messages };
}

export function stats(db: Db): StoreStats {
  return {
    chats: Number(db.selectValue('SELECT count(*) FROM chat')),
    messages: Number(db.selectValue('SELECT count(*) FROM message')),
  };
}

export function clearAll(db: Db) {
  inTransaction(db, () => {
    db.exec('DELETE FROM message');
    db.exec('DELETE FROM chat');
  });
}

const DEFAULT_LIMIT = 30;
// Rows read before keeping the best one per chat.
const ROW_BUDGET = 400;

/** One hit per chat, best match first. */
export function search(db: Db, filter: SearchFilter): SearchHit[] {
  const match = toMatchQuery(filter.query);
  if (!match) return [];
  const where = ['message_fts MATCH ?'];
  const bind: unknown[] = [match];
  if (filter.platforms?.length) {
    where.push(`c.platform IN (${filter.platforms.map(() => '?').join(', ')})`);
    bind.push(...filter.platforms);
  }
  if (filter.keys) {
    where.push("(c.platform || ':' || c.external_id) IN (SELECT value FROM json_each(?))");
    bind.push(JSON.stringify(filter.keys));
  }
  const rows = db.selectObjects(
    `SELECT c.platform AS platform, c.external_id AS externalId, c.title AS title, c.url AS url,
            snippet(message_fts, 0, '${HIGHLIGHT_START}', '${HIGHLIGHT_END}', '…', 18) AS snippet
       FROM message_fts
       JOIN message m ON m.id = message_fts.rowid
       JOIN chat c ON c.id = m.chat_id
      WHERE ${where.join(' AND ')}
      ORDER BY bm25(message_fts)
      LIMIT ${ROW_BUDGET}`,
    bind,
  );
  const limit = filter.limit ?? DEFAULT_LIMIT;
  const seen = new Set<string>();
  const hits: SearchHit[] = [];
  for (const r of rows) {
    const key = chatKey(r.platform, r.externalId);
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push({ platform: r.platform as PlatformId, externalId: r.externalId, title: r.title, url: r.url, snippet: r.snippet });
    if (hits.length >= limit) break;
  }
  return hits;
}

/** A page of copies, oldest id first, for backups. `after` is the last `cursor` received. */
export function listChats(db: Db, after: number, count: number): { chats: StoredChat[]; cursor: number | null } {
  const rows = db.selectObjects('SELECT id, platform, external_id AS externalId, title, url, saved_at AS savedAt FROM chat WHERE id > ? ORDER BY id LIMIT ?', [after, count]);
  const chats = rows.map((r) => {
    const messages = db
      .selectObjects('SELECT role, text, created_at AS createdAt FROM message WHERE chat_id = ? ORDER BY pos', [r.id])
      .map((m): StoredMessage => ({ role: m.role, text: m.text, ...(m.createdAt ? { createdAt: m.createdAt } : {}) }));
    return { platform: r.platform as PlatformId, externalId: r.externalId, title: r.title, url: r.url, savedAt: r.savedAt, messages } satisfies StoredChat;
  });
  const last = rows.at(-1);
  return { chats, cursor: rows.length === count && last ? Number(last.id) : null };
}

/** Adds copies from a backup. A chat that already has a copy keeps whichever is newer. */
export function importChats(db: Db, chats: StoredChat[]): { added: number; updated: number; skipped: number } {
  let added = 0;
  let updated = 0;
  let skipped = 0;
  for (const c of chats) {
    const current = savedAt(db, c.platform, c.externalId);
    if (current !== null && current >= c.savedAt) skipped++;
    else {
      saveChat(db, c);
      if (current === null) added++;
      else updated++;
    }
  }
  return { added, updated, skipped };
}
