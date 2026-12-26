// SPDX-License-Identifier: GPL-3.0-only
import { beforeEach, describe, expect, it } from 'vitest';
import { PENDING_TTL, savePending, takePending } from '@/lib/pending-export';

function memoryStore(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  } as Storage;
}

describe('pending export', () => {
  let store: Storage;
  beforeEach(() => {
    store = memoryStore();
  });
  const req = { platform: 'gemini', externalId: 'abc123def456', format: 'markdown' as const, title: 'T' };

  it('serves the request once, for the chat it was made for', () => {
    savePending(req, 1000, store);
    expect(takePending('gemini', 'abc123def456', 2000, store)?.title).toBe('T');
    expect(takePending('gemini', 'abc123def456', 2000, store)).toBeNull();
  });

  it('expires', () => {
    savePending(req, 1000, store);
    expect(takePending('gemini', 'abc123def456', 1000 + PENDING_TTL + 1, store)).toBeNull();
  });

  it('is dropped, not kept, when another chat is open', () => {
    savePending(req, 1000, store);
    expect(takePending('gemini', 'other0000000', 1500, store)).toBeNull();
    expect(takePending('gemini', 'abc123def456', 1600, store)).toBeNull();
  });

  it('ignores corrupt data', () => {
    store.setItem('entropia:pending-export', '{nope');
    expect(takePending('gemini', 'abc123def456', 1, store)).toBeNull();
  });
});
