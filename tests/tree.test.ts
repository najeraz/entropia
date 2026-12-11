// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { emptyData } from '@/lib/model';
import {
  addItem, childFolders, createFolder, deleteFolder, findChat,
  itemsIn, moveFolder, moveItem, searchByTitle,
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
