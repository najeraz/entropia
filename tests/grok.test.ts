// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { createChatTracker } from '@/lib/chat-tracker';
import { grok } from '@/lib/platforms/grok';
import { chatFromLink } from '@/lib/native-drag';
import { parseBackup } from '@/lib/backup';
import { siteOf } from '@/lib/toolbar';

const ID = '3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b';

describe('Grok adapter', () => {
  it('reads the chat id from /c/<uuid>', () => {
    const id = (u: string) => grok.chatIdFromUrl(new URL(u));
    expect(id(`https://grok.com/c/${ID}`)).toBe(ID);
    expect(id(`https://grok.com/c/${ID}?rid=abc`)).toBe(ID);
    expect(id(`https://grok.com/chat/${ID}`)).toBe(ID);
    expect(id('https://grok.com/')).toBeNull();
    expect(id(`https://example.com/c/${ID}`)).toBeNull();
  });

  it('builds the chat URL and recognises the site', () => {
    expect(grok.chatUrl(ID)).toBe(`https://grok.com/c/${ID}`);
    expect(siteOf('https://grok.com/c/x')).toBe('grok');
  });

  it('recognises a dragged Grok sidebar link', () => {
    const chat = chatFromLink(`/c/${ID}`, 'Trip ideas', 'https://grok.com/');
    expect(chat).toMatchObject({ platform: 'grok', externalId: ID, title: 'Trip ideas' });
  });

  it('tracks the open chat across SPA navigations', () => {
    let href = 'https://grok.com/';
    const tracker = createChatTracker(grok, () => href);
    expect(tracker.current()).toBeNull();
    href = `https://grok.com/c/${ID}`;
    tracker.check();
    expect(tracker.current()).toBe(ID);
  });

  it('keeps Grok chats when importing a backup', () => {
    const item = { id: 'a', kind: 'chat', platform: 'grok', externalId: ID, url: grok.chatUrl(ID), title: 'T', folderId: null, order: 0, createdAt: 1, updatedAt: 1 };
    const file = JSON.stringify({ format: 'entropia-backup', data: { schemaVersion: 1, folders: {}, items: { a: item } } });
    expect(Object.keys(parseBackup(file).items)).toEqual(['a']);
  });
});
