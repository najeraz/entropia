// SPDX-License-Identifier: GPL-3.0-only
import fixture from './fixtures/long-chat-structure.json';
import { describe, expect, it } from 'vitest';
import { parseClaudeConversation } from '@/lib/conversation';
import { formatTokens, levelFor } from '@/lib/long-chat';
import {
  type LiveState,
  type PageMessage,
  accumulate,
  advance,
  sizeOf,
  stateFromConversation,
  stateFromPage,
} from '@/lib/long-chat-live';

it('maps tokens to levels at 100K and 200K', () => {
  expect(levelFor(99_999)).toBe('green');
  expect(levelFor(100_000)).toBe('yellow');
  expect(levelFor(199_999)).toBe('yellow');
  expect(levelFor(200_000)).toBe('red');
});

it('formats token counts', () => {
  expect(formatTokens(850)).toBe('850');
  expect(formatTokens(2_536)).toBe('2.5K');
  expect(formatTokens(84_300)).toBe('84K');
  expect(formatTokens(1_240_000)).toBe('1.2M');
});

/**
 * Real long chat (structure only): 246 messages in 5 sibling branches, 59,312
 * characters in all, 8,877 on the branch ending at m244, and one message with
 * no text (it is not counted, so 245 messages have text).
 */
it('reads the whole chat but takes the level from the current branch', () => {
  type Row = { sender: string; parent: string; created: string; len: number };
  const ROOT = '00000000-0000-4000-8000-000000000000';
  const response = (leaf: string) => ({
    current_leaf_message_uuid: leaf,
    chat_messages: (fixture as Row[]).map((r, i) => ({
      uuid: `m${i}`,
      parent_message_uuid: r.parent === 'ROOT0' ? ROOT : `m${r.parent}`,
      sender: r.sender,
      created_at: r.created,
      content: [{ type: 'text', text: 'x'.repeat(r.len) }],
    })),
  });
  const url = 'https://claude.ai/chat/0f8fad5b-d9cb-469f-a165-70867728950e';
  const whole = sizeOf(stateFromConversation(parseClaudeConversation(response('m244'), url))!);
  expect(whole.messages).toBe(245);
  expect(whole.totalTokens).toBe(16_946); // 59,312 / 3.5
  expect(whole.branchTokens).toBe(2_536); // 8,877 / 3.5
  expect(whole.level).toBe('green');
  // A leaf that does not exist: the whole chat counts as the current branch.
  const noLeaf = sizeOf(stateFromConversation(parseClaudeConversation(response('gone'), url))!);
  expect(noLeaf.branchTokens).toBe(16_946);
  expect(stateFromConversation({})).toBeNull();
});

const msg = (role: 'user' | 'assistant', text: string, settled = true): PageMessage => ({ role, text, settled });
const U = (text: string, settled = true) => msg('user', text, settled);
const A = (text: string, settled = true) => msg('assistant', text, settled);

/** State after a full read whose last messages are `tail` (plain text, as the page shows it). */
function readOf(tail: PageMessage[], earlier = 0, older: PageMessage[] = []): LiveState {
  const state = stateFromPage(tail)!;
  const known = stateFromPage(older.length ? older : tail)!.seen;
  return { ...state, seen: [...state.seen, ...known], messages: tail.length + earlier, totalChars: state.totalChars + earlier * 100, branchChars: state.branchChars + earlier * 100 };
}

const chat = [
  U('How do I sort a list in Python?'),
  A('Use the sorted function, or the sort method of the list.'),
  U('And in reverse order, please'),
  A('Pass reverse equals True to either of them.'),
];

describe('growing after a full read (no extra requests)', () => {
  it('adds only what comes after the last message read', () => {
    const base = readOf(chat);
    const next = [...chat, U('Thanks, and how about a dictionary?'), A('Dictionaries are sorted by key with sorted(d).')];
    const r = advance(base, next);
    expect(r.status).toBe('ok');
    if (r.status !== 'ok') return;
    expect(r.state.messages).toBe(base.messages + 2);
    expect(r.state.branchChars).toBe(base.branchChars + 'Thanks, and how about a dictionary?'.length + 'Dictionaries are sorted by key with sorted(d).'.length);
    // Polling again with the same page adds nothing.
    const again = advance(r.state, next);
    expect(again.status === 'ok' && again.state.messages).toBe(base.messages + 2);
  });

  it('counts a reply once, at its final length, after streaming ends', () => {
    const base = readOf(chat);
    const asking = [...chat, U('Explain dictionaries')];
    const r1 = advance(base, [...asking, A('Dict', false)]);
    expect(r1.status === 'ok' && r1.state.messages).toBe(base.messages + 1); // the question only
    if (r1.status !== 'ok') return;
    const growing = advance(r1.state, [...asking, A('Dictionaries map keys to values', false)]);
    expect(growing.status === 'ok' && growing.state.messages).toBe(base.messages + 1);
    const done = advance(r1.state, [...asking, A('Dictionaries map keys to values and keep insertion order.')]);
    expect(done.status === 'ok' && done.state.messages).toBe(base.messages + 2);
    if (done.status !== 'ok') return;
    const twice = advance(done.state, [...asking, A('Dictionaries map keys to values and keep insertion order.')]);
    expect(twice.status === 'ok' && twice.state.messages).toBe(base.messages + 2);
  });

  it('never counts old messages the site loads or drops while scrolling', () => {
    const older = [U('First question of the chat'), A('First answer of the chat'), U('Second question here')];
    const base = readOf(chat, 10, older);
    // Scrolled up: only older messages are on the page, none of the tail.
    const up = advance(base, older);
    expect(up.status).toBe('hold');
    expect(up.status === 'hold' && up.state).toBe(base);
    // Partly loaded: the first tail messages are there, the end is not.
    expect(advance(base, [...older, chat[0]!, chat[1]!]).status).toBe('hold');
    // Back at the bottom with extra old messages loaded above: nothing is added twice.
    const bottom = advance(base, [...older, ...chat]);
    expect(bottom.status === 'ok' && bottom.state.messages).toBe(base.messages);
  });

  it('still matches when the page renders a reply differently from its source', () => {
    // The page drops markdown syntax and link addresses; the user messages are plain.
    const source = readOf([chat[0]!, A('Use **sorted** or [the docs](https://docs.python.org/3/howto/sorting.html)')]);
    const rendered = [chat[0]!, A('Use sorted or the docs'), U('Great, thanks a lot'), A('You are welcome!')];
    const r = advance(source, rendered);
    expect(r.status).toBe('ok');
    expect(r.status === 'ok' && r.state.messages).toBe(source.messages + 2);
  });

  it('asks for a new reading after an edit', () => {
    const base = readOf(chat);
    const edited = [chat[0]!, chat[1]!, U('And in reverse order, but only the first three'), A('Slice the result: sorted(x, reverse=True)[:3].')];
    expect(advance(base, edited).status).toBe('conflict');
    // Editing the last question only.
    expect(advance(base, [chat[0]!, chat[1]!, U('Something else entirely'), A('A different answer.')]).status).toBe('conflict');
  });

  it('only an edited user message counts as a change; a different reply does not', () => {
    const base = readOf(chat);
    // The last reply is different: could be a retry or just another rendering.
    expect(advance(base, [chat[0]!, chat[1]!, chat[2]!, A('Sure: sorted(x, reverse=True) does it in one call.')]).status).toBe('ok');
    // A reply further back is different, but the user messages are the same: keep the figure.
    expect(advance(base, [chat[0]!, A('Use sorted(x) or x.sort() in place.'), chat[2]!, chat[3]!]).status).not.toBe('conflict');
  });

  it('survives being saved and restored as plain data', () => {
    const base = readOf(chat);
    const restored = JSON.parse(JSON.stringify(base)) as LiveState;
    expect(JSON.stringify(base)).not.toContain('sorted function');
    const r = advance(restored, [...chat, U('One more question')]);
    expect(r.status === 'ok' && r.state.messages).toBe(base.messages + 1);
  });

  it('counts a chat watched from its first message', () => {
    expect(stateFromPage([])).toBeNull();
    const first = stateFromPage([U('Hello there'), A('Hi, how can I help?', false)])!;
    expect(first.messages).toBe(1); // the reply is still streaming
    const r = advance(first, [U('Hello there'), A('Hi, how can I help?')]);
    expect(r.status === 'ok' && r.state.messages).toBe(2);
  });
});

describe('before a full read', () => {
  it('only grows: dropped messages do not lower it and each message counts once', () => {
    const seen = new Map();
    const a = accumulate(seen, chat)!;
    const afterScroll = accumulate(seen, [chat[3]!])!; // the site dropped the rest
    expect(afterScroll.tokens).toBe(a.tokens);
    const grown = accumulate(seen, [chat[3]!, U('A brand new question about sets')])!;
    expect(grown.tokens).toBeGreaterThan(a.tokens);
    expect(accumulate(seen, [chat[3]!, U('A brand new question about sets')])!.tokens).toBe(grown.tokens);
    expect(accumulate(new Map(), [])).toBeNull();
  });
});

describe('baseline from the page after a full read', () => {
  // What the API read and what the page shows differ in many ways.
  const apiState = () => {
    const conv = {
      size: { total: { messages: 9, chars: 900 }, branch: { messages: 9, chars: 900 } },
      branchTail: [
        { role: 'user' as const, text: 'Look at this screenshot please' },
        { role: 'assistant' as const, text: 'The chart shows sales going up every month.' },
        { role: 'user' as const, text: 'Second question right after it' },
        { role: 'assistant' as const, text: 'Both answers: yes, and in March.' },
      ],
      messages: [{ text: 'Look at this screenshot please' }, { text: 'Hello from a branch not on screen' }],
    };
    return stateFromConversation(conv)!;
  };
  const odd = [
    U('screenshot-2026-12-24.png Look at this screenshot please'), // attachment chip
    A('Ran 2 commands'), // tool summary
    A('The chart shows sales going up every month.'), // reply after a reply
    U('First question about the chart'),
    U('Second question right after it'), // human after human
    A('Both answers: yes, and in March.'),
  ];

  it('waits for a calm page, then takes everything visible as already counted', () => {
    const base = apiState();
    expect(base.pending).toBe(true);
    const streaming = advance(base, [...odd.slice(0, 5), A('Both answ', false)]);
    expect(streaming.status).toBe('hold');
    const r = advance(base, odd);
    expect(r.status).toBe('ok');
    if (r.status !== 'ok') return;
    expect(r.state.messages).toBe(base.messages); // nothing added by the baseline
    expect(r.state.branchChars).toBe(base.branchChars);
    // Later polls: no change alarm, and new messages are added.
    expect(advance(r.state, odd).status).toBe('ok');
    const more = advance(r.state, [...odd, U('One more question')]);
    expect(more.status === 'ok' && more.state.messages).toBe(base.messages + 1);
  });

  it('keeps the figure when the page does not line up with what was read', () => {
    const baseline = advance(apiState(), odd);
    if (baseline.status !== 'ok') throw new Error('baseline');
    const other = [U('A completely different message'), A('And a different reply'), U('Another one')];
    const r = advance(baseline.state, other);
    expect(r.status).toBe('hold');
  });

  it('flags another branch on screen only with positive evidence', () => {
    // The page shows a message the chat has, but not on Claude's current branch.
    const elsewhere = advance(apiState(), [U('Hello from a branch not on screen'), A('A reply')]);
    expect(elsewhere.status === 'ok' && elsewhere.state.otherBranch).toBe(true);
    // A message nobody has read (other rendering): unknown, not flagged.
    const unknown = advance(apiState(), [U('Text the API never had'), A('A reply')]);
    expect(unknown.status === 'ok' && unknown.state.otherBranch).toBe(false);
    // The current branch on screen: not flagged.
    const same = advance(apiState(), odd);
    expect(same.status === 'ok' && same.state.otherBranch).toBe(false);
  });
});
