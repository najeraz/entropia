// SPDX-License-Identifier: GPL-3.0-only
import fixture from './fixtures/long-chat-structure.json';
import { describe, expect, it } from 'vitest';
import { parseClaudeConversation } from '@/lib/conversation';
import { fileName, toMarkdown } from '@/lib/export';
import { renderMarkdown } from '@/lib/render';

const URL_ = 'https://claude.ai/chat/0f8fad5b-d9cb-469f-a165-70867728950e';

const text = (t: string) => ({ type: 'text', text: t });

describe('parseClaudeConversation (KAN-15)', () => {
  it('keeps a regenerated answer too, with its follow-up, marked as a branch', () => {
    // a → b1 (regenerated as b2) → c; both versions are exported.
    const json = {
      name: 'Plan',
      current_leaf_message_uuid: 'c',
      chat_messages: [
        { uuid: 'a', parent_message_uuid: null, sender: 'human', content: [text('Hi')] },
        { uuid: 'b1', parent_message_uuid: 'a', sender: 'assistant', content: [text('Old')] },
        { uuid: 'b2', parent_message_uuid: 'a', sender: 'assistant', content: [text('New')] },
        { uuid: 'c', parent_message_uuid: 'b2', sender: 'human', content: [text('Thanks')] },
      ],
    };
    const conv = parseClaudeConversation(json, URL_);
    expect(conv.title).toBe('Plan');
    expect(conv.url).toBe(URL_);
    expect(conv.messages.map((m) => [m.role, m.text])).toEqual([
      ['user', 'Hi'],
      ['assistant', 'Old'],
      ['assistant', 'New'],
      ['user', 'Thanks'],
    ]);
  });

  it('keeps list order without dates, and to the plain text field', () => {
    const json = {
      chat_messages: [
        { sender: 'human', text: 'Question', created_at: '2026-12-01T10:00:00Z' },
        { sender: 'assistant', text: 'Answer' },
      ],
    };
    const conv = parseClaudeConversation(json, URL_);
    expect(conv.title).toBe('');
    expect(conv.messages).toEqual([
      { role: 'user', text: 'Question', createdAt: '2026-12-01T10:00:00Z' },
      { role: 'assistant', text: 'Answer', createdAt: undefined },
    ]);
  });

  it('keeps code blocks untouched and skips tool calls that carry no content', () => {
    const code = 'Here:\n\n```ts\nconst x = 1;\n```';
    const conv = parseClaudeConversation(
      {
        chat_messages: [
          {
            sender: 'assistant',
            content: [
              { type: 'tool_use', name: 'web_search', input: { query: 'x' } },
              { type: 'tool_result', content: [] },
              text(code),
            ],
          },
          { sender: 'assistant', content: [{ type: 'thinking', thinking: '...' }] },
        ],
      },
      URL_,
    );
    expect(conv.messages).toHaveLength(1);
    expect(conv.messages[0]!.text).toBe(code);
  });

  it('shows each artifact once, in its final version, where it was last edited', () => {
    const conv = parseClaudeConversation(
      {
        chat_messages: [
          {
            sender: 'assistant',
            content: [
              text('Draft:'),
              {
                type: 'tool_use',
                name: 'artifacts',
                input: { id: 'a1', command: 'create', title: 'Script', language: 'python', content: 'print(1)' },
              },
            ],
          },
          { sender: 'human', content: [text('Change it')] },
          {
            sender: 'assistant',
            content: [
              {
                type: 'tool_use',
                name: 'artifacts',
                input: { id: 'a1', command: 'update', old_str: '1', new_str: '2' },
              },
              text('Done.'),
            ],
          },
        ],
      },
      URL_,
    );
    expect(conv.messages[0]!.text).toBe('Draft:');
    expect(conv.messages[2]!.text).toBe('**Artifact: Script**\n\n```python\nprint(2)\n```\n\nDone.');
  });

  it('renders created files with a fence longer than any backticks inside', () => {
    const conv = parseClaudeConversation(
      {
        chat_messages: [
          {
            sender: 'assistant',
            content: [
              {
                type: 'tool_use',
                name: 'create_file',
                input: { path: '/out/notes.md', file_text: '# T\n\n```js\nx\n```\n' },
              },
            ],
          },
        ],
      },
      URL_,
    );
    expect(conv.messages[0]!.text).toBe('**File: notes.md**\n\n````markdown\n# T\n\n```js\nx\n```\n````');
  });

  it('rejects responses without messages', () => {
    expect(() => parseClaudeConversation({ error: 'nope' }, URL_)).toThrow();
    expect(() => parseClaudeConversation(null, URL_)).toThrow();
  });
});

describe('toMarkdown', () => {
  const labels = {
    roles: { user: 'You', assistant: 'Claude' },
    untitled: 'Untitled chat',
    source: `Exported from ${URL_}`,
    branch: (n: number, total: number) => `Branch ${n} of ${total}`,
  };

  it('writes a title, a source line and one heading per turn, in order', () => {
    const md = toMarkdown(
      {
        title: 'Plan',
        url: URL_,
        assistantName: 'Claude',
        messages: [
          { role: 'user', text: 'Hi' },
          { role: 'assistant', text: '```sh\nls\n```' },
        ],
      },
      labels,
    );
    expect(md).toBe(
      `# Plan\n\n> Exported from ${URL_}\n\n## You\n\nHi\n\n## Claude\n\n\`\`\`sh\nls\n\`\`\`\n`,
    );
  });

  it('uses the untitled label when the chat has no title', () => {
    expect(toMarkdown({ title: '', url: URL_, assistantName: 'Claude', messages: [] }, labels)).toMatch(/^# Untitled chat\n/);
  });
});

describe('fileName', () => {
  it('removes characters that are not valid in file names', () => {
    expect(fileName('a/b: "c" <d>?', 'md')).toBe('a b c d.md');
    expect(fileName('  ...hidden.  ', 'md')).toBe('hidden.md');
  });

  it('falls back when nothing is left and caps the length', () => {
    expect(fileName('???', 'pdf')).toBe('chat.pdf');
    expect(fileName('x'.repeat(300), 'md')).toBe(`${'x'.repeat(100)}.md`);
  });
});

describe('renderMarkdown (PDF page)', () => {
  it('renders code blocks, tables and lists', () => {
    const html = renderMarkdown('- a\n- b\n\n| h |\n| - |\n| c |\n\n```ts\nconst x = 1 < 2;\n```');
    expect(html).toContain('<li>a</li>');
    expect(html).toContain('<table>');
    expect(html).toContain('<pre><code class="language-ts">const x = 1 &lt; 2;');
  });

  it('never outputs raw HTML from the chat', () => {
    const html = renderMarkdown('<img src=x onerror="alert(1)"> and <script>alert(1)</script>');
    expect(html).not.toMatch(/<img|<script/);
    expect(html).toContain('&lt;img');
  });

  it('keeps only http(s) and mailto links and does not load images', () => {
    const html = renderMarkdown(
      '[ok](https://example.com) [bad](javascript:alert(1)) ![pic](https://example.com/p.png)',
    );
    expect(html).toContain('<a href="https://example.com">ok</a>');
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('<img');
    expect(html).toContain('[pic](https://example.com/p.png)');
  });
});

interface Row {
  sender: string;
  parent: string;
  created: string;
  len: number;
}

/** Real long chat (structure only, no text): one message with 5 sibling branches. */
describe('chat spread over sibling branches', () => {
  const rows = fixture as Row[];
  const ROOT = '00000000-0000-4000-8000-000000000000';
  const response = (leaf: number) => ({
    name: 'Long',
    current_leaf_message_uuid: `m${leaf}`,
    chat_messages: rows.map((r, i) => ({
      uuid: `m${i}`,
      parent_message_uuid: r.parent === 'ROOT0' ? ROOT : `m${r.parent}`,
      sender: r.sender,
      created_at: r.created,
      content: [{ type: 'text', text: `msg ${i}` }],
    })),
  });

  it('exports all 246 messages whichever leaf the platform declares', () => {
    for (const leaf of [244, 245, 15]) {
      const conv = parseClaudeConversation(response(leaf), URL_);
      expect(conv.messages).toHaveLength(246);
      expect(conv.partial).toBe(false);
    }
  });

  it('keeps each branch whole, oldest first, with a branch note', () => {
    const conv = parseClaudeConversation(response(244), URL_);
    const order = conv.messages.map((m) => Number(m.text.slice(4)));
    expect(order.slice(0, 9)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(order.indexOf(16)).toBe(order.indexOf(15) + 1);
    expect(order.indexOf(125)).toBe(order.indexOf(124) + 1);
    expect(conv.messages.filter((m) => m.branch).map((m) => m.branch)).toEqual(
      [1, 2, 3, 4, 5].map((n) => ({ n, total: 5 })),
    );
    const md = toMarkdown(conv, {
      roles: { user: 'You', assistant: 'Claude' },
      untitled: 'Untitled',
      source: 'src',
      branch: (n, total) => `Branch ${n} of ${total}`,
    });
    expect(md).toContain('> Branch 3 of 5');
    expect(md.match(/^## /gm)).toHaveLength(246);
  });

  it('flags a response with a parent that is missing', () => {
    const json = response(244);
    json.chat_messages = json.chat_messages.filter((m) => m.uuid !== 'm100');
    expect(parseClaudeConversation(json, URL_).partial).toBe(true);
  });
});

describe('retried answer', () => {
  it('keeps both versions in order, marked as branches', () => {
    const R = '00000000-0000-4000-8000-000000000000';
    const m = (uuid: string, parent: string, text: string, at: string, sender = 'human') => ({
      uuid, parent_message_uuid: parent, sender, created_at: at, content: [{ type: 'text', text }],
    });
    const conv = parseClaudeConversation(
      { chat_messages: [
        m('a', R, 'question', '2026-01-01T00:00:00Z'),
        m('b', 'a', 'answer 1', '2026-01-01T00:01:00Z', 'assistant'),
        m('c', 'a', 'answer 2', '2026-01-01T00:02:00Z', 'assistant'),
      ] },
      URL_,
    );
    expect(conv.messages.map((x) => x.text)).toEqual(['question', 'answer 1', 'answer 2']);
    expect(conv.messages[2]!.branch).toEqual({ n: 2, total: 2 });
  });
});
