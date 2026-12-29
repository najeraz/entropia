// SPDX-License-Identifier: GPL-3.0-only
/**
 * Runs the download one chat at a time, at a slow and even pace. It stops at
 * the first error (a rate limit included), when the person cancels, or at the
 * end; whatever was read until then is kept.
 */

/** Wait between two chats. Fixed on purpose: a slow, steady pace. */
export const DELAY_MS = 3000;

export interface BatchOptions<E, R> {
  entries: E[];
  fetchOne: (entry: E) => Promise<R>;
  isCancelled: () => boolean;
  onProgress?: (done: number, total: number) => void;
  delayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export type BatchEnd = { reason: 'done' } | { reason: 'cancelled' } | { reason: 'error'; error: string };

export interface BatchResult<E, R> {
  /** Entries read, in order. */
  got: { entry: E; value: R }[];
  end: BatchEnd;
}

export async function runBatch<E, R>(o: BatchOptions<E, R>): Promise<BatchResult<E, R>> {
  // The wait is cut short as soon as the person cancels.
  const sleep =
    o.sleep ??
    (async (ms: number) => {
      for (let waited = 0; waited < ms && !o.isCancelled(); waited += 100) await new Promise<void>((r) => setTimeout(r, 100));
    });
  const got: { entry: E; value: R }[] = [];
  o.onProgress?.(0, o.entries.length);
  for (let i = 0; i < o.entries.length; i++) {
    if (o.isCancelled()) return { got, end: { reason: 'cancelled' } };
    if (i > 0) await sleep(o.delayMs ?? DELAY_MS);
    if (o.isCancelled()) return { got, end: { reason: 'cancelled' } };
    const entry = o.entries[i] as E;
    try {
      got.push({ entry, value: await o.fetchOne(entry) });
    } catch (e) {
      if (o.isCancelled()) return { got, end: { reason: 'cancelled' } };
      return { got, end: { reason: 'error', error: e instanceof Error ? e.message : String(e) } };
    }
    o.onProgress?.(got.length, o.entries.length);
  }
  return { got, end: { reason: 'done' } };
}
