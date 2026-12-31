// SPDX-License-Identifier: GPL-3.0-only
/** The panel matches the page it sits on, and follows it when the page changes theme. */
import { type BrowserContext, expect, test } from '@playwright/test';
import { launch, openPanel, serve } from './helpers';

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

test('the panel is light on a light page, dark on a dark one, and follows a change', async () => {
  context = await launch();
  await serve(context, 'https://claude.ai', 'Claude', '<p>hi</p>');
  const page = await context.newPage();
  await page.goto('https://claude.ai/');
  await page.evaluate(() => (document.body.style.background = '#1f1f1f'));
  await openPanel(page);
  await expect(page.locator('.panel')).not.toHaveClass(/theme-light/);
  await expect(page.locator('.panel')).toHaveCSS('background-color', 'rgb(31, 31, 31)');
  await page.evaluate(() => (document.body.style.background = '#faf9f5'));
  await expect(page.locator('.panel')).toHaveClass(/theme-light/);
  await expect(page.locator('.panel')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(page.locator('.panel')).toHaveCSS('color', 'rgb(31, 31, 31)');
});
