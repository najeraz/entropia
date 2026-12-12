// SPDX-License-Identifier: GPL-3.0-only
/**
 * Chats dragged from the site's own chat list (claude.ai or chatgpt.com
 * sidebar) onto a folder of the panel. Only the dragged link's href is read,
 * never the structure of the site's DOM, so it keeps working when the site
 * changes its layout.
 */
import type { ChatRef } from "./tree";
import { platforms } from "./platforms";

const MAX_TITLE = 200;

/** Chat a link points to (on any platform), or null. */
export function chatFromLink(
  href: string,
  text: string,
  base: string,
): ChatRef | null {
  let url: URL;
  try {
    url = new URL(href, base);
  } catch {
    return null;
  }
  for (const adapter of Object.values(platforms)) {
    const externalId = adapter.chatIdFromUrl(url);
    if (externalId)
      return {
        platform: adapter.id,
        externalId,
        url: adapter.chatUrl(externalId),
        title: titleFromLinkText(text),
      };
  }
  return null;
}

/**
 * Title from the link's visible text: its first non-empty line (dates or other
 * details may follow), with whitespace collapsed.
 */
export function titleFromLinkText(text: string): string {
  const line = text
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .find((l) => l !== "");
  return (line ?? "").slice(0, MAX_TITLE);
}

/** First URL of a text/uri-list (lines starting with # are comments). */
export function firstUri(uriList: string): string | null {
  const line = uriList
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l !== "" && !l.startsWith("#"));
  return line ?? null;
}

/** Could this be a dragged link? (during dragover only the types are visible) */
export function hasLink(types: readonly string[]): boolean {
  return types.includes("text/uri-list");
}

/**
 * Drop effect compatible with what the source allows. If the site restricts
 * effectAllowed and another effect is requested, Chrome refuses the drop.
 */
export function dropEffectFor(effectAllowed: string): "link" | "copy" | "move" {
  const a = effectAllowed.toLowerCase();
  if (a === "uninitialized" || a === "all" || a.includes("link")) return "link";
  if (a.includes("copy")) return "copy";
  return "move";
}
