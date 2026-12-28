// SPDX-License-Identifier: GPL-3.0-only
/**
 * Owns the database. The SAH pool VFS allows one connection only, so every
 * other part of the extension talks to this worker.
 */
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import wasmUrl from '@sqlite.org/sqlite-wasm/sqlite3.wasm?url';
import { type Db, copyDates, getChat, importChats, listChats, migrate, removeChat, saveChat, savedAt, search, stats, clearAll } from './db';
import type { StoreRequest } from './protocol';

let ready: Promise<Db> | undefined;

function open() {
  ready ??= (async () => {
    // Only the SAH pool VFS is used. Without this, SQLite also tries to start
    // its default "opfs" VFS, which needs a helper script this build does not
    // ship, and logs "Error initializing OPFS asyncer".
    (globalThis as Record<string, unknown>).sqlite3ApiConfig = {
      disable: { vfs: { opfs: true, 'opfs-vfs': true, 'opfs-wl': true, kvvfs: true } },
    };
    const init = sqlite3InitModule as (arg?: object) => ReturnType<typeof sqlite3InitModule>;
    const sqlite3 = await init({ locateFile: (f: string) => (f.endsWith('.wasm') ? wasmUrl : f) });
    const pool = await sqlite3.installOpfsSAHPoolVfs({ clearOnInit: false, directory: '.entropia-search' });
    const db = new pool.OpfsSAHPoolDb('/search.sqlite3') as unknown as Db;
    migrate(db);
    return db;
  })();
  return ready;
}

async function handle(req: StoreRequest): Promise<unknown> {
  const db = await open();
  switch (req.op) {
    case 'save': {
      const current = savedAt(db, req.chat.platform, req.chat.externalId);
      if (req.unlessNewerThanMs !== undefined && current !== null && Date.now() - current < req.unlessNewerThanMs) {
        return { saved: false };
      }
      saveChat(db, req.chat);
      return { saved: true };
    }
    case 'remove':
      return { removed: removeChat(db, req.platform, req.externalId) };
    case 'savedAt':
      return { savedAt: savedAt(db, req.platform, req.externalId) };
    case 'dates':
      return { copies: copyDates(db) };
    case 'get':
      return { chat: getChat(db, req.platform, req.externalId) };
    case 'search':
      return { hits: search(db, req.filter) };
    case 'stats':
      return stats(db);
    case 'list':
      return listChats(db, req.after, req.count);
    case 'import':
      return importChats(db, req.chats);
    case 'clear':
      clearAll(db);
      return {};
  }
}

self.onmessage = async (e: MessageEvent<{ id: number; req: StoreRequest }>) => {
  try {
    self.postMessage({ id: e.data.id, ok: true, data: await handle(e.data.req) });
  } catch (err) {
    self.postMessage({ id: e.data.id, ok: false, error: String(err instanceof Error ? err.message : err) });
  }
};
