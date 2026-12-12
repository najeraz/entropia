# Entropía

Folders for your AI chats. A Chrome extension that keeps everything in your
browser: no accounts, no servers, no telemetry. First platform:
[claude.ai](https://claude.ai).

## Features

On claude.ai, a fixed **E** button in the bottom-right corner opens Entropía's
own floating panel. Claude's interface is left untouched.

| Feature | Docs |
| --- | --- |
| Floating panel that follows the open chat | [floating-panel.md](docs/features/floating-panel.md) |
| Folders and subfolders: create, rename, delete | [folders.md](docs/features/folders.md) |
| Put the open chat in a folder, move it or take it out | [assign-chats.md](docs/features/assign-chats.md) |
| Drag chats between folders and folders into folders | [drag-and-drop.md](docs/features/drag-and-drop.md) |
| Search saved chats by title | [search.md](docs/features/search.md) |
| Export a chat to Markdown or PDF | [export.md](docs/features/export.md) |

The final layout is being designed separately.

## Documentation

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
4. Open or reload [claude.ai](https://claude.ai) and click the **E** button in the corner.

After each `npm run build`, click the extension's reload icon in
`chrome://extensions` and reload claude.ai. With `npm run dev` this happens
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
```

Permissions: only `storage` and access to `https://claude.ai/*`. Exporting a
chat reads it from claude.ai with your open session; nothing is sent anywhere
else.

## Structure

```
src/
  entrypoints/claude.content/  claude.ai content script (Preact in Shadow DOM)
  entrypoints/background.ts    service worker: setup and opening the print page
  entrypoints/print/           print page used to save a chat as PDF
  lib/chat-tracker.ts          tracks the open chat from the URL (SPA)
  lib/model.ts                 types: Folder and Item (chat | link | note)
  lib/tree.ts                  pure operations: create, move, delete, search
  lib/storage.ts               versioned persistence in chrome.storage.local
  lib/conversation.ts          chat content for export, parsed from the platform
  lib/export.ts                Markdown export and file names
  lib/platforms/               one adapter per platform (claude.ts; ChatGPT later)
  lib/i18n.ts                  access to translated strings
public/_locales/{es,en}/       UI strings
tests/                         unit tests
docs/                          feature docs and architecture
```

**Data.** Everything is stored in `chrome.storage.local` under the `entropia`
key. Deleting a folder never deletes chats: its content moves up to the parent
folder. The model already supports links to documents and notes, although
their UI arrives in Core 1.1. See [architecture.md](docs/architecture.md).

**New platform.** Implement `PlatformAdapter` in `src/lib/platforms/` and
create its content script in `src/entrypoints/`. Steps in
[architecture.md](docs/architecture.md#adding-a-platform).

## Contributing

Pull requests are not accepted for now. Please open an issue to report bugs or
suggest ideas.

## License

[GPL-3.0-only](LICENSE). © 2026 Javier.
