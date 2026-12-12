# Drag and drop

- **Jira:** KAN-13
- **Version:** 0.4.0
- **Status:** Done

## What it does

Moves saved chats between folders and folders inside other folders by
dragging them in the panel. A folder can also be dragged back to the top
level.

## How to use it

1. Open the panel with **E**.
2. Drag a chat from the tree and drop it on another folder (its row or
   anywhere inside its area). The chat moves to the end of that folder.
3. Drag a folder and drop it on another folder to nest it there, with all its
   subfolders and chats.
4. While a subfolder is being dragged, a **Drop here to move to the top
   level** zone appears at the bottom of the list. Dropping there, or on any
   empty space of the list, moves it to the top level.
5. A dashed outline shows where the item will land. If nothing is outlined,
   dropping does nothing. Dropping into a collapsed folder expands it.

## How it works

- **Key files**
  - `src/lib/tree.ts`: `DragRef` (what is being dragged), `canDrop` (is the
    target valid) and `drop` (applies the move through `moveItem` or
    `moveFolder`).
  - `src/entrypoints/claude.content/App.tsx`: `useDnd` keeps the dragged
    reference and the highlighted target, and returns the props for drag
    sources (folder rows, chat rows) and drop targets (each folder `<li>`,
    the panel body for the top level).
  - `src/entrypoints/claude.content/style.css`: `.dragging`, `.drop-target`,
    `.root-drop`.
- **Data:** writes `Folder.parentId` and `Folder.order`, or `Item.folderId`
  and `Item.order`. No new fields.
- **Flow:** native HTML5 drag and drop, no extra dependency. `dragstart`
  stores the reference in component state (the browser does not let
  `dragover` read `dataTransfer`). On `dragover` the innermost folder decides:
  it accepts only if `canDrop` says so. `drop` calls
  `update(d => drop(d, ref, target))`; the storage watcher re-renders every
  open claude.ai tab.
- **Strings:** `dropToTopLevel`.

## Rules and edge cases

- A chat always needs a folder: it cannot be dropped at the top level (use
  **×** or **No folder** to take it out).
- A folder cannot be dropped into itself or one of its descendants.
- Dropping something where it already is does nothing.
- The moved item goes last among its new siblings.
- Drag events from the panel stop at the panel, so claude.ai's own file drop
  zone does not react to them.

## Tests

`tests/tree.test.ts` › "drag and drop (KAN-13)": moving chats, refusing the
top level and the same folder, nesting folders and moving them back, refusing
cycles and missing targets.

By hand: drag a chat to another folder, a folder into another, and a
subfolder to the top-level zone; check that a second claude.ai tab updates.

## Known limitations and next steps

- No reordering among siblings: a drop always places the item last.
- Mouse only. Chats can still be moved with the keyboard through the footer
  selector; folders cannot.
- Chats cannot be dragged in from claude.ai's own sidebar.
