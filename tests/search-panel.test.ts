// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { type EntropiaData, emptyData } from '../src/lib/model';
import { HIGHLIGHT_END as E, HIGHLIGHT_START as S, type SearchHit } from '../src/lib/search/model';
import { contentResults, emptyScope, scopedKeys, titleMatches } from '../src/lib/search/panel';
import { addItem, createFolder } from '../src/lib/tree';

function build(): { data: EntropiaData; work: string; pay: string } {
  let d = emptyData();
  let work: string, pay: string;
  [d, work] = createFolderId(d, 'Trabajo', null);
  [d, pay] = createFolderId(d, 'Pagos', work);
  const chat = (d: EntropiaData, platform: 'claude' | 'chatgpt', id: string, title: string, folderId: string | null) =>
    addItem(d, { kind: 'chat', platform, externalId: id, url: `https://x/${id}`, title, folderId })[0];
  d = chat(d, 'claude', 'a', 'Reintentos de webhook', pay);
  d = chat(d, 'chatgpt', 'b', 'Firmar un webhook', pay);
  d = chat(d, 'claude', 'c', 'Webhook suelto', null);
  d = chat(d, 'claude', 'd', 'Otro tema', work);
  return { data: d, work, pay };
}
function createFolderId(d: EntropiaData, name: string, parent: string | null): [EntropiaData, string] {
  const [next, folder] = createFolder(d, name, parent);
  return [next, folder.id];
}

describe('titleMatches', () => {
  it('filters by platform and by folder including subfolders', () => {
    const { data, work, pay } = build();
    expect(titleMatches(data, 'webhook', emptyScope).map((c) => c.externalId).sort()).toEqual(['a', 'b', 'c']);
    expect(titleMatches(data, 'webhook', { platform: 'chatgpt', folderId: null }).map((c) => c.externalId)).toEqual(['b']);
    expect(titleMatches(data, 'webhook', { platform: null, folderId: work }).map((c) => c.externalId).sort()).toEqual(['a', 'b']);
    expect(titleMatches(data, 'webhook', { platform: null, folderId: pay }).length).toBe(2);
  });
});

describe('scopedKeys', () => {
  it('is undefined without a folder and lists the chats of a folder tree otherwise', () => {
    const { data, work } = build();
    expect(scopedKeys(data, emptyScope)).toBeUndefined();
    expect(scopedKeys(data, { platform: null, folderId: work })!.sort()).toEqual(['chatgpt:b', 'claude:a', 'claude:d']);
    expect(scopedKeys(data, { platform: 'claude', folderId: work })!.sort()).toEqual(['claude:a', 'claude:d']);
  });
});

describe('contentResults', () => {
  const hit = (externalId: string): SearchHit => ({ platform: 'claude', externalId, title: `copy ${externalId}`, url: `https://x/${externalId}`, snippet: `…${S}webhook${E}…` });
  it('maps hits to saved chats, skips the ones listed by title, and keeps copies without a saved chat', () => {
    const { data } = build();
    const out = contentResults(data, [hit('a'), hit('d'), hit('zzz')], new Set(['claude:a']));
    expect(out.map((r) => r.chat.externalId)).toEqual(['d', 'zzz']);
    expect(out[0]!.chat.title).toBe('Otro tema');
    expect(out[1]!.chat.folderId).toBeNull();
    expect(out[1]!.chat.title).toBe('copy zzz');
  });
});
