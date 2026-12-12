# Drag chats from the site's chat list

- **Jira:** KAN-32
- **Version:** 0.6.5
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
  - `src/ui/App.tsx`: `useNativeChatDrag` listens to `dragstart`/`dragend` on
    the page (capture phase) and, when the drag starts on a link to a chat,
    hands it to `useDnd` as the dragged reference. The **E** button opens the
    panel on `dragenter`.
- **Data:** creates or moves a `ChatItem` (same fields as assigning from the
  footer selector). No new fields.
- **Flow:** the site's link drag is native HTML5. On `dragstart` the content
  script finds the `<a>` in the event path and checks its href with every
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
  Entropía only listens, it never cancels the site's events.

## Tests

`tests/native-drag.test.ts`: recognising chat links on both platforms,
ignoring other links, title extraction, uri-list parsing, drop effect, saving
a new chat and moving a saved one.

By hand on claude.ai and chatgpt.com: drag a chat from the sidebar to a
folder; drag one that is already saved to another folder; hover **E** with
the panel closed; check that a second tab updates.

## Known limitations and next steps

- If a site marks its sidebar links as not draggable (`draggable="false"`),
  there is no native drag to listen to and this does not work there.
- One chat at a time: no multi-select.
