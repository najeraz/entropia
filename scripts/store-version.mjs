// SPDX-License-Identifier: GPL-3.0-only
// Prints the version of an extension that is currently published in the Chrome
// Web Store, using Chrome's public update endpoint (no credentials needed).
// Prints nothing and exits 0 when the store does not know the item (yet).
// Usage: node scripts/store-version.mjs <extension-id>
const id = process.argv[2];
if (!/^[a-p]{32}$/.test(id ?? '')) {
  console.error('Usage: node scripts/store-version.mjs <32-letter extension id>');
  process.exit(2);
}
const url =
  'https://clients2.google.com/service/update2/crx?response=updatecheck' +
  '&prodversion=130.0.0.0&acceptformat=crx3&x=' +
  encodeURIComponent(`id=${id}&uc`);
const res = await fetch(url);
if (!res.ok) {
  console.error(`Update endpoint answered ${res.status}`);
  process.exit(1);
}
const xml = await res.text();
const match = xml.match(/<updatecheck\b[^>]*\bversion="([\d.]+)"/);
if (match) console.log(match[1]);
