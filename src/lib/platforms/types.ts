// SPDX-License-Identifier: GPL-3.0-only
import type { PlatformId } from '../model';
import type { Conversation } from '../conversation';

/** Lo que cada plataforma (Claude, ChatGPT) tiene que saber resolver. */
export interface PlatformAdapter {
  id: PlatformId;
  /** Nombre de la plataforma tal como se muestra (marca: no se traduce). */
  name: string;
  /** Sitio donde vive, para los mensajes de error ("claude.ai"). */
  site: string;
  matches: string[];
  /** Id del chat abierto según la URL, o null si no hay chat abierto. */
  chatIdFromUrl(url: URL): string | null;
  chatUrl(externalId: string): string;
  /** Título del chat abierto, leído del DOM. */
  currentTitle(doc: Document): string | null;
  /**
   * Descarga la conversación completa (rama visible) para exportarla. Usa la
   * sesión que la persona ya tiene abierta en el sitio; nada sale a terceros.
   */
  fetchConversation(externalId: string): Promise<Conversation>;
}
