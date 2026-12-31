# Landing page

Static site in [`site/`](https://github.com/najeraz/entropia/tree/main/site) (Astro + TypeScript) in English (`/`) and
Spanish (`/es/`), with an install button for the Chrome Web Store.

- **Jira:** KAN-25
- **Hosting:** Cloudflare Workers, static assets (`site/wrangler.jsonc`),
  planned at `entropia.javiernajera.com`. Deployed by `.github/workflows/site-deploy.yml` on pushes to `main` that touch `site/`; it needs the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (without them it only builds).
- **Texts:** `site/src/content.ts`. They describe only what the published
  extension does; update them when a new version reaches the store.
- **Images and video:** screenshots copied from `docs/store/assets/` into `site/public/img/` (regenerate them with `npm run build && npm run store-assets`, which runs the real extension on mock pages); the demo videos are in `site/public/`.
- **Version covered:** 1.0.0 (Gemini, continue a chat in a new one, long-chat indicator, backup, help window, toolbar icon menu with search). The page does not quote a version number. It goes live when `develop` is promoted to `main`, because every push to `main` that touches `site/` is published.
- **Privacy policy:** the page links to the GitHub Pages one
  (`https://najeraz.github.io/entropia/privacy`), which the store listing uses.

```bash
cd site
npm install
npm run dev     # local preview
npm run build   # output in site/dist
```

## Visit measurement

- The site is measured with Cloudflare Web Analytics, enabled in the Cloudflare dashboard (no code, no cookies). The extension itself measures nothing.
- Store links carry `utm_source=website`, `utm_medium=hero|demo|final` and `utm_campaign=landing-en|es` (see `storeUrl` in `site/src/content.ts`), so the Chrome Web Store dashboard breaks listing page views down by source. Cloudflare does not log query strings, so UTM tags are only read by the store.
- `docs/privacy.md` has a "This website" section describing this.

## Languages

- The page exists in English (`/`), Spanish (`/es/`), Brazilian Portuguese (`/pt-br/`), Japanese (`/ja/`) and German (`/de/`). Texts for the last three are in `site/src/content-more.ts` and reuse the terms of `docs/store/listing-*.md`.
- Screenshots and the demo video are still the English ones in the new languages (their captions say so). The page never claims the extension itself is available in those languages; that depends on the version published in the store.
- The privacy policy link points to the English and Spanish policy.
- The language menu in the header lists every language; each page declares all of them with `hreflang`.

## Entropía Bulk Download page

- `/bulk-download/` (English) and `/es/bulk-download/` (Spanish) describe the companion extension (`companions/bulk-download/`). Texts are in `site/src/bulk-content.ts`, the layout in `site/src/components/BulkPage.astro`.
- The companion is not in the Chrome Web Store yet, so the button reads "Coming soon". When it is published, set `BULK_STORE_URL` in `site/src/bulk-content.ts`: it is the only place the address lives, and the button becomes a link on both pages.
- The page says plainly that the sites' terms restrict automated reading, and lists the limits the extension keeps (notice before first use, starts only on a click, one save at a time, 3 s between chats, 50 chats per run, a chat that is empty or unreadable is skipped and listed, stop at a site error or after 3 such chats in a row). Keep it in line with `docs/features/bulk-download.md`.
- The landing page does not link to it yet.

## What is new in 1.1.0 on the page

- Four extra feature cards (search inside saved chats, save a chat with one click, clearer menus, expanded panel), two extra gallery screenshots, and the matching changes to one privacy point and two FAQ answers (what it reads; backups also carry saved copies) in all five languages. They live in `news` of each language in `content.ts` and `content-more.ts`, and show only when `isLive('1.1.0')` is true (see `release.ts`), so they appear once the store serves 1.1.0.
- Images: `news-search-*` and `news-save-*` (and their `-panel-` crops for phones) come from the 1.1.0 store photos 5 and 1, with the title strip cropped off. Portuguese, Japanese and German reuse the English ones.
- To preview locally: `PUBLIC_ENTROPIA_LIVE_VERSION=1.1.0 npm run build`.

With the 1.1.0 gate on, the hero image, the demo video (and its poster), the four gallery photos, the hero text and the line under the button also come from the 1.1.0 store listing (`news.shots`, `news.lead`, `news.note`, `news.demoSrc`, `news.demoPoster`). The hero uses photo 1 and the gallery photos 2 to 5, so no photo repeats. The line under the button also mentions that the extension is available in Portuguese, Japanese and German.

The "Add-ons" section (`news.addons`, five languages: Complementos / Add-ons / アドオン) lists Entropía's separate extensions as cards. Today there is one, Entropía Bulk Download, linking to `/bulk-download/` (`/es/bulk-download/` in Spanish; the other languages link to the English page). To add a module, add its card in `content.ts` / `content-more.ts` and its page in `addonLinks` in `Landing.astro`. The section, the "Add-ons" link in the top menu and footer, and the same link on the Help and Bulk pages (which go to `#addons`) show only when both `isLive('1.1.0')` and `BULK_LIVE` are true, because Bulk needs Entropía 1.1.0.

## Carousels and page length

To keep the page short, three things are carousels (`.carousel` in `Landing.astro`, no library): the demo video plus the screenshots (one slide each, caption next to the photo on wide screens), and the feature cards (three per page on desktop, two on tablets, one on phones). They use native scroll-snap, previous/next buttons and dots built in the page script, and arrow/Home/End keys on the focused track. There is no autoplay, the scroll is instant with reduced motion, and a click or tap on a screenshot opens it large. Button labels are in `carousel` of each language. The FAQ is two columns on wide screens and the section spacing is tighter.
