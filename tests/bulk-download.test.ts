// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { archivePaths, bulkEntries, folderOptions, planFolder } from '../src/lib/bulk-plan';
import { runBatch } from '../src/lib/bulk-run';
import type { BulkEntry } from '../src/lib/companion-protocol';
import type { Conversation } from '../src/lib/conversation';
import { emptyData } from '../src/lib/model';
import { addItem, createFolder } from '../src/lib/tree';
import { Job } from '../companions/bulk-download/src/lib/job';
import { crc32, makeZip } from '../companions/bulk-download/src/lib/zip';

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
    expect(bulkEntries(d, work.id).map((e) => [e.platform, e.id, e.dir])).toEqual([
      ['claude', 'a', []],
      ['chatgpt', 'b', ['Reports']],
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
    const entries = [{ dir: [] }, { dir: ['Reports'] }];
    expect(archivePaths(entries, ['A', 'A'], 'chat')).toEqual(['A.md', 'Reports/A.md']);
    expect(archivePaths([{ dir: [] }, { dir: [] }], ['a/b?', 'A/B?'], 'chat')).toEqual(['a b.md', 'A B (2).md']);
  });
});

describe('runBatch', () => {
  const base = { isCancelled: () => false, sleep: async () => {} };

  it('reads everything, waiting between chats but not before the first', async () => {
    const waits: number[] = [];
    const r = await runBatch({ ...base, entries: [1, 2, 3], fetchOne: async (n: number) => n * 2, sleep: async (ms: number) => void waits.push(ms) });
    expect(r.end.reason).toBe('done');
    expect(r.got.map((g) => g.value)).toEqual([2, 4, 6]);
    expect(waits).toEqual([3000, 3000]);
  });

  it('stops at the first error and keeps what it read', async () => {
    const r = await runBatch({
      ...base,
      entries: [1, 2, 3],
      fetchOne: async (n: number) => {
        if (n === 2) throw new Error('HTTP 429');
        return n;
      },
    });
    expect(r.end).toEqual({ reason: 'error', error: 'HTTP 429' });
    expect(r.got).toHaveLength(1);
  });

  it('stops when cancelled', async () => {
    let n = 0;
    const r = await runBatch({ ...base, entries: [1, 2, 3], fetchOne: async (x: number) => (n++, x), isCancelled: () => n >= 2 });
    expect(r.end.reason).toBe('cancelled');
    expect(r.got).toHaveLength(2);
  });
});

describe('Job', () => {
  const conv = (title: string): Conversation => ({
    title,
    url: `https://x/${title}`,
    assistantName: 'Claude',
    messages: [{ role: 'user', text: `Hello ${title}` }],
  });
  const labels = () => ({ roles: { user: 'You', assistant: 'Claude' }, untitled: 'Untitled', source: 'src', branch: () => 'b' });
  const entry = (platform: BulkEntry['platform'], id: string, dir: string[] = []): BulkEntry => ({ platform, id, title: id, dir });
  const make = (over: Partial<ConstructorParameters<typeof Job>[0]> = {}) => {
    const job = new Job({
      hasTab: async () => true,
      read: async (e) => conv(e.id),
      labels,
      sleep: async () => {},
      ...over,
    });
    job.setAccepted(true);
    return job;
  };
  const names = (job: Job) => {
    const f = job.file;
    if (!f) return [];
    const v = new DataView(f.bytes.buffer, f.bytes.byteOffset, f.bytes.byteLength);
    return [v.getUint16(f.bytes.length - 12, true)];
  };

  it('does nothing until the notice is accepted', async () => {
    const job = make();
    job.setAccepted(false);
    await job.start([entry('claude', 'a')]);
    expect(job.current.state).toBe('idle');
  });

  it('reads chats of both sites, in subfolders, into one zip', async () => {
    const job = make();
    await job.start([entry('claude', 'a'), entry('chatgpt', 'b', ['Sub']), entry('claude', 'c', ['Sub', 'Deep'])]);
    expect(job.current).toMatchObject({ state: 'done', total: 3, done: 3, skipped: [], hasZip: true });
    expect(names(job)).toEqual([3]);
  });

  it('leaves out the chats of a site that is not open, and says which', async () => {
    const job = make({ hasTab: async (p) => p === 'claude' });
    await job.start([entry('claude', 'a'), entry('chatgpt', 'b'), entry('claude', 'c')]);
    expect(job.current).toMatchObject({ state: 'done', total: 2, done: 2, skipped: [{ title: 'b', site: 'chatgpt.com' }] });
  });

  it('stops on an error and keeps the first chats', async () => {
    const job = make({
      read: async (e) => {
        if (e.id === 'b') throw new Error('HTTP 429');
        return conv(e.id);
      },
    });
    await job.start([entry('claude', 'a'), entry('claude', 'b'), entry('claude', 'c')]);
    expect(job.current).toMatchObject({ state: 'stopped', total: 3, done: 1, error: 'HTTP 429', hasZip: true });
  });

  it('cancels', async () => {
    let job!: Job;
    job = make({ read: async (e) => (e.id === 'a' ? (job.cancel(), conv('a')) : conv(e.id)) });
    await job.start([entry('claude', 'a'), entry('claude', 'b')]);
    expect(job.current).toMatchObject({ state: 'cancelled', done: 1 });
  });

  it('keeps to the limit of 50 chats', async () => {
    const job = make();
    await job.start(Array.from({ length: 60 }, (_, i) => entry('claude', `c${i}`)));
    expect(job.current.total).toBe(50);
  });

  it('reports nothing readable when no site is open', async () => {
    const job = make({ hasTab: async () => false });
    await job.start([entry('claude', 'a')]);
    expect(job.current).toMatchObject({ state: 'done', total: 0, hasZip: false });
    expect(job.current.skipped).toHaveLength(1);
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
