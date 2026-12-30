# Gemini support

- **Jira:** n/a
- **Version:** 0.10.0
- **Status:** In progress (checked on a local copy of Gemini's markup, not yet on the real site)

## What it does

Entropía now also works on [gemini.google.com](https://gemini.google.com), with
the same panel as on Claude and ChatGPT: folders and subfolders, putting the
open chat in a folder, drag and drop (also from Gemini's own chat list),
search by title, JSON backup, export to Markdown or PDF, and "Continue in a new chat"
from Gemini to any destination. The folders are the same on all three sites.

The long-chat light stays Claude-only: its thresholds come from Anthropic's
documentation and mean nothing for Gemini's context size.

## How to use it

Pick **Enable Gemini** in the ⋯ menu of the panel on Claude or
ChatGPT (or click the toolbar icon on a Gemini tab) and allow the site once.
Then click the **E** button in the bottom-right corner.
Everything works as on the other sites. On a saved Gemini chat that is not the open one, exporting
from the ⋯ menu opens it first, and saving its copy is disabled until it is open.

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
- **Permission (stays optional):** a fixed `gemini.google.com` host would make
  Chrome disable the extension for current users until they accept it, so it
  stays in `optional_host_permissions`. The panel's content script
  (`registration: 'runtime'` in WXT) is registered with
  `chrome.scripting.registerContentScripts` (`persistAcrossSessions`) by
  `src/lib/gemini-site.ts`, once the site is allowed: from the ⋯ menu on
  Claude/ChatGPT ("Enable Gemini") or the toolbar icon on a Gemini
  tab, both opening `gemini-enable.html`, where one click asks for the
  permission. People who already allowed Gemini to migrate a chat get the panel
  on the next browser start or update, with no new prompt. A WXT hook removes
  the Gemini host that WXT adds on its own to `host_permissions`.
  `activeTab` (no install warning) lets the toolbar click see a Gemini tab's URL.
- **Fragile by nature:** the selectors (`user-query`, `model-response`,
  `.markdown`, the side list rows) are Gemini's own markup, not an API. If
  Gemini changes them, export fails with a message or reads less; the panel,
  folders and drag keep working.
