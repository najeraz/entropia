# Grok support

- **Jira:** n/a
- **Version:** next release after 1.1.0
- **Status:** In review (selectors read from a signed-in Grok page, 2026-12-31)

## What it does

Entropía also works on [grok.com](https://grok.com), with the same panel as on
Claude, ChatGPT and Gemini: folders and subfolders, putting the open chat in a
folder, drag and drop from Grok's own chat list, search by title, JSON backup,
export to Markdown or PDF, and "Continue in a new chat". The folders are the
same on every site. The long-chat light stays Claude-only.

## How to use it

Pick **Enable Grok** in the ⋯ menu of the panel on another site (or click the
toolbar icon on a Grok tab) and allow the site once. Then click the **E**
button. A saved Grok chat that is not the open one is exported by opening it
first, as on Gemini.

## How it works

- **Key files:** `src/lib/platforms/grok.ts` (adapter),
  `src/lib/grok-conversation.ts` (page to Markdown, reuses the converter of
  `gemini-conversation.ts`), `src/lib/grok-site.ts` (optional permission and
  runtime content script), `src/entrypoints/grok.content`,
  `src/entrypoints/grok-enable`, `e2e/grok.spec.ts`, `tests/grok.test.ts`.
- **Chat id:** `/c/<uuid>` (`/chat/<uuid>` also accepted). **Title:** the tab
  title without "- Grok".
- **Drag from the list:** Grok's list rows are draggable `<button>`s with no
  link, so the usual link-based drag finds nothing. The row puts the chat's id in
  the drag data (`application/x-grok-conversation-id`); `chatFromTransfer` reads
  it on drop (Grok stops `dragstart` before it reaches the page, so only the
  row title is noted at that point). Verified on a real page: the event is seen
  in the capture phase but never in the bubble phase.
- **Export reads the page** (no API a content script can rely on). Class names
  are hashed, so turns are found by `data-testid="user-message"` and
  `"assistant-message"`. The person's text is in `[data-bubble-text]`; Grok's
  reply is the message's child `div` that is not the thinking trace
  (`data-trace-slot`).
- **Permission stays optional** (`optional_host_permissions`) for the same
  reason as Gemini: a fixed host would disable the extension for current
  users. A WXT hook removes the host WXT adds on its own.

## Rules and edge cases

- Markup was read from a real signed-in page without sending anything. Code
  blocks, tables and other rich replies were not seen there; if Grok differs,
  export reads less, while the panel, folders and drag keep working.
- Unlike Gemini, the chat is not scrolled to the top first, so a very long chat
  may export only the turns Grok has rendered.
- The store listing, privacy policy and permission justification still need to
  mention Grok before release.

## Tests

`tests/grok.test.ts` (adapter, URLs, drag link, backup), `e2e/grok.spec.ts`
(local copy of the page: folders, title, drag, export, enable page).
