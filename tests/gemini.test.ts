// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { createChatTracker } from '@/lib/chat-tracker';
import { gemini } from '@/lib/platforms/gemini';
import { chatFromLink } from '@/lib/native-drag';
import { parseBackup } from '@/lib/backup';

const ID = 'c1d2e3f4a5b6c7d8';

describe('Gemini adapter', () => {
  it('reads the chat id from /app, account-prefixed and Gem URLs', () => {
    const id = (u: string) => gemini.chatIdFromUrl(new URL(u));
    expect(id(`https://gemini.google.com/app/${ID}`)).toBe(ID);
    expect(id(`https://gemini.google.com/u/2/app/${ID}`)).toBe(ID);
    expect(id(`https://gemini.google.com/gem/8fd2a1b3c4/${ID}`)).toBe(ID);
    expect(id(`https://gemini.google.com/app/${ID}?hl=es`)).toBe(ID);
    expect(id('https://gemini.google.com/app')).toBeNull();
    expect(id('https://gemini.google.com/gem/8fd2a1b3c4')).toBeNull();
    expect(id(`https://example.com/app/${ID}`)).toBeNull();
  });

  it('builds the chat URL', () => {
    expect(gemini.chatUrl(ID)).toBe(`https://gemini.google.com/app/${ID}`);
  });

  it('recognises a dragged Gemini sidebar link', () => {
    const chat = chatFromLink(`/app/${ID}`, 'Trip ideas\n2 days ago', 'https://gemini.google.com/app');
    expect(chat).toMatchObject({ platform: 'gemini', externalId: ID, title: 'Trip ideas' });
  });

  it('tracks the open chat across SPA navigations', () => {
    let href = 'https://gemini.google.com/app';
    const tracker = createChatTracker(gemini, () => href);
    expect(tracker.current()).toBeNull();
    href = `https://gemini.google.com/app/${ID}`;
    tracker.check();
    expect(tracker.current()).toBe(ID);
  });

  it('keeps Gemini chats when importing a backup', () => {
    const item = { id: 'a', kind: 'chat', platform: 'gemini', externalId: ID, url: gemini.chatUrl(ID), title: 'T', folderId: null, order: 0, createdAt: 1, updatedAt: 1 };
    const file = JSON.stringify({ format: 'entropia-backup', data: { schemaVersion: 1, folders: {}, items: { a: item } } });
    expect(Object.keys(parseBackup(file).items)).toEqual(['a']);
  });
});
