// SPDX-License-Identifier: GPL-3.0-only
// Store screenshots (1280x800, EN and ES) of the Bulk Download companion, with the real
// extensions loaded together on a local copy of claude.ai. Needs `npm run build` and
// `npm run bulk:build`. Output: docs/store/assets/bulk-screenshot-<n>-<lang>.png
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { ID, TEXT, mockPage, seedData, storeExtension } from './store-assets.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(import.meta.dirname, '..');
const outDir = join(root, 'docs/store/assets');
const bulkPath = join(root, '.output/bulk-download/chrome-mv3');
const BULK_ID = 'hfogjhdlffkbngachekhdilkjmjkobif';
const CAPTIONS = {
  en: ['Update the chats of a folder in one click', 'Slow on purpose, so the sites are not strained'],
  es: ['Actualiza los chats de una carpeta con un clic', 'Lento a propósito, para no forzar los sitios'],
};
const ROOT = '00000000-0000-4000-8000-000000000000';

async function shoot(lang) {
  const tx = TEXT[lang];
  const ent = await storeExtension();
  const exts = `${ent},${bulkPath}`;
  const profile = await mkdtemp(join(tmpdir(), 'bulk-shots-'));
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium', viewport: { width: 1000, height: 625 }, deviceScaleFactor: 1.28, locale: lang,
    args: [`--disable-extensions-except=${exts}`, `--load-extension=${exts}`, `--lang=${lang}`],
  });
  try {
    const sws = () => ctx.serviceWorkers();
    const find = async (bulk) => sws().find((s) => s.url().includes(BULK_ID) === bulk) ?? (await ctx.waitForEvent('serviceworker', (s) => s.url().includes(BULK_ID) === bulk));
    const sw = await find(false);
    const bulk = await find(true);
    await new Promise((r) => setTimeout(r, 1500));
    await sw.evaluate((d) => chrome.storage.local.set({ entropia: d, entropia$: { v: 1 } }), seedData(tx));
    await bulk.evaluate(() => chrome.storage.local.set({ noticeAccepted: 2 }));
    const conv = (name) => ({ name, current_leaf_message_uuid: 'a1', chat_messages: [
      { uuid: 'a0', parent_message_uuid: ROOT, sender: 'human', created_at: '2026-12-24T10:00:00Z', content: [{ type: 'text', text: `${name}` }] },
      { uuid: 'a1', parent_message_uuid: 'a0', sender: 'assistant', created_at: '2026-12-24T10:01:00Z', content: [{ type: 'text', text: `${name}` }] }] });
    await ctx.route('https://claude.ai/**', (route) => {
      const url = route.request().url();
      if (url.includes('/api/')) {
        const id = ID.claude.find((i) => url.includes(i));
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify(url.includes('/chat_conversations/') ? conv(tx.chats.claude[ID.claude.indexOf(id)] ?? 'chat') : [{ uuid: 'org-1' }]) });
      }
      return route.fulfill({ contentType: 'text/html', body: mockPage({ title: `${tx.openClaude} - Claude`, site: 'claude.ai', accent: '#d97757', sidebar: tx.chats.claude, ids: ID.claude.map((i) => `/chat/${i}`), conv: tx.conv.claude, input: tx.input, dark: false }) });
    });
    const page = await ctx.newPage();
    await page.goto(`https://claude.ai/chat/${ID.claude[0]}`);
    await page.locator('button.toggle').waitFor();
    await page.waitForTimeout(600);
    if (!(await page.locator('section.panel').count())) await page.locator('button.toggle').click();
    await page.locator('section.panel').waitFor();
    const shot = async (n) => {
      await page.evaluate((text) => {
        document.getElementById('store-caption')?.remove();
        const style = document.createElement('style');
        style.textContent = '.top{visibility:hidden}';
        const cap = document.createElement('div');
        cap.id = 'store-caption';
        cap.textContent = text;
        cap.style.cssText = 'position:fixed;left:0;right:0;top:0;height:77px;z-index:2147483647;background:#0B0D11;color:#F7F9FB;font:700 30px system-ui,sans-serif;display:flex;align-items:center;justify-content:center';
        document.head.append(style);
        document.body.append(cap);
      }, CAPTIONS[lang][n - 1]);
      await page.screenshot({ path: join(outDir, `bulk-screenshot-${n}-${lang}.png`) });
    };
    const row = page.locator('.panel .row', { hasText: tx.folders.work }).first();
    await row.hover();
    await row.locator('button.chat-action').first().click();
    await page.locator('[role=menuitem]').first().waitFor();
    await page.waitForTimeout(400);
    await shot(1);
    await page.getByRole('menuitem', { name: /^(Update chats|Actualizar chats)/ }).click();
    await page.locator('.panel-header .bulk-pill').waitFor({ timeout: 15000 });
    await page.locator('.panel-header .bulk-pill').click();
    await page.locator('.help').waitFor();
    await page.locator('.help', { hasText: /[1-9] (of|de) [1-9]/ }).waitFor({ timeout: 20000 });
    await page.waitForTimeout(300);
    await shot(2);
  } finally {
    await ctx.close();
    await rm(profile, { recursive: true, force: true });
    await rm(ent, { recursive: true, force: true });
  }
}

await mkdir(outDir, { recursive: true });
for (const lang of (process.env.STORE_LANGS ?? 'en,es').split(',')) await shoot(lang);
console.log('Bulk screenshots written to', outDir);
