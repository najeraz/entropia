// SPDX-License-Identifier: GPL-3.0-only
/**
 * Persistencia en chrome.storage.local (nunca sync ni servidores).
 * Un único documento versionado; las migraciones futuras van en `migrations`.
 */
import { storage } from '#imports';
import { type EntropiaData, SCHEMA_VERSION, emptyData } from './model';

export const dataItem = storage.defineItem<EntropiaData>('local:entropia', {
  fallback: emptyData(),
  version: SCHEMA_VERSION,
  migrations: {},
});

export const loadData = () => dataItem.getValue();

/** Reemplaza el documento completo. */
export const saveData = (data: EntropiaData) => dataItem.setValue(data);

/** Lee, aplica `fn` y guarda. Uso: `await update(d => moveItem(d, id, folderId))`. */
export async function update(fn: (data: EntropiaData) => EntropiaData): Promise<EntropiaData> {
  const next = fn(await loadData());
  await saveData(next);
  return next;
}

export const watchData = (cb: (data: EntropiaData) => void) =>
  dataItem.watch((v) => cb(v ?? emptyData()));
