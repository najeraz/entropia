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

/** The document exactly as the install wrote it (JSON), to tell later whether anything changed. */
export const startSeedItem = storage.defineItem<string | null>('local:startSeed', { fallback: null });

/**
 * Whether the data is still exactly what the install wrote. Any change (saving,
 * importing, creating, renaming, deleting, moving) makes this false for good.
 * Without a recorded seed (installs from before it existed) the old rule
 * applies: the hint stays until a chat is saved.
 */
/** JSON with sorted keys: storage may hand objects back with their keys reordered. */
export function snapshot(data: EntropiaData): string {
  const sort = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(sort)
      : v && typeof v === 'object'
        ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, x]) => [k, sort(x)]))
        : v;
  return JSON.stringify(sort(data));
}

export function startHintApplies(data: EntropiaData, seed: string | null): boolean {
  return seed === null ? !hasChat(data) : snapshot(data) === seed;
}
