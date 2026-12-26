// SPDX-License-Identifier: GPL-3.0-only
/**
 * First-run content: on a fresh install with nothing saved, one example folder
 * with another inside it, plus a hint that stays until the first chat is saved.
 * Nothing here runs on updates, and the folders are ordinary ones, so deleting
 * them is final.
 */
import { storage } from '#imports';
import { createFolder } from './tree';
import type { EntropiaData } from './model';

/** True from a fresh install until the first chat is saved. Absent for existing users. */
export const startHintItem = storage.defineItem<boolean>('local:startHint', { fallback: false });

/** Adds the example folders, only when there are no folders and no items yet. */
export function withStarterFolders(data: EntropiaData, parent: string, child: string): EntropiaData {
  if (Object.keys(data.folders).length > 0 || Object.keys(data.items).length > 0) return data;
  const [withParent, folder] = createFolder(data, parent);
  return createFolder(withParent, child, folder.id)[0];
}

export const hasChat = (data: EntropiaData): boolean =>
  Object.values(data.items).some((i) => i.kind === 'chat');
