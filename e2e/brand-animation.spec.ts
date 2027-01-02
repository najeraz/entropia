// SPDX-License-Identifier: GPL-3.0-only
/**
 * The logo animation: clicking "Entropía" runs the nebula (dark panel) or the
 * gas (light panel) for a few seconds and gives its canvas back; it does not
 * run when animations are off or the system asks for less motion.
 */
import { type BrowserContext, expect, test } from '@playwright/test';
import { launch, openPanel, serve } from './helpers';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const chrome: any;

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

async function setup(background = '#fff') {
  context = await launch(['--enable-unsafe-swiftshader', '--use-angle=swiftshader']);
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker');
  await serve(context, 'https://claude.ai', 'Claude', `<style>body{background:${background}}</style><p>hi</p>`);
  const page = await context.newPage();
  await page.goto('https://claude.ai/');
  await openPanel(page);
  return { page, sw };
}

test('on a dark panel the word runs the nebula, which stays clear of the buttons', async () => {
  const { page } = await setup('#1f1f1f');
  await page.locator('.brand').click();
  const nebula = page.locator('.brand-nebula');
  await expect(nebula).toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator('.brand-gas')).toHaveCount(0);
  // What the clip leaves visible ends at 212 px: the header's buttons start after it.
  const right = await nebula.evaluate((el) => el.getBoundingClientRect().right - el.closest('.brand-art')!.getBoundingClientRect().left - 6);
  expect(right).toBe(212);
  await expect(nebula).toHaveCount(0, { timeout: 60_000 });
  await expect(page.locator('.brand-word')).toBeVisible();
});

test('a change of theme ends the run', async () => {
  const { page } = await setup('#1f1f1f');
  await page.locator('.brand').click();
  await expect(page.locator('.brand-nebula')).toHaveCount(1, { timeout: 10_000 });
  await page.evaluate(() => (document.body.style.background = '#fff'));
  await expect(page.locator('.panel')).toHaveClass(/theme-light/);
  await expect(page.locator('.brand-nebula')).toHaveCount(0, { timeout: 2000 });
});

test('on a light panel clicking the word runs the gas once and then leaves only the word', async () => {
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
  await expect(page.locator('.brand-art canvas')).toHaveCount(1);
});

test('it does not run when the system asks for less motion', async () => {
  const { page } = await setup();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('.brand').click();
  await page.waitForTimeout(1500);
  await expect(page.locator('.brand-art canvas')).toHaveCount(1);
});
