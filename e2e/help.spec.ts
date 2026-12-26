// SPDX-License-Identifier: GPL-3.0-only
/** Help window and feature switches on a local copy of claude.ai. */
import { type BrowserContext, expect, test } from "@playwright/test";
import { launch, openPanel, serve } from "./helpers";
import { CLAUDE_ID } from "./sites";

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

test("help window switches features off and on, and remembers them", async () => {
  context = await launch();
  await serve(
    context,
    "https://claude.ai",
    "Chat - Claude",
    '<div data-testid="user-message">Hi</div>',
  );
  const page = await context.newPage();
  await page.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  await openPanel(page);

  const exportLabel = page.locator(".panel .export .small");
  await expect(exportLabel.first()).toBeVisible();

  await page
    .getByRole("button", { name: /Help and features|Ayuda y funciones/ })
    .click();
  await expect(page.locator(".help")).toBeVisible();
  await page.screenshot({ path: "test-results/help.png" });

  await page.getByRole("switch", { name: /^(Export|Exportar)/ }).uncheck();
  await page
    .getByRole("button", { name: /Back to folders|Volver a las carpetas/ })
    .click();
  await expect(page.locator(".help")).toHaveCount(0);
  await expect(exportLabel).toHaveCount(0);

  // The choice survives a reload.
  await page.reload();
  // The panel stays open across reloads.
  await expect(page.locator(".panel")).toBeVisible();
  await expect(page.locator(".panel .export .small")).toHaveCount(0);

  await page
    .getByRole("button", { name: /Help and features|Ayuda y funciones/ })
    .click();
  await page.getByRole("switch", { name: /^(Export|Exportar)/ }).check();
  await page
    .getByRole("button", { name: /Back to folders|Volver a las carpetas/ })
    .click();
  await expect(page.locator(".panel .export .small").first()).toBeVisible();
});
