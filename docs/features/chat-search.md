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

## Stage 2: saving copies (KAN-46)

The rules live in `src/lib/search/copies.ts` (`COPY_POLICY`, `diffChats`) and are applied by `src/ui/Copies.tsx`. They are not final, so they are kept in one place.

- **Off until turned on, nothing is asked.** Copies start off (`local:copyMode`: `ask` means "not decided" and behaves as off; `on`; `off`). The panel's "⋯" menu has the switch "Save new chats", and the first "Save for searching" on a chat turns copies on (unless they were turned off on purpose). With copies on, a chat put in a folder gets its copy. Turning copies off only stops new copies: the ones already saved are still searched (panel and toolbar menu) until they are deleted, and a chat that leaves the folders loses its copy whether copies are on or off. "Save for searching" on a chat saves it even with copies off, because it is an explicit click.
- **Which chats.** Only chats in folders. A chat put in a folder gets its copy from the platform (same reader as export). Nothing is downloaded in bulk.
- **Reading only on a click.** Chats are read only when the person does something: puts the chat in a folder, or clicks something that already reads the whole chat (measure the long-chat light, export, continue in a new chat). Opening a chat never reads it, because the platforms' terms limit automated access. When one of those clicks reads a saved chat and copies are on, that reading also becomes (or updates) its copy, with no extra request (`keepCopyFromRead`). Gemini chats can only be read from the page, which scrolls it.
- **Per chat.** The "⋯" menu of each saved chat has "Save for searching", or "Update this chat" with the date of the copy when it has one. Under the "Save new chats" switch, the panel's "⋯" menu says how many saved chats have a copy ("2 of 3 chats ready"), and each of those chats has a mark in the list (a sheet with an arrow). Panels look the copies up when they open and again when `local:copiesChangedAt` changes, which the background sets after every change to the copies. One click reads one chat. A button for a whole folder is not built yet: it would read many chats at once, and that is still to be decided.
- **Wording.** The menus say "save" and "update", never "copy", and do not use the two-sheets icon: both read as "copy to the clipboard".
- **The open chat.** The same section of the panel's "⋯" menu has "Save this chat", or "Update this chat" with the date of its copy. It works even with "Save new chats" off, because it is a click. It is disabled, with a note, while the chat is in no folder, and is not shown when no chat is open. The toolbar menu has the same entry under its search box, for the chat of the current tab: the popup asks the page (`entropia:open-chat`), which also does the saving (`entropia:save-open-chat`), with the panel open or closed.
- **Long-chat light.** With no earlier reading of the chat, the light uses its saved copy to show the size without reading the site, and says the date of the copy (`longChatFromCopy`).
- **Deleting.** A chat that leaves the folders loses its copy (`deleteWhenUnfiled`), as it already loses its saved record. Help has "Delete all copies" with a confirmation.
- **Several tabs.** Every open tab sees the same change, so a save is ignored when the copy is less than 30 seconds old (`duplicateWindowMs`).
- Copies are stored in the extension's own format (`StoredChat`), with the messages of every branch of the chat.

`e2e/search-copies.spec.ts` covers that nothing is asked or copied while off, the switch, the copy, the deletion and the help settings.

## Stage 3: search in the panel (KAN-47)

The panel's search box now has a folder picker and platform chips (All, Claude, ChatGPT, Gemini), as in the approved mock-up.

- **Titles · N** lists saved chats whose title matches (the older search, unchanged).
- **Inside chats · N** lists matches inside the copies, one per chat, with the matching words marked and the folder path under each excerpt. Chats already listed by title are not repeated.
- The folder filter includes subfolders. Platform and folder filters are cleared with the search.
- Results appear while typing (200 ms pause). With copies off, the copies already saved are still searched; the line pointing to the switch in the "⋯" menu shows only when there are no copies at all.
- A copy whose chat is no longer in the folders (for example restored from a backup) is still found and shown as "No folder".
- Logic is in `src/lib/search/panel.ts` (tested in `tests/search-panel.test.ts`); the UI is `src/ui/SearchPanel.tsx`; `e2e/search-inside.spec.ts` drives it in the browser.

## Stage 4: backup of the copies (KAN-48)

The backup file of folders (see [backup.md](backup.md)) also carries the copies, so one file restores everything.

- Export writes `copies` (an array of `StoredChat`) next to `data`, read page by page from the database. The key is left out when there are no copies, and older files without it still import.
- Import validates each copy (platform, url, roles, text) like the folders, drops invalid ones, and adds them. A copy that already exists is replaced only by a newer one. Restoring copies also turns copies on when the person had not decided yet.
- The result toast adds "Also restored N saved copies…".
- Copies live only in the browser: removing the extension deletes them. The help window says so and points to the backup.
- The privacy policy and the Web Store notes (`docs/privacy.md`, `docs/store/privacy-practices.md`) describe the copies, the `offscreen` and `unlimitedStorage` permissions and that the backup file contains chat text. The store listing still needs a mention of search inside chats when this ships.

`e2e/search-backup.spec.ts` exports, clears, imports and checks the search again.
