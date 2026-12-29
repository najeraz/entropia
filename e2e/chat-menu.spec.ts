// SPDX-License-Identifier: GPL-3.0-only
/** The "⋯" menu on each saved chat: export, or remove it from the folder. */
import { type BrowserContext, expect, test } from "@playwright/test";
import { launch, openPanel, serve } from "./helpers";
import { CLAUDE_ID, CLAUDE_ID_2, CHATGPT_ID } from "./sites";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const chrome: any;

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

const NOW = 1_700_000_000_000;
const chat = (id: string, platform: string, externalId: string, title: string, order: number) => ({
  id,
  kind: "chat",
  platform,
  externalId,
  url: platform === "claude" ? `https://claude.ai/chat/${externalId}` : `https://chatgpt.com/c/${externalId}`,
  title,
  folderId: "f1",
  order,
  createdAt: NOW,
  updatedAt: NOW,
});

async function setup() {
  context = await launch();
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent("serviceworker");
  const items = Object.fromEntries(
    [
      chat("c1", "claude", CLAUDE_ID, "Plan del viaje", 0),
      chat("c2", "chatgpt", CHATGPT_ID, "Receta de pan", 1),
      chat("c3", "claude", CLAUDE_ID_2, "Notas de la reunión", 2),
    ].map((c) => [c.id, c]),
  );
  const data = {
    schemaVersion: 1,
    folders: { f1: { id: "f1", name: "Trabajo", parentId: null, order: 0, createdAt: NOW, updatedAt: NOW } },
    items,
  };
  await sw.evaluate((d) => chrome.storage.local.set({ entropia: d }), data);
  await serve(context, "https://claude.ai", "Chat - Claude", '<div data-testid="user-message">Hi</div>');
  const page = await context.newPage();
  await page.goto(`https://claude.ai/chat/${CLAUDE_ID}`);
  await openPanel(page);
  await page.locator(".panel .row", { hasText: "Trabajo" }).first().click();
  await expect(page.locator(".panel .chats li")).toHaveCount(3);
  return page;
}

const menuButton = (page: import("@playwright/test").Page, n: number) =>
  page.locator(".panel .chats li").nth(n).locator(".chat-menu-wrap > button");

test("the row has a single ⋯ button: search, export, and Remove from folder set apart", async () => {
  const page = await setup();
  const row = page.locator(".panel .chats li").first();
  await row.hover();
  // The sheet mark (save or update this chat) is its own button; the actions live in one ⋯ menu.
  await expect(row.locator(".chat-menu-wrap > button")).toHaveCount(1);
  await expect(row.locator(".copy-mark-button")).toHaveCount(1);
  await menuButton(page, 0).click();
  const menu = page.locator(".chat-menu");
  await expect(menu.getByRole("menuitem")).toHaveText([/Save for searching|Guardar para buscar/, "Markdown", "PDF", /Remove from folder|Quitar de la carpeta/]);
  await page.locator(".panel").screenshot({ path: "test-results/chat-menu.png" });

  await expect(menu.locator(".menu-title")).toHaveText([/Search|Búsqueda/, /Export|Exportar/]);
  await expect(menu.getByRole("separator")).toHaveCount(1);
});

test("a chat from another site offers to open it there instead of dead entries", async () => {
  const page = await setup();
  await page.locator(".panel .chats li").nth(1).hover();
  await menuButton(page, 1).click();
  const menu = page.locator(".chat-menu");
  await expect(menu.getByRole("menuitem")).toHaveText([/(Open on|Abrir en) ChatGPT/, /Remove from folder|Quitar de la carpeta/]);
  await expect(menu.locator(".menu-note")).toBeVisible();
  await serve(context, "https://chatgpt.com", "ChatGPT", "");
  const [opened] = await Promise.all([
    context.waitForEvent("page"),
    menu.getByRole("menuitem", { name: /ChatGPT/ }).click(),
  ]);
  await expect(opened).toHaveURL(`https://chatgpt.com/c/${CHATGPT_ID}`);
});

test("closes on Escape and on a click outside, and opens upwards on the last chat", async () => {
  const page = await setup();
  await menuButton(page, 2).click({ force: true });
  const menu = page.locator(".chat-menu");
  await expect(menu).toBeVisible();
  const box = (await menu.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(page.locator(".panel")).toBeVisible();
  await menuButton(page, 2).click({ force: true });
  await expect(menu).toBeVisible();
  await page.waitForTimeout(300);
  await page.mouse.click(5, 5);
  await expect(menu).toHaveCount(0);
});

test("Remove from folder takes the chat out of the list", async () => {
  const page = await setup();
  await menuButton(page, 0).click({ force: true });
  await page.locator(".chat-menu").getByRole("menuitem", { name: /Remove from folder|Quitar de la carpeta/ }).click();
  await expect(page.locator(".panel .chats li")).toHaveCount(2);
});

test("each folder has a single ⋯ with New subfolder, Rename and Delete", async () => {
  const page = await setup();
  const row = page.locator(".panel .row", { hasText: "Trabajo" }).first();
  await row.hover();
  await expect(row.locator("button:not(.twisty)")).toHaveCount(1);
  await row.locator(".chat-menu-wrap > button").click();
  await expect(page.locator(".chat-menu").getByRole("menuitem")).toHaveText([
    /New subfolder|Nueva subcarpeta/,
    /Rename|Renombrar/,
    /Delete folder|Borrar carpeta/,
  ]);
  await page.locator(".panel").screenshot({ path: "test-results/folder-menu.png" });
  // Delete keeps its confirmation.
  await page.getByRole("menuitem", { name: /Delete folder|Borrar carpeta/ }).click();
  await expect(page.locator(".confirm")).toBeVisible();
});

/** Real visibility of every ⋯ in the panel, in tree order. */
const dots = (page: import("@playwright/test").Page) =>
  page.evaluate(() =>
    [...document.querySelector("entropia-root")!.shadowRoot!.querySelectorAll(".chat-menu-wrap > button")].map(
      (b) => getComputedStyle(b).visibility,
    ),
  );

test("the ⋯ shows only on the row under the cursor, for folders and chats alike", async () => {
  const page = await setup();
  // Folder "Trabajo" is open with 3 chats: 4 buttons, all hidden at rest.
  await page.mouse.move(5, 5);
  expect(await dots(page)).toEqual(["hidden", "hidden", "hidden", "hidden"]);

  await page.locator(".panel .row", { hasText: "Trabajo" }).first().hover();
  expect(await dots(page)).toEqual(["visible", "hidden", "hidden", "hidden"]);
  await page.locator(".panel .chats li").nth(1).hover();
  expect(await dots(page)).toEqual(["hidden", "hidden", "visible", "hidden"]);

  // A click leaves keyboard focus behind, but that is not "focus-visible".
  await page.locator(".panel .row", { hasText: "Trabajo" }).first().click();
  await page.locator(".panel .row", { hasText: "Trabajo" }).first().click();
  await page.mouse.move(5, 5);
  expect(await dots(page)).toEqual(["hidden", "hidden", "hidden", "hidden"]);

  // Its own menu keeps it on; closing the menu with the mouse hides it again.
  await page.locator(".panel .row", { hasText: "Trabajo" }).first().hover();
  await page.locator(".panel .row .chat-menu-wrap > button").first().click();
  await page.mouse.move(5, 5);
  expect((await dots(page))[0]).toBe("visible");
  await page.mouse.click(5, 5);
  expect(await dots(page)).toEqual(["hidden", "hidden", "hidden", "hidden"]);
});
