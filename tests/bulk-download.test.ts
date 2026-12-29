// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { archivePaths, folderOptions, planFolder } from '../companions/bulk-download/src/lib/plan';
import { runBatch } from '../companions/bulk-download/src/lib/run';
import { crc32, makeZip } from '../companions/bulk-download/src/lib/zip';
import { emptyData } from '../src/lib/model';
import { addItem, createFolder } from '../src/lib/tree';

function sample() {
  let [d, work] = createFolder(emptyData(), 'Work');
  let sub;
  [d, sub] = createFolder(d, 'Reports', work.id);
  const chat = (platform: 'claude' | 'chatgpt' | 'gemini', id: string, title: string, folderId: string) =>
    addItem(d, { kind: 'chat', platform, externalId: id, url: `https://x/${id}`, title, folderId })[0];
  d = chat('claude', 'a', 'A', work.id);
  d = chat('gemini', 'g', 'Gem', work.id);
  d = chat('chatgpt', 'b', 'A', sub.id);
  return { d, work, sub };
}

describe('plan', () => {
  it('lists chats of the folder and subfolders, without Gemini', () => {
    const { d, work } = sample();
    const plan = planFolder(d, work.id);
    expect(plan.map((p) => [p.dir, p.chat.externalId])).toEqual([
      [[], 'a'],
      [['Reports'], 'b'],
    ]);
  });

  it('counts chats per folder', () => {
    const { d } = sample();
    expect(folderOptions(d).map((o) => [o.label, o.count])).toEqual([
      ['Work', 2],
      ['Work / Reports', 1],
    ]);
  });

  it('builds unique, valid archive paths', () => {
    const { d, work } = sample();
    const plan = planFolder(d, work.id);
    expect(archivePaths(plan, ['A', 'A'], 'chat')).toEqual(['A.md', 'Reports/A.md']);
    const twin = [plan[0]!, plan[0]!];
    expect(archivePaths(twin, ['a/b?', 'A/B?'], 'chat')).toEqual(['a b.md', 'A B (2).md']);
  });
});

describe('runBatch', () => {
  const base = { isCancelled: () => false, sleep: async () => {} };

  it('reads everything, waiting between chats but not before the first', async () => {
    const waits: number[] = [];
    const r = await runBatch({ ...base, entries: [1, 2, 3], fetchOne: async (n) => n * 2, sleep: async (ms) => void waits.push(ms) });
    expect(r.end.reason).toBe('done');
    expect(r.got.map((g) => g.value)).toEqual([2, 4, 6]);
    expect(waits).toEqual([3000, 3000]);
  });

  it('stops at the first error and keeps what it read', async () => {
    const r = await runBatch({
      ...base,
      entries: [1, 2, 3],
      fetchOne: async (n) => {
        if (n === 2) throw new Error('HTTP 429');
        return n;
      },
    });
    expect(r.end).toEqual({ reason: 'error', error: 'HTTP 429' });
    expect(r.got).toHaveLength(1);
  });

  it('stops when cancelled', async () => {
    let n = 0;
    const r = await runBatch({ ...base, entries: [1, 2, 3], fetchOne: async (x) => (n++, x), isCancelled: () => n >= 2 });
    expect(r.end.reason).toBe('cancelled');
    expect(r.got).toHaveLength(2);
  });
});

describe('zip', () => {
  it('computes the standard CRC-32', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('writes an archive with the right entry count and end record', () => {
    const z = makeZip([
      { path: 'a.md', text: 'hola' },
      { path: 'Sub/ñ.md', text: 'x' },
    ]);
    const v = new DataView(z.buffer, z.byteOffset, z.byteLength);
    expect(v.getUint32(z.length - 22, true)).toBe(0x06054b50);
    expect(v.getUint16(z.length - 12, true)).toBe(2);
  });
});

describe('companion protocol', () => {
  it('answers only the allowed extension and only with chats', async () => {
    const { answerExternal } = await import('../src/lib/companions');
    const { BULK_DOWNLOAD_ID, GET_FOLDERS } = await import('../src/lib/companion-protocol');
    const { parseBackup } = await import('../src/lib/backup');
    let [d, f] = createFolder(emptyData(), 'Work');
    [d] = addItem(d, { kind: 'chat', platform: 'claude', externalId: 'a', url: 'https://claude.ai/chat/a', title: 'A', folderId: f.id });
    [d] = addItem(d, { kind: 'note', title: 'secret', body: 'private', folderId: f.id });
    const data = async () => d;
    expect(answerExternal('someone-else', { type: GET_FOLDERS }, data)).toBeUndefined();
    expect(answerExternal(BULK_DOWNLOAD_ID, { type: 'other' }, data)).toBeUndefined();
    const reply = await answerExternal(BULK_DOWNLOAD_ID, { type: GET_FOLDERS }, data);
    expect(reply?.ok).toBe(true);
    if (!reply?.ok) return;
    expect(reply.backup).not.toContain('private');
    const back = parseBackup(reply.backup);
    expect(Object.keys(back.folders)).toEqual([f.id]);
    expect(Object.values(back.items).map((i) => i.kind)).toEqual(['chat']);
  });
});
