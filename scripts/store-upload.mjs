// SPDX-License-Identifier: GPL-3.0-only
// Uploads a zip to the Chrome Web Store and submits it for review, using the
// Chrome Web Store API v2 and a Google service account.
// Usage: node scripts/store-upload.mjs <zip> <extension-id>
// Env:   CWS_SERVICE_ACCOUNT_JSON (service account key), CWS_PUBLISHER_ID
// Exits non-zero, with the store's own message, if anything is rejected.
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';

const [zipPath, itemId] = process.argv.slice(2);
const { CWS_SERVICE_ACCOUNT_JSON: keyJson, CWS_PUBLISHER_ID: publisher } = process.env;
if (!zipPath || !itemId || !keyJson || !publisher) {
  console.error('Usage: node scripts/store-upload.mjs <zip> <extension-id> (needs CWS_SERVICE_ACCOUNT_JSON and CWS_PUBLISHER_ID)');
  process.exit(2);
}

const b64 = (v) => Buffer.from(v).toString('base64url');

async function accessToken() {
  const key = JSON.parse(keyJson);
  const now = Math.floor(Date.now() / 1000);
  const head = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64(
    JSON.stringify({
      iss: key.client_email,
      scope: 'https://www.googleapis.com/auth/chromewebstore',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3300,
    }),
  );
  const sig = createSign('RSA-SHA256').update(`${head}.${claims}`).sign(key.private_key, 'base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${head}.${claims}.${sig}`,
    }),
  });
  const body = await res.json();
  if (!res.ok) fail('Could not get an access token', body);
  return body.access_token;
}

function fail(what, detail) {
  console.error(`${what}: ${typeof detail === 'string' ? detail : JSON.stringify(detail, null, 2)}`);
  process.exit(1);
}

const token = await accessToken();
const auth = { authorization: `Bearer ${token}` };
const item = `publishers/${publisher}/items/${itemId}`;

async function call(url, init = {}) {
  const res = await fetch(url, { ...init, headers: { ...auth, ...init.headers } });
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  if (!res.ok) fail(`The store answered ${res.status} for ${url.split('?')[0]}`, body);
  return body;
}

console.log(`Uploading ${zipPath} to ${itemId}…`);
let up = await call(`https://chromewebstore.googleapis.com/upload/v2/${item}:upload`, {
  method: 'POST',
  body: readFileSync(zipPath),
});
for (let i = 0; up.uploadState === 'IN_PROGRESS' && i < 30; i++) {
  await new Promise((r) => setTimeout(r, 10_000));
  up = await call(`https://chromewebstore.googleapis.com/v2/${item}:fetchStatus`);
}
console.log('Upload result:', JSON.stringify(up));
if (up.uploadState && up.uploadState !== 'SUCCEEDED' && up.uploadState !== 'SUCCESS') {
  fail(`The store did not accept the package (uploadState ${up.uploadState})`, up);
}

const pub = await call(`https://chromewebstore.googleapis.com/v2/${item}:publish`, { method: 'POST' });
console.log('Submitted for review:', JSON.stringify(pub));
