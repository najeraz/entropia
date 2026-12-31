# Grok support

- **Jira:** n/a
- **Version:** next release after 1.1.0
- **Status:** In review (selectors not yet checked on a signed-in Grok)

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
- **Chat id:** `/c/<uuid>`. **Title:** the chat's row in the side list, else
  the tab title without "Grok".
- **Export reads the page** (no API a content script can rely on). Turns are
  the elements with id `response-*`; right-aligned ones (`items-end`) are the
  person's, replies are read from `.response-content-markdown`.
- **Permission stays optional** (`optional_host_permissions`) for the same
  reason as Gemini: a fixed host would disable the extension for current
  users. A WXT hook removes the host WXT adds on its own.

## Rules and edge cases

- The markup above is a best guess: the build environment could not open
  grok.com and nobody has checked it on a signed-in session. If Grok differs,
  export fails with a message or reads less; the panel, folders and drag keep
  working. Verify on a real Grok chat before releasing.
- Unlike Gemini, the chat is not scrolled to the top first, so a very long chat
  may export only the turns Grok has rendered.
- The store listing, privacy policy and permission justification still need to
  mention Grok before release.

## Tests

`tests/grok.test.ts` (adapter, URLs, drag link, backup), `e2e/grok.spec.ts`
(local copy of the page: folders, title, drag, export, enable page).
