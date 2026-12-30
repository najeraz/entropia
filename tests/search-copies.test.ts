// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import type { Conversation } from '../src/lib/conversation';
import { type EntropiaData, emptyData } from '../src/lib/model';
import { removedChats, toStoredChat } from '../src/lib/search/copies';
import { addItem } from '../src/lib/tree';

const withChats = (...ids: string[]): EntropiaData =>
  ids.reduce(
    (d, id) =>
      addItem(d, { kind: 'chat', platform: 'claude', externalId: id, url: `https://claude.ai/chat/${id}`, title: id, folderId: null })[0],
    emptyData(),
  );

describe('removedChats', () => {
  it('reports nothing on the first snapshot', () => {
    expect(removedChats(null, withChats('a'))).toEqual([]);
  });
  it('finds the chats that left the folders, not the new ones', () => {
    expect(removedChats(withChats('a', 'b'), withChats('b', 'c')).map((c) => c.externalId)).toEqual(['a']);
  });
  it('ignores changes that keep the same chats', () => {
    expect(removedChats(withChats('a'), withChats('a'))).toEqual([]);
  });
});

describe('toStoredChat', () => {
  const conv: Conversation = {
    title: '',
    url: 'https://claude.ai/chat/a',
    assistantName: 'Claude',
    messages: [
      { role: 'user', text: 'hola', createdAt: '2026-01-01T00:00:00Z' },
      { role: 'assistant', text: '   ' },
      { role: 'assistant', text: 'qué tal' },
    ],
  };
  it('uses the own format, drops empty messages and falls back to the saved title', () => {
    expect(toStoredChat(conv, 'claude', 'a', 'Mi chat', 5)).toEqual({
      platform: 'claude',
      externalId: 'a',
      title: 'Mi chat',
      url: 'https://claude.ai/chat/a',
      savedAt: 5,
      messages: [
        { role: 'user', text: 'hola', createdAt: '2026-01-01T00:00:00Z' },
        { role: 'assistant', text: 'qué tal' },
      ],
    });
  });
});
