# Folders and subfolders

- **Jira:** KAN-6
- **Version:** 0.2.0
- **Status:** Done

## What it does

Lets the user build a tree of folders inside the panel: create folders at the
top level or inside other folders (unlimited depth), rename them, delete them,
and expand or collapse them.

## How to use it

1. Open the panel with **E**.
2. **New folder** (header): type a name and press Enter or **Save**. Escape or
   **Cancel** discards it.
3. On a folder row, the **⋯** menu has:
   - **New subfolder**, which creates one inside it.
   - **Rename**.
   - **Delete folder**, set apart in red. It asks for confirmation first.
4. The arrow (▸/▾) on the left expands or collapses a folder that has content.
   A dot (•) means the folder is empty.

## How it works

- **Key files**
  - `src/lib/tree.ts`: `createFolder`, `renameFolder`, `deleteFolder`,
    `moveFolder`, `childFolders`, `isWithin`, `flattenFolders`.
  - `src/ui/App.tsx`: `FolderList` (one level),
    `FolderNode` (a row plus its children), `NameInput` (inline create and
    rename form).
- **Data:** `EntropiaData.folders`. Each `Folder` has `parentId` (`null` at
  the top level) and `order` among its siblings. New folders go last
  (`max(order) + 1`).
- **Flow:** every action calls `update(d => <tree function>(d, ...))`. The
  storage watcher re-renders the panel, so other claude.ai tabs update too.
  Only one row can be edited at a time (`Editing` state: create, rename or
  delete).
- **Strings:** `newFolder`, `newSubfolder`, `rename`, `delete`, `deleteFolder`, `save`,
  `cancel`, `folderNamePlaceholder`, `deleteConfirm`, `deleteHint`,
  `emptyFolders`, `expand`, `collapse`.

## Rules and edge cases

- Names are trimmed; an empty name is rejected (`createFolder` and
  `renameFolder` throw, and the form cancels instead of saving). Max length in
  the input is 120 characters.
- **Deleting a folder never deletes chats.** Its subfolders and items move up
  to the deleted folder's parent.
- `moveFolder` refuses to move a folder into itself or one of its descendants.
  Drag and drop uses it (see [drag-and-drop.md](drag-and-drop.md)).
- Duplicate names are allowed.
- Collapsed state is kept in memory only; it resets on page load.

## Tests

`tests/tree.test.ts` › "tree" and "folders from the panel": nesting and order,
moving into a descendant, delete lifting content, empty names, missing parent,
depth-first flattening.

## Known limitations and next steps

- Folders can be moved by drag and drop since 0.4.0 (KAN-13).
- No reordering among siblings from the UI.
- `color` exists in the model but has no UI.

## First run

On a fresh install with nothing saved, the panel starts with an example folder
(**My first folder**) holding another (**One inside another**), plus a soft
orange hint, "Drag a chat or create a folder". The hint dims while a chat is
dragged and disappears for good once the first chat is saved.

- Done by the background worker on `onInstalled` with reason `install`
  (`src/lib/starter.ts`), only when there are no folders and no items. It never
  runs on updates, and the folders are ordinary ones: if they are deleted they
  do not come back.
- The hint is the `local:startHint` flag; it is absent for anyone who already
  had the extension, so they never see it.
- Importing a backup adds its folders next to these ones (new ids, no clash).
- Strings: `starterFolder`, `starterSubfolder`, `startHint`.
