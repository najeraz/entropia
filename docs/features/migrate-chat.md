# Migrate chat

- **Jira:** KAN-39 (milestone); the summary option is KAN-35
- **Version:** 0.8.8
- **Status:** Done (Claude and ChatGPT; the other destinations are in [migrate-gemini-copilot-grok.md](migrate-gemini-copilot-grok.md))

## What it does

Carries a chat into a new one, in the same AI or another one, in one go. It does
not sync anything: the old chat stays as it is and the new one starts from the
text. Use it when a chat has become very long or the free usage ran out.

The button is labelled "Continue in a new chat" (Spanish: "Seguir en un chat nuevo").
"Migrate chat" is the feature name used in code and docs.

A split button in the panel footer does it. The main part uses the default (the
site you are on, the full text of the branch you are on). The arrow opens a menu
to change the destination and what is carried:

- **Destination:** Claude, ChatGPT; Gemini, Copilot and Grok are covered in [migrate-gemini-copilot-grok.md](migrate-gemini-copilot-grok.md).
- **Full text:** the whole current branch, with a short introduction that tells
  the new chat to read it and continue. Disabled when it would not fit the
  destination (it shows the size).
- **Last messages:** the most recent messages up to about 80K tokens; the text
  says how many from the start were left out. It is selected by itself when the
  full text does not fit.
- **Summary (KAN-35):** the AI of the open chat writes it. See "Summary" below.
  Turned off, with "no message box" as the hint, when the open chat has no
  message box Entropía can write in.

A new tab opens with the text already in the message box. You review it and
press Send; Entropía never sends it. The confirmation in the panel closes by
itself after 10 seconds at most (or on a click). Moving to another chat in that tab
(which is what sending the message does) removes any notice, the failure one
included; otherwise the failure notice with the copy button stays. If the box
cannot be filled, the panel
offers a button that copies the text.

The long-chat light only changes the emphasis: when it is yellow or red the
button turns orange and reads "Continue in a new chat". The button works the
same with the light gray or on a site that has no light (ChatGPT shows none). It does not
detect exhausted credits.

## Summary

Entropía cannot summarise, so the same AI of the open chat does. Free and local.

1. Pick "Summary" in the menu and click the button. Entropía writes a request
   in the chat's message box (a page at most: topic, decisions, what is open,
   key facts). It does not send it.
2. You press Send. When the AI finishes, you click "Take the summary".
3. Entropía reads the chat once, takes the last answer, and opens the new
   chat with a short introduction and the summary, as usual.

Rules and limits:

- The request carries no visible tag: it is recognised by its opening sentence (`SUMMARY_REQUEST_OPENINGS`, one per language, tolerant of edits around it). The answer is accepted only
  when the chat ends with that request and an answer after it; otherwise it
  says there is no summary yet.
- One read per click, like the other options: no polling, because the sites'
  terms forbid automatic extraction. The click also can't tell whether the AI
  is still writing: wait until it finishes.
- "The session allows it" means the box exists and is not disabled. None of the
  sites gives a dependable signal for "no messages left" (the box can stay
  enabled and fail on send), so that case is not detected: the person sees the
  site's own error and can carry the full text or the last messages.
- The request is written once and the box is not watched afterwards (Gemini, Copilot and Grok use the shared filler, which refills a box that looks wiped: sending the message empties it, so it must not). The new-chat fill also stops watching when the person presses a key or clicks. Seen on a real site 2026-12-31: the request came back after sending.
- Message boxes of Gemini, Copilot and Grok were not checked on the real sites
  for this (same selectors as for destinations).
- Code: `src/lib/migrate/summary.ts`, `Migrate.tsx`.

## How to use it

1. Open a chat and the Entropía panel.
2. Click the button at the bottom (or the arrow to pick another destination or
   the last messages).
3. In the new tab, check the text and press Send.

## How it works

- **Key files:** `src/ui/Migrate.tsx` (button and menu),
  `src/lib/migrate/migrate.ts` (builds the text, pure),
  `src/lib/migrate/destinations/` (one file per destination, see below),
  `src/lib/migrate/handoff.ts` (panel to background to new tab),
  `src/ui/MigrationArrival.tsx` (the new tab), `src/lib/migrate/composer.ts`
  (paste into the message box).
- **Text:** `## You` / `## <AI>` headings per turn, current branch only
  (`Message.current === false` marks messages of abandoned branches). Size is
  characters / 3.5 like the light. Destination limits (`fitTokens`: Claude 150K,
  ChatGPT 100K) are our own safe choice, not official numbers.
- **Hand-off:** the panel asks the background to open the new chat. For Claude
  and ChatGPT the background keeps the text in `local:pendingMigration` for at
  most 5 minutes and opens the new chat with `#entropia-<code>` in the URL; the
  panel on that page checks the code, fills the box, deletes the text and
  removes the code from the URL. Destinations with `origins` (optional
  permissions) get their `fill` injected by the background instead.
- **Adding a destination:** a file in `destinations/` with `id`, `name`,
  `newChatUrl`, `fitTokens`, `ready` and a self-contained `fill(text)` that
  puts the text in the empty message box without sending it, then list it in
  `destinations/index.ts`.
- **Tests:** `tests/migrate.test.ts`, `e2e/migrate.spec.ts` (local copy of
  claude.ai; a tab opened by the background is first loaded from a closed
  port and then through the local copy, because Playwright cannot route it
  in time).
- **Limits:** the message boxes of the real sites are not an official API; if
  one changes, filling falls back to the copy button.
