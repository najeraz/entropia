# Gemini support

- **Jira:** n/a
- **Version:** 0.10.0
- **Status:** In progress (checked on a local copy of Gemini's markup, not yet on the real site)

## What it does

Entropía now also works on [gemini.google.com](https://gemini.google.com), with
the same panel as on Claude and ChatGPT: folders and subfolders, putting the
open chat in a folder, drag and drop (also from Gemini's own chat list),
search by title, JSON backup, export to Markdown or PDF, and "Migrate chat"
from Gemini to any destination. The folders are the same on all three sites.

The long-chat light stays Claude-only: its thresholds come from Anthropic's
documentation and mean nothing for Gemini's context size.

## How to use it

Open gemini.google.com and click the **E** button in the bottom-right corner.
Everything works as on the other sites. On a saved Gemini chat, the ⤓ export
button is enabled only while that chat is the open one.

## How it works

- **Key files:** `src/lib/platforms/gemini.ts` (adapter),
  `src/lib/gemini-conversation.ts` (page to Markdown),
  `src/entrypoints/gemini.content/index.tsx` (content script),
  `e2e/gemini.spec.ts` (local copy of the page).
- **Chat id:** `/app/<id>`, `/u/<n>/app/<id>` (several Google accounts) and
  `/gem/<gem>/<id>`.
- **Title:** the tab is usually just "Google Gemini", so the title is taken
  from the open chat's row in Gemini's side list when the tab has none.
- **Export reads the page.** Gemini has no JSON API a content script can use
  (its app talks to Google through opaque batch calls), so the chat is read
  from the page. Gemini loads older turns only when scrolled up, so on export
  Entropía scrolls the chat to the top until nothing new loads and puts the
  view back. It makes no requests of its own. Replies are converted from their
  rendered HTML to Markdown (headings, lists, links, code blocks with
  language, tables, math). Gemini shows one branch, so there are no branch notes.
- **Permission change:** `https://gemini.google.com/*` moves from
  `optional_host_permissions` to `host_permissions`. Chrome disables the
  extension for current users until they accept it on update. Migration *into*
  Gemini keeps its tested path (migrate page and injected fill), which now
  simply finds the permission already granted.
- **Fragile by nature:** the selectors (`user-query`, `model-response`,
  `.markdown`, the side list rows) are Gemini's own markup, not an API. If
  Gemini changes them, export fails with a message or reads less; the panel,
  folders and drag keep working.
