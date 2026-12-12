# Drag chats from the site's chat list

- **Jira:** KAN-32
- **Version:** 0.6.5 (pointer drag in 0.6.6, claude.ai fix in 0.6.7)
- **Status:** In progress

## What it does

Lets you drag a chat straight from the site's own chat list (the sidebar of
claude.ai or chatgpt.com, the recents page, a project's chat list) and drop it
on a folder in the Entropía panel. The chat is saved in that folder, or moved
there if it was already saved somewhere else. There is no need to open the
chat first and use the **Folder** selector.

## How to use it

1. Open the panel with **E**, or start dragging and hover the **E** button:
   the panel opens by itself.
2. Drag a chat from the site's sidebar and drop it on a folder (its row or
   anywhere inside its area). A dashed outline shows where it will land.
3. The chat appears last in that folder. Dropping into a collapsed folder
   expands it.

## How it works

- **Key files**
  - `src/lib/native-drag.ts`: `chatFromLink` turns a link's href into a chat
    (platform, id, URL, title) through the platform adapters'
    `chatIdFromUrl`; `titleFromLinkText` takes the first visible line of the
    link as the title; helpers for `text/uri-list` and the drop effect.
  - `src/lib/tree.ts`: new `DragRef` kind `chat`; `canDrop` accepts it on any
    folder where the chat is not already, and `drop` saves it with
    `assignChat`.
  - `src/ui/App.tsx`: `usePointerChatDrag` is the only in-page path.
    chatgpt.com marks its sidebar links `draggable="false"` and sorts with
    pointer events, so there is no native drag there. It listens to `pointerdown`/`pointermove`/
    `pointerup` on the page (capture phase); after 6 px of movement from a
    chat link it shows a label with the chat title that follows the pointer,
    finds the folder under the pointer inside the panel's shadow root
    (`data-drop-folder`), and drops there on release. Hovering **E** opens the
    panel. claude.ai's links do allow a native drag, and when it starts Chrome
    sends `pointercancel`, which ended the pointer drag (the 0.6.6 bug).
    `useBlockNativeChatLinkDrag` cancels `dragstart` only on chat links
    outside the panel, so the pointer drag works the same on both sites.
    Links dropped from another window still go through `useDnd`'s HTML5
    `drop`, and the **E** button also opens on `dragenter`.
  - `src/ui/style.css`: `.drag-ghost`.
- **Data:** creates or moves a `ChatItem` (same fields as assigning from the
  footer selector). No new fields.
- **Flow:** on `pointerdown` the content script finds the `<a>` in the event
  path and checks its href with every
  platform adapter; nothing else in the site's DOM is read, so layout changes
  do not break it. While the drag is over the panel the folders accept it like
  an internal drag. Links dragged in from another window or tab are not seen
  at `dragstart`: they are accepted on any folder and checked on `drop` from
  `text/uri-list` (title from `text/html`).
- **Strings:** none.

## Rules and edge cases

- Only links whose href is a chat URL count (`/chat/<id>` on claude.ai,
  `/c/<id>`, `/g/<gpt>/c/<id>` on chatgpt.com). Projects, "New chat" and other
  links are ignored.
- A chat cannot be dropped at the top level: it always needs a folder.
- Dropping a chat on the folder where it already is does nothing.
- If the link has no visible text, an already saved chat keeps its title; a
  new one shows "Untitled chat" until it is opened, when the title is updated
  as usual.
- The drop effect follows what the site allows (`link`, `copy` or `move`), so
  the browser does not refuse the drop.
- The site's own drag (for example ChatGPT's "move to project") keeps working:
  Entropía only listens and never cancels the site's pointer events. The only
  thing it blocks is the click right after a drop, so the dragged chat does
  not open. A plain click on a chat still opens it.
- Only the left button with no modifier keys starts a drag, and touch is left
  alone (it scrolls). **Esc** cancels the drag.

## Tests

`tests/native-drag.test.ts`: recognising chat links on both platforms,
ignoring other links, title extraction, uri-list parsing, drop effect, saving
a new chat and moving a saved one.

By hand on claude.ai and chatgpt.com: drag a chat from the sidebar to a
folder; drag one that is already saved to another folder; hover **E** with
the panel closed; check that a second tab updates.

## Known limitations and next steps

- Chat links in the sidebar can no longer be dragged natively (for example to
  the bookmarks bar or another tab); that is the price of a single drag that
  works the same on both sites. Ctrl/middle click to open in a new tab still
  works.
- While dragging over the site, the site may show its own drag feedback too
  (ChatGPT's project drag). Dropping on the panel leaves the site unchanged.
- One chat at a time: no multi-select.
