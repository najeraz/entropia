# Chrome Web Store

Everything needed to publish Entropía on the Chrome Web Store.

- **Jira:** KAN-22 (privacy policy), KAN-23 (store listing), KAN-24 (publish)

| File | What it is |
| --- | --- |
| [listing.md](listing.md) | Store listing texts in English and Spanish, category, URLs and image list |
| [listing-ja.md](listing-ja.md), [listing-de.md](listing-de.md) | Store listing texts in Japanese and German |
| [listing-pt-br.md](listing-pt-br.md) | Store listing texts in Brazilian Portuguese |
| [privacy-practices.md](privacy-practices.md) | Single purpose, permission justifications, remote code and data usage answers |
| [publishing.md](publishing.md) | Step by step: developer account, upload, listing, review |
| [../privacy.md](../privacy.md) | Privacy policy (English and Spanish), served by GitHub Pages |
| [assets/](assets/) | Screenshots (1280x800, five per language) and small promo tile (440x280), English and Spanish |

## Regenerating the images

The screenshots run the real extension on mock pages that stand in for
claude.ai and chatgpt.com (no account and no real data), seeded with sample
folders in each language. The same script renders the extension icons in
`public/icon/` (16, 32, 48 and 128 px) from
[`design/logo/icon/2d/icon.svg`](https://github.com/najeraz/entropia/blob/main/design/logo/icon/2d/icon.svg), the flat
«E» from the wordmark, which is also the panel's toggle button. The promo tile uses the flat 2D wordmark
[`design/logo/wordmark/2d/linea-1.svg`](https://github.com/najeraz/entropia/blob/main/design/logo/wordmark/2d/linea-1.svg)
(`lines.py` next to it draws it); change `WORDMARK_FILE` in `scripts/store-assets.mjs` to use another one.

```bash
npm run build
npm run store-assets   # needs Playwright with Chromium available to Node
```

Retake them whenever the panel's look changes (for example after the final
design, KAN-21).
