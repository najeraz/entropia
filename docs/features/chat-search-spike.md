# Chat search: database spike (KAN-44)

Proof that SQLite with FTS5 can run inside the extension and keep its data.
Not a feature yet: nothing in the panel uses it, and it is part of the plan in KAN-36.

## How it works

- `background.ts` creates an offscreen document (reason `WORKERS`) on demand and relays requests to it.
- The offscreen document hosts one Worker that owns the database, using the `opfs-sahpool` VFS from `@sqlite.org/sqlite-wasm`. That VFS allows a single connection, so every other part talks to this worker.
- Manifest changes: permissions `offscreen` and `unlimitedStorage`, and `content_security_policy.extension_pages` with `'wasm-unsafe-eval'`.
- The spike schema is a `conversation` table plus an FTS5 table with `unicode61 remove_diacritics 2`.

## Result

`e2e/search-spike.spec.ts` checks, on Chromium with the built extension:

- FTS5 is compiled in (SQLite 3.55.0) and search ignores accents.
- Data survives destroying the offscreen document and the worker.
- Data survives closing Chromium and opening it again with the same profile.
- 2,000 conversations (about 1.3 MB of text) load in about 0.2 s; searches take about 3 to 15 ms.
- The built zip grows from about 165 kB to about 667 kB (the WASM file is 909 kB before compression).

Not covered: `chrome.runtime.reload()` (it unloads command-line extensions in the test harness), incognito mode, and real Chrome stable.
