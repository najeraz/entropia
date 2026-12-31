// SPDX-License-Identifier: GPL-3.0-only
/**
 * The Markdown and PDF buttons at the foot of the panel keep a gap between them (and from the
 * long-chat light), in the normal and the expanded panel. They once lost it when the style that
 * laid the row out went with the old chat menu.
 */
import { type BrowserContext, type Page, expect, test } from '@playwright/test';
import { launch, openPanel, serve } from './helpers';
import { CLAUDE_ID } from './sites';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const chrome: any;

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

const NOW = 1_700_000_000_000;

async function setup(): Promise<Page> {
  context = await launch();
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker');
  await sw.evaluate(
    (d) => chrome.storage.local.set({ entropia: d }),
    {
      schemaVersion: 1,
      folders: { f1: { id: 'f1', name: 'Trabajo', parentId: null, order: 0, createdAt: NOW, updatedAt: NOW } },
      items: { c1: { id: 'c1', kind: 'chat', platform: 'claude', externalId: CLAUDE_ID, url: `https://claude.ai/chat/${CLAUDE_ID}`, title: 'Plan del viaje', folderId: 'f1', order: 0, createdAt: NOW, updatedAt: NOW } },
    },
  );
  await serve(context, 'https://claude.ai', 'Chat - Claude', '<div data-testid="user-message">Hi</div>');
  const page = await context.newPage();
  await page.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  await openPanel(page);
  return page;
}

async function expectSpaced(page: Page) {
  await page.locator('.panel .panel-footer').screenshot({ path: '/tmp/export-buttons.png' });
  const buttons = page.locator('.panel .foot-actions .foot-button');
  await expect(buttons).toHaveCount(2);
  const [save, exp] = await Promise.all([buttons.nth(0).boundingBox(), buttons.nth(1).boundingBox()]);
  expect(save && exp).toBeTruthy();
  // Side by side on one row, with room between them.
  expect(Math.abs(save!.y - exp!.y)).toBeLessThan(4);
  expect(exp!.x - (save!.x + save!.width)).toBeGreaterThanOrEqual(4);
  // Export opens a small menu with the two formats, each its own row.
  await buttons.nth(1).click();
  const items = page.getByRole('menuitem');
  await expect(items).toHaveText(['Markdown', 'PDF']);
  const [md, pdf] = await Promise.all([items.nth(0).boundingBox(), items.nth(1).boundingBox()]);
  expect(pdf!.y).toBeGreaterThanOrEqual(md!.y + md!.height);
  // The light (when it shows) is a separate item with room around it.
  const light = page.locator('.panel .foot-last .long-chat');
  const migrate = page.locator('.panel .foot-last .migrate');
  if ((await light.count()) && (await migrate.count())) {
    const [l, m] = await Promise.all([light.boundingBox(), migrate.boundingBox()]);
    expect(m!.x).toBeGreaterThanOrEqual(l!.x + l!.width);
  }
}

test('Save and Export keep a gap between them at the foot of the panel', async () => {
  const page = await setup();
  await expectSpaced(page);
});

test('and keep it when the panel is expanded', async () => {
  const page = await setup();
  await page.getByRole('button', { name: /^(Expand|Expandir)$/ }).click();
  await expect(page.locator('.panel.expanded')).toBeVisible();
  await expectSpaced(page);
});
