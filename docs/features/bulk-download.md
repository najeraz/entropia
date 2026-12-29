# Entropía Bulk Download (companion extension)

- **Jira:** none yet
- **Version:** 0.1.0 (companion, versioned on its own; not published)
- **Status:** In progress

## What it does

A second, separate extension that downloads, in one go, all the chats of one
Entropía folder as Markdown files in a `.zip` (subfolders become directories).
It has a single purpose: if the Web Store ever removed it, Entropía would be
unaffected. Entropía itself is not changed: no new permission and no new
behaviour.

It works on Claude and ChatGPT. Gemini chats can only be read from the open
page, so they are left out.

## How to use it

1. In Entropía's panel, open a folder's ⋯ menu and choose **Download
   folder**. It only appears while this companion is installed. (The toolbar
   icon opens the same page without a folder chosen.) The first time, read the
   notice about the sites' terms and accept it; from then on the click in
   Entropía starts the download by itself.
2. Without Entropía's menu: the folders come from Entropía by themselves. If it cannot be reached,
   reload Entropía in `chrome://extensions` and press **Retry**.
3. Choose a folder and press **Start download**. Keep claude.ai or
   chatgpt.com open in a signed-in tab, reloaded after installing.
4. When it ends (or is cancelled, or stops on an error), press **Save the
   .zip**. What was read until then is kept.

## How it works

- **Layout:** `companions/bulk-download/` has its own `wxt.config.ts` and
  `package.json`; build with `npm run bulk:build` and `npm run bulk:zip`
  (output in `.output/bulk-download/`). It imports the shared code from
  `src/lib` (backup parsing, chat readers, Markdown export), so a fix there
  reaches both extensions.
- **Folders from Entropía:** the companion has a fixed extension id (the
  `key` in its manifest). Entropía answers `entropia:get-folders` only from
  that id (`src/lib/companions.ts`) and only with folders and chat
  identifiers: no notes, links, saved copies or chat contents. At install,
  update and browser start Entropía sends `entropia:hello` so the companion
  learns Entropía's id (an unpacked copy has a different one); the store id
  is the fallback. `entropia:ping` lets Entropía know the companion is there
  (it then shows **Download folder**) and `entropia:download-folder` opens the
  page with that folder chosen; the companion obeys it only from Entropía.
- **Flow:** the download page (`bulk.html`) gets the folders, plans the
  folder (`lib/plan.ts`) and asks, one chat at a time, the content script
  (`page.content.ts`) of an open claude.ai / chatgpt.com tab to read it with
  the existing platform adapters; `lib/run.ts` paces the loop and
  `lib/zip.ts` builds the archive.
- **Permissions:** `storage` (remembers the accepted notice), `scripting` (puts the reader into a
  claude.ai / chatgpt.com tab that was open before the install) and host access
  to claude.ai and chatgpt.com. No server, no telemetry.

## Rules and edge cases

- The terms of Claude and ChatGPT restrict automated access. The notice must
  be accepted before first use, and the tool is deliberately conservative:
  one folder at a time, started by a click, a fixed pause of 3 s between
  chats, at most 50 chats per run, a cancel button, and it stops at the first
  error (a rate limit included). There is no randomised timing or anything
  meant to avoid detection, and there must not be.
- Duplicate or invalid titles get a unique, valid file name.

## Tests

`tests/bulk-download.test.ts` (planning, pacing and stopping, zip format,
what Entropía answers) and `e2e/bulk-download.spec.ts` (both extensions loaded,
two chats read through a local copy of claude.ai, zip checked). By hand: load
both builds unpacked and try it on a signed-in tab.

## Known limitations and next steps

- Markdown only; PDF and other formats are not planned.
- The messages above are the minimum needed and are expected to change.
  Anything bigger (Entropía coordinating several companions, progress
  reports back) is only an idea and is not built or decided.
