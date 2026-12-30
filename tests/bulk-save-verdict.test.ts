// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { bulkVerdict } from '../src/lib/bulk-save';
import { CHAT_PROBLEM_STREAK, Job, isChatProblem } from '../companions/bulk-download/src/lib/job';

const conv = (messages: { role: 'user' | 'assistant'; text: string }[], partial = false) => ({
  title: 't', url: 'https://claude.ai/chat/x', messages, partial,
}) as never;
const msg = (conversation: never) => ({ platform: 'claude' as const, id: 'abc', title: 'T', conversation });

describe('what Entropía does with a chat from the companion', () => {
  it('keeps a whole chat', () => {
    expect('chat' in bulkVerdict(msg(conv([{ role: 'user', text: 'hi' }])), 1)).toBe(true);
  });
  it('says why it did not keep one', () => {
    expect(bulkVerdict(msg(conv([])), 1)).toEqual({ reject: 'empty' });
    expect(bulkVerdict(msg(conv([{ role: 'user', text: 'hi' }], true)), 1)).toEqual({ reject: 'incomplete' });
    expect(bulkVerdict({ platform: 'x' } as never, 1)).toEqual({ reject: 'invalid' });
  });
});

describe('a chat with a problem of its own', () => {
  const entry = (id: string) => ({ platform: 'claude' as const, id, title: id });
  const make = (bad: string[]) => {
    const saved: string[] = [];
    const job = new Job({
      hasTab: async () => true,
      read: async (e) => ({ title: e.id, url: 'u', messages: [] }) as never,
      save: async (e) => {
        if (bad.includes(e.id)) throw new Error('empty');
        saved.push(e.id);
      },
      sleep: async () => {},
    });
    job.setAccepted(true);
    return { job, saved };
  };
  it('is told apart from a problem with the site', () => {
    expect(isChatProblem('empty')).toBe(true);
    expect(isChatProblem('HTTP 404')).toBe(true);
    expect(isChatProblem('HTTP 429')).toBe(false);
    expect(isChatProblem('no answer after 30 s')).toBe(false);
  });
  it('is left out with its reason and the run goes on', async () => {
    const { job, saved } = make(['b']);
    await job.start([entry('a'), entry('b'), entry('c')]);
    expect(saved).toEqual(['a', 'c']);
    expect(job.current).toMatchObject({ state: 'done', total: 3, done: 3, saved: 2 });
    expect(job.current.left).toEqual([{ title: 'b', why: 'error', detail: 'empty' }]);
  });
  it('stops the run after several in a row', async () => {
    const ids = ['a', 'b', 'c', 'd', 'e'];
    const { job, saved } = make(ids.slice(0, CHAT_PROBLEM_STREAK));
    await job.start(ids.map(entry));
    expect(saved).toEqual([]);
    expect(job.current).toMatchObject({ state: 'stopped', saved: 0 });
  });
});
