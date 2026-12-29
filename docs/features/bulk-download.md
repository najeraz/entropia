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

1. Click the toolbar icon. The first time, read the notice about the sites'
   terms and accept it.
2. Choose the backup file exported from Entropía (panel footer, **Export
   folders (JSON)**). It is read locally.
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
- **Flow:** the download page (`bulk.html`) parses the backup, plans the
  folder (`lib/plan.ts`) and asks, one chat at a time, the content script
  (`page.content.ts`) of an open claude.ai / chatgpt.com tab to read it with
  the existing platform adapters; `lib/run.ts` paces the loop and
  `lib/zip.ts` builds the archive.
- **Permissions:** `storage` (remembers the accepted notice) and host access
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

`tests/bulk-download.test.ts` (planning, pacing and stopping, zip format).
By hand: load `.output/bulk-download/chrome-mv3` unpacked, with a real
backup and a signed-in tab.

## Known limitations and next steps

- Markdown only; PDF and other formats are not planned.
- The folder list comes from a backup file because the companion cannot read
  Entropía's storage. Talking to Entropía directly would need a protocol
  between extensions. That is only an idea: Entropía would offer its folders
  and the companion would report progress back, with every message validated
  and no new permission for Entropía. It is not built and not decided.
