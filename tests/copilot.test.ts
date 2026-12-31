// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { copilot } from '@/lib/platforms/copilot';
import { createChatTracker } from '@/lib/chat-tracker';
import { parseBackup } from '@/lib/backup';

const ID = 'aB3dE5fG7hJ9';

describe('Copilot adapter', () => {
  it('reads the chat id on both hosts', () => {
    const id = (u: string) => copilot.chatIdFromUrl(new URL(u));
    expect(id(`https://copilot.microsoft.com/chats/${ID}`)).toBe(ID);
    expect(id(`https://copilot.com/chats/${ID}?x=1`)).toBe(ID);
    expect(id('https://copilot.microsoft.com/')).toBeNull();
    expect(id(`https://example.com/chats/${ID}`)).toBeNull();
  });

  it('builds the chat URL and tracks the open chat', () => {
    expect(copilot.chatUrl(ID)).toBe(`https://copilot.microsoft.com/chats/${ID}`);
    let href = 'https://copilot.microsoft.com/';
    const tracker = createChatTracker(copilot, () => href);
    expect(tracker.current()).toBeNull();
    href = `https://copilot.microsoft.com/chats/${ID}`;
    tracker.check();
    expect(tracker.current()).toBe(ID);
  });

  it('keeps Copilot chats when importing a backup', () => {
    const item = { id: 'a', kind: 'chat', platform: 'copilot', externalId: ID, url: copilot.chatUrl(ID), title: 'T', folderId: null, order: 0, createdAt: 1, updatedAt: 1 };
    const file = JSON.stringify({ format: 'entropia-backup', data: { schemaVersion: 1, folders: {}, items: { a: item } } });
    expect(Object.keys(parseBackup(file).items)).toEqual(['a']);
  });
});
