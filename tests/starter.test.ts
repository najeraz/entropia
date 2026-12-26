// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { emptyData } from '../src/lib/model';
import { addItem, createFolder } from '../src/lib/tree';
import { hasChat, withStarterFolders } from '../src/lib/starter';

describe('withStarterFolders', () => {
  it('adds one folder with another inside to an empty document', () => {
    const d = withStarterFolders(emptyData(), 'A', 'B');
    const [a, b] = Object.values(d.folders).sort((x, y) => (x.parentId === null ? -1 : 1) - (y.parentId === null ? -1 : 1));
    expect(a.name).toBe('A');
    expect(a.parentId).toBeNull();
    expect(b.name).toBe('B');
    expect(b.parentId).toBe(a.id);
    expect(Object.keys(d.items)).toHaveLength(0);
  });

  it('leaves a document that already has folders untouched', () => {
    const [data] = createFolder(emptyData(), 'Mine');
    expect(withStarterFolders(data, 'A', 'B')).toBe(data);
  });

  it('leaves a document that already has items untouched', () => {
    const [data] = addItem(emptyData(), { kind: 'link', url: 'https://example.com', title: 'x', folderId: null } as never);
    expect(withStarterFolders(data, 'A', 'B')).toBe(data);
  });
});

describe('hasChat', () => {
  it('is false without chats', () => expect(hasChat(emptyData())).toBe(false));
});
