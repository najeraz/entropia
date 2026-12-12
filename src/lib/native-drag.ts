// SPDX-License-Identifier: GPL-3.0-only
/**
 * Chats arrastrados desde la lista propia del sitio (barra lateral de
 * claude.ai o chatgpt.com) hasta una carpeta del panel. Solo se mira el href
 * del enlace arrastrado, no la estructura del DOM del sitio: así sigue
 * funcionando aunque el sitio cambie su maquetación.
 */
import type { ChatRef } from "./tree";
import { platforms } from "./platforms";

const MAX_TITLE = 200;

/** Chat al que apunta un enlace (de cualquier plataforma), o null. */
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
 * Título a partir del texto visible del enlace: la primera línea no vacía
 * (debajo puede haber fechas u otros datos), con los espacios normalizados.
 */
export function titleFromLinkText(text: string): string {
  const line = text
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .find((l) => l !== "");
  return (line ?? "").slice(0, MAX_TITLE);
}

/** Primera URL de un text/uri-list (las líneas con # son comentarios). */
export function firstUri(uriList: string): string | null {
  const line = uriList
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l !== "" && !l.startsWith("#"));
  return line ?? null;
}

/** ¿Puede ser un enlace arrastrado? (durante dragover solo se ven los tipos). */
export function hasLink(types: readonly string[]): boolean {
  return types.includes("text/uri-list");
}

/**
 * Efecto de soltar compatible con lo que permite el origen. Si el sitio
 * limita effectAllowed y se pide otro efecto, Chrome no deja soltar.
 */
export function dropEffectFor(effectAllowed: string): "link" | "copy" | "move" {
  const a = effectAllowed.toLowerCase();
  if (a === "uninitialized" || a === "all" || a.includes("link")) return "link";
  if (a.includes("copy")) return "copy";
  return "move";
}
