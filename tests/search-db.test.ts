// SPDX-License-Identifier: GPL-3.0-only
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { beforeAll, describe, expect, it } from 'vitest';
import { type Db, MIGRATIONS, StoreError, clearAll, importChats, listChats, migrate, removeChat, saveChat, copyDates, savedAt, search, stats } from '../src/lib/search/db';
import { HIGHLIGHT_END, HIGHLIGHT_START, type StoredChat } from '../src/lib/search/model';

let sqlite3: Awaited<ReturnType<typeof sqlite3InitModule>>;
beforeAll(async () => {
  sqlite3 = await sqlite3InitModule();
});

const fresh = () => {
  const db = new sqlite3.oo1.DB(':memory:') as unknown as Db;
  migrate(db);
  return db;
};

const chat = (externalId: string, title: string, texts: string[], extra: Partial<StoredChat> = {}): StoredChat => ({
  platform: 'claude',
  externalId,
  title,
  url: `https://claude.ai/chat/${externalId}`,
  savedAt: 1000,
  messages: texts.map((text, i) => ({ role: i % 2 ? 'assistant' : 'user', text })),
  ...extra,
});

describe('migrate', () => {
  it('creates the schema and records its version', () => {
    const db = fresh();
    expect(db.selectValue('PRAGMA user_version')).toBe(MIGRATIONS.length);
    expect(() => migrate(db)).not.toThrow();
  });
  it('refuses a database from a newer version', () => {
    const db = fresh();
    db.exec(`PRAGMA user_version = ${MIGRATIONS.length + 1}`);
    expect(() => migrate(db)).toThrow(StoreError);
  });
});

describe('saveChat and search', () => {
  it('finds a word inside a message and highlights it', () => {
    const db = fresh();
    saveChat(db, chat('a', 'API de cobros', ['¿Cómo manejo el webhook de Stripe?', 'El webhook debe responder 200 antes de procesar.']));
    const hits = search(db, { query: 'webhook' });
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ platform: 'claude', externalId: 'a', title: 'API de cobros' });
    expect(hits[0]!.snippet).toContain(`${HIGHLIGHT_START}webhook${HIGHLIGHT_END}`);
  });
  it('ignores accents and case, and matches the last word as a prefix', () => {
    const db = fresh();
    saveChat(db, chat('a', 't', ['Notas de la REUNIÓN del lunes']));
    expect(search(db, { query: 'reunion' })).toHaveLength(1);
    expect(search(db, { query: 'reuni' })).toHaveLength(1);
    expect(search(db, { query: 'lunes reunion' })).toHaveLength(1);
    expect(search(db, { query: 'martes reunion' })).toHaveLength(0);
  });
  it('returns one hit per chat', () => {
    const db = fresh();
    saveChat(db, chat('a', 't', ['plan uno', 'plan dos', 'plan tres']));
    expect(search(db, { query: 'plan' })).toHaveLength(1);
  });
  it('treats operators and quotes as plain text', () => {
    const db = fresh();
    saveChat(db, chat('a', 't', ['hola mundo']));
    expect(() => search(db, { query: '"hola" OR NEAR( mundo' })).not.toThrow();
    expect(search(db, { query: '   ' })).toEqual([]);
  });
  it('replaces the copy when the chat is saved again, and the old text is no longer found', () => {
    const db = fresh();
    saveChat(db, chat('a', 'old', ['alpha beta']));
    saveChat(db, chat('a', 'new', ['gamma delta'], { savedAt: 2000 }));
    expect(search(db, { query: 'alpha' })).toEqual([]);
    expect(search(db, { query: 'gamma' })[0]!.title).toBe('new');
    expect(stats(db)).toEqual({ chats: 1, messages: 1 });
    expect(savedAt(db, 'claude', 'a')).toBe(2000);
    expect(copyDates(db)).toEqual([{ platform: 'claude', externalId: 'a', savedAt: 2000 }]);
  });
  it('filters by platform and by chat key', () => {
    const db = fresh();
    saveChat(db, chat('a', 'one', ['tema común']));
    saveChat(db, chat('b', 'two', ['tema común'], { platform: 'chatgpt' }));
    saveChat(db, chat('c', 'three', ['tema común']));
    expect(search(db, { query: 'tema' })).toHaveLength(3);
    expect(search(db, { query: 'tema', platforms: ['chatgpt'] }).map((h) => h.title)).toEqual(['two']);
    expect(search(db, { query: 'tema', keys: ['claude:c', 'chatgpt:b'] }).map((h) => h.title).sort()).toEqual(['three', 'two']);
    expect(search(db, { query: 'tema', keys: [] })).toEqual([]);
  });
  it('honours the limit', () => {
    const db = fresh();
    for (let i = 0; i < 5; i++) saveChat(db, chat(`c${i}`, 't', ['mismo texto']));
    expect(search(db, { query: 'texto', limit: 2 })).toHaveLength(2);
  });
});

describe('removeChat and clearAll', () => {
  it('removes a copy and its searchable text', () => {
    const db = fresh();
    saveChat(db, chat('a', 't', ['unico']));
    expect(removeChat(db, 'claude', 'a')).toBe(true);
    expect(removeChat(db, 'claude', 'a')).toBe(false);
    expect(search(db, { query: 'unico' })).toEqual([]);
    expect(stats(db)).toEqual({ chats: 0, messages: 0 });
  });
  it('clears everything', () => {
    const db = fresh();
    saveChat(db, chat('a', 't', ['x1']));
    saveChat(db, chat('b', 't', ['x2']));
    clearAll(db);
    expect(stats(db)).toEqual({ chats: 0, messages: 0 });
    expect(search(db, { query: 'x1' })).toEqual([]);
  });
});

describe('listChats and importChats', () => {
  it('pages through the copies and round-trips them', () => {
    const a = fresh();
    for (let i = 0; i < 5; i++) saveChat(a, chat(`c${i}`, `t${i}`, [`mensaje ${i}`, `respuesta ${i}`]));
    const all: StoredChat[] = [];
    let cursor: number | null = 0;
    while (cursor !== null) {
      const page = listChats(a, cursor, 2);
      all.push(...page.chats);
      cursor = page.cursor;
    }
    expect(all).toHaveLength(5);
    const b = fresh();
    expect(importChats(b, all)).toEqual({ added: 5, updated: 0, skipped: 0 });
    expect(search(b, { query: 'respuesta 3' }).map((h) => h.externalId)).toEqual(['c3']);
    expect(listChats(b, 0, 10).chats).toEqual(all);
  });
  it('keeps the newer copy when a chat is already there', () => {
    const db = fresh();
    saveChat(db, chat('a', 'mine', ['local'], { savedAt: 2000 }));
    expect(importChats(db, [chat('a', 'older', ['viejo'], { savedAt: 1000 })])).toEqual({ added: 0, updated: 0, skipped: 1 });
    expect(importChats(db, [chat('a', 'newer', ['nuevo'], { savedAt: 3000 })])).toEqual({ added: 0, updated: 1, skipped: 0 });
    expect(search(db, { query: 'nuevo' })[0]!.title).toBe('newer');
  });
});
