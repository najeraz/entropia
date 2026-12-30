# Architecture and data model

## Overview

Entropía is a Chrome (Manifest V3) extension built with
[WXT](https://wxt.dev), TypeScript and [Preact](https://preactjs.com). It runs
entirely in the browser: no accounts, no servers, no telemetry. The
permissions are `storage`, `scripting`, `offscreen`, `unlimitedStorage` and host access to
`https://claude.ai/*` and `https://chatgpt.com/*`, plus optional access to
Gemini, Copilot and Grok for chat migration.

```
claude.ai or chatgpt.com page
 └─ content script (src/entrypoints/{claude,chatgpt}.content/) ── mountPanel(adapter)
     ├─ ChatTracker ── reads the URL ──► PlatformAdapter (lib/platforms/claude.ts | chatgpt.ts)
     ├─ Preact UI in a Shadow DOM (src/ui/App.tsx, style.css), shared by all platforms
     │    └─ calls pure functions in lib/tree.ts
     └─ lib/storage.ts ──► chrome.storage.local["entropia"]
background service worker (src/entrypoints/background.ts)
 ├─ creates the empty document on install
 └─ opens print.html when the panel exports a chat to PDF
print page (src/entrypoints/print/)
 └─ renders the exported chat and opens Chrome's print dialog
```

## Layers

| Layer | Files | Rule |
| --- | --- | --- |
| Model | `src/lib/model.ts` | Types only, plus `emptyData()` and `newId()`. |
| Logic | `src/lib/tree.ts` | Pure functions: take `EntropiaData`, return a new copy. No browser APIs, so they are unit tested with Vitest. |
| Storage | `src/lib/storage.ts` | One versioned document read and written through WXT `storage.defineItem`. |
| Platform | `src/lib/platforms/` | One `PlatformAdapter` per site: chat id from URL, chat URL from id, title from the DOM, full conversation for export. |
| Export | `src/lib/conversation.ts`, `src/lib/chatgpt-conversation.ts`, `src/lib/export.ts`, `src/lib/render.ts`, `src/lib/print.ts` | Platform-independent `Conversation`, Markdown output, HTML for the PDF page and the hand-off to it. Chat content is never stored in `EntropiaData`. |
| Tracking | `src/lib/chat-tracker.ts` | Knows which chat is open; notifies subscribers when it changes. |
| UI | `src/ui/` | Preact components mounted in a Shadow DOM so styles never leak either way. One panel for every platform; each content script in `src/entrypoints/<name>.content/` only picks its adapter. |
| Strings | `src/lib/i18n.ts`, `public/_locales/{es,en}/messages.json` | Native Chrome i18n; falls back to English. |

## Stored data

Everything lives in `chrome.storage.local` under the key `entropia`
(`local:entropia` in WXT notation). It is a single JSON document:

```ts
interface EntropiaData {
  schemaVersion: number;          // currently 1
  folders: Record<Id, Folder>;    // tree via parentId
  items: Record<Id, Item>;        // flat list, each points to its folder
}

interface Folder {
  id; name; parentId: Id | null;  // null = top level
  order: number;                  // position among siblings
  color?: string;
  createdAt; updatedAt;
}

type Item = ChatItem | LinkItem | NoteItem;   // discriminated by `kind`
// ChatItem: platform, externalId (the chat UUID), url, title, folderId, order
```

Folders are shared by all platforms: one tree, and each `ChatItem` records
its `platform`. A chat is identified by `(platform, externalId)`.

`LinkItem` and `NoteItem` exist in the model so adding them needs no
migration; the UI only shows chats today.

### Updating data

UI code never mutates the document. It calls
`update(d => someTreeFunction(d, ...))`, which loads, applies the pure
function and saves. `watchData` pushes every change back to the UI, so all
open claude.ai and chatgpt.com tabs stay in sync.

### Schema changes

Bump `SCHEMA_VERSION` in `model.ts` and add a migration under `migrations` in
`storage.ts`. Never change the meaning of an existing field without one.

## Adding a platform

1. Add its id to `PlatformId` in `model.ts`.
2. Implement `PlatformAdapter` in `src/lib/platforms/<name>.ts`, including
   `fetchConversation`, which returns a `Conversation` for export, and add it
   to `src/lib/platforms/index.ts`.
3. Create `src/entrypoints/<name>.content/index.tsx` that calls
   `mountPanel(ctx, adapter)` and imports `@/ui/style.css` (see
   `chatgpt.content/`).
4. Add the host to `host_permissions` in `wxt.config.ts`.
