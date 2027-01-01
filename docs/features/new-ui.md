# New interface: toolbar menu with nebula, calmer panel, logo animation

- **Jira:** none yet
- **Version:** 1.2.0
- **Status:** Done, ships in 1.2.0

## What it does

Redesigns the two places a person sees most.

**Toolbar menu.** It sits on a slow nebula (WebGL2), follows the system theme
(dark or light) and marks rows with a thin border instead of a fill, so the
nebula shows through. On a supported site it says whether Entropía is active
there and offers **Pause here** / **Activate here**. **Settings** lists the
five AIs with their state in words (On / Off) and a switch each, **Activate
all** / **Deactivate all**, and **Show animations**. The version and a link to
the open-source repository are at the bottom.

**Panel.** It matches the theme of the page it sits on. The title, **+ New
folder** and the panel's buttons are on one row; the search is always in view
under it; Help moved into the **⋯** menu; the open chat's footer is a card of
three lines (title and folder; **Save** and **Export**; size light and
**Continue in a new chat**). The word **Entropía** is the logo: clicking it
runs an animation once. On a dark panel the menu's nebula grows behind the word,
cyan above and pink below, and turns into stars while the letters scramble at
random (8 s). On a light panel gas flows through the letters (3.6 s).

## How to use it

1. Click the toolbar icon. On a site, **Pause here** hides the panel there at
   once; **Activate here** brings it back. Nothing saved is touched.
2. **Settings** turns any AI on or off. On Gemini, Copilot and Grok, turning off
   only pauses: the permission is kept and Entropía does nothing on that site
   (its registration is dropped). Turning on again asks for nothing. An AI whose
   permission has not been given says "Needs permission", its switch is
   disabled and an "Enable" button (also in the menu's list) opens the page that
   asks for it; "Activate all" and "Deactivate all" leave those AIs alone.
3. **Show animations** off keeps the nebula and the logo still.
4. In the panel, click **Entropía** to see the logo animation.

## How it works

- **Theme.** The menu uses `prefers-color-scheme`. The panel reads the page's
  actual background (`src/lib/site-theme.ts`: body, then root, then the declared
  or system colour scheme) and adds `theme-light` to `.panel`; all colours are
  variables in `src/ui/style.css`.
- **Pause.** `src/lib/site-settings.ts` keeps the paused AIs in their own
  storage key (`local:pausedSites`), so the saved data format does not change.
  `src/ui/mount.tsx` mounts or removes the panel when that list changes. A
  permission added by any route clears the pause (`background.ts`).
- **Nebula.** `src/lib/nebula-renderer.ts` paints any second of the nebula's
  cycle (shaders in `nebula-shaders.ts`) with a given look: framing, background,
  direction of the colours. `src/lib/nebula.ts` runs it behind the menu. Capped at 30
  frames per second; lowers quality when frames are slow; stands still when
  animations are off, the system asks for reduced motion, the battery is low,
  there is no graphics acceleration, or even the lowest quality is too slow. The
  note under the switch says which.
- **Logo animation.** `src/ui/brand-animation.ts` draws the word, keeps the clock
  and lowers the quality when frames are slow; component `src/ui/BrandWord.tsx`.
  The light behind the word is a scene: `brand-nebula.ts` on a dark panel,
  `brand-gas.ts` (shader in `brand-shader.ts`) on a light one. The WebGL context
  exists only while it runs, and a change of theme ends the run. Only the gas
  needs textures (`public/brand/`): the service worker fetches them and they are
  decoded in memory, so the page's security policy cannot refuse them.
- **Scrambled letters.** `src/lib/word-glitch.ts` cuts each letter in strips that
  slide sideways. Over the nebula the cuts are random and every run has its own
  seed; a strip never slides more than a third of a capital's height, so the word
  can always be read.
- **Data:** no change to `EntropiaData`. New keys: `local:pausedSites`,
  `local:animations`.
- **Strings:** `popup*`, `footerSave`, `footerUpdate`, `exportShort`,
  `migrateShort`, `brandPlay`, in the five languages.

## Rules and edge cases

- The footer's **Save** needs the chat to be in a folder (same rule as saving a
  copy elsewhere); it says **Update** once a copy exists.
- An AI that is off is dimmed in the menu and leads to Settings.
- On a page where the panel is paused the menu does not ask the page anything.

## Tests

`tests/site-settings.test.ts`, `tests/site-theme.test.ts`,
`tests/brand-animation.test.ts`, `tests/word-glitch.test.ts`; `e2e/menu-settings.spec.ts`,
`e2e/panel-theme.spec.ts`, `e2e/brand-animation.spec.ts`. By hand: the nebula
and the animation on a real machine with a GPU, and the logo animation on the
real sites (their security policies).

## The foot of the menu

Two links on one line: the name opens the website in the interface language (English at the root), and the version opens the notes of that release on GitHub (`entropia-v<version>`). A test copy, built with `BUILD_ID`, opens the list of releases instead, because its version may have no release yet; the extension makes no request to check.

## Known limitations and next steps

- The nebula of the logo has no light version yet; a light panel keeps the gas.
- "Complaints and suggestions" is not here (KAN-52).
- The store text, the privacy policy and the permission texts now cover Grok and
  Copilot (draft, in `docs/store/` and `docs/privacy.md`). Missing before
  publishing: new store photos and the privacy policy's publication date.
