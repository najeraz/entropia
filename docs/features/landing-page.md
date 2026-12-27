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
