// SPDX-License-Identifier: GPL-3.0-only
/**
 * Films the short demo video for the Chrome Web Store listing
 * (docs/store/assets/entropia-demo.mp4, 1280x800, no audio). The built
 * extension runs for real on the mock claude.ai and chatgpt.com pages used
 * for the screenshots (Claude, ChatGPT and Grok), starting from an empty profile.
 *
 * Usage: npm run build && node scripts/demo-video.mjs [en|es]
 * (default en; es films the Spanish UI and writes entropia-demo-es.mp4)
 * Requires Playwright with Chromium (not a project dependency) and ffmpeg.
 */
import { createRequire } from 'node:module';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { ID, TEXT, longConversation, mockGrokPage, mockPage, storeExtension, toolbarPage } from './store-assets.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(import.meta.dirname, '..');
const lang = process.argv[2] ?? 'en';
const out = join(root, `docs/store/assets/entropia-demo${lang === 'en' ? '' : `-${lang}`}.mp4`);
const tx = TEXT[lang];
const newFolderLabel = { en: /New folder/, es: /Nueva carpeta/ }[lang];
const searchTerm = { en: 'report', es: 'informe' }[lang];

const ext = await storeExtension();
const profile = await mkdtemp(join(tmpdir(), 'entropia-demo-'));
const videos = await mkdtemp(join(tmpdir(), 'entropia-demo-video-'));
const ctx = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  locale: lang,
  viewport: { width: 1280, height: 800 },
  recordVideo: { dir: videos, size: { width: 1280, height: 800 } },
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, `--lang=${lang}`],
});
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  await ctx.route('https://claude.ai/**', (route) => route.request().url().includes('/api/')
    ? route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(route.request().url().includes('/chat_conversations/') ? longConversation(tx.openClaude) : [{ uuid: 'org-1' }]),
    })
    : route.fulfill({
    contentType: 'text/html',
    body: mockPage({ title: `${tx.openClaude} - Claude`, site: 'claude.ai', accent: '#d97757', sidebar: tx.chats.claude, ids: ID.claude.map((id) => `/chat/${id}`), conv: tx.conv.claude, input: tx.input, dark: false }),
  }));
  await ctx.route('https://chatgpt.com/**', (route) => route.fulfill({
    contentType: 'text/html',
    body: mockPage({ title: tx.openChatgpt, site: 'chatgpt.com', accent: '#ececec', sidebar: tx.chats.chatgpt, ids: ID.chatgpt.map((id) => `/c/${id}`), conv: tx.conv.chatgpt, input: tx.input, dark: true }),
  }));
  await ctx.route('https://grok.com/**', (route) => route.fulfill({
    contentType: 'text/html',
    body: mockGrokPage({ title: tx.openGrok, sidebar: tx.chats.grok, ids: ID.grok, conv: tx.conv.grok, input: tx.input }),
  }));
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent('serviceworker');
  // A fresh install writes example folders; the demo starts from an empty profile.
  await pause(2000);
  await sw.evaluate(() => chrome.storage.local.remove(['entropia', 'entropia$', 'startHint', 'startHint$', 'startSeed', 'startSeed$']));
  const claudePage = mockPage({ title: tx.openClaude, site: 'claude.ai', accent: '#d97757', sidebar: tx.chats.claude, ids: ID.claude.map((id) => `/chat/${id}`), conv: tx.conv.claude, input: tx.input, dark: false });
  await ctx.route('https://toolbar.example/**', (route) => route.fulfill({
    contentType: 'text/html',
    body: toolbarPage(sw.url().split('/')[2], lang, claudePage.replace(/&/g, '&amp;').replace(/"/g, '&quot;')),
  }));
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  const box = async (sel) => (await page.locator(sel).first().boundingBox());
  const drag = async (fromSel, toSel) => {
    const f = await box(fromSel);
    const t = await box(toSel);
    await page.mouse.move(f.x + 60, f.y + f.height / 2, { steps: 15 });
    await page.mouse.down();
    await page.mouse.move(t.x + 80, t.y + t.height / 2, { steps: 50 });
    await pause(900);
    await page.mouse.up();
    await pause(1200);
  };
  const click = async (sel) => {
    const b = await box(sel);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 25 });
    await pause(300);
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  };
  const newFolder = async (name) => {
    await page.getByRole('button', { name: newFolderLabel }).click();
    await page.keyboard.type(name, { delay: 90 });
    await page.keyboard.press('Enter');
    await pause(900);
  };

  await page.goto(`https://claude.ai/chat/${ID.claude[0]}`);
  await pause(2000);
  await click('button.toggle');
  await page.locator('section.panel').waitFor();
  await pause(1500);
  await newFolder(tx.folders.work);
  await newFolder(tx.folders.research);
  await pause(500);
  await drag('aside a[data-chat="0"]', `.panel .row:has-text("${tx.folders.work}")`);
  await drag('aside a[data-chat="1"]', `.panel .row:has-text("${tx.folders.work}")`);
  await drag('aside a[data-chat="2"]', `.panel .row:has-text("${tx.folders.research}")`);
  await pause(1200);
  await page.locator('input.search-input').click();
  await page.keyboard.type(searchTerm, { delay: 120 });
  await pause(2000);
  await page.locator('input.search-input').fill('');
  await pause(800);
  // A long chat: measure it, then carry it to a new chat on another site.
  await click('.long-chat');
  await page.locator('.long-chat[data-detail*="~"]').waitFor();
  await pause(2500);
  await click('.migrate .split-arrow');
  await page.locator('.migrate .menu').waitFor();
  await pause(2500);
  await click('.migrate .menu [role="menuitemradio"]:has-text("Gemini")');
  await pause(1500);
  await click('.migrate .split-arrow');
  await pause(800);
  // The same folders on the other site.
  await page.goto(`https://chatgpt.com/c/${ID.chatgpt[0]}`);
  await pause(1500);
  // The panel remembers it was open: only press the button when it is closed.
  if (!(await page.locator('section.panel').count())) await click('button.toggle');
  await page.locator('section.panel').waitFor();
  await pause(1500);
  await drag('aside a[data-chat="0"]', `.panel .row:has-text("${tx.folders.work}")`);
  await pause(2500);
  // Grok with the same folders and the menu of a saved chat.
  await page.goto(`https://grok.com/c/${ID.grok[0]}`);
  await pause(1500);
  if (!(await page.locator('section.panel').count())) await click('button.toggle');
  await page.locator('section.panel').waitFor();
  await pause(1500);
  // Grok's own list is dragged with the browser's native drag, which the recorder cannot film: use the footer's folder picker.
  await click('.panel select');
  await page.locator('.panel select').selectOption({ label: tx.folders.research });
  await pause(1500);
  const grokRow = page.locator('.panel .chats li', { hasText: tx.chats.grok[0] }).first();
  await grokRow.hover();
  await click('.panel .chats li:has-text("' + tx.chats.grok[0] + '") .chat-menu-wrap > button');
  await pause(2500);
  // The toolbar icon menu, with search.
  await page.goto('https://toolbar.example/');
  await pause(1500);
  await page.frameLocator('#popup').locator('#q').pressSequentially(searchTerm, { delay: 120 });
  await pause(3000);
  await ctx.close();
  const [webm] = (await readdir(videos)).filter((f) => f.endsWith('.webm'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(videos, webm), '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '28', '-movflags', '+faststart', out]);
  console.log('Video written to', out);
} finally {
  await ctx.close().catch(() => {});
  await rm(profile, { recursive: true, force: true });
  await rm(videos, { recursive: true, force: true });
  await rm(ext, { recursive: true, force: true });
}
