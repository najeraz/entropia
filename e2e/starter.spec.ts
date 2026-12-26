// SPDX-License-Identifier: GPL-3.0-only
/** First-run folders and hint on a fresh install, on a local copy of claude.ai. */
import { type BrowserContext, expect, test } from "@playwright/test";
import { folderRow, launch, openPanel, serve } from "./helpers";
import { CLAUDE_ID } from "./sites";

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

test("a fresh install has an example folder with one inside, and a hint", async () => {
  context = await launch([], true);
  await serve(context, "https://claude.ai", "Chat - Claude", '<div data-testid="user-message">Hi</div>');
  const page = await context.newPage();
  await page.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  await openPanel(page);

  await expect(folderRow(page, /My first folder|Mi primera carpeta/)).toBeVisible();
  await expect(folderRow(page, /One inside another|Una adentro de otra/)).toBeVisible();
  const hint = page.locator(".start-hint");
  await expect(hint).toBeVisible();
  await page.screenshot({ path: "test-results/starter.png" });

  // Saving the first chat removes the hint for good.
  await page.locator(".panel .assign select").selectOption({ index: 1 });
  await expect(hint).toHaveCount(0);
  await page.reload();
  // The panel is remembered open across reloads.
  await expect(page.locator(".panel")).toBeVisible();
  await expect(page.locator(".start-hint")).toHaveCount(0);
});

test("deleting the example folders does not bring them back", async () => {
  context = await launch([], true);
  await serve(context, "https://claude.ai", "Chat - Claude", '<div data-testid="user-message">Hi</div>');
  const page = await context.newPage();
  await page.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  await openPanel(page);
  for (const name of [/One inside another|Una adentro de otra/, /My first folder|Mi primera carpeta/]) {
    await folderRow(page, name).hover();
    await folderRow(page, name).locator(".chat-menu-wrap > button").click();
    await page.getByRole("menuitem", { name: /^(Delete|Borrar)$/ }).click();
    await page.locator(".confirm .danger").click();
  }
  await expect(page.locator(".panel .empty")).toBeVisible();
  await page.reload();
  // The panel is remembered open across reloads.
  await expect(page.locator(".panel")).toBeVisible();
  await expect(page.locator(".panel .empty")).toBeVisible();
});
