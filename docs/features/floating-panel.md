# Floating panel and open-chat detection

- **Jira:** KAN-5
- **Version:** 0.1.0
- **Status:** Done

## What it does

Adds a round **E** button to the bottom-right corner of every claude.ai page.
Clicking it opens Entropía's own floating panel above the button. The panel
lives in its own layer: Claude's interface is not modified, moved or restyled.

The panel always knows which chat is open, even though claude.ai switches
chats without reloading the page. Its footer shows the current chat's title,
or "No chat open" on pages that are not a chat (home, settings, projects).

## How to use it

1. Open [claude.ai](https://claude.ai).
2. Click **E** in the bottom-right corner to open the panel.
3. Click **E** again, or the **×** in the panel header, to close it.

## How it works

- **Key files**
  - `src/entrypoints/claude.content/index.tsx` (and `chatgpt.content/`):
    content script; calls `mountPanel` from `src/ui/mount.tsx`, which creates
    the chat tracker and mounts the UI with `createShadowRootUi` (anchored at
    the end of `<body>`, `position: 'inline'`).
  - `src/ui/App.tsx`: the `App` component (button,
    panel, header, body, footer).
  - `src/ui/style.css`: styles, injected into the
    Shadow DOM only (`cssInjectionMode: 'ui'`). Both the button and the panel
    use `position: fixed` and the maximum `z-index`.
  - `src/lib/chat-tracker.ts`: `createChatTracker(adapter)` exposes
    `current()`, `check(href?)` and `subscribe(cb)`.
  - `src/lib/platforms/claude.ts`: the claude.ai adapter. A chat URL is
    `https://claude.ai/chat/<uuid>`; anything else means no chat is open.
  - `src/entrypoints/background.ts`: on first install, writes the empty data
    document so it exists from the start.
- **Data:** none written by this feature (besides the initial empty document).
- **Flow:** WXT fires `wxt:locationchange` when the SPA changes URL. The
  event arrives *before* `location.href` updates, so the handler passes
  `newUrl` to `tracker.check()`. A one-second `setInterval` also calls
  `check()` as a safety net. The tracker only notifies subscribers when the
  chat id really changes; `App` subscribes through the `useChatId` hook.
- **Title:** `adapter.currentTitle(document)` reads `<title>` and strips the
  trailing " - Claude". claude.ai sets the title some time after the URL
  changes, so the footer re-reads it every second.
- **Strings:** `extName`, `togglePanel`, `closePanel`, `currentChat`,
  `noChatOpen`.

## Rules and edge cases

- `wxt:locationchange` only fires when listened to through
  `ctx.addEventListener`, not `window.addEventListener`.
- Keys typed inside the panel's inputs call `stopPropagation()` so claude.ai's
  shortcuts do not react to them.
- Open/closed state is not saved: the panel starts closed on every page load.

## Tests

- `tests/chat-tracker.test.ts`: SPA navigation, unsubscribe, explicit `href`.
- `tests/tree.test.ts` › "claude adapter": chat id from URL.
- By hand: load the extension, open claude.ai, switch chats from the sidebar
  and check the footer follows.

## Known limitations and next steps

- Fixed position; the button cannot be moved yet.
- Layout is provisional; the final design is done separately.
- Only claude.ai; ChatGPT needs its own adapter and content script.
