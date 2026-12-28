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
  await page.screenshot({ path: 'test-results/panel-expanded.png' });

  // Remembered after a reload.
  await page.reload();
  await page.locator('.panel').waitFor();
  await expect.poll(async () => (await page.locator('.panel').boundingBox())!.height).toBe(vp.height);

  await page.getByRole('button', { name: /^(Make smaller|Hacer más chico)$/ }).click();
  await expect.poll(async () => (await page.locator('.panel').boundingBox())!.height).toBeLessThan(vp.height - 40);
});
