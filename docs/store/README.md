# Chrome Web Store

Everything needed to publish Entropía on the Chrome Web Store.

- **Jira:** KAN-22 (privacy policy), KAN-23 (store listing), KAN-24 (publish)

| File | What it is |
| --- | --- |
| [listing.md](listing.md) | Store listing texts in English and Spanish, category, URLs and image list |
| [privacy-practices.md](privacy-practices.md) | Single purpose, permission justifications, remote code and data usage answers |
| [publishing.md](publishing.md) | Step by step: developer account, upload, listing, review |
| [../privacy.md](../privacy.md) | Privacy policy (English and Spanish), served by GitHub Pages |
| [assets/](assets/) | Screenshots (1280x800) and small promo tile (440x280), English and Spanish |

## Regenerating the images

The screenshots run the real extension on mock pages that stand in for
claude.ai and chatgpt.com (no account and no real data), seeded with sample
folders in each language. The same script renders the placeholder icon in
`public/icon/` (an "E" like the panel button) until the final icon from KAN-21
replaces it; when it does, remove `renderIcons` from the script.

```bash
npm run build
npm run store-assets   # needs Playwright with Chromium available to Node
```

Retake them whenever the panel's look changes (for example after the final
design, KAN-21).
