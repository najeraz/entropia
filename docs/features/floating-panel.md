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
3. Clicking Entropía's icon in the Chrome toolbar opens a small menu (the same
   on every page, see "Toolbar icon" below). On Claude, ChatGPT and Gemini,
   the row of that site opens the panel.
4. Click **E** again, or the **×** in the panel header, to close it.
5. The **⇤** button in the header expands the panel to fill the right side of the page, top to bottom (more room for search results); **⇥** makes it small again. The page does not stay underneath: it is narrowed from the right (`margin-right` on `<html>`, `src/lib/page-push.ts`) so the site and the panel sit side by side, and it gets its width back when the panel is made small or closed. On a window narrower than panel + 640 px the page is not narrowed, so the chat stays usable, and the panel stays on top. Sites that size their layout to the window (`100vw`, as Gemini does) ignore that margin, so the page also makes `<html>` `position: relative` (elements placed from the right edge follow the narrowed page), hides its sideways scroll, and caps the big blocks near the top of the page that still reach under the panel (`squeezeWide`, looked at again after 0.4 s and 1.5 s). Elements the site fixes to the window edge (`position: fixed`) are not moved and may sit under the panel. It is drawn inside the page, so dragging chats from the site's list into folders still works. How it was left is remembered (`local:panelExpanded`). While expanded it covers the **E** button; close it with **×**. While expanded, its left edge can be dragged to change the width (320 px up to what leaves the page 640 px; double click resets it to 460 px); the page follows live and the width is remembered (`local:panelWidth`).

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
  - `src/lib/toolbar.ts`: toolbar menu messages (`entropia:open-panel`, `entropia:go-site`)
    and `isSupportedUrl`. The service worker sends it to the active tab; if
    the content script is absent (tab opened before an update) the tab is
    reloaded.
  - `src/entrypoints/background.ts`: handles `entropia:go-site`; on first install, writes the empty data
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

## Remembering the panel state (KAN-8, 0.6.22)

Whether the panel is open is saved in `chrome.storage.local` (`panelOpen`,
see `src/lib/panel-state.ts`) and restored when a page loads, on both sites.
A toggle by the user always wins over the restored value.


## Toolbar icon

The toolbar icon opens the same small menu on every page. A search box on top
(always there; with nothing saved yet it says to save a chat in a folder first) finds saved chats by title and, below, inside their
saved copies ("Inside chats", with the matching words marked; arrows and Enter
pick a result, which opens in a new tab). Under it, "Go to" lists
Claude, ChatGPT and Gemini, always in that order; Gemini says "Enable" until the
site is allowed. The row of the site you are on is different: with the panel
closed it is raised and says "Open panel"; with the panel open it is muted, says
"You are here" and does nothing. The menu learns which from the page
(`entropia:panel-status`; no answer within 300 ms counts as closed). Going to a site from the menu
opens it in a new tab and opens its panel once the page has loaded
(`entropia:go-site` to the service worker, then `entropia:open-panel` to the
tab). "Help" is always the last entry and opens the help page on the website in a new tab, in the browser's language (`helpPageUrl`, the same address the panel's help window links to). The **E** button on the page still toggles the panel directly.
Key files: `src/entrypoints/popup/`, `src/lib/toolbar.ts`, `src/lib/menu-icons.ts` (icons shared with the panel's ⋯ menu).
