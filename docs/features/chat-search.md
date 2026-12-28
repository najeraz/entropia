# Search inside saved chats

Finds text inside the chats you saved in folders, across Claude, ChatGPT and
Gemini at once. Everything stays on the device. Jira: KAN-36 (stages KAN-45 to
KAN-48). Search by title is a separate, older feature ([search.md](search.md)).

## Stage 1: the store (KAN-45)

Copies of chats live in SQLite with an FTS5 index, in the browser's private file
system, owned by one worker.

```
panel / background ── runtime message ──► background.ts (src/lib/search/background.ts)
                                            └─► offscreen document (reason WORKERS)
                                                  └─► worker.ts ── db.ts ──► SQLite (opfs-sahpool)
```

- `src/lib/search/model.ts`: the extension's own chat format (`StoredChat`), independent of any platform.
- `src/lib/search/db.ts`: schema, migrations (`PRAGMA user_version`) and every query. It only needs a connection, so Vitest runs it in Node (`tests/search-db.test.ts`).
- `src/lib/search/query.ts`: turns what was typed into a safe FTS5 query (all words, last one as a prefix) and splits highlighted excerpts.
- `src/lib/search/worker.ts`: opens the database. Only the SAH pool VFS is enabled; SQLite's default `opfs` VFS is switched off, otherwise it tries to start a helper script that is not shipped and logs "Error initializing OPFS asyncer".
- Search ignores accents and case, returns one hit per chat, and can be limited to platforms and to a list of chat keys (the panel uses it for the folder filter).
- Manifest: permissions `offscreen` and `unlimitedStorage`, and `'wasm-unsafe-eval'` in the extension pages' CSP.
- Folders and which chats are saved stay in `chrome.storage.local`; the database holds chat text only.

`e2e/search-store.spec.ts` checks, in Chromium with the built extension, that copies survive the worker being destroyed and the browser being restarted.
