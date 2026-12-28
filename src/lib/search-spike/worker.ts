// SPDX-License-Identifier: GPL-3.0-only
/**
 * Owns the SQLite database. The sahpool VFS allows one connection only, so
 * everything else talks to this worker.
 */
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import wasmUrl from '@sqlite.org/sqlite-wasm/sqlite3.wasm?url';
import type { SpikeRequest } from './protocol';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;
let ready: Promise<{ db: Db; vfs: string }> | undefined;

function open() {
  ready ??= (async () => {
    const sqlite3 = await (sqlite3InitModule as (arg?: object) => ReturnType<typeof sqlite3InitModule>)({ locateFile: (f: string) => (f.endsWith('.wasm') ? wasmUrl : f) });
    const pool = await sqlite3.installOpfsSAHPoolVfs({ clearOnInit: false, directory: '.entropia-spike' });
    const db = new pool.OpfsSAHPoolDb('/spike.sqlite3');
    db.exec(`PRAGMA user_version = 1;
      CREATE TABLE IF NOT EXISTS conversation (id INTEGER PRIMARY KEY, title TEXT NOT NULL);
      CREATE VIRTUAL TABLE IF NOT EXISTS message_fts USING fts5(text, tokenize = 'unicode61 remove_diacritics 2');`);
    return { db, vfs: 'opfs-sahpool' };
  })();
  return ready;
}

async function handle(req: SpikeRequest) {
  const { db, vfs } = await open();
  switch (req.op) {
    case 'info':
      return {
        vfs,
        conversations: db.selectValue('SELECT count(*) FROM conversation'),
        messages: db.selectValue('SELECT count(*) FROM message_fts'),
        fts5: db.selectValue("SELECT sqlite_compileoption_used('ENABLE_FTS5')") === 1,
        version: db.selectValue('SELECT sqlite_version()'),
      };
    case 'insert': {
      db.exec({ sql: 'INSERT INTO conversation (title) VALUES (?)', bind: [req.title] });
      const id = db.selectValue('SELECT last_insert_rowid()');
      db.exec({ sql: 'INSERT INTO message_fts (rowid, text) VALUES (?, ?)', bind: [id, req.text] });
      return { id };
    }
    case 'bulk': {
      const words = ['carpeta', 'reunión', 'viaje', 'receta', 'canción', 'factura', 'proyecto', 'código', 'plan', 'idea'];
      db.exec('BEGIN');
      for (let i = 0; i < req.count; i++) {
        const text = Array.from({ length: 200 }, (_, j) => (words[(i * 7 + j * 3) % words.length] ?? '') + (j % 40)).join(' ');
        db.exec({ sql: 'INSERT INTO conversation (title) VALUES (?)', bind: ['bulk ' + i] });
        db.exec({ sql: 'INSERT INTO message_fts (rowid, text) VALUES (last_insert_rowid(), ?)', bind: [text] });
      }
      db.exec('COMMIT');
      return { added: req.count };
    }
    case 'search': {
      const t0 = performance.now();
      const rows = db.selectObjects(
        `SELECT c.title, snippet(message_fts, 0, '[', ']', '…', 8) AS snippet
         FROM message_fts JOIN conversation c ON c.id = message_fts.rowid
         WHERE message_fts MATCH ? ORDER BY bm25(message_fts) LIMIT 20`,
        [req.query],
      );
      return { rows, ms: performance.now() - t0 };
    }
  }
}

self.onmessage = async (e: MessageEvent<{ id: number; req: SpikeRequest }>) => {
  try {
    self.postMessage({ id: e.data.id, ok: true, data: await handle(e.data.req) });
  } catch (err) {
    self.postMessage({ id: e.data.id, ok: false, error: String(err instanceof Error ? err.message : err) });
  }
};
