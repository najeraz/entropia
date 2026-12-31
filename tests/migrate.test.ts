// SPDX-License-Identifier: GPL-3.0-only
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Conversation, Message } from '@/lib/conversation';
import { parseClaudeConversation } from '@/lib/conversation';
import { buildTransfer, currentBranch, transferOptions } from '@/lib/migrate/migrate';
import { DESTINATIONS, destinationById } from '@/lib/migrate/destinations';
import { readArrival } from '@/lib/migrate/handoff';
import { SUMMARY_REQUEST_OPENINGS, buildSummaryText, findSummary, isSummaryRequest } from '@/lib/migrate/summary';

const labels = {
  intro: (a: string, t: string) => `Continuing "${t}" from ${a}.`,
  omitted: (n: number) => `(${n} left out)`,
  roles: { user: 'You', assistant: 'Claude' },
};

const msg = (role: Message['role'], text: string, extra: Partial<Message> = {}): Message => ({
  role,
  text,
  ...extra,
});

const conv = (messages: Message[]): Conversation => ({
  title: 'Trip',
  url: 'https://claude.ai/chat/x',
  assistantName: 'Claude',
  messages,
});

describe('chat migration text', () => {
  it('carries the current branch only, with an intro and one heading per turn', () => {
    const c = conv([
      msg('user', 'first'),
      msg('assistant', 'answer'),
      msg('user', 'old edit', { current: false }),
      msg('assistant', 'old answer', { current: false }),
      msg('user', 'second'),
    ]);
    expect(currentBranch(c)).toHaveLength(3);
    const t = buildTransfer(c, 'full', labels);
    expect(t.text).toBe(
      'Continuing "Trip" from Claude.\n\n## You\n\nfirst\n\n## Claude\n\nanswer\n\n## You\n\nsecond',
    );
    expect(t.included).toBe(3);
    expect(t.omitted).toBe(0);
  });

  it('"recent" keeps the last messages that fit, starts on a user turn and says what is left out', () => {
    const big = 'x'.repeat(3500); // 1,000 tokens each
    const c = conv([
      msg('user', big),
      msg('assistant', big),
      msg('user', big),
      msg('assistant', big),
      msg('user', big),
    ]);
    // Budget of 4,500 tokens: the last four messages fit, the fifth does not.
    const t = buildTransfer(c, 'recent', labels, 4500);
    // The fourth from the end is Claude's: dropped, so it starts on the person's turn.
    expect(t.included).toBe(3);
    expect(t.omitted).toBe(2);
    expect(t.text).toContain('(2 left out)');
    expect(t.text.indexOf('## ')).toBe(t.text.indexOf('## You'));
  });

  it('always keeps the last message, however long', () => {
    const c = conv([msg('user', 'short'), msg('assistant', 'y'.repeat(100_000))]);
    const t = buildTransfer(c, 'recent', labels, 100);
    expect(t.included).toBe(1);
  });

  it('says whether the full text fits the destination', () => {
    const c = conv([msg('user', 'x'.repeat(700_000))]); // ~200K tokens
    const claude = destinationById('claude')!;
    expect(transferOptions(c, labels, claude).fits).toBe(false);
    expect(transferOptions(conv([msg('user', 'hi')]), labels, claude).fits).toBe(true);
  });
});

describe('Claude parser marks the branch the person is on', () => {
  const ROOT = '00000000-0000-4000-8000-000000000000';
  const m = (uuid: string, parent: string, sender: string, text: string, n: number) => ({
    uuid,
    parent_message_uuid: parent,
    sender,
    created_at: `2026-12-24T10:0${n}:00Z`,
    content: [{ type: 'text', text }],
  });
  it('flags the messages of the abandoned branch', () => {
    const json = {
      name: 'Edits',
      current_leaf_message_uuid: 'b3',
      chat_messages: [
        m('a0', ROOT, 'human', 'first', 0),
        m('a1', 'a0', 'assistant', 'answer', 1),
        m('a2', 'a1', 'human', 'old', 2),
        m('a3', 'a2', 'assistant', 'old answer', 3),
        m('b2', 'a1', 'human', 'new', 4),
        m('b3', 'b2', 'assistant', 'new answer', 5),
      ],
    };
    const c = parseClaudeConversation(json, 'https://claude.ai/chat/x');
    expect(c.messages).toHaveLength(6);
    expect(currentBranch(c).map((x) => x.text)).toEqual(['first', 'answer', 'new', 'new answer']);
  });
});

describe('hand-off', () => {
  it('reads the one-time code from the URL', () => {
    expect(readArrival('https://claude.ai/new#entropia-abc12345')).toBe('abc12345');
    expect(readArrival('https://claude.ai/new')).toBeNull();
    expect(readArrival('https://claude.ai/new#other')).toBeNull();
  });
  it('lists every destination once, all ready', () => {
    expect(DESTINATIONS.map((d) => d.id)).toEqual(['claude', 'chatgpt', 'gemini', 'copilot', 'grok']);
    expect(DESTINATIONS.every((d) => d.ready)).toBe(true);
  });
});

describe('summary option', () => {
  const ask = { role: 'user' as const, text: 'I want to continue this conversation in a new chat. Write a summary.' };
  it('takes the answer that follows our request', () => {
    const c = conv([msg('user', 'hi'), msg('assistant', 'hello'), ask, msg('assistant', ' The summary. ')]);
    expect(findSummary(c)).toBe('The summary.');
  });
  it('finds nothing before the AI answers, or when the last turn is not an answer to the request', () => {
    expect(findSummary(conv([msg('user', 'hi'), msg('assistant', 'hello'), ask]))).toBeNull();
    expect(findSummary(conv([ask, msg('assistant', 'S'), msg('user', 'thanks'), msg('assistant', 'ok')]))).toBeNull();
    expect(findSummary(conv([ask, msg('assistant', '  ')]))).toBeNull();
  });
  it('ignores answers on abandoned branches', () => {
    const c = conv([ask, msg('assistant', 'S'), msg('user', 'x', { current: false }), msg('assistant', 'y', { current: false })]);
    expect(findSummary(c)).toBe('S');
  });
  it('recognises the request in every language, with edits around it', () => {
    for (const l of ['en', 'es', 'pt_BR', 'de', 'ja']) {
      const json = JSON.parse(readFileSync(`public/_locales/${l}/messages.json`, 'utf8'));
      const text = json.migrateSummaryRequest.message as string;
      expect(isSummaryRequest(text)).toBe(true);
      expect(isSummaryRequest(`  Please:\n${text}  thanks`)).toBe(true);
    }
    expect(SUMMARY_REQUEST_OPENINGS).toHaveLength(5);
    expect(isSummaryRequest('hello there')).toBe(false);
  });
  it('puts the intro before the summary', () => {
    expect(buildSummaryText('Intro.', 'S')).toBe('Intro.\n\nS');
  });
});
