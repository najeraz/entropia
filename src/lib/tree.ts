// SPDX-License-Identifier: GPL-3.0-only
/**
 * Operaciones puras sobre EntropiaData. No tocan el almacenamiento: reciben
 * los datos y devuelven una copia nueva. Así se prueban sin navegador.
 */
import {
  type ChatItem,
  type EntropiaData,
  type Folder,
  type Id,
  type Item,
  type LinkItem,
  type NoteItem,
  newId,
} from './model';

const now = () => Date.now();

function nextOrder(list: { order: number }[]): number {
  return list.reduce((max, x) => Math.max(max, x.order + 1), 0);
}

export function childFolders(data: EntropiaData, parentId: Id | null): Folder[] {
  return Object.values(data.folders)
    .filter((f) => f.parentId === parentId)
    .sort((a, b) => a.order - b.order);
}

export function itemsIn(data: EntropiaData, folderId: Id | null): Item[] {
  return Object.values(data.items)
    .filter((i) => i.folderId === folderId)
    .sort((a, b) => a.order - b.order);
}

/** true si `folderId` es `ancestorId` o está dentro de él. */
export function isWithin(data: EntropiaData, folderId: Id | null, ancestorId: Id): boolean {
  let cur = folderId;
  while (cur !== null) {
    if (cur === ancestorId) return true;
    cur = data.folders[cur]?.parentId ?? null;
  }
  return false;
}

export function createFolder(
  data: EntropiaData,
  name: string,
  parentId: Id | null = null,
): [EntropiaData, Folder] {
  if (parentId !== null && !data.folders[parentId]) throw new Error('parent not found');
  const t = now();
  const folder: Folder = {
    id: newId(),
    name: name.trim(),
    parentId,
    order: nextOrder(childFolders(data, parentId)),
    createdAt: t,
    updatedAt: t,
  };
  return [{ ...data, folders: { ...data.folders, [folder.id]: folder } }, folder];
}

export function renameFolder(data: EntropiaData, id: Id, name: string): EntropiaData {
  const f = data.folders[id];
  if (!f) throw new Error('folder not found');
  return {
    ...data,
    folders: { ...data.folders, [id]: { ...f, name: name.trim(), updatedAt: now() } },
  };
}

/** Mueve una carpeta (drag & drop). Impide meter una carpeta dentro de sí misma. */
export function moveFolder(
  data: EntropiaData,
  id: Id,
  newParentId: Id | null,
  order?: number,
): EntropiaData {
  const f = data.folders[id];
  if (!f) throw new Error('folder not found');
  if (newParentId !== null && isWithin(data, newParentId, id)) {
    throw new Error('cannot move a folder into itself');
  }
  const siblings = childFolders(data, newParentId).filter((x) => x.id !== id);
  return {
    ...data,
    folders: {
      ...data.folders,
      [id]: { ...f, parentId: newParentId, order: order ?? nextOrder(siblings), updatedAt: now() },
    },
  };
}

/**
 * Borra una carpeta. Su contenido (subcarpetas y elementos) sube a la carpeta
 * padre: borrar una carpeta nunca borra chats.
 */
export function deleteFolder(data: EntropiaData, id: Id): EntropiaData {
  const f = data.folders[id];
  if (!f) return data;
  const folders = { ...data.folders };
  delete folders[id];
  for (const sub of Object.values(folders)) {
    if (sub.parentId === id) folders[sub.id] = { ...sub, parentId: f.parentId };
  }
  const items = { ...data.items };
  for (const it of Object.values(items)) {
    if (it.folderId === id) items[it.id] = { ...it, folderId: f.parentId };
  }
  return { ...data, folders, items };
}

type NewItem =
  | Omit<ChatItem, 'id' | 'order' | 'createdAt' | 'updatedAt'>
  | Omit<LinkItem, 'id' | 'order' | 'createdAt' | 'updatedAt'>
  | Omit<NoteItem, 'id' | 'order' | 'createdAt' | 'updatedAt'>;

export function addItem(data: EntropiaData, input: NewItem): [EntropiaData, Item] {
  if (input.folderId !== null && !data.folders[input.folderId]) {
    throw new Error('folder not found');
  }
  const t = now();
  const item = {
    ...input,
    id: newId(),
    order: nextOrder(itemsIn(data, input.folderId)),
    createdAt: t,
    updatedAt: t,
  } as Item;
  return [{ ...data, items: { ...data.items, [item.id]: item } }, item];
}

export function findChat(
  data: EntropiaData,
  platform: ChatItem['platform'],
  externalId: string,
): ChatItem | undefined {
  return Object.values(data.items).find(
    (i): i is ChatItem =>
      i.kind === 'chat' && i.platform === platform && i.externalId === externalId,
  );
}

export function moveItem(
  data: EntropiaData,
  id: Id,
  folderId: Id | null,
  order?: number,
): EntropiaData {
  const it = data.items[id];
  if (!it) throw new Error('item not found');
  if (folderId !== null && !data.folders[folderId]) throw new Error('folder not found');
  const siblings = itemsIn(data, folderId).filter((x) => x.id !== id);
  return {
    ...data,
    items: {
      ...data.items,
      [id]: { ...it, folderId, order: order ?? nextOrder(siblings), updatedAt: now() },
    },
  };
}

export function removeItem(data: EntropiaData, id: Id): EntropiaData {
  if (!data.items[id]) return data;
  const items = { ...data.items };
  delete items[id];
  return { ...data, items };
}

/** Búsqueda por título (sin distinguir mayúsculas ni acentos). */
export function searchByTitle(data: EntropiaData, query: string): Item[] {
  const norm = (s: string) =>
    s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const q = norm(query.trim());
  if (!q) return [];
  return Object.values(data.items).filter((i) => norm(i.title).includes(q));
}
