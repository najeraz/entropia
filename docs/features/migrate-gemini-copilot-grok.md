# Migrate a chat to Gemini, Copilot or Grok

- **Jira:** KAN-39 (chat migration milestone)
- **Version:** next release after 0.7.4
- **Status:** In progress

## What it does

Adds Gemini, Copilot and Grok as destinations of "Continue in a new chat" (see the base
feature). They are destinations only: Entropía opens a new chat there with the
text already in the message box. The person reviews it and presses Send;
Entropía never sends it. Folders and export also run on Gemini (see gemini.md), not on Copilot or
Grok. The long-chat light only runs on Claude.

## How to use it

1. In the panel, open the arrow next to "Continue in a new chat" and pick Gemini,
   Copilot or Grok.
2. Click the main button. The first time, an Entropía page asks for permission
   to use that one site; click "Allow and open".
3. A new chat opens with the text in the box. Later uses skip the permission
   step.

## How it works

- **Key files:** `src/lib/migrate/destinations/{gemini,copilot,grok}.ts`
  (URL, origins, message-box selectors, fit estimate); `src/lib/migrate/fill.ts`
  (self-contained function injected into the page); `src/lib/migrate/open.ts`
  (job storage, permission and injection flow); `src/entrypoints/migrate/`
  (the page that asks for the permission and offers "Copy text" as fallback);
  `handoff.ts` routes destinations that have `origins` to it.
- **Permissions:** the sites are `optional_host_permissions`, not fixed ones, so
  Chrome does not disable the extension for current users on update. `scripting`
  is added (it has no install warning). Only an extension page can call
  `permissions.request`, and only from a click, hence `migrate.html`.
- **Flow:** panel -> background (`entropia:migrate-open`) -> `migrate.html#id`
  -> permission check -> new tab -> `scripting.executeScript(fillPrompt)`. The
  text sits in `storage.session` (memory) until the job ends.
- **Strings:** `migrateTitle`, `migrateOpening`, `migrateMissing`,
  `migrateNeedsPermission`, `migrateDenied`, `migrateAllow`, `migrateNotFilled`.

## Rules and edge cases

- Gemini (Quill) and Grok (ProseMirror) take a paste event; Copilot's box is a
  textarea. Verified on the real Gemini and Grok pages signed out; not on a
  signed-in session.
- Copilot could not be inspected (it asks for a Microsoft sign-in): its
  selectors are a best guess and its fit estimate (~1,000 tokens, from a
  reported 4,000-character limit) is deliberately low. If the box is not found
  the page offers to copy the text.
- Grok may show extra blank lines between paragraphs in the box.
- Signed-in sites keep starting after the box shows up and can wipe or replace it (0.8.0 left Gemini's box empty in a real signed-in Chrome). `fillPrompt` now watches the box for 3 s after filling and fills again if the text vanished or the box was replaced; it runs in the page's own world (`world: 'MAIN'`). The cause was not reproduced on the real signed-in site, only the symptom in an e2e copy.
- A run that returns no result means the page navigated while the script ran (seen on the real signed-in Gemini in 0.8.3: "no result from the page"). It used to count as "box not filled"; now it is retried (up to 10 injections, 1 s apart), and every failure goes in the report shown on the destination page.
- Copilot (real page, 0.8.4 report): the box at first is a placeholder span that the app swaps for a Fluent editor (`.fai-EditorInput__input`). A fill that looked empty on the placeholder had landed in the new box, so the retry doubled the text (564 chars for a 282-char text). `fillPrompt` now empties a non-empty box before pasting and, if the box ends up more than ~1.5x the text, clears it and fills again. Gemini signed in was verified in 0.8.4; Grok is still unverified signed in.
- Privacy policy and store data-usage text were updated for the optional
  permissions; the store listing needs the new permission justification.

## Tests

`tests/migrate-open.test.ts` (permission and retry flow with fakes) and
`e2e/migrate.spec.ts` (fill function on local copies of each kind of box; the
migrate page without permission). By hand: Copilot signed in, and the real
permission prompt.
