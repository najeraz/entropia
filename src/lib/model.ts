// SPDX-License-Identifier: GPL-3.0-only
/**
 * Entropía data model.
 *
 * Everything lives in chrome.storage.local: a folder tree (parentId) and a
 * flat list of items pointing to their folder. Items can be chats, links to
 * documents or notes: Core 1.0 only shows chats, but the model already
 * supports all three kinds so Core 1.1 needs no migration.
 */

export const SCHEMA_VERSION = 1;

export type PlatformId = 'claude' | 'chatgpt' | 'gemini' | 'copilot' | 'grok';

export type Id = string;

export interface Folder {
  id: Id;
  name: string;
  /** null = root folder. */
  parentId: Id | null;
  /** Order among siblings (lowest first). */
  order: number;
  color?: string;
  createdAt: number;
  updatedAt: number;
}

interface ItemBase {
  id: Id;
  /** null = no folder ("Uncategorized"). */
  folderId: Id | null;
  order: number;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface ChatItem extends ItemBase {
  kind: 'chat';
  platform: PlatformId;
  /** Chat id on the platform (e.g. the UUID in claude.ai/chat/<id>). */
  externalId: string;
  url: string;
}

export interface LinkItem extends ItemBase {
  kind: 'link';
  url: string;
}

export interface NoteItem extends ItemBase {
  kind: 'note';
  /** Markdown text. */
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
