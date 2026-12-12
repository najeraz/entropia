# ChatGPT support

- **Jira:** KAN-19
- **Version:** 0.6.0
- **Status:** In progress

## What it does

Entropía now also works on [chatgpt.com](https://chatgpt.com), with the same
panel and the same features as on claude.ai: folders and subfolders, putting
the open chat in a folder, drag and drop, search by title and export to
Markdown or PDF.

There is **one folder tree for both platforms**. A folder such as "Trip to
Oaxaca" can hold chats from Claude and from ChatGPT, and the same folders
show up on both sites. People organize by topic or project, not by tool, so
splitting the tree per site would mean keeping two copies of the same
structure in sync by hand. Each saved chat still records its platform, so a
per-platform filter can be added later without a migration.

## How to use it

1. Open chatgpt.com and click the **E** button in the bottom-right corner.
2. Everything works as on claude.ai: create folders, use the **Folder** menu
   at the bottom to file the open chat, drag chats between folders, search.
3. Chats saved from the other site show its name next to the title (for
   example a small **Claude** label when you are on chatgpt.com). Clicking one
   opens it in a new tab on its own site.
4. To export a chat, use the **Export** buttons at the bottom or the ⤓ button
   on a saved chat of the current site. The ⤓ button is disabled for chats of
   the other site: open the chat there to export it.

## How it works

- **Key files:**
  - `src/lib/platforms/chatgpt.ts`: the ChatGPT `PlatformAdapter`. Chat id
    from `/c/<id>`, `/g/<gpt>/c/<id>` and project URLs
    (`/g/g-p-<project>/c/<id>`); title from `<title>`; conversation download.
  - `src/lib/chatgpt-conversation.ts`: turns ChatGPT's JSON into the shared
    `Conversation` used by the export.
  - `src/lib/platforms/index.ts`: all adapters by id, used to show where a
    saved chat comes from.
  - `src/ui/App.tsx`, `src/ui/style.css`, `src/ui/mount.tsx`: the panel, moved
    out of `claude.content/` so both content scripts share it.
  - `src/entrypoints/chatgpt.content/index.tsx` and
    `src/entrypoints/claude.content/index.tsx`: a few lines each, they only
    pick their adapter and call `mountPanel`.
- **Data:** no new fields and no migration. `ChatItem.platform` was already
  in the model (`'claude' | 'chatgpt'`) and every lookup already uses
  `(platform, externalId)`. `Conversation` gains `assistantName` ("Claude" or
  "ChatGPT") for the turn headings of exported files.
- **Flow (export):** the content script asks `chatgpt.com/api/auth/session`
  for the session's access token (the same call ChatGPT's own page makes),
  then reads `chatgpt.com/backend-api/conversation/<id>` with it. The token is
  used for that one request and never stored. On Team and Enterprise
  workspaces the active workspace id (cookie `_account`) is sent as the
  `ChatGPT-Account-Id` header. The rest (Markdown download, print page for
  PDF) is shared with claude.ai.
- **Strings:** `otherPlatformChat` and `exportOnOtherPlatform` are new;
  `exportError` now takes the site name as a second placeholder;
  `roleAssistant` was removed because the model name comes from the platform.

## Rules and edge cases

- Folders and search are shared across platforms; the open-chat footer only
  deals with the chat of the current site.
- A chat can only be exported from its own site: a page on claude.ai cannot
  read chatgpt.com with the user's session, and the other way round.
- What the ChatGPT export keeps: the visible branch (from `current_node` up),
  user and assistant text, code blocks, and the final version of each Canvas
  (shown once, where it was last edited). What it drops: system and tool
  messages, hidden messages, reasoning ("thoughts"), custom instructions,
  images and other attachments. Web-search citation markers are replaced by
  their readable link or removed. An answer split over several messages
  (for example around a tool call) becomes a single turn.
- Temporary chats have no id in the URL, so they cannot be saved.
- Adding `https://chatgpt.com/*` to `host_permissions` means Chrome asks to
  accept the new permission when an installed copy updates to 0.6.0.

## Tests

- `tests/chatgpt.test.ts`: URL parsing (normal, GPT and project chats,
  temporary chats), titles, chat tracking, and the conversation parser
  (branch selection, hidden and tool messages, citations, images, Canvas).
- `tests/tree.test.ts`: search across all platforms.
- By hand: on chatgpt.com create a folder, file the open chat, check that the
  folder and chat show up on claude.ai with a **ChatGPT** label, and export a
  ChatGPT chat to Markdown and PDF.

## Known limitations and next steps

- The export uses ChatGPT's internal API, which can change without notice; if
  it does, export shows an error and the rest of the panel keeps working.
  Checked in the cloud against a mocked chatgpt.com only; still to be tried
  against the real site.
- `/c/<id>` is used to reopen chats, including GPT and project chats.
- No per-platform filter in the panel yet.
