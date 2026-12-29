# Help window and feature switches

- **Jira:** none yet
- **Version:** 0.9.0
- **Status:** Done

## What it does

A **?** button in the panel header opens a help window inside the panel. It
gives a three-line guide and one switch per optional feature, so people can
turn off what they do not use and keep the panel short. Everything is on by
default. Switching a feature off only hides it: folders, chats and backups are
never touched.

## How to use it

1. Open the panel and click **?** in the header.
2. Read the short guide, then switch features on or off.
3. Click **Back to folders** (or **?** again) to return to the panel.

## How it works

- **Key files:** `src/lib/features.ts` (feature ids, defaults, storage item
  `local:features`), `src/ui/Help.tsx` (window and `useFeatures` hook),
  `src/ui/App.tsx` (hides each feature when it is off).
- **Data:** a separate storage item, not part of `EntropiaData`, so it is not
  included in folder backups.
- **Switchable features:** search, export, long-chat light, chat migration,
  folder backup.
- **Strings:** `helpButton`, `helpTitle`, `helpBack`, `helpHow*`,
  `helpFeaturesTitle`, `helpFeaturesHint`, `feature*`, `helpMore`.

## Rules and edge cases

- Anything missing or invalid in storage counts as on.
- The footer is hidden while the help window is open, to leave room for the
  list.
- Folders, drag and drop, and assigning chats are the core and cannot be
  switched off.

## Tests

`tests/features.test.ts` (defaults, normalizing, switching) and
`e2e/help.spec.ts` (switch export off, it stays off after a reload).

## Known limitations and next steps

The guide text is short on purpose; longer guides live on the website.

## Help page on the website (1.1.0)

- **Jira:** KAN-40

The link at the bottom of the help window ("Guides and bug reports") opens
the help page of the site, in the language of the browser (`helpPageUrl` in
each `_locales` file): `/help/`, `/es/help/`, `/pt-br/help/`, `/ja/help/`,
`/de/help/`. The page holds short answers (folders, search, export, continuing
in a new chat, the long-chat light, backup and import, Gemini, privacy) and a
link to report a problem on GitHub. Its text lives in `site/src/help-content.ts`,
so it can be corrected without a new store version. Search inside chats is not
described until it ships.

## Panel layout (0.9.1)

Three independent reviews of the 0.8.8 panel agreed that the chat-actions block at the bottom took most of the height and left the folder tree cramped. So:

- The bottom block is two rows shorter: the long-chat light shares a row with the export buttons.
- "Export folders" and "Import folders" (JSON) moved to a "more actions" menu (⋯) in the header.
- Later, that menu has titled sections: **Folders** (Export JSON, Import JSON), **Search** ("Save this chat", and how many saved chats can be searched inside; the menu stays open when it is pressed) and **Sites** (Enable Gemini, gone once it is allowed).
- The migrate button looks the same for every chat; a long chat only tints its border (amber, red).
- "Measure size" is underlined until measured, and its tooltip gives the thresholds (about 100K and 200K tokens).
