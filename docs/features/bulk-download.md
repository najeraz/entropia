# Entropía Bulk Download (companion extension)

- **Jira:** none yet
- **Version:** 0.1.0 (companion, versioned on its own; in review on the Chrome Web Store)
- **Status:** Done (waiting for store approval)

## What it does

A second, separate extension that saves or updates, in one go, all the chats of one
Entropía folder (and its subfolders) inside Entropía, in the store that makes
saved chats searchable (see [chat-search.md](chat-search.md)). They end up
exactly like chats saved one by one, with the same icon. There is no zip and
no Markdown file; exporting a single chat is unchanged. It has a single
purpose: if the Web Store ever removed it, Entropía would be unaffected, and
without it Entropía still saves one chat at a time. Everything is used from
Entropía's panel, inside Claude or ChatGPT; the companion only reads the chats
and hands each one to Entropía.

It works on Claude and ChatGPT. Gemini chats can only be read from the open
page, so they are left out.

## How to use it

1. In Entropía's panel, open a folder's ⋯ menu and choose **Update
   chats**. It only appears while this companion is installed.
2. Right after the install the companion opens a page with the notice about the
   sites' terms, to be read and accepted before any download (the toolbar icon
   opens it again). Once accepted, the click in Entropía starts the save at
   once. If it was not accepted, the panel asks for it there instead. The page
   uses the same fixed dark look as Entropía's own pages. The notice has a
   version (`NOTICE_VERSION`): when what the tool does changes (it went from one
   folder to one or all folders), the page opens again after the update, once,
   and the click in Entropía does not start anything until it is accepted.
2b. **Update all chats** (panel's top ⋯ menu, only with the companion
   installed) does the same for every chat in every folder. Same notice, pace,
   detail and stop on error, and at most 50 chats per run: when there are more,
   it says so, and the ones not saved yet go first, so pressing it again
   continues with the rest.
3. While it runs, a small mark sits next to the panel's name with the count
   ("3/12"): Entropía's real logo going into an entropic state. The cyan and pink
   bars hit the E, disorder and colour spread through its pieces, and it
   returns to the exact logo (still, as the logo, with reduced motion).
   Clicking it opens the detail in the same window as the help ("?"): progress,
   that it is slow on purpose to go easy on the site, **Cancel**, and the chats
   not saved with the reason. The run goes on if it is closed, and nothing is
   covered. A run reads only the chats of the site the panel is on (open it from
   claude.ai or from chatgpt.com, signed in); chats of the other site are not
   read, and the notice says how many they are and where to update them
   ("5 chats are from Claude, so they were not read here"). The counter
   counts only this site's chats.
   Each site has its own run, so Claude and ChatGPT can update at the same time:
   each has its own progress, **Cancel** and final notice, its own 3 s pace and
   its own limit of 50, and neither touches the other. No run hangs: a chat that
   does not answer in 30 s is marked as failed with that reason (the run stops
   there, as with any error); if the tab closes the run ends with the error; if
   the companion's worker is restarted mid-run the run is reported as
   interrupted (its state is kept in `storage.session`); and if the companion
   stops answering the panel ends the run instead of spinning. The panel does
   not depend on an end message: it asks for the state every second, a request
   that is not answered in 6 s counts as no answer (the panel says so and offers
   **Try again**), a run whose count is complete but does not end is closed by
   the panel with its notice, and one with no progress for 75 s is stopped. The
   state a previous run left behind is never shown as this run's. The panel and
   the companion tell each other their protocol version and, in test
   deliveries, a build stamp; if they do not match (one was reloaded and the
   other not) the panel says so and asks to reload both. The versions are in
   the details window and on the companion's page.
4. When it ends, is cancelled or stops on an error, a small notice in its own
   row (it pushes the list down, it does not float over it) says how many
   chats were saved and how many were not, with a **Details** button that
   opens that same window (if it is already open when the run ends, it shows
   the result and no separate notice appears). What was saved before a stop or a
   cancel stays in Entropía. Saving a folder turns saving chats on if it was
   still undecided (the click is the person's own).


## How it works

- **Layout:** `companions/bulk-download/` has its own `wxt.config.ts` and
  `package.json`; build with `npm run bulk:build` and `npm run bulk:zip`
  (output in `.output/bulk-download/`). It imports shared code from `src/lib`
  (chat readers, Markdown export, planning, pacing), so a fix there reaches
  both extensions.
- **Messages** (`src/lib/companion-protocol.ts`, deliberately small and
  expected to change): the companion has two known extension ids: the one the Chrome
  Web Store assigned (`jhpbikgenbambpfmckabamnadojoiamo`, built with
  `npm run bulk:zip:store`, no `key`) and the one of test builds (the `key` in its
  manifest, `hfogjhdlffkbngachekhdilkjmjkobif`). Entropía talks to, and accepts
  chats from, only those two. It sends `entropia:hello` whenever its worker starts so the
  companion learns Entropía's id (an unpacked copy has a different one; the
  store id is the fallback). The panel asks Entropía's background whether the
  companion is there (`entropia:ping`) and relays its requests (`entropia:bulk`:
  `status`, `accept`, `start` with the list of chats to read, `cancel`).
  The companion obeys only Entropía and receives only chat identifiers and
  titles. Each chat it reads goes back as `bulk:save-chat`; Entropía accepts
  it only from the companion's id, checks and cleans it (`src/lib/bulk-save.ts`,
  a chat that came back partial or empty is refused) and stores it.
- **Flow:** `src/ui/BulkDownload.tsx` is the block in the panel;
  `lib/job.ts` of the companion runs the save in its worker: it reads each
  chat through the tab the panel is in, with the existing
  platform adapters (`page.content.ts`, injected on the spot into tabs opened
  before the install), paces the loop (`src/lib/bulk-run.ts`) and hands each
  chat to Entropía before reading the next. If Entropía does not keep a chat,
  the run stops.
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
- The action saves the chats not saved yet and brings the ones already saved up to date: a chat saved again replaces its earlier copy.
- Only one save runs at a time; the progress lives in the companion's
  worker, so it is lost if Chrome stops the worker.

## Tests

`tests/bulk-download.test.ts` (planning, pacing and stopping, the job with
both sites, errors, cancelling, a chat Entropía does not keep,
checks on what the companion sends) and
`e2e/bulk-download.spec.ts` (both extensions loaded on a local claude.ai: the
notice, a folder with a subfolder kept in the store, chats of the other site said apart, an error from the
site, and no menu item without the companion).

## Known limitations and next steps

- No file export of a folder (the zip of Markdown files was dropped).
- Anything bigger than the messages above (Entropía coordinating several
  companions, a shared protocol) is only an idea and is not built or decided.
