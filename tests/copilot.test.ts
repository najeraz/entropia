// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { copilot } from '@/lib/platforms/copilot';
import { createChatTracker } from '@/lib/chat-tracker';
import { chatFromLink } from '@/lib/native-drag';
import { parseBackup } from '@/lib/backup';

const ID = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

describe('Copilot adapter', () => {
  it('reads the chat id on both hosts', () => {
    const id = (u: string) => copilot.chatIdFromUrl(new URL(u));
    expect(id(`https://copilot.microsoft.com/chat/conversation/${ID}`)).toBe(ID);
    expect(id(`https://copilot.com/chat/conversation/${ID}?x=1`)).toBe(ID);
    expect(id('https://copilot.microsoft.com/')).toBeNull();
    expect(id(`https://example.com/chat/conversation/${ID}`)).toBeNull();
  });

  it('builds the chat URL and tracks the open chat', () => {
    expect(copilot.chatUrl(ID)).toBe(`https://copilot.com/chat/conversation/${ID}`);
    let href = 'https://copilot.microsoft.com/';
    const tracker = createChatTracker(copilot, () => href);
    expect(tracker.current()).toBeNull();
    href = `https://copilot.microsoft.com/chat/conversation/${ID}`;
    tracker.check();
    expect(tracker.current()).toBe(ID);
  });

  it('recognises a dragged Copilot list link', () => {
    const chat = chatFromLink(`/chat/conversation/${ID}`, 'Trip ideas\nyesterday', 'https://copilot.com/');
    expect(chat).toMatchObject({ platform: 'copilot', externalId: ID, title: 'Trip ideas' });
  });

  it('keeps Copilot chats when importing a backup', () => {
    const item = { id: 'a', kind: 'chat', platform: 'copilot', externalId: ID, url: copilot.chatUrl(ID), title: 'T', folderId: null, order: 0, createdAt: 1, updatedAt: 1 };
    const file = JSON.stringify({ format: 'entropia-backup', data: { schemaVersion: 1, folders: {}, items: { a: item } } });
    expect(Object.keys(parseBackup(file).items)).toEqual(['a']);
  });
});
