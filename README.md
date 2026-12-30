# Entropía

Folders for your AI chats. A Chrome extension that keeps everything in your
browser: no accounts, no servers, no telemetry. Works on
[claude.ai](https://claude.ai), [chatgpt.com](https://chatgpt.com) and
[gemini.google.com](https://gemini.google.com), with one set of folders shared
by all of them.

**[Install Entropía from the Chrome Web Store](https://chromewebstore.google.com/detail/entrop%C3%ADa/apkaiofappminddejeamejmdfemdcaco)**

Website: <https://entropia.javiernajera.com> (English, Spanish, Brazilian
Portuguese, Japanese and German). The extension itself is translated into the
same five languages.

## Features

On claude.ai, chatgpt.com and gemini.google.com, a fixed **E** button in the bottom-right corner
opens Entropía's own floating panel. The sites' own interfaces are left
untouched.

| Feature | Docs |
| --- | --- |
| Floating panel that follows the open chat | [floating-panel.md](docs/features/floating-panel.md) |
| Folders and subfolders: create, rename, delete | [folders.md](docs/features/folders.md) |
| Put the open chat in a folder, move it or take it out | [assign-chats.md](docs/features/assign-chats.md) |
| Drag chats between folders and folders into folders | [drag-and-drop.md](docs/features/drag-and-drop.md) |
| Drag chats from the site's own chat list into a folder | [drag-from-site.md](docs/features/drag-from-site.md) |
| Search saved chats by title | [search.md](docs/features/search.md) |
| Search inside the text of chats you saved (SQLite, on your device) | [chat-search.md](docs/features/chat-search.md) |
| Export a chat to Markdown or PDF | [export.md](docs/features/export.md) |
| ChatGPT support, with the same folders as on Claude | [chatgpt.md](docs/features/chatgpt.md) |
| Gemini support, with the same folders and export | [gemini.md](docs/features/gemini.md) |
| Back up and restore your folders as a JSON file | [backup.md](docs/features/backup.md) |
| Save a whole folder at once (Entropía Bulk Download, companion extension) | [bulk-download.md](docs/features/bulk-download.md) |
| Long-chat light: estimated size of the open chat (Claude) | [long-chat-light.md](docs/features/long-chat-light.md) |
| Continue in a new chat, in the same AI or another one (migrate chat) | [migrate-chat.md](docs/features/migrate-chat.md) |
| Help window with switches to turn features on or off | [help-and-features.md](docs/features/help-and-features.md) |
| Landing page and help pages (Astro, Cloudflare Workers) | [landing-page.md](docs/features/landing-page.md) |

The toolbar icon opens a small menu with search and "Open panel".

**Entropía Bulk Download** is a separate companion extension (version 0.1.0,
source in `companions/bulk-download/`) that saves every chat of a folder in one
go, on Claude and ChatGPT. It is in review on the Chrome Web Store and has no
install link yet. Entropía works the same without it.

## Documentation

- [Branches and testing in two stages](docs/branching.md): `develop`, CI and
  when something may reach `main`.
- [Privacy policy](https://najeraz.github.io/entropia/privacy) (source:
  [docs/privacy.md](docs/privacy.md)): nothing leaves your browser.
- [docs/store/](docs/store/README.md): Chrome Web Store listing, privacy
  answers, screenshots and how to publish.
- [CONTRIBUTING.md](CONTRIBUTING.md): conventions for branches, commits and tickets.
- [docs/releasing.md](docs/releasing.md): branches, releases, Web Store upload
  and website deploy.
- [docs/](docs/README.md): index of feature docs and a template for new ones.
- [docs/architecture.md](docs/architecture.md): layers, stored data model and
  how to add a platform.

## Try it in Chrome

From a release zip: unzip `entropia-<version>-chrome.zip`, then follow steps
2 to 4 choosing the unzipped folder.

From source:

1. Run `npm install` and `npm run build` (this creates `.output/chrome-mv3`).
2. Open `chrome://extensions` and turn on "Developer mode" (top right).
3. Click "Load unpacked" and pick the `.output/chrome-mv3` folder.
4. Open or reload [claude.ai](https://claude.ai) or
   [chatgpt.com](https://chatgpt.com) and click the **E** button in the corner.

After each `npm run build`, click the extension's reload icon in
`chrome://extensions` and reload the site. With `npm run dev` this happens
automatically.

## Development

Requirements: Node 20 or later.

```bash
npm install
npm run dev      # opens Chrome with the extension loaded and hot reload
npm run build    # creates .output/chrome-mv3
npm run zip      # packages it for the Chrome Web Store
npm test         # tests (Vitest)
npm run compile  # type check
npm run store-assets  # store screenshots and promo tile (after build)
```

Permissions: `storage`, `scripting`, `activeTab`, `offscreen` (hosts the
search database worker), `unlimitedStorage` (saved chat text for search) and
access to `https://claude.ai/*` and `https://chatgpt.com/*`. Gemini, Copilot and
Grok are optional: Chrome asks the
first time you pick one as the place to continue a chat, and for Gemini when you
choose "Enable Gemini". Exporting or migrating
a chat reads it from its own site with your open session; nothing is sent
anywhere else.

## Structure

```
src/
  entrypoints/claude.content/  claude.ai content script (mounts the shared panel)
  entrypoints/chatgpt.content/ chatgpt.com content script (mounts the shared panel)
  entrypoints/gemini.content/  gemini.google.com content script (registered once allowed)
  entrypoints/background.ts    service worker: setup, search messages, print page
  entrypoints/popup/           toolbar icon menu (search, open panel, help)
  entrypoints/offscreen/       offscreen page that runs the search database
  entrypoints/migrate/         page that hands a chat to a new chat
  entrypoints/gemini-enable/   page that asks for Gemini access
  entrypoints/print/           print page used to save a chat as PDF
  ui/                          the panel: Preact in a Shadow DOM, shared by all platforms
  lib/chat-tracker.ts          tracks the open chat from the URL (SPA)
  lib/model.ts                 types: Folder and Item (chat | link | note)
  lib/tree.ts                  pure operations: create, move, delete, search
  lib/storage.ts               versioned persistence in chrome.storage.local
  lib/conversation.ts          chat content for export, parsed from claude.ai
  lib/chatgpt-conversation.ts  the same, parsed from chatgpt.com
  lib/export.ts                Markdown export and file names
  lib/platforms/               one adapter per platform (claude, chatgpt, gemini)
  lib/search/                  search inside saved chats (SQLite FTS5 in a worker)
  lib/migrate/                 continue a chat in a new one (destinations, handoff)
  lib/bulk-*.ts, companion-*.ts  talk to the Bulk Download companion
  lib/gemini-conversation.ts   the same, read from the Gemini page (no API)
  lib/i18n.ts                  access to translated strings
public/_locales/{en,es,pt_BR,ja,de}/  UI strings
public/icon/                   extension icons, rendered from design/logo/icon/2d/icon.svg
scripts/                       store images, build and release helpers
companions/bulk-download/      the Bulk Download companion extension
site/                          website and help pages (Astro)
design/                        logo sources
tests/, e2e/                   unit tests (Vitest) and browser tests (Playwright)
docs/                          feature docs and architecture
```

**Data.** Everything is stored in `chrome.storage.local` under the `entropia`
key. Deleting a folder never deletes chats: its content moves up to the parent
folder. The model already supports links to documents and notes, although
the UI only shows chats for now. Text of chats you chose to save for search
lives in a local SQLite database, also on your device. See [architecture.md](docs/architecture.md).

**New platform.** Implement `PlatformAdapter` in `src/lib/platforms/` and
create its content script in `src/entrypoints/`. Steps in
[architecture.md](docs/architecture.md#adding-a-platform).

## Contributing

Pull requests are not accepted for now. Please open an issue to report bugs or
suggest ideas.

## License

[GPL-3.0-only](LICENSE). © 2026 Javier.
