// SPDX-License-Identifier: GPL-3.0-only
/**
 * Toolbar menu: pausing an AI hides its panel at once and keeps the saved
 * data, "Settings" shows every AI with its state in words, and the nebula
 * obeys the "Show animations" switch.
 */
import { type BrowserContext, expect, test } from '@playwright/test';
import { launch, serve } from './helpers';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const chrome: any;

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

async function setup() {
  context = await launch();
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker');
  const id = new URL(sw.url()).host;
  await serve(context, 'https://claude.ai', 'Claude', '<p>hi</p>');
  const site = await context.newPage();
  await site.goto('https://claude.ai/');
  await site.locator('entropia-root').waitFor({ state: 'attached' });
  const menu = async () => {
    const page = await context.newPage();
    await page.addInitScript(() => {
      const query = chrome.tabs.query.bind(chrome.tabs);
      chrome.tabs.query = async () => {
        const [tab] = await query({ url: 'https://claude.ai/*' });
        return tab ? [tab] : [{ id: 1, url: 'https://claude.ai/' }];
      };
    });
    await page.goto(`chrome-extension://${id}/popup.html`);
    await expect(page.locator('#sites .status')).toBeVisible();
    return page;
  };
  return { site, menu, sw };
}

test('"Pause here" hides the panel on that AI, "Activate here" brings it back, and the data stays', async () => {
  const { site, menu, sw } = await setup();
  await expect(site.locator('button.toggle')).toBeVisible();
  const before = await sw.evaluate(async () => (await chrome.storage.local.get('entropia')).entropia);
  let page = await menu();
  await expect(page.locator('#sites .status')).toContainText(/Active on Claude|Activo en Claude/);
  await page.getByRole('button', { name: /Pause here|Pausar aquí/ }).click();
  await expect(page.locator('#sites .status')).toContainText(/Paused on Claude|Pausado en Claude/);
  // The panel is gone without reloading the page.
  await expect(site.locator('button.toggle')).toHaveCount(0);
  // Nothing saved was touched.
  expect(await sw.evaluate(async () => (await chrome.storage.local.get('entropia')).entropia)).toEqual(before);

  page = await menu();
  await expect(page.locator('#sites .status')).toContainText(/Paused on Claude|Pausado en Claude/);
  await page.getByRole('button', { name: /Activate here|Activar aquí/ }).click();
  await expect(site.locator('button.toggle')).toBeVisible();
});

test('Settings lists every AI with its state in words and switches them', async () => {
  const { site, menu } = await setup();
  const page = await menu();
  await page.getByRole('button', { name: /^Settings$|^Ajustes$/ }).click();
  const claude = page.locator('#cfglist li', { hasText: 'Claude' });
  await expect(claude.locator('.stt')).toHaveText(/On|Activado/);
  await expect(page.locator('#cfglist li', { hasText: 'Gemini' }).locator('.sub')).toHaveText(/Needs permission|Falta permiso/);
  await claude.getByRole('switch').click();
  await expect(claude.locator('.stt')).toHaveText(/Off|Desactivado/);
  await expect(site.locator('button.toggle')).toHaveCount(0);
  await claude.getByRole('switch').click();
  await expect(site.locator('button.toggle')).toBeVisible();
});

test('"Enable" on an AI that needs a permission opens its own page instead of the browser prompt alone', async () => {
  const { menu } = await setup();
  const page = await menu();
  await page.getByRole('button', { name: /^Settings$|^Ajustes$/ }).click();
  const opened = context.waitForEvent('page', (p) => /gemini-enable\.html/.test(p.url()) || p.url() === 'about:blank');
  await page.locator('#cfglist li', { hasText: 'Gemini' }).locator('.give').click();
  const tab = await opened;
  await expect.poll(() => tab.url()).toMatch(/gemini-enable\.html/);
  await expect(tab.locator('#allow')).toBeVisible();
  // Nothing is on until the person allows it there: it stays as "needs permission".
  await expect(page.locator('#cfglist li', { hasText: 'Gemini' }).locator('.sub')).toHaveText(/Needs permission|Falta permiso/);
  await expect(page.locator('#cfglist li', { hasText: 'Gemini' }).getByRole('switch')).toHaveAttribute('aria-checked', 'false');
});

test('an AI without its permission says "Enable" in the menu and opens the permission page; its Settings switch is disabled', async () => {
  const { menu } = await setup();
  const page = await menu();
  const row = page.locator('#sites li', { hasText: 'Gemini' });
  await expect(row.locator('.action')).toHaveText(/Enable|Activar/);
  await page.getByRole('button', { name: /^Settings$|^Ajustes$/ }).click();
  const gem = page.locator('#cfglist li', { hasText: 'Gemini' });
  await expect(gem.getByRole('switch')).toBeDisabled();
  await expect(gem.locator('.give')).toHaveText(/Enable|Activar/);
  // "Activate all" leaves it alone: no permission page opens.
  const before = context.pages().length;
  await page.getByRole('button', { name: /Activate all|Activar todas/ }).click();
  await page.waitForTimeout(500);
  expect(context.pages().filter((p) => /-enable\.html/.test(p.url()))).toHaveLength(0);
  expect(context.pages().length).toBe(before);
});

test('the foot has two links: the name opens the website, the version its release notes', async () => {
  const { menu } = await setup();
  const page = await menu();
  const version = await page.evaluate(() => chrome.runtime.getManifest().version);
  await expect(page.locator('.vrel').first()).toHaveAttribute('href', `https://github.com/najeraz/entropia/releases/tag/entropia-v${version}`);
  await expect(page.locator('.vsite').first()).toHaveAttribute('href', /^https:\/\/entropia\.javiernajera\.com\//);
});

test('the animations switch is remembered and its note says why the nebula is still', async () => {
  const { menu, sw } = await setup();
  const page = await menu();
  await page.getByRole('button', { name: /^Settings$|^Ajustes$/ }).click();
  const anim = page.getByRole('switch', { name: /Show animations|Mostrar animaciones/ });
  await expect(anim).toHaveAttribute('aria-checked', 'true');
  await anim.click();
  await expect(anim).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('#cfglist')).toContainText(/Off: the nebula is not shown|Apagado: no se muestra la nebulosa/);
  expect(await sw.evaluate(async () => (await chrome.storage.local.get('animations')).animations)).toBe(false);
});
