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

/** Nombre limpio de carpeta. Lanza si queda vacío. */
function cleanName(name: string): string {
  const n = name.trim();
  if (!n) throw new Error('empty name');
  return n;
}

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
    name: cleanName(name),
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
    folders: { ...data.folders, [id]: { ...f, name: cleanName(name), updatedAt: now() } },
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

/** Carpeta con su profundidad, para pintar el árbol en una lista plana. */
export interface FlatFolder {
  folder: Folder;
  depth: number;
}

/** Todas las carpetas en orden de árbol (padre antes que hijas). */
export function flattenFolders(data: EntropiaData): FlatFolder[] {
  const out: FlatFolder[] = [];
  const walk = (parentId: Id | null, depth: number) => {
    for (const folder of childFolders(data, parentId)) {
      out.push({ folder, depth });
      walk(folder.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

export type ChatRef = Pick<ChatItem, 'platform' | 'externalId' | 'url' | 'title'>;

/**
 * Pone un chat en una carpeta (null = sin carpeta). Si el chat ya estaba
 * guardado lo mueve y actualiza su título; si no, lo crea.
 */
export function assignChat(
  data: EntropiaData,
  chat: ChatRef,
  folderId: Id | null,
): [EntropiaData, ChatItem] {
  const existing = findChat(data, chat.platform, chat.externalId);
  if (!existing) {
    const [next, item] = addItem(data, { kind: 'chat', ...chat, folderId });
    return [next, item as ChatItem];
  }
  const moved = existing.folderId === folderId ? data : moveItem(data, existing.id, folderId);
  const item: ChatItem = {
    ...(moved.items[existing.id] as ChatItem),
    title: chat.title || existing.title,
    url: chat.url,
  };
  return [{ ...moved, items: { ...moved.items, [item.id]: item } }, item];
}

/** Búsqueda por título (sin distinguir mayúsculas ni acentos). */
export function searchByTitle(data: EntropiaData, query: string): Item[] {
  const norm = (s: string) =>
    s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const q = norm(query.trim());
  if (!q) return [];
  return Object.values(data.items).filter((i) => norm(i.title).includes(q));
}

/**
 * Quita un chat de su carpeta. Fuera de una carpeta el chat no se muestra en
 * ningún sitio, así que se borra su registro (el chat de la plataforma no se
 * toca).
 */
export function unassignChat(
  data: EntropiaData,
  platform: ChatItem['platform'],
  externalId: string,
): EntropiaData {
  const existing = findChat(data, platform, externalId);
  return existing ? removeItem(data, existing.id) : data;
}

/**
 * Actualiza el título guardado de un chat (claude.ai lo pone o lo cambia
 * después de crearlo). Devuelve los mismos datos si no hay nada que cambiar,
 * para no guardar en vano.
 */
export function updateChatTitle(
  data: EntropiaData,
  platform: ChatItem['platform'],
  externalId: string,
  title: string,
): EntropiaData {
  const existing = findChat(data, platform, externalId);
  const clean = title.trim();
  if (!existing || !clean || existing.title === clean) return data;
  return {
    ...data,
    items: { ...data.items, [existing.id]: { ...existing, title: clean, updatedAt: now() } },
  };
}

/**
 * Lo que se está arrastrando: una carpeta o un elemento del panel, o un chat
 * que viene de la lista propia del sitio (aún puede no estar guardado).
 */
export type DragRef =
  | { kind: 'folder'; id: Id }
  | { kind: 'item'; id: Id }
  | { kind: 'chat'; chat: ChatRef };

/**
 * ¿Se puede soltar `ref` en la carpeta `target`? (null = nivel superior).
 * - Una carpeta no puede entrar en sí misma ni en una descendiente.
 * - Un elemento necesita carpeta: fuera de una no se muestra en ningún sitio.
 * - Soltar donde ya está no cuenta como movimiento.
 * - Un chat del sitio va a una carpeta; si ya está guardado en otra, se mueve.
 */
export function canDrop(data: EntropiaData, ref: DragRef, target: Id | null): boolean {
  if (target !== null && !data.folders[target]) return false;
  if (ref.kind === 'chat') {
    if (target === null) return false;
    const existing = findChat(data, ref.chat.platform, ref.chat.externalId);
    return existing?.folderId !== target;
  }
  if (ref.kind === 'folder') {
    const f = data.folders[ref.id];
    if (!f || f.parentId === target) return false;
    return target === null || !isWithin(data, target, ref.id);
  }
  const it = data.items[ref.id];
  return !!it && target !== null && it.folderId !== target;
}

/** Aplica un arrastrar y soltar. Devuelve los mismos datos si no es válido. */
export function drop(data: EntropiaData, ref: DragRef, target: Id | null): EntropiaData {
  if (!canDrop(data, ref, target)) return data;
  if (ref.kind === 'chat') return assignChat(data, ref.chat, target)[0];
  return ref.kind === 'folder'
    ? moveFolder(data, ref.id, target)
    : moveItem(data, ref.id, target);
}

/** Nombres de las carpetas desde el nivel superior hasta `folderId` incluida. */
export function folderPath(data: EntropiaData, folderId: Id | null): string[] {
  const names: string[] = [];
  let cur = folderId;
  while (cur !== null) {
    const f = data.folders[cur];
    if (!f) break;
    names.unshift(f.name);
    cur = f.parentId;
  }
  return names;
}

/**
 * Chats guardados cuyo título contiene `query`, por título. Con `platform`
 * solo los de esa plataforma; con null, los de todas (las carpetas son
 * compartidas).
 */
export function searchChats(
  data: EntropiaData,
  platform: ChatItem['platform'] | null,
  query: string,
): ChatItem[] {
  return searchByTitle(data, query)
    .filter(
      (i): i is ChatItem => i.kind === 'chat' && (platform === null || i.platform === platform),
    )
    .sort((a, b) => a.title.localeCompare(b.title));
}
