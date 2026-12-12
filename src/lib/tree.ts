// SPDX-License-Identifier: GPL-3.0-only
/**
 * Pure operations on EntropiaData. They don't touch storage: they take the
 * data and return a new copy, so they can be tested without a browser.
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

/** Clean folder name. Throws if it ends up empty. */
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

/** true if `folderId` is `ancestorId` or is inside it. */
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

/** Moves a folder (drag & drop). Prevents moving a folder into itself. */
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
 * Deletes a folder. Its contents (subfolders and items) move up to the parent
 * folder: deleting a folder never deletes chats.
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

/** Folder with its depth, to render the tree as a flat list. */
export interface FlatFolder {
  folder: Folder;
  depth: number;
}

/** All folders in tree order (parent before children). */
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
 * Puts a chat in a folder (null = no folder). If the chat was already saved
 * it is moved and its title updated; otherwise it is created.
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

/** Title search (case- and accent-insensitive). */
export function searchByTitle(data: EntropiaData, query: string): Item[] {
  const norm = (s: string) =>
    s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const q = norm(query.trim());
  if (!q) return [];
  return Object.values(data.items).filter((i) => norm(i.title).includes(q));
}

/**
 * Removes a chat from its folder. Outside a folder the chat isn't shown
 * anywhere, so its record is deleted (the chat on the platform is left
 * untouched).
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
 * Updates a chat's saved title (claude.ai sets or changes it after the chat
 * is created). Returns the same data if nothing changed, to avoid a needless
 * save.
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
 * What is being dragged: a folder or an item of the panel, or a chat coming
 * from the site's own chat list (it may not be saved yet).
 */
export type DragRef =
  | { kind: 'folder'; id: Id }
  | { kind: 'item'; id: Id }
  | { kind: 'chat'; chat: ChatRef };

/**
 * Can `ref` be dropped on folder `target`? (null = top level).
 * - A folder can't go into itself or one of its descendants.
 * - An item needs a folder: outside one it isn't shown anywhere.
 * - Dropping where it already is doesn't count as a move.
 * - A chat from the site goes into a folder; if already saved elsewhere, it moves.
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

/** Applies a drag and drop. Returns the same data if it isn't valid. */
export function drop(data: EntropiaData, ref: DragRef, target: Id | null): EntropiaData {
  if (!canDrop(data, ref, target)) return data;
  if (ref.kind === 'chat') return assignChat(data, ref.chat, target)[0];
  return ref.kind === 'folder'
    ? moveFolder(data, ref.id, target)
    : moveItem(data, ref.id, target);
}

/** Folder names from the top level down to `folderId`, inclusive. */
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
 * Saved chats whose title contains `query`, sorted by title. With `platform`,
 * only that platform's chats; with null, all of them (folders are shared).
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
