# Chrome Web Store API: one-time setup

The **Store upload** workflow sends a release zip to the Chrome Web Store and
submits it for review, using the Chrome Web Store API v2 and a Google service
account. It runs only when someone presses **Run workflow** (Actions › Store
upload), choosing the extension and the version.

Docs: [using the API](https://developer.chrome.com/docs/webstore/using-api),
[service accounts](https://developer.chrome.com/docs/webstore/service-accounts).

## One-time setup

1. Google Cloud Console: create or pick a project and enable **Chrome Web Store API**.
2. IAM › Service accounts: create one (no roles needed). Create a **JSON key** for it.
3. Chrome Web Store Developer Dashboard › **Account**: add the service account's
   email (only one service account per publisher).
4. Dashboard › Publisher › Settings: copy the **publisher ID**.
5. GitHub › repository Settings › Secrets and variables › Actions:
   - secret `CWS_SERVICE_ACCOUNT_JSON`: the whole JSON key file;
   - variable `CWS_PUBLISHER_ID`: the publisher ID;
   - variable `BULK_STORE_ID`: Bulk Download's item id, once it exists.
6. Delete the downloaded key file. Never put the key in chat, the repo or an issue.

Cost: enabling the API and creating a service account are free; the API
documentation lists no price or quota fee. (The one-time developer registration
fee is already paid.)

## What the workflow does

1. Downloads the zip and its `.sha256` from the GitHub release (the one built
   when the version reached `main`; it never rebuilds) and checks the hash and
   that the manifest version matches.
2. Refuses a version already sent (the release notes say so) or not newer than
   the store's.
3. Uploads, waits for the upload to finish, submits for review, and fails with
   the store's own error message if anything is rejected.
4. Appends to the release notes the send date, commit, SHA-256 and run link.
   When the store later serves the version, `release-publish.yml` publishes the
   release and adds the date it was seen live. The release therefore records
   exactly what was sent, when it was sent and when it went live.

## What the API does not cover (do it by hand in the dashboard)

- **Creating a new item.** The first version of an extension is uploaded by hand
  (Bulk Download 0.1.0), with its listing and privacy tabs completed.
- **Store texts, screenshots, videos, promo tile, privacy answers and
  permission justifications.** They are edited only in the dashboard. Use the
  versioned texts in this folder as the source and save them before uploading.
- Visibility changes need one manual publish in the dashboard.

For manual uploads, upload the zip from the GitHub release (same SHA-256) and
add the line "Sent to the Chrome Web Store on <date> …" to the release notes.
