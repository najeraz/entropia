// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { emptyData } from '@/lib/model';
import { addItem, canDrop, createFolder, drop, findChat, itemsIn } from '@/lib/tree';
import { chatFromLink, dropEffectFor, firstUri, hasLink, titleFromLinkText } from '@/lib/native-drag';

const CLAUDE_ID = '3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const GPT_ID = '6760a1b2-3c4d-8000-9e8f-0123456789ab';

describe('drag chats from the site sidebar (KAN-32)', () => {
  it('recognises chat links from both platforms, relative or absolute', () => {
    expect(chatFromLink(`/chat/${CLAUDE_ID}`, 'Trip plan', 'https://claude.ai/new')).toEqual({
      platform: 'claude',
      externalId: CLAUDE_ID,
      url: `https://claude.ai/chat/${CLAUDE_ID}`,
      title: 'Trip plan',
    });
    const gpt = chatFromLink(`/g/g-p-6760aa-proj/c/${GPT_ID}`, 'Recipe', 'https://chatgpt.com/');
    expect(gpt?.platform).toBe('chatgpt');
    expect(gpt?.url).toBe(`https://chatgpt.com/c/${GPT_ID}`);
  });

  it('ignores links that are not chats', () => {
    expect(chatFromLink('/new', 'New chat', 'https://claude.ai/')).toBeNull();
    expect(chatFromLink('/project/abc', 'Project', 'https://claude.ai/')).toBeNull();
    expect(chatFromLink('https://example.com/chat/' + CLAUDE_ID, 'x', 'https://claude.ai/')).toBeNull();
    expect(chatFromLink('http://[bad', 'x', 'https://claude.ai/')).toBeNull();
  });

  it('takes the first visible line of the link as the title', () => {
    expect(titleFromLinkText('\n  My   chat \n 2 hours ago')).toBe('My chat');
    expect(titleFromLinkText('   ')).toBe('');
    expect(titleFromLinkText('x'.repeat(500))).toHaveLength(200);
  });

  it('reads uri-lists and link types', () => {
    expect(firstUri('# comment\r\nhttps://claude.ai/chat/1\r\nhttps://b')).toBe('https://claude.ai/chat/1');
    expect(firstUri('')).toBeNull();
    expect(hasLink(['text/plain', 'text/uri-list'])).toBe(true);
    expect(hasLink(['Files'])).toBe(false);
  });

  it('picks a drop effect the source allows', () => {
    expect(dropEffectFor('uninitialized')).toBe('link');
    expect(dropEffectFor('all')).toBe('link');
    expect(dropEffectFor('copyLink')).toBe('link');
    expect(dropEffectFor('copyMove')).toBe('copy');
    expect(dropEffectFor('move')).toBe('move');
  });

  it('saves a new chat in the folder it is dropped on', () => {
    const [d1, a] = createFolder(emptyData(), 'A');
    const chat = chatFromLink(`/chat/${CLAUDE_ID}`, 'Trip plan', 'https://claude.ai/')!;
    const ref = { kind: 'chat', chat } as const;
    expect(canDrop(d1, ref, null)).toBe(false);
    expect(canDrop(d1, ref, a.id)).toBe(true);
    const d2 = drop(d1, ref, a.id);
    expect(itemsIn(d2, a.id).map((i) => i.title)).toEqual(['Trip plan']);
    // Soltarlo otra vez en la misma carpeta no hace nada.
    expect(canDrop(d2, ref, a.id)).toBe(false);
    expect(drop(d2, ref, a.id)).toBe(d2);
  });

  it('moves an already saved chat and keeps its title if the link has none', () => {
    const [d1, a] = createFolder(emptyData(), 'A');
    const [d2, b] = createFolder(d1, 'B');
    const [d3] = addItem(d2, {
      kind: 'chat', platform: 'claude', externalId: CLAUDE_ID,
      url: `https://claude.ai/chat/${CLAUDE_ID}`, title: 'Saved title', folderId: a.id,
    });
    const chat = chatFromLink(`/chat/${CLAUDE_ID}`, '', 'https://claude.ai/')!;
    const d4 = drop(d3, { kind: 'chat', chat }, b.id);
    const saved = findChat(d4, 'claude', CLAUDE_ID);
    expect(saved?.folderId).toBe(b.id);
    expect(saved?.title).toBe('Saved title');
    expect(Object.keys(d4.items)).toHaveLength(1);
  });
});
