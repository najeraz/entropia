// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { chatsOfSite } from '../src/lib/site-filter';
import type { ChatItem } from '../src/lib/model';

const chat = (id: string, platform: ChatItem['platform']) => ({ id, platform }) as ChatItem;
const chats = [chat('a', 'claude'), chat('b', 'chatgpt'), chat('c', 'claude')];

describe('chatsOfSite', () => {
  it('keeps every chat when off', () => {
    expect(chatsOfSite(chats, 'claude', false)).toHaveLength(3);
  });
  it('keeps only the chats of the site when on', () => {
    expect(chatsOfSite(chats, 'claude', true).map((c) => c.id)).toEqual(['a', 'c']);
    expect(chatsOfSite(chats, 'gemini', true)).toEqual([]);
  });
});
