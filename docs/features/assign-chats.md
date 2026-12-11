# Assign chats to folders

- **Jira:** KAN-7
- **Version:** 0.3.0
- **Status:** Done

## What it does

Puts the open claude.ai chat into a folder. Saved chats appear inside their
folder as links that open the chat. A chat can be in at most one folder at a
time, and its saved title follows the title claude.ai gives it.

## How to use it

1. Open a chat on claude.ai and open the panel with **E**.
2. In the footer, pick a folder in the **Folder:** selector. The chat appears
   inside that folder in the tree. The selector is disabled until at least one
   folder exists.
3. To move it, pick another folder. To take it out, pick **No folder**, or
   click **×** next to the chat in the tree.
4. Click a chat in the tree to open it. The open chat is highlighted.

## How it works

- **Key files**
  - `src/lib/tree.ts`: `assignChat`, `unassignChat`, `updateChatTitle`,
    `findChat`, `itemsIn`.
  - `src/entrypoints/claude.content/App.tsx`: `CurrentChat` (footer and
    selector) and the chat list inside `FolderNode`.
  - `src/lib/platforms/claude.ts`: `chatUrl(id)` and `currentTitle(doc)`.
- **Data:** a `ChatItem` in `EntropiaData.items` with `kind: 'chat'`,
  `platform: 'claude'`, `externalId` (the chat UUID from the URL), `url`,
  `title` and `folderId`. A chat is identified by `platform` + `externalId`.
- **Flow**
  - Selecting a folder calls `assignChat`: if the chat is not saved it creates
    the item; if it is, it moves it (`moveItem`) and refreshes title and URL.
  - Selecting **No folder** or clicking **×** calls `unassignChat`.
  - `CurrentChat` re-reads the page title every second. When the chat is saved
    and its title differs, it calls `updateChatTitle`, which returns the same
    object when nothing changed so nothing is written.
- **Strings:** `chatFolder`, `noFolder`, `untitledChat`, `removeFromFolder`,
  `currentChat`.

## Rules and edge cases

- **Removing a chat from its folder deletes Entropía's record of it**, because
  a chat outside a folder is not shown anywhere. The chat on claude.ai is never
  touched. (Deleting a *folder*, by contrast, moves its chats up a level.)
- A chat with no title yet shows "Untitled chat"; the title fills in once
  claude.ai sets it.
- Only chats whose URL matches `/chat/<uuid>` can be assigned.

## Tests

`tests/tree.test.ts` › "chat assignment (KAN-7)" and "assigns the current
chat": one folder per chat, removal, title updates.

## Known limitations and next steps

- Only the open chat can be assigned; there is no way to add a chat from
  claude.ai's sidebar or by drag and drop yet.
- No "Uncategorized" view: the model allows `folderId: null`, but the UI does
  not use it.
- Search by title (`searchByTitle`) exists in `tree.ts` but has no UI yet.
