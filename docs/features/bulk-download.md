# Entropía Bulk Download (companion extension)

- **Jira:** none yet
- **Version:** 0.1.0 (companion, versioned on its own; not published)
- **Status:** In progress

## What it does

A second, separate extension that downloads, in one go, all the chats of one
Entropía folder (and its subfolders) as Markdown files in a `.zip`. It has a
single purpose: if the Web Store ever removed it, Entropía would be
unaffected. Everything is used from Entropía's panel, inside Claude or
ChatGPT; the companion only does the reading and builds the zip.

It works on Claude and ChatGPT. Gemini chats can only be read from the open
page, so they are left out.

## How to use it

1. In Entropía's panel, open a folder's ⋯ menu and choose **Download
   folder**. It only appears while this companion is installed.
2. The first time, a notice about the sites' terms must be read and accepted.
   Afterwards the click alone starts the download.
3. The panel shows the progress and a **Cancel** button. Keep claude.ai and/or
   chatgpt.com open in signed-in tabs: chats of a site that is not open are
   left out, and the panel says which site.
4. When it ends, is cancelled or stops on an error, the panel says how many
   chats were read and how many were not, and **Save the .zip** gives what was
   read until then.

The toolbar icon of the companion only opens a page that explains this.

## How it works

- **Layout:** `companions/bulk-download/` has its own `wxt.config.ts` and
  `package.json`; build with `npm run bulk:build` and `npm run bulk:zip`
  (output in `.output/bulk-download/`). It imports shared code from `src/lib`
  (chat readers, Markdown export, planning, pacing), so a fix there reaches
  both extensions.
- **Messages** (`src/lib/companion-protocol.ts`, deliberately small and
  expected to change): the companion has a fixed extension id (the `key` in its
  manifest). Entropía sends `entropia:hello` whenever its worker starts so the
  companion learns Entropía's id (an unpacked copy has a different one; the
  store id is the fallback). The panel asks Entropía's background whether the
  companion is there (`entropia:ping`) and relays its requests (`entropia:bulk`:
  `status`, `accept`, `start` with the list of chats to read, `cancel`, `zip`).
  The companion obeys only Entropía. It never receives chat contents from
  Entropía, only chat identifiers, folder paths and titles.
- **Flow:** `src/ui/BulkDownload.tsx` is the block in the panel;
  `lib/job.ts` of the companion runs the download in its worker: it checks
  which sites have a tab, reads each chat through that tab with the existing
  platform adapters (`page.content.ts`, injected on the spot into tabs opened
  before the install), paces the loop (`src/lib/bulk-run.ts`) and builds the
  zip (`lib/zip.ts`).
- **Permissions:** `storage` (remembers the accepted notice), `scripting` (puts
  the reader into a tab that was open before the install) and host access to
  claude.ai and chatgpt.com. No server, no telemetry. Entropía gets no new
  permission.
- **Strings:** the panel's are in Entropía's `_locales` (English and Spanish;
  the other languages fall back to English for now).

## Rules and edge cases

- The terms of Claude and ChatGPT restrict automated access. The notice must
  be accepted before first use, and the tool is deliberately conservative:
  one folder at a time, started by a click, a fixed pause of 3 s between
  chats, at most 50 chats per run, a cancel button, and it stops at the first
  error (a rate limit included). There is no randomised timing or anything
  meant to avoid detection, and there must not be.
- Duplicate or invalid titles get a unique, valid file name.
- Only one download runs at a time; the progress lives in the companion's
  worker, so it is lost if Chrome stops the worker.

## Tests

`tests/bulk-download.test.ts` (planning, pacing and stopping, the job with
both sites, missing tabs, errors and cancelling, zip format) and
`e2e/bulk-download.spec.ts` (both extensions loaded on a local claude.ai: the
notice, a folder with a subfolder, a site that is not open, an error from the
site, and no menu item without the companion).

## Known limitations and next steps

- Markdown only; PDF and other formats are not planned.
- Anything bigger than the messages above (Entropía coordinating several
  companions, a shared protocol) is only an idea and is not built or decided.
