// SPDX-License-Identifier: GPL-3.0-only
/**
 * The logo animation: clicking "Entropía" runs the gas for a few seconds and
 * gives its canvas back; it does not run when animations are off or the system
 * asks for less motion.
 */
import { type BrowserContext, expect, test } from '@playwright/test';
import { launch, openPanel, serve } from './helpers';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const chrome: any;

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

async function setup() {
  context = await launch(['--enable-unsafe-swiftshader', '--use-angle=swiftshader']);
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker');
  await serve(context, 'https://claude.ai', 'Claude', '<p>hi</p>');
  const page = await context.newPage();
  await page.goto('https://claude.ai/');
  await openPanel(page);
  return { page, sw };
}

test('clicking the word runs the animation once and then leaves only the word', async () => {
  const { page } = await setup();
  await expect(page.locator('.brand-word')).toBeVisible();
  await expect(page.locator('.brand-gas')).toHaveCount(0);
  await page.locator('.brand').click();
  await expect(page.locator('.brand-gas')).toHaveCount(1, { timeout: 10_000 });
  // It lasts a few seconds and gives the canvas back.
  await expect(page.locator('.brand-gas')).toHaveCount(0, { timeout: 20_000 });
  await expect(page.locator('.brand-word')).toBeVisible();
});

test('it does not run when "Show animations" is off', async () => {
  const { page, sw } = await setup();
  await sw.evaluate(() => chrome.storage.local.set({ animations: false }));
  await page.locator('.brand').click();
  await page.waitForTimeout(1500);
  await expect(page.locator('.brand-gas')).toHaveCount(0);
});

test('it does not run when the system asks for less motion', async () => {
  const { page } = await setup();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('.brand').click();
  await page.waitForTimeout(1500);
  await expect(page.locator('.brand-gas')).toHaveCount(0);
});
