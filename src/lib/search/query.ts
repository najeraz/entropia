// SPDX-License-Identifier: GPL-3.0-only
/** Turns what the person typed into a safe FTS5 query, and splits highlighted excerpts. */
import { HIGHLIGHT_END, HIGHLIGHT_START } from './model';

const MAX_WORDS = 8;

/**
 * Every word must appear (AND); the last one also matches as a prefix, so
 * results appear while typing. Anything that is not a letter or digit is
 * dropped, which also keeps FTS5 operators out of the query. Returns null
 * when nothing searchable is left.
 */
export function toMatchQuery(text: string): string | null {
  const words = text.match(/[\p{L}\p{N}]+/gu)?.slice(0, MAX_WORDS);
  if (!words?.length) return null;
  return words.map((w, i) => `"${w}"${i === words.length - 1 ? '*' : ''}`).join(' ');
}

export interface Piece {
  text: string;
  match: boolean;
}

/** Splits an excerpt from the database into plain and highlighted pieces. */
export function splitHighlight(snippet: string): Piece[] {
  const out: Piece[] = [];
  let rest = snippet;
  while (rest) {
    const s = rest.indexOf(HIGHLIGHT_START);
    if (s === -1) {
      out.push({ text: rest, match: false });
      break;
    }
    if (s > 0) out.push({ text: rest.slice(0, s), match: false });
    const e = rest.indexOf(HIGHLIGHT_END, s + 1);
    if (e === -1) {
      out.push({ text: rest.slice(s + 1), match: true });
      break;
    }
    out.push({ text: rest.slice(s + 1, e), match: true });
    rest = rest.slice(e + 1);
  }
  return out;
}
