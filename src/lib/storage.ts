// SPDX-License-Identifier: GPL-3.0-only
/**
 * Persistence in chrome.storage.local (never sync, never servers).
 * A single versioned document; future migrations go in `migrations`.
 */
import { storage } from '#imports';
import { type EntropiaData, SCHEMA_VERSION, emptyData } from './model';

export const dataItem = storage.defineItem<EntropiaData>('local:entropia', {
  fallback: emptyData(),
  version: SCHEMA_VERSION,
  migrations: {},
});

export const loadData = () => dataItem.getValue();

/** Replaces the whole document. */
export const saveData = (data: EntropiaData) => dataItem.setValue(data);

/** Reads, applies `fn` and saves. Usage: `await update(d => moveItem(d, id, folderId))`. */
export async function update(fn: (data: EntropiaData) => EntropiaData): Promise<EntropiaData> {
  const next = fn(await loadData());
  await saveData(next);
  return next;
}

export const watchData = (cb: (data: EntropiaData) => void) =>
  dataItem.watch((v) => cb(v ?? emptyData()));
