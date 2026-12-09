// SPDX-License-Identifier: GPL-3.0-only
import type { PlatformId } from '../model';

/** Lo que cada plataforma (Claude, luego ChatGPT) tiene que saber resolver. */
export interface PlatformAdapter {
  id: PlatformId;
  matches: string[];
  /** Id del chat abierto según la URL, o null si no hay chat abierto. */
  chatIdFromUrl(url: URL): string | null;
  chatUrl(externalId: string): string;
  /** Título del chat abierto, leído del DOM. */
  currentTitle(doc: Document): string | null;
}
