// SPDX-License-Identifier: GPL-3.0-only
/**
 * Migration to Gemini, Copilot and Grok. The real sites need a sign-in or
 * the optional permission, so this checks the two halves separately: the
 * fill function on local copies of each prompt box (Quill for Gemini,
 * ProseMirror for Grok, a controlled textarea for Copilot), and the
 * extension's migrate page when the permission has not been granted.
 */
import { type BrowserContext, type Page, expect, test } from '@playwright/test';
import { fillPrompt, showBanner } from '../src/lib/migrate/fill';
import { launch, serve } from './helpers';

/** Runs fillPrompt inside the page, as chrome.scripting does. */
const fill = (page: Page, selectors: string[], text: string, timeout: number) =>
  page.evaluate(
    ({ src, args }) => (new Function(`return ${src}`)() as (...a: unknown[]) => Promise<{ ok: boolean }>)(...args).then((r) => r.ok),
    { src: fillPrompt.toString(), args: [selectors, text, timeout] },
  );

let context: BrowserContext;
test.beforeAll(async () => {
  context = await launch();
});
test.afterAll(async () => {
  await context.close();
});

const LONG = 'línea de prueba\n'.repeat(2000);

/** An editor that only reacts to paste, like Quill and ProseMirror. */
const PASTE_EDITOR = `<div id="box" contenteditable="true" role="textbox" style="min-height:40px"></div>
<script>
  box.addEventListener('paste', (e) => {
    e.preventDefault();
    box.textContent = e.clipboardData.getData('text/plain');
  });
</script>`;

/** A textarea whose value is mirrored by a framework: plain .value = is lost. */

test('fills a paste-driven rich editor with long text', async () => {
  await serve(context, 'https://grok.com', 'Grok', PASTE_EDITOR);
  const page = await context.newPage();
  await page.goto('https://grok.com/');
  const ok = await fill(page, ['#box'], LONG, 2000);
  expect(ok).toBe(true);
  expect(await page.locator('#box').textContent()).toBe(LONG);
  await page.close();
});

test('fills a textarea through the native setter', async () => {
  await serve(context, 'https://copilot.microsoft.com', 'Copilot', `<textarea id="userInput"></textarea>`);
  const page = await context.newPage();
  await page.goto('https://copilot.microsoft.com/');
  expect(await fill(page, ['textarea#userInput'], 'hola', 2000)).toBe(true);
  expect(await page.inputValue('#userInput')).toBe('hola');
  await page.close();
});

test('waits for a box that appears late, and gives up when there is none', async () => {
  await serve(
    context,
    'https://gemini.google.com',
    'Gemini',
    `<script>setTimeout(() => document.body.insertAdjacentHTML('beforeend', '<div id=\\'box\\' contenteditable=\\'true\\' role=\\'textbox\\' style=\\'min-height:40px\\'></div>'), 800)</script>`,
  );
  const page = await context.newPage();
  await page.goto('https://gemini.google.com/app');
  const late = fill(page, ['#box'], 'x', 3000);
  // The inserted editor has no paste handler: execCommand fallback fills it.
  expect(await late).toBe(true);
  // Nothing like a message box on the page: it gives up.
  await page.setContent('<p>no editor here</p>');
  expect(await fill(page, ['#nothing'], 'x', 500)).toBe(false);
  await page.close();
});

test('fills again when the site wipes the box while it finishes starting (signed-in Gemini)', async () => {
  // The app clears the box once at 1 s, then replaces it by a new one at 2 s.
  await serve(
    context,
    'https://gemini.google.com',
    'Gemini',
    `${PASTE_EDITOR}<script>
      setTimeout(() => (box.textContent = ''), 1000);
      setTimeout(() => {
        const old = document.getElementById('box');
        const fresh = old.cloneNode(false);
        fresh.id = 'box';
        fresh.addEventListener('paste', (e) => { e.preventDefault(); fresh.textContent = e.clipboardData.getData('text/plain'); });
        old.replaceWith(fresh);
      }, 2000);
    </script>`,
  );
  const page = await context.newPage();
  await page.goto('https://gemini.google.com/app');
  expect(await fill(page, ['#box'], 'resumen', 15000)).toBe(true);
  await page.waitForTimeout(2500);
  expect(await page.locator('#box').textContent()).toBe('resumen');
  await page.close();
});

test('the report banner shows on the destination page and can be copied', async () => {
  await serve(context, 'https://gemini.google.com', 'Gemini', '<p>hi</p>');
  const page = await context.newPage();
  await page.goto('https://gemini.google.com/app');
  await page.evaluate(
    ({ src, text }) => (new Function(`return ${src}`)() as (t: string) => void)(text),
    { src: showBanner.toString(), text: 'Entropía 0.8.3\nattempt 1: ok' },
  );
  await expect(page.locator('#entropia-report')).toContainText('attempt 1: ok');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('#entropia-report')).toHaveCount(0);
  await page.close();
});

test('a box that already has text, and adds on paste, ends with the text once', async () => {
  await serve(
    context,
    'https://copilot.com',
    'Copilot',
    `<div id="box" contenteditable="true" role="textbox" style="min-height:40px">texto previo</div>
<script>box.addEventListener('paste', (e) => { e.preventDefault(); box.textContent += e.clipboardData.getData('text/plain'); });</script>`,
  );
  const page = await context.newPage();
  await page.goto('https://copilot.com/home');
  expect(await fill(page, ['#box'], 'resumen del chat', 8000)).toBe(true);
  expect(await page.locator('#box').textContent()).toBe('resumen del chat');
  await page.close();
});

test('does not press send',
 async () => {
  await serve(context, 'https://grok.com', 'Grok', `${PASTE_EDITOR}<button id="send" onclick="window.sent=1">Send</button>`);
  const page = await context.newPage();
  await page.goto('https://grok.com/');
  await fill(page, ['#box'], 'x', 2000);
  expect(await page.evaluate(() => (window as unknown as { sent?: number }).sent)).toBeUndefined();
  await page.close();
});

test('migrate page asks for the permission instead of opening the site', async () => {
  let [sw] = context.serviceWorkers();
  sw ??= await context.waitForEvent('serviceworker');
  const id = new URL(sw.url()).host;
  await sw.evaluate(() => (globalThis as any).chrome.storage.session.set({ 'migrate:job1': { dest: 'gemini', text: 'resumen del chat' } }));
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/migrate.html#job1`);
  await expect(page.locator('#allow')).toBeVisible();
  await expect(page.locator('#allow')).toContainText('Gemini');
  await expect(page.locator('#copy')).toBeVisible();
  // Nothing was opened.
  expect(context.pages().filter((p) => p.url().includes('gemini'))).toHaveLength(0);
  await page.close();
});

test('migrate page says so when the job is gone', async () => {
  let [sw] = context.serviceWorkers();
  sw ??= await context.waitForEvent('serviceworker');
  const id = new URL(sw.url()).host;
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/migrate.html#nope`);
  await expect(page.locator('#status')).not.toBeEmpty();
  await expect(page.locator('#allow')).toBeHidden();
  await page.close();
});
