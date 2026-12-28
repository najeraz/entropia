// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import type { Conversation } from '../src/lib/conversation';
import { type EntropiaData, emptyData } from '../src/lib/model';
import { COPY_POLICY, diffChats, needsRefresh, normalizeCopyMode, toStoredChat } from '../src/lib/search/copies';
import { addItem } from '../src/lib/tree';

const withChats = (...ids: string[]): EntropiaData =>
  ids.reduce(
    (d, id) =>
      addItem(d, { kind: 'chat', platform: 'claude', externalId: id, url: `https://claude.ai/chat/${id}`, title: id, folderId: null })[0],
    emptyData(),
  );

describe('diffChats', () => {
  it('reports nothing on the first snapshot', () => {
    expect(diffChats(null, withChats('a'))).toEqual({ added: [], removed: [] });
  });
  it('finds added and removed chats', () => {
    const { added, removed } = diffChats(withChats('a', 'b'), withChats('b', 'c'));
    expect(added.map((c) => c.externalId)).toEqual(['c']);
    expect(removed.map((c) => c.externalId)).toEqual(['a']);
  });
  it('ignores changes that keep the same chats', () => {
    expect(diffChats(withChats('a'), withChats('a'))).toEqual({ added: [], removed: [] });
  });
});

describe('needsRefresh', () => {
  it('is true without a copy or with an old one', () => {
    const now = 10_000_000;
    expect(needsRefresh(null, now)).toBe(true);
    expect(needsRefresh(now - COPY_POLICY.refreshOnOpenAfterMs, now)).toBe(true);
    expect(needsRefresh(now - 1000, now)).toBe(false);
  });
});

describe('normalizeCopyMode', () => {
  it('falls back to ask', () => {
    expect(normalizeCopyMode('on')).toBe('on');
    expect(normalizeCopyMode('off')).toBe('off');
    expect(normalizeCopyMode('x')).toBe('ask');
    expect(normalizeCopyMode(undefined)).toBe('ask');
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
