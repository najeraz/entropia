// SPDX-License-Identifier: GPL-3.0-only
/** The panel's Expand button: it fills the right side of the page and remembers how it was left. */
import { type BrowserContext, expect, test } from '@playwright/test';
import { launch, openPanel, serve } from './helpers';
import { CLAUDE_ID } from './sites';

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

test('expand fills the right side top to bottom, shrinks back, and is remembered', async () => {
  context = await launch();
  await serve(context, 'https://claude.ai', 'Chat - Claude', '<div data-testid="user-message">Hi</div>');
  const page = await context.newPage();
  await page.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  await openPanel(page);
  const vp = page.viewportSize()!;
  const small = (await page.locator('.panel').boundingBox())!;
  expect(small.height).toBeLessThan(vp.height - 40);

  const button = page.getByRole('button', { name: /^(Expand|Expandir)$/ });
  await button.click();
  await expect.poll(async () => (await page.locator('.panel').boundingBox())!.height).toBe(vp.height);
  const big = (await page.locator('.panel').boundingBox())!;
  expect(big.y).toBe(0);
  expect(big.x + big.width).toBe(vp.width);
  expect(big.width).toBeGreaterThan(small.width);
  // The page makes room instead of being covered.
  const bodyWidth = () => page.evaluate(() => document.body.getBoundingClientRect().width);
  await expect.poll(bodyWidth).toBeLessThanOrEqual(vp.width - big.width);
  await page.screenshot({ path: 'test-results/panel-expanded.png' });

  // Remembered after a reload.
  await page.reload();
  await page.locator('.panel').waitFor();
  await expect.poll(async () => (await page.locator('.panel').boundingBox())!.height).toBe(vp.height);

  await page.getByRole('button', { name: /^(Make smaller|Hacer más chico)$/ }).click();
  await expect.poll(async () => (await page.locator('.panel').boundingBox())!.height).toBeLessThan(vp.height - 40);
  // The page gets its width back.
  await expect.poll(bodyWidth).toBeGreaterThan(vp.width - 40);
});

test('on a narrow window the panel stays on top and the page keeps its width', async () => {
  context = await launch();
  await serve(context, 'https://claude.ai', 'Chat - Claude', '<div data-testid="user-message">Hi</div>');
  const page = await context.newPage();
  await page.setViewportSize({ width: 900, height: 700 });
  await page.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  await openPanel(page);
  await page.getByRole('button', { name: /^(Expand|Expandir)$/ }).click();
  await expect(page.locator('.panel.expanded')).toBeVisible();
  const width = await page.evaluate(() => document.body.getBoundingClientRect().width);
  expect(width).toBeGreaterThan(860);
});

test('a site laid out with 100vw is squeezed too, and gets its sizes back', async () => {
  context = await launch();
  await serve(
    context,
    'https://claude.ai',
    'Chat - Claude',
    '<style>body{margin:0}.app{width:100vw;height:300px;background:#eee}.main{margin-left:200px;width:calc(100vw - 200px);background:#ddd}</style><div class="app"><div class="main" data-testid="user-message">Hi</div></div>',
  );
  const page = await context.newPage();
  await page.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  await openPanel(page);
  const right = () => page.evaluate(() => Math.round(document.querySelector('.main')!.getBoundingClientRect().right));
  expect(await right()).toBe(1280);
  await page.getByRole('button', { name: /^(Expand|Expandir)$/ }).click();
  await expect.poll(right).toBeLessThanOrEqual(1280 - 460 + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.getByRole('button', { name: /^(Make smaller|Hacer más chico)$/ }).click();
  await expect.poll(right).toBe(1280);
});
