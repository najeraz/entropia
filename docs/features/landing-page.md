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

## Cover

The landing opens with the word "Entropía", large, over the nebula of the extension's toolbar menu (`site/src/components/HeroLogo.astro`), in the five languages. The header of that page has no logo, so the word is not there twice; the slim bar still shows the small one.

- **Shared code.** The nebula (`src/lib/nebula-renderer.ts`) and the scramble of the letters (`src/lib/word-glitch.ts`) are the extension's own files, imported from the site, so a fix reaches both. A change to them does not deploy the site by itself: the deploy only watches `site/`.
- **Look.** Cyan above and pink below; the cloud is taller than its band, which crops it at the top and the bottom. The gas is born white, takes its colours, turns into stars and drifts away in 24 s, and starts again. The strips of each letter are random and every cycle has a new seed.
- **Loading.** The word is an image and is there at once. The nebula starts when the page is idle and needs no other file. A click starts the cycle over.
- **Stops** while the tab is hidden or the cover is out of view, and goes on from the same second. With reduced motion, without a graphics card, or when the lowest quality is still too slow, it is one still frame. Without WebGL2 or JavaScript, or with a connection that saves data, only the word is there.

## Animated logo

The header's "Entropía" (`site/src/components/BrandLogo.astro`, used by the Bulk Download and Help pages) is the logo animation that the extension's panel has on a light page (`docs/features/new-ui.md`): at rest it is the word, and a click runs it once (4.1 s). The code is a port of `src/ui/brand-animation.ts` and its shader in `site/src/brand/`; the textures and the word's image are in `site/public/brand/`.

- **Box.** The link is a fixed 180 x 44 px box, as the old wordmark was, so the header never changes height. The animation's scene is a larger box around it (clipped sideways by the header, never taller than the page needs); the gas is drawn on black, blended with `screen` and faded toward its edges, so no frame shows against the page.
- **Loading.** Nothing is fetched while the page loads. Once it is idle (or when the pointer, a touch or the keyboard comes near the word) the textures are fetched and decoded in memory; a click before they are ready waits for them.
- **Runs by itself.** Once the page is idle it runs (about 4 s), rests `REST_MS` (8 s, a constant in `BrandLogo.astro`) and runs again. A click always goes to the home page in the page's language, as before.
- **Stops** (a run in progress ends at once and the word stays still) while the tab is hidden or the header is out of view, with reduced motion, and for good if the machine cannot keep the pace. Without WebGL2, with a connection that saves data or without JavaScript it never starts and no texture is fetched.
- The WebGL context exists only while the animation runs. When it ends it is given back and the still word returns.

## Page layout (landing)

- **One image carousel** at the top of the page (no separate hero image): the store photo first, then the demo video and the other captures, each with a short caption (one line on desktop, two at most on a phone, never cut with an ellipsis). On desktop the caption sits below the image, which can grow to 880 px; the longer explanations live in the feature cards, the privacy section and the FAQ. Every slide takes the height of the tallest one, so nothing below jumps while it is passed.
- **Feature cards** are a grid with all cards in view and all the same size (the tallest row sets it): 3 per row on desktop, 2 on tablets, 1 low column on phones.
- **Slim bar.** Once the header has scrolled away a slim fixed bar appears with the small logo and the section links; the link of the section you are in has `aria-current="location"` (IntersectionObserver, no libraries). On phones the bar shows the section's name instead of the links. In-page links land below it (`scroll-padding-top`).
