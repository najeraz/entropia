// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { emptyData } from '@/lib/model';
import {
  addItem, childFolders, createFolder, deleteFolder, findChat,
  itemsIn, moveFolder, moveItem, searchByTitle,
  assignChat, flattenFolders, renameFolder, unassignChat, updateChatTitle,
  canDrop, drop, folderPath, searchChats,
} from '@/lib/tree';
import { claude } from '@/lib/platforms/claude';

describe('tree', () => {
  it('creates nested folders and keeps order', () => {
    let d = emptyData();
    const [d1, a] = createFolder(d, ' Trabajo ');
    const [d2, b] = createFolder(d1, 'Personal');
    const [d3, sub] = createFolder(d2, 'Clientes', a.id);
    d = d3;
    expect(a.name).toBe('Trabajo');
    expect(childFolders(d, null).map((f) => f.id)).toEqual([a.id, b.id]);
    expect(childFolders(d, a.id).map((f) => f.id)).toEqual([sub.id]);
  });

  it('refuses to move a folder into its own descendant', () => {
    const [d1, a] = createFolder(emptyData(), 'A');
    const [d2, b] = createFolder(d1, 'B', a.id);
    expect(() => moveFolder(d2, a.id, b.id)).toThrow();
    expect(moveFolder(d2, b.id, null).folders[b.id]?.parentId).toBeNull();
  });

  it('deleting a folder lifts its content to the parent, never deletes chats', () => {
    const [d1, a] = createFolder(emptyData(), 'A');
    const [d2, b] = createFolder(d1, 'B', a.id);
    const [d3, chat] = addItem(d2, {
      kind: 'chat', platform: 'claude', externalId: 'x', url: 'u', title: 'Chat', folderId: b.id,
    });
    const d4 = deleteFolder(d3, b.id);
    expect(d4.folders[b.id]).toBeUndefined();
    expect(d4.items[chat.id]?.folderId).toBe(a.id);
  });

  it('supports chat, link and note items', () => {
    let d = emptyData();
    [d] = addItem(d, { kind: 'chat', platform: 'claude', externalId: 'c1', url: 'u', title: 'Plan de marketing', folderId: null });
    [d] = addItem(d, { kind: 'link', url: 'https://example.com', title: 'Spec', folderId: null });
    [d] = addItem(d, { kind: 'note', body: '# Nota', title: 'Ideas', folderId: null });
    expect(itemsIn(d, null).map((i) => i.kind)).toEqual(['chat', 'link', 'note']);
    expect(findChat(d, 'claude', 'c1')?.title).toBe('Plan de marketing');
  });

  it('moves items and searches titles ignoring case and accents', () => {
    let d = emptyData();
    const [d1, f] = createFolder(d, 'F');
    const [d2, it] = addItem(d1, { kind: 'note', body: '', title: 'Revisión técnica', folderId: null });
    d = moveItem(d2, it.id, f.id);
    expect(d.items[it.id]?.folderId).toBe(f.id);
    expect(searchByTitle(d, 'REVISION').length).toBe(1);
    expect(searchByTitle(d, '  ').length).toBe(0);
  });
});

describe('folders from the panel', () => {
  it('rejects empty names on create and rename', () => {
    const [d, a] = createFolder(emptyData(), 'A');
    expect(() => createFolder(d, '   ')).toThrow();
    expect(() => renameFolder(d, a.id, '')).toThrow();
    expect(renameFolder(d, a.id, ' B ').folders[a.id]?.name).toBe('B');
  });

  it('refuses a subfolder under a missing parent', () => {
    expect(() => createFolder(emptyData(), 'X', 'nope')).toThrow();
  });

  it('flattens the tree depth-first with depth', () => {
    const [d1, a] = createFolder(emptyData(), 'A');
    const [d2, b] = createFolder(d1, 'B');
    const [d3, a1] = createFolder(d2, 'A1', a.id);
    const [d4, a1x] = createFolder(d3, 'A1x', a1.id);
    expect(flattenFolders(d4).map((x) => [x.folder.id, x.depth])).toEqual([
      [a.id, 0], [a1.id, 1], [a1x.id, 2], [b.id, 0],
    ]);
  });

  it('assigns the current chat: creates it once, then moves it', () => {
    const [d1, a] = createFolder(emptyData(), 'A');
    const [d2, b] = createFolder(d1, 'B');
    const ref = { platform: 'claude' as const, externalId: 'c1', url: 'u', title: 'Uno' };
    const [d3, chat] = assignChat(d2, ref, a.id);
    expect(chat.folderId).toBe(a.id);
    const [d4, again] = assignChat(d3, { ...ref, title: 'Uno bis' }, b.id);
    expect(again.id).toBe(chat.id);
    expect(Object.keys(d4.items)).toHaveLength(1);
    expect(d4.items[chat.id]).toMatchObject({ folderId: b.id, title: 'Uno bis' });
    const [d5] = assignChat(d4, { ...ref, title: '' }, null);
    expect(d5.items[chat.id]).toMatchObject({ folderId: null, title: 'Uno bis' });
    expect(() => assignChat(d5, ref, 'nope')).toThrow();
  });
});

describe('claude adapter', () => {
  it('reads chat id from URL', () => {
    const id = '0f8fad5b-d9cb-469f-a165-70867728950e';
    expect(claude.chatIdFromUrl(new URL(`https://claude.ai/chat/${id}`))).toBe(id);
    expect(claude.chatIdFromUrl(new URL(`https://claude.ai/chat/${id}/`))).toBe(id);
    expect(claude.chatIdFromUrl(new URL(`https://claude.ai/chat/${id}#x`))).toBe(id);
    expect(claude.chatIdFromUrl(new URL('https://claude.ai/new'))).toBeNull();
    expect(claude.chatIdFromUrl(new URL(`https://example.com/chat/${id}`))).toBeNull();
  });
});

describe('chat assignment (KAN-7)', () => {
  const ref = (title = 'My chat') => ({
    platform: 'claude' as const, externalId: 'abc', url: 'https://claude.ai/chat/abc', title,
  });

  it('a chat belongs to at most one folder', () => {
    const [d1, a] = createFolder(emptyData(), 'A');
    const [d2, b] = createFolder(d1, 'B');
    const [d3] = assignChat(d2, ref(), a.id);
    const [d4, chat] = assignChat(d3, ref(), b.id);
    expect(Object.keys(d4.items)).toHaveLength(1);
    expect(chat.folderId).toBe(b.id);
    expect(itemsIn(d4, a.id)).toHaveLength(0);
  });

  it('removes a chat from its folder', () => {
    const [d1, a] = createFolder(emptyData(), 'A');
    const [d2] = assignChat(d1, ref(), a.id);
    const d3 = unassignChat(d2, 'claude', 'abc');
    expect(findChat(d3, 'claude', 'abc')).toBeUndefined();
    expect(itemsIn(d3, a.id)).toHaveLength(0);
    expect(d3.folders[a.id]).toBeDefined();
    expect(unassignChat(d3, 'claude', 'abc')).toBe(d3);
  });

  it('stores the title and keeps it up to date', () => {
    const [d1, a] = createFolder(emptyData(), 'A');
    const [d2, chat] = assignChat(d1, ref('Draft'), a.id);
    expect(chat.title).toBe('Draft');
    const d3 = updateChatTitle(d2, 'claude', 'abc', ' Final name ');
    expect(findChat(d3, 'claude', 'abc')?.title).toBe('Final name');
    expect(updateChatTitle(d3, 'claude', 'abc', 'Final name')).toBe(d3);
    expect(updateChatTitle(d3, 'claude', 'abc', '  ')).toBe(d3);
    expect(updateChatTitle(d3, 'claude', 'other', 'X')).toBe(d3);
  });
});

describe('drag and drop (KAN-13)', () => {
  const setup = () => {
    const [d1, a] = createFolder(emptyData(), 'A');
    const [d2, b] = createFolder(d1, 'B', a.id);
    const [d3, c] = createFolder(d2, 'C');
    const [d4, chat] = addItem(d3, {
      kind: 'chat', platform: 'claude', externalId: 'x', url: 'u', title: 'Chat', folderId: a.id,
    });
    return { d: d4, a, b, c, chat };
  };

  it('moves a chat to another folder, last among its siblings', () => {
    const { d, b, c, chat } = setup();
    const [d1] = addItem(d, {
      kind: 'chat', platform: 'claude', externalId: 'y', url: 'u2', title: 'Other', folderId: c.id,
    });
    const ref = { kind: 'item', id: chat.id } as const;
    expect(canDrop(d1, ref, c.id)).toBe(true);
    const moved = drop(d1, ref, c.id);
    expect(moved.items[chat.id]?.folderId).toBe(c.id);
    expect(itemsIn(moved, c.id).at(-1)?.id).toBe(chat.id);
    expect(drop(moved, ref, b.id).items[chat.id]?.folderId).toBe(b.id);
  });

  it('never drops a chat outside a folder or where it already is', () => {
    const { d, a, chat } = setup();
    const ref = { kind: 'item', id: chat.id } as const;
    expect(canDrop(d, ref, null)).toBe(false);
    expect(canDrop(d, ref, a.id)).toBe(false);
    expect(drop(d, ref, null)).toBe(d);
  });

  it('nests folders and moves them back to the top level', () => {
    const { d, a, b, c } = setup();
    const nested = drop(d, { kind: 'folder', id: c.id }, b.id);
    expect(nested.folders[c.id]?.parentId).toBe(b.id);
    const back = drop(nested, { kind: 'folder', id: c.id }, null);
    expect(back.folders[c.id]?.parentId).toBeNull();
    expect(childFolders(back, null).map((f) => f.id)).toEqual([a.id, c.id]);
  });

  it('refuses to drop a folder into itself, a descendant or its current parent', () => {
    const { d, a, b } = setup();
    expect(canDrop(d, { kind: 'folder', id: a.id }, a.id)).toBe(false);
    expect(canDrop(d, { kind: 'folder', id: a.id }, b.id)).toBe(false);
    expect(canDrop(d, { kind: 'folder', id: b.id }, a.id)).toBe(false);
    expect(canDrop(d, { kind: 'folder', id: a.id }, null)).toBe(false);
    expect(canDrop(d, { kind: 'folder', id: a.id }, 'missing')).toBe(false);
    expect(drop(d, { kind: 'folder', id: a.id }, b.id)).toBe(d);
  });
});

describe('search by title (KAN-14)', () => {
  const setup = () => {
    const [d1, a] = createFolder(emptyData(), 'Trabajo');
    const [d2, b] = createFolder(d1, 'Clientes', a.id);
    let d = d2;
    const add = (title: string, folderId: string, platform: 'claude' | 'chatgpt' = 'claude') => {
      [d] = addItem(d, { kind: 'chat', platform, externalId: title, url: 'u', title, folderId });
    };
    add('Presupuesto Acme', b.id);
    add('Diseño del logo', a.id);
    add('Acme kickoff', a.id);
    add('Acme on ChatGPT', a.id, 'chatgpt');
    [d] = addItem(d, { kind: 'note', title: 'Acme note', body: '', folderId: a.id });
    return { d, a, b };
  };

  it('finds chats of the platform, ignoring case and accents, sorted by title', () => {
    const { d } = setup();
    expect(searchChats(d, 'claude', 'acme').map((c) => c.title)).toEqual([
      'Acme kickoff',
      'Presupuesto Acme',
    ]);
    expect(searchChats(d, 'claude', 'DISENO').map((c) => c.title)).toEqual(['Diseño del logo']);
  });

  it('searches every platform when no platform is given (shared folders)', () => {
    const { d } = setup();
    expect(searchChats(d, null, 'acme').map((c) => [c.title, c.platform])).toEqual([
      ['Acme kickoff', 'claude'],
      ['Acme on ChatGPT', 'chatgpt'],
      ['Presupuesto Acme', 'claude'],
    ]);
    expect(searchChats(d, 'chatgpt', 'acme').map((c) => c.title)).toEqual(['Acme on ChatGPT']);
  });

  it('returns nothing for a blank query or no match', () => {
    const { d } = setup();
    expect(searchChats(d, 'claude', '   ')).toEqual([]);
    expect(searchChats(d, 'claude', 'zzz')).toEqual([]);
  });

  it('builds the folder path from the top level', () => {
    const { d, a, b } = setup();
    expect(folderPath(d, b.id)).toEqual(['Trabajo', 'Clientes']);
    expect(folderPath(d, a.id)).toEqual(['Trabajo']);
    expect(folderPath(d, null)).toEqual([]);
  });
});
