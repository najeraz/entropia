// SPDX-License-Identifier: GPL-3.0-only
/**
 * Modelo de datos de Entropía.
 *
 * Todo vive en chrome.storage.local. Un árbol de carpetas (parentId) y una
 * lista plana de elementos que apuntan a su carpeta. Los elementos pueden ser
 * chats, links a documentos o notas: Core 1.0 solo muestra chats, pero el
 * modelo ya admite los tres tipos para que Core 1.1 no requiera migración.
 */

export const SCHEMA_VERSION = 1;

export type PlatformId = 'claude' | 'chatgpt';

export type Id = string;

export interface Folder {
  id: Id;
  name: string;
  /** null = carpeta raíz. */
  parentId: Id | null;
  /** Orden entre hermanas (menor primero). */
  order: number;
  color?: string;
  createdAt: number;
  updatedAt: number;
}

interface ItemBase {
  id: Id;
  /** null = sin carpeta ("Sin clasificar"). */
  folderId: Id | null;
  order: number;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface ChatItem extends ItemBase {
  kind: 'chat';
  platform: PlatformId;
  /** Id del chat en la plataforma (p. ej. el UUID de claude.ai/chat/<id>). */
  externalId: string;
  url: string;
}

export interface LinkItem extends ItemBase {
  kind: 'link';
  url: string;
}

export interface NoteItem extends ItemBase {
  kind: 'note';
  /** Texto en Markdown. */
  body: string;
}

export type Item = ChatItem | LinkItem | NoteItem;
export type ItemKind = Item['kind'];

export interface EntropiaData {
  schemaVersion: number;
  folders: Record<Id, Folder>;
  items: Record<Id, Item>;
}

export function emptyData(): EntropiaData {
  return { schemaVersion: SCHEMA_VERSION, folders: {}, items: {} };
}

export function newId(): Id {
  return crypto.randomUUID();
}
