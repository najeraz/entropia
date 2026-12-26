# Drag chats from the site's chat list

- **Jira:** KAN-32
- **Version:** 0.6.5 (pointer drag in 0.6.6, claude.ai fixes in 0.6.8 and 0.6.12, preview row in 0.6.14, site preview on top in 0.6.16, hidden over a folder in 0.6.17–0.6.19)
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
   anywhere inside its area). A dashed outline marks the folder and a
   translucent copy of the chat appears at the end of it, where it will land.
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
  - `src/ui/App.tsx`: `useSiteChatDrag` listens on `window` (capture phase)
    and has two paths, because the sites differ:
    - **Pointer drag** (chatgpt.com): its sidebar links are
      `draggable="false"` and it sorts with pointer events, so there is no
      HTML5 drag. After 6 px of movement from a chat link the drag starts
      (the site shows its own preview, so Entropía draws none over the page),
      the folder under it is found inside the
      panel's shadow root (`data-drop-folder`) by geometry, not by hit testing,
      because claude.ai covers the whole page with an invisible layer
      (`data-drag-chrome`) during its own pointer drag. The folder is
      highlighted, and releasing
      drops the chat there. Hovering **E** opens the panel.
    - **Native HTML5 drag** (claude.ai): its rows are draggable. Once that
      drag starts, Chrome sends `pointercancel`, so the chat is handed to
      `useDnd` and the panel's HTML5 `drop` saves it. The drag may start on
      the row rather than the link, so `chatInEvent` also looks for a chat
      link inside the element that started it.
    - Links dropped from another window are read from `text/uri-list` on
      `drop`. The **E** button also opens on `dragenter`.
  - `src/ui/style.css`: `.drop-preview` (translucent row in the target folder).
- **Data:** creates or moves a `ChatItem` (same fields as assigning from the
  footer selector). No new fields.
- **Flow:** on `pointerdown` or `dragstart` the content script finds the
  `<a>` in the event path (or inside the dragged row) and checks its href with every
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

- `tests/native-drag.test.ts` (unit): recognising chat links on both
  platforms, ignoring other links, title extraction, uri-list parsing, drop
  effect, saving a new chat and moving a saved one.
- `e2e/site-drag.spec.ts` (Playwright, `npm run build && npm run e2e`): loads
  the built extension in Chromium on local copies of each site's sidebar
  (`e2e/sites.ts`) that reproduce the real markup and the sites' own
  pointer drags: chatgpt.com's fixed preview `<div>` and draggable="false"
  links, claude.ai's `<li>` rows and full-page `data-drag-chrome` layer that
  catches hit testing and cancels the native drag. Covers dropping with the
  preview row, hiding and restoring the site's preview, opening the panel
  from **E**, plain clicks, Esc, moving a saved chat, refusing its current
  folder, non-chat links, and a native HTML5 link drag. Runs in CI.

By hand on the real claude.ai and chatgpt.com: drag a chat from the sidebar
to a folder, drag a saved one to another folder, hover **E** with the panel
closed. If a site changes its markup, update `e2e/sites.ts` to match.

## Known limitations and next steps

- During a drag from the site, the panel and **E** button drop to
  `z-index: 1` (`.site-drag`) so the site's own drag preview stays on top.
  Over a folder they come back on top, so the preview row is not covered.
  The site's own preview is also hidden there (opacity 0), since the preview
  row already shows the drop. `siteDragPreviews` finds it by shape: a box
  about one row high showing the chat's title inside a `position: fixed`
  layer, skipping the dragged row itself and anything holding it (the
  sidebar). If a site changes how it draws it, its preview just stays
  visible.
- If the site cancels the native `dragstart` (drag libraries do, to run
  their own pointer drag), the pointer drag carries on.
- While dragging over the site, the site may show its own drag feedback too
  (ChatGPT's project drag). Dropping on the panel leaves the site unchanged.
- One chat at a time: no multi-select.

## Dropping on "+ New folder"

Dragging a chat (from the site's chat list or from a folder of the panel) also
works on the "+ New folder" button. While a chat is being dragged, the button reads "Drop here" (same width) with a
dimmed dashed orange outline; the full outline appears when the pointer is over
it, as on folders. Folders that accept the chat light up their marker (arrow or dot) meanwhile. Dropping creates a top-level folder named "New folder"
holding the chat, with its name selected so the user can type over it. Enter
saves the name; an empty name keeps "New folder".
