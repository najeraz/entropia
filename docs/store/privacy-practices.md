# Chrome Web Store privacy practices

Answers for the **Privacy practices** tab of the developer dashboard. The
dashboard is in English only, so these are in English. They must match the
[privacy policy](../privacy.md) and the manifest; update all three together
when a permission or a data flow changes.

## Single purpose description

```text
Entropía organizes the user's AI chats on claude.ai, chatgpt.com and gemini.google.com: it adds a floating panel (and a toolbar menu) where the user files chats into folders and subfolders, moves them with drag and drop, searches them by title, exports a chat to Markdown or PDF, shows how long the open chat is, and carries a chat's text to a new chat on Claude, ChatGPT, Gemini, Copilot or Grok. All data is stored locally in the browser.
```

## Permission justifications

Manifest: `permissions: ["storage", "scripting", "offscreen", "unlimitedStorage"]`,
`host_permissions: ["https://claude.ai/*", "https://chatgpt.com/*"]`,
`activeTab` is also declared (version 0.10.0, no install warning).
`optional_host_permissions`: Gemini, Copilot and Grok (see below).

**storage**

```text
Saves the user's folders and the list of chats filed in them (title, URL, platform, timestamps) in chrome.storage.local, so they persist between sessions. When the user migrates a chat, the text they chose is kept for at most five minutes (in local storage for Claude and ChatGPT, in session storage for the other sites) until the new chat picks it up, then it is deleted. Session storage also briefly holds a chat being exported to PDF until the print page opens, then it is deleted. Nothing is synced or sent anywhere.
```

**Host permission: https://claude.ai/\***

```text
The content script shows the Entropía panel on claude.ai, reads the page URL and title to know which chat is open and, to estimate how long the chat is, the text already on the page. Only when the user clicks Export, Migrate or the length indicator, it requests that chat's messages from claude.ai's own API with the user's existing session, to build a Markdown file, a PDF print page or the text to carry to a new chat, all on the device. When the user migrates to Claude, it also puts that text in the message box of a new chat; it never sends the message. The messages are not sent anywhere else.
```

**Host permission: https://chatgpt.com/\***

```text
The content script shows the Entropía panel on chatgpt.com, reads the page URL and title to know which chat is open. Only when the user clicks Export or Migrate, it requests that chat's messages from chatgpt.com's own API with the user's existing session, to build a Markdown file, a PDF print page or the text to carry to a new chat, all on the device. When the user migrates to ChatGPT, it also puts that text in the message box of a new chat; it never sends the message. The messages are not sent anywhere else.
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

Used by the chat migration to Gemini, Copilot and Grok. The sites are optional
permissions: Chrome asks the user the first time they pick one of those sites
as the destination (`optional_host_permissions`: `https://gemini.google.com/*`,
`https://copilot.microsoft.com/*`, `https://copilot.com/*`,
`https://grok.com/*`), so current users are not disabled on update.

```text
scripting: used only after the user picks Gemini, Copilot or Grok as the place to continue a chat, to put the text they chose (a copy of their previous chat) in the message box of the new chat on that site. It never sends the message and reads nothing from the site.

activeTab: used only when the user clicks the toolbar icon on a gemini.google.com tab, to recognise the tab and offer to allow Gemini. Entropía reads nothing else from it.

Since 0.10.0, optional host access to gemini.google.com also lets Entropía show its panel there, once the user chooses "Use Entropía on Gemini"; the panel reads the open chat only when the user exports or moves it. Optional host access to gemini.google.com, copilot.microsoft.com, copilot.com and grok.com: asked by Chrome only the first time the user chooses that site as the destination. Without it the user can copy the text instead.
```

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
  read from the site when the user exports or migrates a chat, and the text
  already on the page, to estimate the chat's length.
- **Personal communications**: the messages of a chat are the user's
  conversation with an AI assistant; they are read to build the exported
  file or the migration text on the device (the migration text is put in the
  message box of a new chat the user opens), and, if the user agrees, kept in a
  local database on the device so they can search inside their saved chats.
  They are never sent anywhere.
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
