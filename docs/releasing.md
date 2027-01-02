# Releasing and deployment

How a change travels from an idea to the Chrome Web Store and the website.
Read this before shipping anything. The branch rules in detail are in
[branching.md](branching.md); the store steps are in
[store/publishing.md](store/publishing.md).

## The path of a version

```mermaid
flowchart TD
  A[Feature branch] -->|PR, CI green| B[develop]
  B -->|you test the CI zip in a real Chrome| C[PR develop to main]
  C -->|merge| D[main]
  D -->|GitHub, automatic| E[Draft release: zip + SHA-256 + commit]
  E -->|you: upload in the dashboard, or run Store upload| F[Chrome Web Store review]
  F -->|store serves the version| G[GitHub, every 6 h: publishes the release, opens a release-live issue]
  G -->|you| H[Update the website]
```

| Who | What |
| --- | --- |
| You | test the zip, approve the merge to `main`, send the version to the store (by hand or with **Store upload**), write the listing texts and photos, update the website at the end |
| GitHub alone | CI, the draft release with the zip, its SHA-256 and commit, publishing the release when the store serves the version |
| Kept on the release | zip, SHA-256, build commit, send date ("Sent to the Chrome Web Store on …"), the date it went live |

A version already sent is never replaced: bump the version instead.
Extensions are approved separately, so Entropía and Bulk Download each have
their own tag and release.

## Overview

| Thing | Where it lives | How it ships |
| --- | --- | --- |
| Extension | repo root (`src/`, `public/`) | zip built from `main` into a draft GitHub release, sent to the Chrome Web Store (by hand or with Store upload) |
| Landing page | `site/` (Astro) | GitHub Action `site-deploy.yml` on every push to `main` that touches `site/` |
| Privacy policy | `docs/privacy.md` | GitHub Pages (branch `main`, folder `/docs`), no action needed |
| Formula watch | `.github/workflows/formula-watch.yml` | runs every Monday by itself; opens an issue if the official pages change |

GitHub releases are semi-automatic, one per extension (see
[GitHub releases](#github-releases)).

## Branches

- `main`: what is published or ready to publish. Nothing lands here until it
  has been tried in a real browser (stage 2).
- `develop`: integration branch. Every change is a pull request into it.
- Work branches: `feat/<topic>`, `fix/<topic>` or `docs/<topic>`, created from `develop`.
- Hot fix for the published version: pull request straight into `main`, then
  merge `main` back into `develop`.
- Stacked pull requests: merge in order and retarget the upper one to
  `develop` after the lower one merges.

## Day to day

1. Branch from `develop`, make the change, add tests.
2. Commit with [Conventional Commits](https://www.conventionalcommits.org/)
   (`feat:`, `fix:`, `docs:`, `chore:`). Code, comments, commits, PRs and docs
   are in English; only UI strings are Spanish and English (`public/_locales`).
3. New feature: one doc in `docs/features/` (copy `_template.md`) and a row in
   `docs/README.md` and in the README feature table, in the same PR.
4. Bump `version` in `package.json` when the change is user visible.
5. Open a PR into `develop`. CI must be green: types, unit tests, build and
   end-to-end tests against local copies of the sites.
6. Merge into `develop` with a merge commit (not squash), so every commit is kept.

## Testing a build (stage 2)

1. Every push to `develop` makes CI build the zip and attach it to the run as
   the `entropia-chrome-zip` artifact (Actions › the run › Artifacts). Locally:
   `npm run build && npm run zip` gives `.output/entropia-<version>-chrome.zip`.
2. Unzip it, open `chrome://extensions`, turn on Developer mode, **Load
   unpacked**. Check the version shown there first. If an older copy is
   loaded, switch it off; do **not** remove it, because removing an extension
   deletes its stored folders.
3. Try it on the real sites (claude.ai, chatgpt.com and, for chat migration,
   Gemini, Copilot and Grok). Mock pages in the e2e tests do not prove the real
   sites still match.
4. Debug builds (`VITE_ENTROPIA_DEBUG=1`) show extra numbers and reports; use
   them to chase a problem, never to publish.
5. Each release also puts its zip in the project files
   (`entropia/entropia-<version>-chrome.zip`).

## Release to `main`

Only after stage 2 passed:

1. Open a pull request `develop` → `main`. The description lists what changed
   since the last published version.
2. Merge it once CI is green. `main` now holds the version to publish.
3. `develop` is kept (automatic branch deletion is off), so there is nothing
   to recreate.
4. If `site/` changed, the Deploy site action publishes the page by itself
   (see below). If the page text describes features, update `site/src/content.ts`
   to match the version being published.

## Chrome Web Store upload

Either run **Store upload** (Actions; needs the one-time credentials in
[store/api-setup.md](store/api-setup.md)) or do it by hand from `main`:

1. Check `version` in `package.json` is higher than the one in the store.
2. Take the zip attached to the draft release (same SHA-256 as recorded); do
   not build another one.
3. Dashboard › Entropía › **Package › Upload new package**. By hand, add the
   line "Sent to the Chrome Web Store on <date>" to the release notes.
4. If a permission or data flow changed, update the listing text and privacy
   answers first: paste the justifications from
   [store/privacy-practices.md](store/privacy-practices.md) and the texts from
   [store/listing.md](store/listing.md) (English and Spanish).
   Then regenerate the store images and videos (next section).
5. **Submit for review.** While a review is in progress nothing else can be
   uploaded; the next version waits for it.
6. When it is published, move the Jira tickets to Done.

### Store images and videos (every release)

A fixed step of every release: once the interface is final and before
uploading, regenerate the screenshots, the promo tile and the demo videos in
both languages, so the listing always shows the features of the version
being published:

```bash
npm run build
npm run store-assets          # screenshots and promo tile, EN and ES
node scripts/demo-video.mjs en
node scripts/demo-video.mjs es
```

Look at them before uploading: every feature added since the last release
(and the current panel layout) must be visible. If a feature is missing, extend
`scripts/store-assets.mjs` and `scripts/demo-video.mjs` first. Commit the
result and keep a copy in the project files.

### Website (every release)

Another fixed step of every release: prepare the landing page (`site/`,
<https://entropia.javiernajera.com>) for the new version together with the
release, and mark version-specific text with `isLive('<version>')`. The page
goes public by itself once the store serves the version (see
[Website](#website) below), so it never announces something that cannot be
installed yet:

- the texts in English and Spanish (`site/src/content.ts`), and
- if the interface changed, the page's images (the regenerated screenshots).

See [Website](#website) below for how it deploys.

Store URL:
<https://chromewebstore.google.com/detail/entrop%C3%ADa/apkaiofappminddejeamejmdfemdcaco>.
When the paid Pro version launches, switch the account to trader and update
the store data usage and the privacy policy.

## Website

`site/` is a static Astro site on a Cloudflare Worker (`entropia-site`),
served at <https://entropia.javiernajera.com> (English at `/`, Spanish at
`/es/`). Details: [features/landing-page.md](features/landing-page.md).

- Deploys on push to `main` touching `site/`, when a release is published
  (started by Release publish), or by hand: Actions › Deploy site › Run workflow.
- **Nothing pending goes public early, and nobody has to press anything.** The
  page for the next version (redesign, new texts, Bulk Download's link) can be
  merged into `main` ahead of time. Site deploy compares main's version with the
  newest published GitHub release (a release is published only after the store
  serves that version). While main is ahead, it rebuilds the page that is
  already live from the `site-live` tag, so the push that merges the new page
  changes nothing public. When Release publish publishes the release, it starts
  Site deploy, which now builds main's page: the new page appears by itself, a
  few minutes after the store approves. Bulk Download's link follows its own
  release (`BULK_LIVE`), and text of a version uses `isLive('<version>')`
  (`site/src/release.ts`).
- `site-live` is a tag that always points at the commit whose `site/` is live;
  every deploy of main's own page moves it. To bootstrap or repair it, run Site
  deploy by hand from `main` with **mark_live** ticked: it only moves the tag.
- **Urgent fix while a version is pending:** branch from `site-live`, fix, and
  run Site deploy by hand from that branch (Run workflow › Use workflow from).
  It builds the branch as it is and moves `site-live`. Make the same fix on
  `main` afterwards.

## GitHub releases

Entropía and Bulk Download are approved by the store separately, so each has its
own tag and release: `entropia-v<version>` and `bulk-download-v<version>`
(products and their zips are listed in `scripts/release-products.json`).

1. **Draft** (`release-draft.yml`): when a push to `main` changes either
   `package.json` or `companions/bulk-download/package.json`, it builds that
   zip and creates a **draft** release with the zip and generated notes. It
   skips a version that already has a release, so reruns are safe. The tag is
   created on publish, pointing at the merged commit.
2. **Publish** (`release-publish.yml`): every 6 hours it asks Chrome's public
   update endpoint (`scripts/store-version.mjs`) which version the store
   serves. When it matches a draft, the draft is published and an issue labelled
   `release-live` reminds you to update the website (KAN-42).
3. **Store upload** (`store-upload.yml`) is started by hand from Actions,
   choosing the extension and version. It takes the release's own zip, verifies
   its SHA-256, uploads it, submits it for review and records the send on the
   release. Setup and limits (first item, listing texts, photos and permissions
   stay manual): [store/api-setup.md](store/api-setup.md).

Helpers (manual, from Actions):

- **Release draft** can be run by hand to cover versions already on `main`.
- **Release rebuild** deletes a draft that was never sent and builds it again
  from `main` (use it when the code of a draft changed). It refuses a published
  release, one marked as sent, an existing tag, or a version the store already
  serves.
- **Release record send** writes "Sent to the Chrome Web Store on …" on a release that was uploaded by hand, so it can no longer be rebuilt.
- **Release notes** rewrites a release's notes to list only the pull requests
  merged after a given commit or tag.

Scheduled workflows run only from the default branch, so all of these live on
`main`. Set the repository variable `BULK_STORE_ID` (or the `storeId` in
`scripts/release-products.json`) to Bulk Download's store id. Bulk Download is
built without a manifest `key` for the store (`npm run bulk:zip:store`), because
the store rejects a key on the first upload. Nothing publishes before the store
serves the version.

Website (KAN-42): see [Website](#website). When the publish job publishes a
release, it also starts **Deploy site**, so the page follows by itself.

## Formula watch

The long-chat light relies on official Claude pages listed in
`docs/formula-sources.json`. The Formula watch action checks them every Monday
and opens an issue labelled `formula-watch` when they change. Handle the issue
by reviewing the formula in [features/long-chat-light.md](features/long-chat-light.md).

## Checklist for a release

- [ ] Stage 2 passed on the real sites with the zip from `develop`
- [ ] `version` bumped; zip stored in the project files
- [ ] PR `develop` → `main` merged, CI green
- [ ] Store listing and privacy answers still true (permissions, data)
- [ ] Store screenshots and videos regenerated (EN and ES) and showing the new features
- [ ] Zip from the draft release uploaded and submitted for review (Store upload or by hand, noted on the release)
- [ ] Draft GitHub release exists (made when the version reached `main`); it publishes itself once the store serves the version
- [ ] Landing page for the version prepared (texts in English and Spanish, images if the interface changed); it goes public by itself when the release is published
- [ ] Jira tickets moved to Done
