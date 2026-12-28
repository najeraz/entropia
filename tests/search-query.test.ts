// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { HIGHLIGHT_END as E, HIGHLIGHT_START as S } from '../src/lib/search/model';
import { splitHighlight, toMatchQuery } from '../src/lib/search/query';

describe('toMatchQuery', () => {
  it('requires every word and treats the last one as a prefix', () => {
    expect(toMatchQuery('stripe webhook')).toBe('"stripe" "webhook"*');
  });
  it('drops punctuation and FTS5 operators', () => {
    expect(toMatchQuery('"a" OR b* -c (d)')).toBe('"a" "OR" "b" "c" "d"*');
    expect(toMatchQuery('x" ; DROP')).toBe('"x" "DROP"*');
  });
  it('keeps accents and non-Latin letters', () => {
    expect(toMatchQuery('reunión 日本語')).toBe('"reunión" "日本語"*');
  });
  it('returns null when nothing is searchable', () => {
    expect(toMatchQuery('   ')).toBeNull();
    expect(toMatchQuery('*** ---')).toBeNull();
  });
  it('limits the number of words', () => {
    expect(toMatchQuery('a b c d e f g h i j')!.split(' ')).toHaveLength(8);
  });
});

describe('splitHighlight', () => {
  it('splits plain and matching text', () => {
    expect(splitHighlight(`…el ${S}webhook${E} debe…`)).toEqual([
      { text: '…el ', match: false },
      { text: 'webhook', match: true },
      { text: ' debe…', match: false },
    ]);
  });
  it('handles text without matches and unclosed marks', () => {
    expect(splitHighlight('plain')).toEqual([{ text: 'plain', match: false }]);
    expect(splitHighlight(`a${S}b`)).toEqual([
      { text: 'a', match: false },
      { text: 'b', match: true },
    ]);
    expect(splitHighlight('')).toEqual([]);
  });
});
