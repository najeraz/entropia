// SPDX-License-Identifier: GPL-3.0-only
/**
 * Messages for the chat-copy database: panel or background -> background ->
 * offscreen document -> worker. The worker owns the only connection.
 */
import type { CopyDate, SearchFilter, SearchHit, StoreStats, StoredChat } from './model';

export const STORE_MESSAGE = 'entropia:store';

export type StoreRequest =
  | { op: 'save'; chat: StoredChat; /** Skip when the copy is newer than this many ms. */ unlessNewerThanMs?: number }
  | { op: 'remove'; platform: string; externalId: string }
  | { op: 'savedAt'; platform: string; externalId: string }
  /** When every copy was taken, without its text. */
  | { op: 'dates' }
  | { op: 'get'; platform: string; externalId: string }
  | { op: 'search'; filter: SearchFilter }
  | { op: 'stats' }
  | { op: 'list'; after: number; count: number }
  | { op: 'import'; chats: StoredChat[] }
  | { op: 'clear' };

export interface StoreResults {
  save: { saved: boolean };
  remove: { removed: boolean };
  savedAt: { savedAt: number | null };
  dates: { copies: CopyDate[] };
  get: { chat: StoredChat | null };
  search: { hits: SearchHit[] };
  stats: StoreStats;
  list: { chats: StoredChat[]; cursor: number | null };
  import: { added: number; updated: number; skipped: number };
  clear: Record<string, never>;
}

export type StoreResult<R extends StoreRequest> = StoreResults[R['op']];

export type StoreReply<T = unknown> = { ok: true; data: T } | { ok: false; error: string };

/** Envelope of a request on its way to the offscreen document. */
export interface StoreEnvelope {
  type: typeof STORE_MESSAGE;
  target?: 'offscreen';
  req: StoreRequest;
}
