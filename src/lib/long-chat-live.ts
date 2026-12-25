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
 * - only positive evidence (the user message right after a message read is a
 *   different one) means an edit: the caller then starts over. Anything else
 *   that does not line up keeps the figure.
 *
 * After a full read, the tail is taken from the page itself at that moment
 * (everything visible then is already counted, whatever its text), not from
 * the API text, because the page and the API describe messages differently
 * (attachments, tool summaries, other branch on screen).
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
  /** After a full read: waiting for a calm page to take the baseline from. */
  pending?: boolean;
  /** The last messages of Claude's current branch, as the API gave them (hashes only). */
  apiTail?: Piece[];
  /** The page shows another branch than the one Claude counts as current. */
  otherBranch?: boolean;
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
      if (a.role === 'user') strong += 1;
      else replyMatched = true;
    } else if (!(lenient && a.role === 'assistant')) return 0;
  }
  return strong === 0 ? 0 : replyMatched ? 2 : 1;
}

export type Advance =
  | { status: 'ok'; state: LiveState; info: string }
  | { status: 'hold'; state: LiveState; info: string }
  | { status: 'conflict'; info: string };

/** Adds what the page shows after the last message already counted. */
export function advance(state: LiveState, page: PageMessage[]): Advance {
  const n = page.length;
  const pieces = page.map((m) => pieceOf(m.role, m.text));
  if (state.pending) {
    // Take the baseline from a calm page: everything visible now counts as read.
    const unsettled = page.filter((m) => !m.settled).length;
    if (n === 0 || unsettled > 0) return { status: 'hold', state, info: `baseline waiting page=${n} unsettled=${unsettled}` };
    const bottomUser = [...pieces].reverse().find((p) => p.role === 'user');
    const inApi = (p: Piece) => (state.apiTail ?? []).some((q) => q.role === 'user' && sameText(p, q));
    const knownElsewhere = !!bottomUser && (state.seen.includes(bottomUser.start) || state.seen.includes(bottomUser.end));
    const otherBranch = !!bottomUser && !inApi(bottomUser) && knownElsewhere;
    const next = { ...state, pending: false, tail: pieces.slice(-TAIL), otherBranch };
    return { status: 'ok', state: next, info: `baseline taken page=${n} otherBranch=${otherBranch}` };
  }
  if (state.tail.length === 0 || n === 0) return { status: 'hold', state, info: `hold empty page=${n} tail=${state.tail.length}` };
  const last = state.tail.length - 1;
  // Replies rendered as HTML often differ from their markdown source (links,
  // tables), so when they do not match by text, only the user messages (plain
  // text) have to line up.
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
    if (hit) {
      const next = addAfter(state, page, pieces, hit.j);
      return { status: 'ok', state: next, info: `ok j=${hit.j} page=${n} added=${next.messages - state.messages}` };
    }
  }
  // 2. Only an older one is: look at the message right after it. A different
  //    user message there is an edit. Anything else (the bottom not loaded,
  //    other rendering) is not evidence: the figure stays.
  for (const lenient of modes) {
    for (let t = last - 1; t >= 0; t--) {
      const hit = find(t, lenient);
      if (!hit) continue;
      const next = pieces[hit.j + 1];
      const expected = state.tail[t + 1]!;
      if (!next) return { status: 'hold', state, info: `hold cut t=${t} j=${hit.j} page=${n}` };
      if (next.role === 'user' && expected.role === 'user' && page[hit.j + 1]!.settled && !sameText(next, expected)) {
        return { status: 'conflict', info: `edit t=${t}/${last} j=${hit.j}/${n - 1} chars ${expected.chars}->${next.chars}` };
      }
      return { status: 'hold', state, info: `hold older t=${t}/${last} j=${hit.j}/${n - 1} next=${next.role}/${expected.role}` };
    }
  }
  return { status: 'hold', state, info: `hold absent page=${n} tail=${state.tail.length}` };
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
    tail: [],
    pending: true,
    apiTail: tail,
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
