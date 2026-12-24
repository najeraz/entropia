// SPDX-License-Identifier: GPL-3.0-only
/**
 * Keeps the long-chat figure growing after the whole chat was read once, using
 * only the messages the page already shows (no extra requests).
 *
 * The page has no message ids, so messages are recognised by their text: each
 * one is reduced to the hash of its first and last characters (letters and
 * digits only, so rendered markdown still matches the markdown source). Only
 * hashes and lengths are kept, never text. The last few messages read are the
 * "tail". On every poll the page's messages are aligned with the tail and only
 * what comes after the last recognised message is added:
 *
 * - messages the site loads or drops while scrolling are never counted twice;
 * - a reply is added once it stopped growing (final length);
 * - if no tail message is on the page (scrolled up) nothing changes;
 * - if the page continues differently after a tail message (an edit or a
 *   retry), the figure is no longer reliable: the caller starts over.
 */
import type { Role } from './conversation';
import { CHARS_PER_TOKEN, type ChatLevel, type ChatSize, levelFor } from './long-chat';

const TAIL = 8;

export interface Piece {
  role: Role;
  start: string;
  end: string;
  chars: number;
}

export interface LiveState {
  branchChars: number;
  totalChars: number;
  messages: number;
  tail: Piece[];
  /** Hashes of every message read, to tell "scrolled up" from "something else is at the bottom". */
  seen: string[];
}

export interface PageMessage {
  role: Role;
  text: string;
  /** Not streaming and unchanged since the previous poll. */
  settled: boolean;
}

function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

const norm = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

export function pieceOf(role: Role, text: string): Piece {
  const n = norm(text);
  return { role, start: fnv(n.slice(0, 40)), end: fnv(n.slice(-40)), chars: text.length };
}

const sameText = (p: Piece, q: Piece) => p.start === q.start || p.end === q.end;

/**
 * Does the window ending at tail[t] / page[j] line up? `lenient`: replies only
 * need the same role. Returns 0 (no), 1 (yes) or 2 (yes, and a reply matched
 * by its text, so reply text can be trusted).
 */
function aligned(page: Piece[], j: number, tail: Piece[], t: number, lenient: boolean): 0 | 1 | 2 {
  let strong = 0;
  let replyMatched = false;
  for (let d = 0; t - d >= 0 && j - d >= 0; d++) {
    const a = tail[t - d]!;
    const b = page[j - d]!;
    if (a.role !== b.role) return 0;
    if (sameText(a, b)) {
      strong += 1;
      if (a.role === 'assistant') replyMatched = true;
    } else if (!(lenient && a.role === 'assistant')) return 0;
  }
  return strong === 0 ? 0 : replyMatched ? 2 : 1;
}

export type Advance =
  | { status: 'ok'; state: LiveState }
  | { status: 'hold'; state: LiveState }
  | { status: 'conflict' };

/** Adds what the page shows after the last message already counted. */
export function advance(state: LiveState, page: PageMessage[]): Advance {
  if (state.tail.length === 0 || page.length === 0) return { status: 'hold', state };
  const pieces = page.map((m) => pieceOf(m.role, m.text));
  const last = state.tail.length - 1;
  // Replies rendered as HTML often differ from their markdown source (links,
  // tables), so when they do not match by text, only the user messages (plain
  // text) have to line up. A retry of the very last reply cannot be told
  // apart from that, so it is not noticed; edits and retries further back
  // change the user messages after them and are.
  const modes = [false, true];
  const find = (t: number, lenient: boolean) => {
    for (let j = pieces.length - 1; j >= 0; j--) {
      const fit = aligned(pieces, j, state.tail, t, lenient);
      if (fit) return { j, fit };
    }
    return null;
  };
  // 1. The last message read is on the page: add what follows it.
  for (const lenient of modes) {
    const hit = find(last, lenient);
    if (hit) return { status: 'ok', state: addAfter(state, page, pieces, hit.j) };
  }
  // 2. Only an older one is: what follows it must be the next message read,
  //    otherwise the branch changed. If the page ends there, the bottom is
  //    just not loaded (scrolled up).
  for (const lenient of modes) {
    for (let t = last - 1; t >= 0; t--) {
      const hit = find(t, lenient);
      if (!hit) continue;
      if (!pieces[hit.j + 1]) return { status: 'hold', state };
      // Compare what follows, as far as the page goes. A different user
      // message means the branch changed; replies are only judged when
      // replies in this window matched by text.
      for (let k = 1; hit.j + k < pieces.length && t + k < state.tail.length; k++) {
        const next = pieces[hit.j + k]!;
        const expected = state.tail[t + k]!;
        const differs = !sameText(next, expected) && (expected.role === 'user' || hit.fit === 2);
        if (next.role !== expected.role || differs) return { status: 'conflict' };
      }
      return { status: 'hold', state };
    }
  }
  // No tail message on the page. If what is at the bottom was never read, the
  // chat changed (edit, retry); if it was, the page is just scrolled up.
  // Only a user message at the bottom says so: rendered replies may not match.
  const bottom = pieces[pieces.length - 1]!;
  const known = state.seen.includes(bottom.start) || state.seen.includes(bottom.end);
  const changed = bottom.role === 'user' && page[page.length - 1]!.settled && !known;
  return changed ? { status: 'conflict' } : { status: 'hold', state };
}

function addAfter(state: LiveState, page: PageMessage[], pieces: Piece[], j: number): LiveState {
  let { branchChars, totalChars, messages } = state;
  const tail = [...state.tail];
  const seen = [...state.seen];
  let added = false;
  for (let i = j + 1; i < page.length; i++) {
    // A reply still growing is added later, at its final length.
    if (!page[i]!.settled) break;
    const p = pieces[i]!;
    branchChars += p.chars;
    totalChars += p.chars;
    messages += 1;
    tail.push(p);
    seen.push(p.start, p.end);
    added = true;
  }
  if (!added) return state;
  return { ...state, branchChars, totalChars, messages, tail: tail.slice(-TAIL), seen };
}

/** State right after a full read: the last messages of the current branch. */
export function stateFrom(
  size: { total: { messages: number; chars: number }; branch: { messages: number; chars: number } },
  branchTail: { role: Role; text: string }[],
  allTexts: string[],
): LiveState {
  const tail = branchTail.slice(-TAIL).map((m) => pieceOf(m.role, m.text));
  const seen = allTexts.flatMap((t) => {
    const p = pieceOf('user', t);
    return [p.start, p.end];
  });
  return {
    branchChars: size.branch.chars,
    totalChars: size.total.chars,
    messages: size.total.messages,
    tail,
    seen: [...new Set(seen)],
  };
}

/** State for a chat watched from its very first message (what the page holds is everything). */
export function stateFromPage(page: PageMessage[]): LiveState | null {
  const settled = page.filter((m) => m.settled);
  if (settled.length === 0) return null;
  const pieces = settled.map((m) => pieceOf(m.role, m.text));
  const chars = pieces.reduce((n, p) => n + p.chars, 0);
  return {
    branchChars: chars,
    totalChars: chars,
    messages: pieces.length,
    tail: pieces.slice(-TAIL),
    seen: [...new Set(pieces.flatMap((p) => [p.start, p.end]))],
  };
}

export interface LiveSize {
  branchTokens: number;
  totalTokens: number;
  messages: number;
  level: Exclude<ChatLevel, 'gray'>;
}

export function sizeOf(state: LiveState): LiveSize {
  const branchTokens = Math.round(state.branchChars / CHARS_PER_TOKEN);
  return {
    branchTokens,
    totalTokens: Math.round(state.totalChars / CHARS_PER_TOKEN),
    messages: state.messages,
    level: levelFor(branchTokens),
  };
}

/** State from a downloaded conversation (see Conversation.size and branchTail), or null if it has no messages. */
export function stateFromConversation(conv: {
  size?: { total: { messages: number; chars: number }; branch: { messages: number; chars: number } };
  branchTail?: { role: Role; text: string }[];
  messages?: { text: string }[];
}): LiveState | null {
  if (!conv.size || conv.size.total.messages === 0) return null;
  return stateFrom(conv.size, conv.branchTail ?? [], (conv.messages ?? []).map((m) => m.text));
}

/**
 * Before any full read: what was ever seen on the page, each message once (by
 * its role and start), at the longest length seen. It only grows, so the site
 * dropping off-screen messages does not lower it. A lower bound.
 */
export type Seen = Map<string, number>;

export function accumulate(seen: Seen, page: { role: Role; text: string }[]): ChatSize | null {
  for (const m of page) {
    const p = pieceOf(m.role, m.text);
    const key = `${m.role}:${p.start}`;
    seen.set(key, Math.max(seen.get(key) ?? 0, m.text.length));
  }
  if (seen.size === 0) return null;
  let chars = 0;
  for (const n of seen.values()) chars += n;
  const tokens = Math.round(chars / CHARS_PER_TOKEN);
  return { messages: seen.size, tokens, level: levelFor(tokens) };
}

/** Messages the page shows now, in order. `prevLengths`: text lengths at the previous poll. */
export function readPage(doc: Document, selector: string, prevLengths: number[]): PageMessage[] {
  const all = Array.from(doc.querySelectorAll(selector));
  // A message inside another matched element is the same message.
  const els = all.filter((el) => !all.some((o) => o !== el && o.contains(el)));
  return els.map((el, i) => {
    const text = el.textContent ?? '';
    const streaming =
      !!el.closest('[data-is-streaming="true"]') || !!el.querySelector('[data-is-streaming="true"]');
    return {
      role: el.matches('[data-testid="user-message"]') ? 'user' : 'assistant',
      text,
      settled: !streaming && prevLengths[i] === text.length,
    };
  });
}
