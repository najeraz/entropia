// Checks the official Claude help pages that the long-chat formula relies on.
// Exit codes: 0 = nothing changed, 1 = the pages changed, 2 = a page could not be read.
// Run with `--update` to rewrite the snapshot after a person reviewed the change.
import { readFile, writeFile } from 'node:fs/promises';

const SNAPSHOT = new URL('../docs/formula-sources.json', import.meta.url);

const PAGES = [
  {
    id: 'context-window',
    url: 'https://support.claude.com/en/articles/8606394-how-large-is-the-context-window-on-paid-claude-plans',
    // Phrases that must stay on the page for the formula to still make sense.
    phrases: ['context window', 'automatically compacts', 'summarizes earlier messages'],
  },
  {
    id: 'usage-and-length-limits',
    url: 'https://support.claude.com/en/articles/11647753-understanding-usage-and-length-limits',
    phrases: ['context window', 'summarizes earlier messages', 'full chat history is preserved'],
  },
];

function toText(html) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;|&#39;|&rsquo;/g, "'")
    .replace(/\s+/g, ' ');
}

function windowSizes(text) {
  const found = new Set();
  for (const m of text.matchAll(/\b(\d+(?:\.\d+)?)\s?([KM]) tokens?\b/g)) found.add(`${m[1]}${m[2]}`);
  return [...found].sort();
}

async function read(page) {
  let res;
  try {
    res = await fetch(page.url, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (entropia-formula-check)' } });
  } catch (e) {
    return { error: `network error: ${e.message}` };
  }
  if (!res.ok) return { error: `HTTP ${res.status}` };
  const text = toText(await res.text());
  // A login wall, error page or empty shell is "unreadable", not "changed".
  if (text.length < 2000 || !/context window/i.test(text)) return { error: 'page loaded but has no readable article text' };
  return {
    sizes: windowSizes(text),
    missing: page.phrases.filter((p) => !text.toLowerCase().includes(p.toLowerCase())),
  };
}

const update = process.argv.includes('--update');
const snapshot = JSON.parse(await readFile(SNAPSHOT, 'utf8'));
const current = {};
const unreadable = [];
const changed = [];

for (const page of PAGES) {
  const r = await read(page);
  if (r.error) {
    unreadable.push(`${page.id}: ${r.error} (${page.url})`);
    continue;
  }
  current[page.id] = r.sizes;
  if (r.missing.length) changed.push(`${page.id}: missing phrases ${JSON.stringify(r.missing)}`);
  const before = snapshot.pages[page.id] ?? [];
  const gone = before.filter((s) => !r.sizes.includes(s));
  const added = r.sizes.filter((s) => !before.includes(s));
  if (gone.length || added.length) changed.push(`${page.id}: window sizes changed, removed ${JSON.stringify(gone)}, added ${JSON.stringify(added)}`);
}

if (unreadable.length) {
  console.log('UNREADABLE (the check could not run; this does not mean the facts changed):');
  unreadable.forEach((l) => console.log(' - ' + l));
  process.exit(2);
}
if (update) {
  snapshot.pages = current;
  await writeFile(SNAPSHOT, JSON.stringify(snapshot, null, 2) + '\n');
  console.log('Snapshot updated.');
  process.exit(0);
}
if (changed.length) {
  console.log('CHANGED (re-check the long-chat formula, see docs/features/long-chat-formula-watch.md):');
  changed.forEach((l) => console.log(' - ' + l));
  process.exit(1);
}
console.log('OK: sources match the snapshot.');
