# Entropía documentation

Technical and usage notes for each feature. The [project README](https://github.com/najeraz/entropia/blob/main/README.md)
covers installation and the development workflow; this folder explains what
each feature does and how it works inside.

## Features

| Feature | Jira | Status | Doc |
| --- | --- | --- | --- |
| Floating panel and open-chat detection | KAN-5 | Done (v0.1.0) | [floating-panel.md](features/floating-panel.md) |
| Folders and subfolders | KAN-6 | Done (v0.2.0) | [folders.md](features/folders.md) |
| Assign chats to folders | KAN-7 | Done (v0.3.0) | [assign-chats.md](features/assign-chats.md) |
| Drag and drop chats and folders | KAN-13 | Done (v0.4.0) | [drag-and-drop.md](features/drag-and-drop.md) |
| Search saved chats by title | KAN-14 | Done (v0.4.0) | [search.md](features/search.md) |
| Search inside saved chats | KAN-36 | Done (v1.1.0) | [chat-search.md](features/chat-search.md) |
| Drag chats from the site's own list into a folder | KAN-32 | Done | [drag-from-site.md](features/drag-from-site.md) |
| Back up and restore folders as JSON | KAN-9 | Done | [backup.md](features/backup.md) |
| Help window and feature switches | KAN-40 | Done (v0.9.0) | [help-and-features.md](features/help-and-features.md) |
| Export a chat to Markdown or PDF | KAN-15 | Done (v0.5.0) | [export.md](features/export.md) |
| Save all the chats of a folder (Entropía Bulk Download, companion extension) | none | Done (v0.1.0, in Web Store review) | [bulk-download.md](features/bulk-download.md) |
| ChatGPT support, with folders shared across platforms | KAN-19 | Done (v0.6.0) | [chatgpt.md](features/chatgpt.md) |
| Gemini support, with folders shared across platforms | n/a | In progress (v0.10.0) | [gemini.md](features/gemini.md) |
| Continue in a new chat (migrate chat): carry a chat into a new one (Claude, ChatGPT, Gemini, Copilot, Grok) | KAN-39 | Done | [migrate-chat.md](features/migrate-chat.md) |
| Landing page and help pages (static site in `site/`, five languages) | KAN-25 | Done (deploy workflow, needs secrets) | [landing-page.md](features/landing-page.md) |
| New interface: toolbar menu with nebula, calmer panel, logo animation | none yet | In progress | [new-ui.md](features/new-ui.md) |
| Long-chat light (estimated chat size, Claude) | KAN-33 | In progress (v0.7.4) | [long-chat-light.md](features/long-chat-light.md) |
| Long-chat formula watch (weekly check of official pages) | n/a | Done (tooling, no release) | [long-chat-formula-watch.md](features/long-chat-formula-watch.md) |

## Shared reference

- [Releasing and deployment](releasing.md): branches, testing a build, Web
  Store upload, website deploy and the release checklist.
- [Branches and testing in two stages](branching.md): the `develop` / `main`
  rules.
- [Architecture and data model](architecture.md): how the pieces fit, the
  stored document and the rules every feature follows.
- [Privacy policy](privacy.md): published with GitHub Pages for the Chrome Web
  Store.
- [Chrome Web Store](store/README.md): listing texts, privacy practices,
  screenshots and publishing steps (KAN-22, KAN-23).

## Writing a new feature doc

Copy [`features/_template.md`](features/_template.md) to
`features/<short-name>.md`, fill it in and add a row to the table above in the
same pull request as the feature.
