# Publishing on the Chrome Web Store

Step by step for the first submission (Jira KAN-24). Everything to paste is in
[listing.md](listing.md) and [privacy-practices.md](privacy-practices.md).

## 1. Make the privacy policy public

The store needs a public privacy policy URL.

1. Make the repository public: GitHub › Settings › General › Danger zone ›
   Change visibility › Public. (GitHub Pages on a private repository needs a
   paid plan.)
2. Turn on Pages: Settings › Pages › Build and deployment › Source: "Deploy
   from a branch" › Branch `main`, folder `/docs` › Save.
3. After a minute, open <https://najeraz.github.io/entropia/privacy> and check
   that the policy loads.

## 2. Create the developer account (once)

1. Go to the [Chrome Web Store developer dashboard](https://chrome.google.com/webstore/devconsole)
   with the Google account that will own the extension. It must have 2-step
   verification on.
2. Accept the developer agreement and pay the one-time 5 USD registration fee.
3. In **Account**, set the publisher name (for example "Entropía"), verify the
   contact email and fill in the trader / non-trader declaration (EU). Choose
   honestly: a free hobby project is usually "non-trader"; if a paid version
   is sold later, update it to "trader".

## 3. Upload the package

1. In the dashboard: **Items › New item** and upload
   `entropia-<version>-chrome.zip` (from the project files or `npm run zip`).
   The manifest version must be higher than any version uploaded before.
2. The dashboard opens the item's draft.

## 4. Store listing tab

1. The summary comes from the manifest. Paste the English **detailed
   description** from [listing.md](listing.md#english).
2. Category: Productivity › Tools. Language: English.
3. Upload the store icon (`public/icon/128.png`), the small promo tile
   (`docs/store/assets/promo-tile-440x280-en.png`) and screenshots
   `screenshot-1-en.png` to `screenshot-5-en.png`.
4. Homepage URL and support URL from the table in
   [listing.md](listing.md#common-fields).
5. Add Spanish (**Add a language** › Español) and repeat with the Spanish
   description and the `-es` images.
6. Save draft.

## 5. Privacy practices tab

Paste the single purpose, the permission justifications (storage, the two sites, scripting and the optional sites), choose "No,
I am not using remote code", check the data types and the three
certifications, and enter the privacy policy URL, all from
[privacy-practices.md](privacy-practices.md). Save draft.

## 6. Distribution tab

- Payments: Free.
- Visibility: Public (or Unlisted for a first quiet release that only people
  with the link can find).
- Regions: all regions.

## 7. Submit

1. Click **Submit for review**. Leave "Publish automatically after review"
   on, or turn it off to publish by hand.
2. Review usually takes from a few days to a few weeks; host permissions can
   make it longer. If it is rejected, the email says which policy failed:
   fix the text or the package and resubmit.
3. When it is published, add the store link to the README and move KAN-24 to
   Done.

## Later updates

Bump `version` in `package.json`, run `npm run zip`, then in the dashboard open
the item › **Package › Upload new package** and submit for review again.
Update the listing and privacy practices if a permission or data flow changed.
