# Copilot support

- **Jira:** n/a
- **Version:** next release after 1.1.0
- **Status:** In review. Not verified on a signed-in Copilot session.

## What it does

Entropía also works on [copilot.microsoft.com](https://copilot.microsoft.com)
(and copilot.com, where it redirects), with the same panel as on Gemini: folders,
putting the open chat in a folder, drag and drop, search by title, JSON backup,
export and "Continue in a new chat". Like Gemini, the long-chat light stays
Claude-only.

## How to use it

Pick **Enable Copilot** in the ⋯ menu of the panel on another site, or click the
toolbar icon on a Copilot tab. One click allows the site; then click the **E**
button in the bottom-right corner.

## How it works

- **Key files:** `src/lib/platforms/copilot.ts` (adapter),
  `src/lib/copilot-conversation.ts` (page to Markdown, reuses Gemini's HTML
  converter), `src/lib/copilot-site.ts` (optional permission and runtime
  registration), `src/entrypoints/copilot.content` (panel),
  `src/entrypoints/copilot-enable` (permission page), `tests/copilot.test.ts`.
- **Permission stays optional** for the same reason as Gemini (a fixed host
  would disable the extension for current users); `wxt.config.ts` removes the
  hosts WXT adds on its own.
- **Reading chats:** no API, so the open chat is read from the page and the
  chat is scrolled to the top first. A saved chat can only be exported while it
  is open.

## Rules and edge cases

- **Chat address (verified on a real address):** `copilot.com/chat/conversation/<uuid>`; `copilot.microsoft.com` redirects there.
- **Unverified guesses** (the page needs a Microsoft sign-in and could not be
  inspected from the cloud): message elements
  `[data-content="user-message"]` and `[data-content="ai-message"]`, chat title
  from the tab title (first question when the tab has none). If Copilot's markup
  differs, the panel and folders may not see the open chat or export reads
  nothing. The first test in a real signed-in Chrome decides.
- Only English and Spanish strings were added; other languages fall back to English.
