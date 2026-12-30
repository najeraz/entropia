# Search by title

> The box now also searches inside saved chats; see [chat-search.md](chat-search.md). Its text is "Search your chats" (`searchPlaceholder`); this page covers the title part (KAN-14).

- **Jira:** KAN-14
- **Version:** 0.4.0
- **Status:** Done

## What it does

A search box at the top of the panel filters saved chats by title. While a
search is active, the folder tree is replaced by a flat list of matching
chats, each with the folder path where it lives.

## How to use it

1. Open the panel with **E**. The search box appears once at least one chat
   is saved.
2. Type part of a title. Case and accents are ignored: `diseno` finds
   "Diseño del logo".
3. Click a result to open the chat. The open chat is highlighted.
4. Press Escape or click **×** to clear the search and return to the tree.
   **New folder** also clears it.

## How it works

- **Key files**
  - `src/lib/tree.ts`: `searchByTitle` (case and accent insensitive match),
    `searchChats` (only chats of one platform, sorted by title) and
    `folderPath` (folder names from the top level down).
  - `src/ui/App.tsx`: `SearchBox` and
    `SearchResults`; `App` keeps the query and hides the tree while it is not
    blank.
  - `src/ui/style.css`: `.search`, `.results`.
- **Data:** read only. Uses `Item.title`, `Item.folderId` and
  `Folder.name`/`parentId`.
- **Flow:** the query lives in component state (not stored). Each keystroke
  re-runs `searchChats` over the in-memory data; results update live when
  storage changes in another tab.
- **Strings:** `searchPlaceholder` (already existed), `noResults`,
  `clearSearch`, `searchResults`.

## Rules and edge cases

- Matches a substring of the title, after trimming the query. A blank query
  shows the tree.
- Only chats of the current platform are listed; links and notes are not
  searched yet.
- Keys typed in the box do not reach claude.ai's shortcuts.
- The query resets when the page reloads.

## Tests

`tests/tree.test.ts` › "search by title (KAN-14)": case and accent
insensitivity, platform and kind filtering, sort order, blank queries and
folder paths. `searchByTitle` is also covered in "tree".

By hand: save a few chats in nested folders, search by part of a title with
and without accents, open a result, clear with Escape.

## Known limitations and next steps

- Titles only: no search in chat content (Entropía does not store it).
- No match highlighting and no keyboard navigation through results.
- Drag and drop is not available from the results list.
