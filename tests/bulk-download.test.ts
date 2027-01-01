// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { bulkAllEntries, bulkEntries, folderOptions, planFolder } from '../src/lib/bulk-plan';
import { bulkDownloadPage, BULK_DOWNLOAD_PAGE } from '../src/lib/companion-protocol';
import { chatFromBulk } from '../src/lib/bulk-save';
import { runBatch } from '../src/lib/bulk-run';
import type { BulkEntry } from '../src/lib/companion-protocol';
import type { Conversation } from '../src/lib/conversation';
import { emptyData } from '../src/lib/model';
import { addItem, createFolder } from '../src/lib/tree';
import { Job } from '../companions/bulk-download/src/lib/job';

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
    expect(bulkEntries(d, work.id).map((e) => [e.platform, e.id])).toEqual([
      ['claude', 'a'],
      ['chatgpt', 'b'],
    ]);
  });

  it('lists every chat of every folder, and puts the ones not saved yet first', () => {
    const { d } = sample();
    expect(bulkAllEntries(d).map((e) => e.id)).toEqual(['a', 'b']);
    expect(bulkAllEntries(d, new Set(['claude:a'])).map((e) => e.id)).toEqual(['b', 'a']);
  });

  it('counts chats per folder', () => {
    const { d } = sample();
    expect(folderOptions(d).map((o) => [o.label, o.count])).toEqual([
      ['Work', 2],
      ['Work / Reports', 1],
    ]);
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

describe('runBatch wait', () => {
  it('cuts the wait between chats as soon as it is cancelled', async () => {
    let cancelled = false;
    const t0 = Date.now();
    const r = await runBatch({
      entries: ['a', 'b'],
      fetchOne: async () => void setTimeout(() => (cancelled = true), 150),
      isCancelled: () => cancelled,
      delayMs: 5000,
    });
    expect(r.end).toEqual({ reason: 'cancelled' });
    expect(Date.now() - t0).toBeLessThan(1000);
  });
});

describe('Job', () => {
  const conv = (title: string): Conversation => ({
    title,
    url: `https://x/${title}`,
    assistantName: 'Claude',
    messages: [{ role: 'user', text: `Hello ${title}` }],
  });
  const entry = (platform: BulkEntry['platform'], id: string): BulkEntry => ({ platform, id, title: id });
  const saved: string[] = [];
  const make = (over: Partial<ConstructorParameters<typeof Job>[0]> = {}) => {
    saved.length = 0;
    const job = new Job({
      hasTab: async () => true,
      read: async (e) => conv(e.id),
      save: async (e) => void saved.push(e.id),
      sleep: async () => {},
      ...over,
    });
    job.setAccepted(true);
    return job;
  };

  it('does nothing until the notice is accepted', async () => {
    const job = make();
    job.setAccepted(false);
    await job.start([entry('claude', 'a')]);
    expect(job.current.state).toBe('idle');
  });

  it('reads chats of both sites and hands each to Entropía', async () => {
    const job = make();
    await job.start([entry('claude', 'a'), entry('chatgpt', 'b'), entry('claude', 'c')]);
    expect(job.current).toMatchObject({ state: 'done', total: 3, done: 3, skipped: [] });
    expect(saved).toEqual(['a', 'b', 'c']);
  });

  it('stops when Entropía does not keep a chat', async () => {
    const job = make({
      save: async (e) => {
        if (e.id === 'b') throw new Error('not kept');
        saved.push(e.id);
      },
    });
    await job.start([entry('claude', 'a'), entry('claude', 'b'), entry('claude', 'c')]);
    expect(job.current).toMatchObject({ state: 'stopped', done: 1, error: 'not kept' });
    expect(saved).toEqual(['a']);
  });

  it('leaves out the chats of a site that is not open, and says which', async () => {
    const job = make({ hasTab: async (p) => p === 'claude' });
    await job.start([entry('claude', 'a'), entry('chatgpt', 'b'), entry('claude', 'c')]);
    expect(job.current).toMatchObject({ state: 'done', total: 2, done: 2, skipped: [{ title: 'b', site: 'chatgpt.com' }] });
    expect(job.current.left).toEqual([{ title: 'b', why: 'closed', detail: 'chatgpt.com' }]);
  });

  it('tells which site a run is reading and ignores a second start while it runs', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const job = make({ read: async (e) => (await gate, conv(e.id)) });
    const first = job.start([entry('claude', 'a')]);
    await job.start([entry('chatgpt', 'b')]);
    expect(job.current).toMatchObject({ state: 'running', platform: 'claude', total: 1 });
    release();
    await first;
    expect(job.current).toMatchObject({ state: 'done', platform: 'claude', done: 1 });
  });

  it('marks a chat that never answers as failed and ends the run', async () => {
    const job = make({ timeoutMs: 20, read: (e) => (e.id === 'b' ? new Promise(() => {}) : Promise.resolve(conv(e.id))) });
    await job.start([entry('claude', 'a'), entry('claude', 'b'), entry('claude', 'c')]);
    expect(job.current).toMatchObject({ state: 'stopped', done: 1 });
    expect(job.current.left[0]).toMatchObject({ title: 'b', why: 'error' });
    expect(job.current.left[0]?.detail).toContain('no answer');
    expect(saved).toEqual(['a']);
  });

  it('cancels at once even when the chat being read does not answer', async () => {
    const job = make({ timeoutMs: 60_000, read: () => new Promise(() => {}) });
    const run = job.start([entry('claude', 'a'), entry('claude', 'b')]);
    await new Promise((r) => setTimeout(r, 10));
    job.cancel();
    await run;
    expect(job.current.state).toBe('cancelled');
    expect(saved).toEqual([]);
  });

  it('keeps each run apart and reports a run a restarted worker was in as interrupted', async () => {
    const stored = new Map<string, unknown>();
    const mk = (p: 'claude' | 'chatgpt') =>
      new Job({ hasTab: async () => true, read: async (e) => conv(e.id), save: async () => {}, sleep: async () => {}, persist: (v) => void stored.set(p, v) }, p);
    const a = mk('claude');
    a.setAccepted(true);
    await a.start([entry('claude', 'a')]);
    expect(a.current).toMatchObject({ state: 'done', platform: 'claude' });
    // A run that was going on when the worker was put to sleep.
    stored.set('chatgpt', {
      status: { accepted: true, state: 'running', platform: 'chatgpt', total: 3, done: 1, skipped: [], left: [] },
      pending: ['two', 'three'],
    });
    const b = mk('chatgpt');
    b.restore(stored.get('chatgpt') as never);
    expect(b.current).toMatchObject({ state: 'stopped', platform: 'chatgpt', done: 1 });
    expect(b.current.left.map((l) => [l.title, l.why])).toEqual([['two', 'error'], ['three', 'notTried']]);
  });

  it('stops on an error and keeps the first chats', async () => {
    const job = make({
      read: async (e) => {
        if (e.id === 'b') throw new Error('HTTP 429');
        return conv(e.id);
      },
    });
    await job.start([entry('claude', 'a'), entry('claude', 'b'), entry('claude', 'c')]);
    expect(job.current).toMatchObject({ state: 'stopped', total: 3, done: 1, error: 'HTTP 429' });
    expect(job.current.left).toEqual([
      { title: 'b', why: 'error', detail: 'HTTP 429' },
      { title: 'c', why: 'notTried' },
    ]);
  });

  it('cancels, dropping the chat being read instead of keeping it half way', async () => {
    let job!: Job;
    job = make({ read: async (e) => (e.id === 'a' ? (job.cancel(), conv('a')) : conv(e.id)) });
    await job.start([entry('claude', 'a'), entry('claude', 'b')]);
    expect(job.current).toMatchObject({ state: 'cancelled', done: 0 });
    expect(job.current.left).toEqual([
      { title: 'a', why: 'cancelled' },
      { title: 'b', why: 'cancelled' },
    ]);
  });

  it('keeps to the limit of 50 chats', async () => {
    const job = make();
    await job.start(Array.from({ length: 60 }, (_, i) => entry('claude', `c${i}`)));
    expect(job.current.total).toBe(50);
  });

  it('reports nothing readable when no site is open', async () => {
    const job = make({ hasTab: async () => false });
    await job.start([entry('claude', 'a')]);
    expect(job.current).toMatchObject({ state: 'done', total: 0 });
    expect(job.current.skipped).toHaveLength(1);
  });
});

describe('chatFromBulk', () => {
  const msg = (over: object = {}) => ({
    type: 'bulk:save-chat' as const,
    platform: 'claude' as const,
    id: 'abc',
    title: 'Fallback',
    conversation: {
      title: 'Real title',
      url: 'https://claude.ai/chat/abc',
      assistantName: 'Claude',
      messages: [
        { role: 'user' as const, text: 'Hi' },
        { role: 'assistant' as const, text: '  ' },
        { role: 'assistant' as const, text: 'Hello' },
      ],
    },
    ...over,
  });

  it('turns a read chat into a stored one, without empty messages', () => {
    expect(chatFromBulk(msg(), 5)).toMatchObject({ platform: 'claude', externalId: 'abc', title: 'Real title', savedAt: 5 });
    expect(chatFromBulk(msg(), 5)?.messages.map((m) => m.text)).toEqual(['Hi', 'Hello']);
  });

  it('refuses malformed, partial or empty chats', () => {
    expect(chatFromBulk(null, 1)).toBeNull();
    expect(chatFromBulk(msg({ platform: 'gemini' }), 1)).toBeNull();
    expect(chatFromBulk(msg({ id: '' }), 1)).toBeNull();
    expect(chatFromBulk(msg({ conversation: { title: 't', url: 'javascript:x', messages: [{ role: 'user', text: 'a' }] } }), 1)).toBeNull();
    expect(chatFromBulk(msg({ conversation: { ...msg().conversation, partial: true } }), 1)).toBeNull();
    expect(chatFromBulk(msg({ conversation: { ...msg().conversation, messages: [] } }), 1)).toBeNull();
  });
});

describe('bulkDownloadPage', () => {
  it('points to the Bulk Download page of the site, in Spanish for Spanish browsers and English otherwise', () => {
    expect(BULK_DOWNLOAD_PAGE.en).toBe('https://entropia.javiernajera.com/bulk-download/');
    expect(bulkDownloadPage('es-MX')).toBe('https://entropia.javiernajera.com/es/bulk-download/');
    expect(bulkDownloadPage('en-US')).toBe(BULK_DOWNLOAD_PAGE.en);
    expect(bulkDownloadPage('de')).toBe(BULK_DOWNLOAD_PAGE.en);
  });
});
