# Chrome Web Store privacy practices

Answers for the **Privacy practices** tab of the developer dashboard. The
dashboard is in English only, so these are in English. They must match the
[privacy policy](../privacy.md) and the manifest; update all three together
when a permission or a data flow changes.

## Single purpose description

```text
Entropía organizes the user's AI chats on claude.ai, chatgpt.com, gemini.google.com, copilot.microsoft.com (copilot.com) and grok.com. The user files chats into folders, finds them by title or by the text of the chats they chose to save, exports them, and continues them in a new chat. All data is stored locally in the browser.
```

## Permission justifications

Manifest: `permissions: ["storage", "scripting", "offscreen", "unlimitedStorage"]`,
`host_permissions: ["https://claude.ai/*", "https://chatgpt.com/*"]`,
`activeTab` is also declared (version 0.10.0, no install warning).
`optional_host_permissions`: Gemini, Copilot and Grok (see below).

**storage**

```text
Saves the user's folders and the list of chats filed in them (title, URL, platform, timestamps), plus small interface settings (whether the panel is open or expanded, which features are on, which sites are paused, whether animations are on, and the last measured length level of recent chats: numbers only, no chat text) in chrome.storage.local, so they persist between sessions. When the user continues a chat, the text they chose is kept for at most five minutes (in local storage for Claude and ChatGPT, in session storage for the other sites) until the new chat picks it up, then it is deleted. Session storage also briefly holds a chat being exported to PDF until the print page opens, then it is deleted. Nothing is synced or sent anywhere.
```

**Host permissions: https://claude.ai/\* and https://chatgpt.com/\***

```text
claude.ai and chatgpt.com: the content script shows the Entropía panel and reads the page URL and title to know which chat is open (on claude.ai, also the text already on the page, to estimate the chat's length). Only when the user clicks to export, save or continue a chat or, on claude.ai, to measure it, it requests that chat's messages from the site's own API with the user's existing session (on chatgpt.com this includes the site's own short-lived access token, used for that request only and never stored). They are used on the device to build the exported file, the local copy used for search, or the text for a new chat. When continuing a chat, it puts that text in the new chat's message box; it never sends the message. Messages are not sent anywhere else.
Optional hosts (gemini.google.com, copilot.microsoft.com, copilot.com, grok.com): requested only when the user chooses that site, either to turn Entropía on there or to continue a chat there. Then the panel is shown on that site, the open chat is read from the page only when the user clicks to export, save or continue it, and the chosen text is placed in a new chat's message box. Turning a site off in the toolbar menu pauses Entropía there; the permission can be taken back in the browser's extension settings.
```

**offscreen**

```text
Creates an offscreen document with the reason WORKERS. It only hosts a Web Worker that runs the local database (SQLite compiled to WebAssembly) holding the copies of chats the user chose to save, so they can be searched. It loads no remote content and never opens a visible page.
```

**unlimitedStorage**

```text
The local database of saved chat copies lives in the extension's private file system and can grow beyond the default quota when the user saves many long chats. It is stored only on the user's device and can be deleted from the extension's help window.
```

**scripting** and optional host permissions (Gemini, Copilot, Grok)

Used by the panel and the chat migration on Gemini, Copilot and Grok. The sites are optional
permissions: Chrome asks the user the first time they pick one of those sites
as the destination (`optional_host_permissions`: `https://gemini.google.com/*`,
`https://copilot.microsoft.com/*`, `https://copilot.com/*`,
`https://grok.com/*`), so current users are not disabled on update.

```text
scripting: used in two cases. First, when the user allows Entropía on gemini.google.com, copilot.microsoft.com, copilot.com or grok.com, it registers the content script that shows the Entropía panel on that site. Second, when the user picks Gemini, Copilot or Grok as the place to continue a chat, it puts the text they chose in the message box of the new chat on that site. It never sends the message.

activeTab: used only when the user clicks the toolbar icon on a Gemini, Copilot or Grok tab, to recognise the tab and offer to allow that site.
Optional host access to gemini.google.com, copilot.microsoft.com, copilot.com and grok.com is requested by Chrome the first time the user chooses that site, to turn Entropía on there or as the destination of a new chat. Once allowed, the panel is shown there and reads the open chat only when the user clicks to export, save or continue it. Without the permission the user can copy the text instead.
```

## What changed since 1.1.0

Checked against the manifest built from `develop` (version still 1.1.0):
permissions `storage`, `scripting`, `activeTab`, `offscreen`,
`unlimitedStorage`; hosts Claude and ChatGPT; optional hosts Gemini, Copilot
(two addresses) and Grok. Nothing changed, so current users are not disabled
on update.

- **Copilot and Grok now show the panel**, like Gemini: after the user allows
  the site, a content script is registered at runtime (`chrome.scripting`).
  The justifications above already cover this; the dashboard answers for
  `scripting`, `activeTab` and the optional hosts should be re-read once.
- **Turning a site off** in the toolbar menu only pauses it: Entropía stops
  running there but the optional permission stays, so turning it on again asks
  nothing. The permission can be taken back in the browser's extension settings.
- Two small settings are stored: the paused sites and whether animations are
  on (no chat text). Covered by the `storage` justification.
- No new data is collected and nothing is sent anywhere. The Data usage
  answers do not change.

## What changed since 0.8.8

Compared with the version published as 0.8.8 (permissions `storage`,
`scripting`; hosts Claude and ChatGPT; optional hosts Gemini, Copilot, Grok):

- **New permission `activeTab`** (no install warning). Used only when the
  toolbar icon is clicked on a Gemini tab, to recognise it and offer to allow
  Gemini. Justification in the `scripting` block above.
- **Gemini is still an optional host permission**, so current users are not
  disabled on update. When the user allows it (from the panel's ⋯ menu or the
  toolbar icon), a content script is registered so the panel also shows on
  Gemini. Justification in the same block.
- No new data is collected and nothing is sent anywhere. The toolbar menu's
  search reads the folders already stored on the device. The same Data usage
  answers apply.

## Remote code

Select **No, I am not using remote code.** All JavaScript is bundled in the
package; the extension loads no external scripts, uses no `eval` and fetches
only JSON data from claude.ai and chatgpt.com.

## Data usage

The store asks for disclosure even when data stays on the device. Check:

- **Website content**: chat titles and URLs saved in folders; chat messages
  read from the site when the user exports, saves or continues a chat, and the
  text already on the page, to estimate the chat's length.
- **Personal communications**: the messages of a chat are the user's
  conversation with an AI assistant; they are read to build the exported
  file or the migration text on the device (the migration text is put in the
  message box of a new chat the user opens), and, for the chats the user chose to
  save (one by one, or with the optional Bulk Download companion, see
  [bulk-download.md](bulk-download.md)), kept in a local database on the device
  so they can search inside them. They are never sent anywhere.
- **Authentication information**: on chatgpt.com, exporting or migrating requests the
  site's own short-lived access token to call its API. It is held in memory for
  that request only and never stored or sent elsewhere.

Leave the rest unchecked (personally identifiable information, health,
financial and payment, location, web history, user
activity).

Check the three certifications:

- I do not sell or transfer user data to third parties, outside of the
  approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my
  item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for
  lending purposes.

## Privacy policy URL

```text
https://najeraz.github.io/entropia/privacy
```

Served by GitHub Pages from [`docs/privacy.md`](../privacy.md). This needs the
repository to be public and Pages enabled (Settings › Pages › Deploy from a
branch › `main` / `/docs`). See [publishing.md](publishing.md).
