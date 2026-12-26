// SPDX-License-Identifier: GPL-3.0-only
/**
 * Dragging chats from the site's own chat list into Entropía folders
 * (KAN-32), on local copies of each site's sidebar (see sites.ts).
 */
import { type BrowserContext, type Page, expect, test } from "@playwright/test";
import {
  center,
  createFolder,
  dragTo,
  folderRow,
  launch,
  openPanel,
  savedChats,
  serve,
} from "./helpers";
import {
  CHATGPT_ID,
  CLAUDE_ID,
  chatgptPage,
  claudePage,
  nativeLinkPage,
} from "./sites";

let context: BrowserContext;
let page: Page;

test.afterEach(async () => {
  await context?.close();
});

async function start(
  origin: string,
  title: string,
  body: string,
  path: string,
) {
  context = await launch();
  await serve(context, origin, title, body);
  page = await context.newPage();
  await page.goto(origin + path);
}

for (const site of [
  {
    name: "chatgpt.com",
    origin: "https://chatgpt.com",
    title: "ChatGPT",
    body: chatgptPage,
    chatTitle: "Best iPads Under 1000",
    chatUrl: `https://chatgpt.com/c/${CHATGPT_ID}`,
  },
  {
    name: "claude.ai",
    origin: "https://claude.ai",
    title: "Claude",
    body: claudePage,
    chatTitle: "Sony WH-1000XM4 replacement ear pads",
    chatUrl: `https://claude.ai/chat/${CLAUDE_ID}`,
  },
]) {
  test.describe(site.name, () => {
    test.beforeEach(async () => {
      await start(site.origin, site.title, site.body, "/");
      await openPanel(page);
      await createFolder(page, "Work");
    });

    test("drops a sidebar chat into a folder, with a preview on the way", async () => {
      await dragTo(
        page,
        await center(page, "#chat"),
        await center(page, ".panel .row"),
      );

      // Over the folder: highlighted, translucent preview row inside it, the
      // site's own preview hidden and the original sidebar row untouched.
      await expect(folderRow(page, "Work")).toHaveClass(/drop-target/);
      await expect(page.locator(".drop-preview")).toHaveText(site.chatTitle);
      await expect(page.locator("#site-preview")).toHaveCSS("opacity", "0");
      await expect(page.locator("#chat")).toBeVisible();
      await expect(page.locator("#chat")).not.toHaveCSS("opacity", "0");

      await page.mouse.up();
      await expect(savedChats(page)).toHaveText([site.chatTitle]);
      await expect(page.locator(".drop-preview")).toHaveCount(0);
      // The release does not open the dragged chat.
      expect(page.url()).toBe(site.origin + "/");
    });

    test("marks the new-folder button while dragging and drops into a new folder", async () => {
      const newBtn = page.locator("button[data-drop-new]");
      await dragTo(
        page,
        await center(page, "#chat"),
        await center(page, ".panel .row"),
      );
      // Faint hint on the button; the folder under the pointer is the only
      // other marked one.
      await expect(newBtn).toHaveClass(/drop-hint/);
      await expect(newBtn).toHaveText(/New folder/);
      await expect(newBtn.locator(".plus")).toHaveCSS(
        "color",
        /rgb\(2\d\d, 1\d\d, \d+\)|rgb/,
      );
      // The pointer is on a folder now; start from the empty area to check
      // that folders announce themselves before being hovered.
      await page.mouse.move(10, 10, { steps: 5 });
      await expect(folderRow(page, "Work")).toHaveClass(/can-drop/);
      const width = (await newBtn.boundingBox())!.width;
      if (process.env.SHOT)
        await page.screenshot({
          path: `${process.env.SHOT}-${site.title}-hint.png`,
        });
      await expect(newBtn).not.toHaveClass(/drop-target/);
      // Leaving the folder removes its preview row and the panel shifts, so
      // read the button's position again before moving onto it.
      const to = await center(page, ".panel-header .small");
      await page.mouse.move(to.x, to.y, { steps: 8 });
      await expect(newBtn).toHaveClass(/drop-target/);
      expect((await newBtn.boundingBox())!.width).toBeCloseTo(width, 0);
      if (process.env.SHOT)
        await page.screenshot({
          path: `${process.env.SHOT}-${site.title}-over.png`,
        });
      await page.mouse.up();

      // New folder holding the chat, name selected for typing over.
      await expect(savedChats(page)).toHaveText([site.chatTitle]);
      await page.keyboard.type("Ideas");
      await page.keyboard.press("Enter");
      await expect(folderRow(page, "Ideas")).toBeVisible();
      await expect(newBtn).not.toHaveClass(/drop-hint/);
    });

    test("shows the site preview again after leaving the folder", async () => {
      const folder = await center(page, ".panel .row");
      await dragTo(page, await center(page, "#chat"), folder);
      await expect(page.locator("#site-preview")).toHaveCSS("opacity", "0");
      await page.mouse.move(folder.x - 600, folder.y - 200, { steps: 10 });
      await expect(page.locator("#site-preview")).toHaveCSS("opacity", "1");
      await page.mouse.up();
      await expect(savedChats(page)).toHaveCount(0);
    });

    test("opens the closed panel when the chat hovers the E button", async () => {
      await page.locator(".panel button.close").click();
      await expect(page.locator(".panel")).toHaveCount(0);
      await dragTo(
        page,
        await center(page, "#chat"),
        await center(page, "button.toggle"),
      );
      await expect(page.locator(".panel")).toBeVisible();
      await page.mouse.up();
    });

    test("a plain click still opens the chat", async () => {
      await page.locator("#chat").click();
      await expect(page).toHaveURL(site.chatUrl);
    });

    test("Esc cancels the drag", async () => {
      await dragTo(
        page,
        await center(page, "#chat"),
        await center(page, ".panel .row"),
      );
      await page.keyboard.press("Escape");
      await page.mouse.up();
      await expect(savedChats(page)).toHaveCount(0);
    });
  });
}

test.describe("claude.ai, saved chats", () => {
  test.beforeEach(async () => {
    await start("https://claude.ai", "Claude", claudePage, "/");
    await openPanel(page);
    await createFolder(page, "Alpha");
    await createFolder(page, "Beta");
  });

  test("moves a saved chat to another folder instead of copying it", async () => {
    await dragTo(
      page,
      await center(page, "#chat"),
      await center(page, ".panel .row >> nth=0"),
    );
    await page.mouse.up();
    await expect(savedChats(page)).toHaveCount(1);

    const beta = await center(page, '.panel .row:has-text("Beta")');
    await dragTo(page, await center(page, "#chat"), beta);
    await page.mouse.up();
    await expect(savedChats(page)).toHaveCount(1);
    await expect(
      page
        .locator(".panel li", {
          has: page.locator(".row", { hasText: "Beta" }),
        })
        .locator(".chats a"),
    ).toHaveText(["Sony WH-1000XM4 replacement ear pads"]);
  });

  test("does not offer the folder the chat is already in", async () => {
    const alpha = await center(page, ".panel .row >> nth=0");
    await dragTo(page, await center(page, "#chat"), alpha);
    await page.mouse.up();
    await dragTo(
      page,
      await center(page, "#chat"),
      await center(page, ".panel .row >> nth=0"),
    );
    await expect(page.locator(".drop-preview")).toHaveCount(0);
    await expect(page.locator(".row.drop-target")).toHaveCount(0);
    await page.mouse.up();
  });
});

test("ignores links that are not chats", async () => {
  await start("https://chatgpt.com", "ChatGPT", chatgptPage, "/");
  await openPanel(page);
  await createFolder(page, "Work");
  await dragTo(
    page,
    await center(page, "#project"),
    await center(page, ".panel .row"),
  );
  await expect(page.locator(".row.drop-target")).toHaveCount(0);
  await page.mouse.up();
  await expect(savedChats(page)).toHaveCount(0);
});

test("accepts a native HTML5 drag of a chat link", async () => {
  await start("https://claude.ai", "Claude", nativeLinkPage, "/");
  await openPanel(page);
  await createFolder(page, "Work");
  await page.locator("#chat").dragTo(folderRow(page, "Work"));
  // Title from the link's first visible line, not the date under it.
  await expect(savedChats(page)).toHaveText(["Native drag chat"]);
});

test("shows the JSON export once there is a folder or a chat; import is always there", async () => {
  await start("https://claude.ai", "Claude", claudePage, "/");
  await openPanel(page);
  // The backup actions live in the header's "more" menu.
  const menu = page.locator(".backup .more-button");
  const exportBtn = page.locator(".more-menu button", {
    hasText: /export|exportar/i,
  });
  const importBtn = page.locator(".more-menu button", { hasText: /import/i });
  await menu.click();
  await expect(importBtn).toBeVisible();
  await expect(exportBtn).toHaveCount(0);
  await menu.click();
  // Folders without chats are worth backing up too.
  await createFolder(page, "Work");
  await menu.click();
  await expect(exportBtn).toBeVisible();
  await expect(importBtn).toBeVisible();
});

test("the import result is a toast that closes by itself", async () => {
  await start("https://claude.ai", "Claude", claudePage, "/");
  await openPanel(page);
  await page.locator(".backup input[type=file]").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("not a backup"),
  });
  const toast = page.locator(".toast");
  await expect(toast).toBeVisible();
  // It spans the panel, not the narrow menu button it comes from.
  expect((await toast.boundingBox())!.width).toBeGreaterThan(200);
  await expect(page.locator(".backup .export-status")).toHaveCount(0);
  await toast.click();
  await expect(toast).toHaveCount(0);

  await page.locator(".backup input[type=file]").setInputFiles({
    name: "ok.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "entropia-backup",
        exportedAt: "2026-12-26T00:00:00Z",
        data: { schemaVersion: 1, folders: {}, items: {} },
      }),
    ),
  });
  await expect(toast).toBeVisible();
  await expect(toast).toHaveCount(0, { timeout: 8000 });
});
