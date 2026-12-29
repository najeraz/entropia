// SPDX-License-Identifier: GPL-3.0-only
/** Which chats a folder holds, for a bulk save. */
import type { BulkEntry } from './companion-protocol';
import type { ChatItem, EntropiaData, Folder } from './model';

export { MAX_CHATS } from './companion-protocol';

export type Downloadable = ChatItem & { platform: 'claude' | 'chatgpt' };

const isDownloadable = (i: { kind: string; platform?: string }): boolean =>
  i.kind === 'chat' && (i.platform === 'claude' || i.platform === 'chatgpt');

const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order;

function childrenOf(data: EntropiaData, parentId: string | null): Folder[] {
  return Object.values(data.folders)
    .filter((f) => f.parentId === parentId)
    .sort(byOrder);
}

function chatsIn(data: EntropiaData, folderId: string): Downloadable[] {
  return Object.values(data.items)
    .filter((i): i is Downloadable => i.folderId === folderId && isDownloadable(i))
    .sort(byOrder);
}

export interface PlanEntry {
  /** Names of the subfolders below the chosen one (empty for its own chats). */
  dir: string[];
  chat: Downloadable;
}

/** Chats of the folder and of its subfolders, in the order the panel shows them. */
export function planFolder(data: EntropiaData, folderId: string): PlanEntry[] {
  const out: PlanEntry[] = [];
  const walk = (id: string, dir: string[]) => {
    for (const chat of chatsIn(data, id)) out.push({ dir, chat });
    for (const f of childrenOf(data, id)) walk(f.id, [...dir, f.name]);
  };
  if (data.folders[folderId]) walk(folderId, []);
  return out;
}

export interface FolderOption {
  id: string;
  /** "Work / Reports". */
  label: string;
  count: number;
}

/** Every folder with the number of downloadable chats it would give. */
export function folderOptions(data: EntropiaData): FolderOption[] {
  const out: FolderOption[] = [];
  const walk = (parentId: string | null, prefix: string) => {
    for (const f of childrenOf(data, parentId)) {
      const label = prefix ? `${prefix} / ${f.name}` : f.name;
      out.push({ id: f.id, label, count: planFolder(data, f.id).length });
      walk(f.id, label);
    }
  };
  walk(null, '');
  return out;
}

/** What the companion needs to read each chat of the folder (and its subfolders). */
export function bulkEntries(data: EntropiaData, folderId: string): BulkEntry[] {
  return planFolder(data, folderId).map((e) => ({
    platform: e.chat.platform,
    id: e.chat.externalId,
    title: e.chat.title,
  }));
}

/**
 * Every chat in the folders, in the order the panel shows them. With `saved` (keys
 * of the chats already stored, see `chatKey`) the ones not stored yet come first, so
 * when there are more than the cap, running it again continues with the rest.
 */
export function bulkAllEntries(data: EntropiaData, saved?: ReadonlySet<string>): BulkEntry[] {
  const out: BulkEntry[] = [];
  const walk = (parentId: string | null) => {
    for (const f of childrenOf(data, parentId)) {
      for (const chat of chatsIn(data, f.id)) out.push({ platform: chat.platform, id: chat.externalId, title: chat.title });
      walk(f.id);
    }
  };
  walk(null);
  if (!saved) return out;
  const isSaved = (e: BulkEntry) => saved.has(`${e.platform}:${e.id}`);
  return [...out.filter((e) => !isSaved(e)), ...out.filter(isSaved)];
}
