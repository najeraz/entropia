# Chrome Web Store privacy practices

Answers for the **Privacy practices** tab of the developer dashboard. The
dashboard is in English only, so these are in English. They must match the
[privacy policy](../privacy.md) and the manifest; update all three together
when a permission or a data flow changes.

## Single purpose description

```text
Entropía organizes the user's AI chats on claude.ai and chatgpt.com: it adds a floating panel where the user files chats into folders and subfolders, moves them with drag and drop, searches them by title and exports a chat to Markdown or PDF. All data is stored locally in the browser.
```

## Permission justifications

Manifest (v0.6.1): `permissions: ["storage"]`,
`host_permissions: ["https://claude.ai/*", "https://chatgpt.com/*"]`.

**storage**

```text
Saves the user's folders and the list of chats filed in them (title, URL, platform, timestamps) in chrome.storage.local, so they persist between sessions. Session storage briefly holds a chat being exported to PDF until the extension's print page opens, then it is deleted. Nothing is synced or sent anywhere.
```

**Host permission: https://claude.ai/\***

```text
The content script shows the Entropía panel on claude.ai, reads the page URL and title to know which chat is open, and, only when the user clicks Export, requests that chat's messages from claude.ai's own API with the user's existing session to build a Markdown file or a PDF print page on the device. No other site is accessed.
```

**Host permission: https://chatgpt.com/\***

```text
The content script shows the Entropía panel on chatgpt.com, reads the page URL and title to know which chat is open, and, only when the user clicks Export, requests that chat's messages from chatgpt.com's own API with the user's existing session to build a Markdown file or a PDF print page on the device. No other site is accessed.
```

## Remote code

Select **No, I am not using remote code.** All JavaScript is bundled in the
package; the extension loads no external scripts, uses no `eval` and fetches
only JSON data from claude.ai and chatgpt.com.

## Data usage

The store asks for disclosure even when data stays on the device. Check:

- **Website content**: chat titles and URLs saved in folders; chat messages
  read from the site when the user exports a chat.
- **Personal communications**: the messages of a chat are the user's
  conversation with an AI assistant; they are read only to build the exported
  file on the device.
- **Authentication information**: on chatgpt.com, exporting requests the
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
