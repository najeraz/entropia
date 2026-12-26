# Export a chat to Markdown or PDF

- **Jira:** KAN-15
- **Version:** 0.5.0
- **Status:** Done

## What it does

Exports a whole Claude conversation, in order, to a Markdown file or to a
PDF. It works for the chat that is open and for any chat saved in a folder,
without opening it. Code blocks, tables, lists and links keep their
formatting. Artifacts and files that Claude created are included as code
blocks, in their final version.

Everything happens in the browser: the conversation is read from claude.ai
with the session that is already open, and the file is created locally.

## How to use it

1. Open the panel with **E**.
2. Open chat: in the footer, next to **Export:**, click **Markdown** or
   **PDF**.
3. Saved chat: hover it in the tree, click **⋯**, choose **Export** and then **Markdown** or
   **PDF**.
4. Markdown downloads straight away as `<chat title>.md`.
5. PDF opens a new tab with the formatted chat and Chrome's print dialog.
   Choose **Save as PDF** as the destination. The tab has a button to open
   the dialog again.

## How it works

- **Key files**
  - `src/lib/platforms/claude.ts`: `fetchConversation` reads the active
    organization from the `lastActiveOrg` cookie (or the first one in
    `/api/organizations`) and fetches
    `/api/organizations/{org}/chat_conversations/{id}?tree=true&rendering_mode=messages&render_all_tools=true`.
    This is claude.ai's internal API, the same one its web app uses.
  - `src/lib/conversation.ts`: `Conversation` and `Message` types (platform
    independent) and `parseClaudeConversation`, which walks the visible
    branch from `current_leaf_message_uuid` up through
    `parent_message_uuid` (so regenerated answers export what is on screen),
    keeps `text` blocks as they are and turns `artifacts` and `create_file`
    tool calls into fenced code blocks.
  - `src/lib/export.ts`: `toMarkdown`, `fileName` (safe on Windows, macOS
    and Linux) and `download`.
  - `src/lib/export-labels.ts`: translated role names and the "Exported
    from … on …" line.
  - `src/lib/render.ts`: Markdown → HTML with `marked` for the PDF page.
    Kept separate so `marked` is not bundled into the content script.
  - `src/lib/print.ts` and `src/entrypoints/background.ts`: the content script
    sends the conversation to the service worker, which stores it in
    `storage.session` under a one-time key and opens `print.html#<key>`.
  - `src/entrypoints/print/`: the print page. It reads and deletes the
    conversation, renders it with a light document style, sets the tab title
    to the chat title (Chrome suggests it as the PDF file name) and opens the
    print dialog.
  - `src/ui/App.tsx`: `useExporter`,
    `ExportButtons`, `ExportStatus`, the footer row and the **⋯** menu on
    saved chats (`ChatMenu`; its Export item opens the `export` kind in `Editing`).
- **Data:** nothing new in `EntropiaData`. Chat content is never stored;
  the print job lives in `storage.session` (memory only) and is deleted as
  soon as the print page reads it.
- **Flow:** click → `adapter.fetchConversation` → `parseClaudeConversation`
  → Markdown: `toMarkdown` + `download`; PDF: `requestPrint` → service
  worker → `print.html` → `renderMarkdown` → `window.print()`.
- **Strings:** `exportLabel`, `exportChat`, `exportMarkdown`, `exportPdf`,
  `exporting`, `exportError`, `roleUser`, `roleAssistant`, `exportSource`,
  `printHint`, `printAgain`, `printMissing`.

## Rules and edge cases

- No new permissions: the request goes to claude.ai, which the extension
  could already reach, and opening a tab needs no `tabs` permission.
- Raw HTML in a chat is shown as text in the PDF, never interpreted. Only
  `http(s)` and `mailto` links are kept. Images are not downloaded: they
  appear as their Markdown link.
- Web searches, code execution, tool results and thinking blocks are left
  out. Uploaded attachments are not included.
- The user's turns are exported as typed. Claude's turns are its original
  Markdown, so code blocks come out exactly as generated.
- If claude.ai's response is not what Entropía expects, or the chat no
  longer exists, the panel shows an error and nothing else changes.
- Reloading the print tab shows a "nothing to show" message: the job is used
  once.

## Tests

`tests/export.test.ts`: branch walking, fallback to list order and to the
plain `text` field, code blocks kept verbatim, skipped tool calls, artifact
reconstruction, created files with nested fences, invalid responses,
`toMarkdown`, `fileName`, and that the PDF HTML escapes raw HTML, drops
unsafe links and does not load images.

By hand: export a long chat with code, a table and an artifact to both
formats; export a saved chat from the tree while another chat is open;
check the PDF file name and that the export follows a regenerated answer.

## Known limitations and next steps

- Depends on claude.ai's internal API, which can change without notice. If
  it breaks, only export fails.
- No attachments or images in the export, and no timestamps per message
  (the data is parsed but not shown).
- No bulk export of a whole folder yet.
- PDF goes through Chrome's print dialog instead of downloading a file
  directly, so the text stays selectable and no PDF library is needed.
