// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { parseChatgptConversation } from '@/lib/chatgpt-conversation';
import { chatgpt } from '@/lib/platforms/chatgpt';
import { createChatTracker } from '@/lib/chat-tracker';

const ID = '6760a1b2-3c4d-8000-9e8f-0123456789ab';
const URL_ = `https://chatgpt.com/c/${ID}`;

describe('ChatGPT adapter (KAN-19)', () => {
  it('reads the chat id from normal, GPT and project chat URLs', () => {
    const id = (u: string) => chatgpt.chatIdFromUrl(new URL(u));
    expect(id(URL_)).toBe(ID);
    expect(id(`${URL_}?model=gpt-5`)).toBe(ID);
    expect(id(`https://chatgpt.com/g/g-abc123-writer/c/${ID}`)).toBe(ID);
    expect(id(`https://chatgpt.com/g/g-p-6760aa-my-project/c/${ID}`)).toBe(ID);
    expect(id('https://chatgpt.com/')).toBeNull();
    expect(id('https://chatgpt.com/?temporary-chat=true')).toBeNull();
    expect(id('https://chatgpt.com/g/g-p-6760aa-my-project/project')).toBeNull();
    expect(id(`https://claude.ai/c/${ID}`)).toBeNull();
  });

  it('builds the chat URL and reads the title', () => {
    expect(chatgpt.chatUrl(ID)).toBe(URL_);
    expect(chatgpt.currentTitle({ title: 'Trip to Oaxaca' } as Document)).toBe('Trip to Oaxaca');
    expect(chatgpt.currentTitle({ title: 'Trip - ChatGPT' } as Document)).toBe('Trip');
    expect(chatgpt.currentTitle({ title: 'ChatGPT' } as Document)).toBeNull();
    expect(chatgpt.currentTitle({ title: '' } as Document)).toBeNull();
  });

  it('tracks the open chat across SPA navigations', () => {
    let href = 'https://chatgpt.com/';
    const tracker = createChatTracker(chatgpt, () => href);
    expect(tracker.current()).toBeNull();
    href = URL_;
    tracker.check();
    expect(tracker.current()).toBe(ID);
  });
});

type Node = { id: string; parent: string | null; message: unknown };

/** Árbol de ChatGPT a partir de una lista lineal de mensajes (cada uno hijo del anterior). */
function conversation(messages: unknown[], title = 'Plan') {
  const mapping: Record<string, Node> = { root: { id: 'root', parent: null, message: null } };
  let parent = 'root';
  messages.forEach((message, i) => {
    const id = `n${i}`;
    mapping[id] = { id, parent, message };
    parent = id;
  });
  return { title, current_node: parent, mapping };
}

const msg = (role: string, text: string, extra: Record<string, unknown> = {}) => ({
  author: { role },
  content: { content_type: 'text', parts: [text] },
  create_time: 1765500000,
  recipient: 'all',
  ...extra,
});

describe('parseChatgptConversation (KAN-19)', () => {
  it('follows the visible branch from current_node', () => {
    // root → a → b1 (regenerated as b2); the current node is b2.
    const json = {
      title: 'Plan',
      current_node: 'b2',
      mapping: {
        root: { id: 'root', parent: null, message: null },
        a: { id: 'a', parent: 'root', message: msg('user', 'Hi') },
        b1: { id: 'b1', parent: 'a', message: msg('assistant', 'Old') },
        b2: { id: 'b2', parent: 'a', message: msg('assistant', 'New') },
      },
    };
    const conv = parseChatgptConversation(json, URL_);
    expect(conv.title).toBe('Plan');
    expect(conv.url).toBe(URL_);
    expect(conv.assistantName).toBe('ChatGPT');
    expect(conv.messages.map((m) => [m.role, m.text])).toEqual([
      ['user', 'Hi'],
      ['assistant', 'New'],
    ]);
    expect(conv.messages[0]?.createdAt).toBe(new Date(1765500000 * 1000).toISOString());
  });

  it('skips system, tool, hidden and reasoning messages', () => {
    const json = conversation([
      msg('system', 'You are ChatGPT'),
      {
        author: { role: 'user' },
        content: { content_type: 'user_editable_context', user_profile: 'x' },
      },
      msg('user', 'Weather?'),
      msg('assistant', 'thinking…', { metadata: { is_thinking_preamble_message: true } }),
      { author: { role: 'assistant' }, content: { content_type: 'thoughts', thoughts: [] } },
      {
        author: { role: 'assistant' },
        recipient: 'web.run',
        content: { content_type: 'code', text: '{"q":"weather"}' },
      },
      msg('tool', 'search results'),
      msg('assistant', 'hidden', { metadata: { is_visually_hidden_from_conversation: true } }),
      msg('assistant', 'Sunny.'),
    ]);
    expect(parseChatgptConversation(json, URL_).messages.map((m) => [m.role, m.text])).toEqual([
      ['user', 'Weather?'],
      ['assistant', 'Sunny.'],
    ]);
  });

  it('replaces citation markers with their readable form', () => {
    const marker = 'citeturn0search0';
    const json = conversation([
      msg('user', 'News?'),
      msg('assistant', `It rained. ${marker} Also citeturn0search1wind.`, {
        metadata: { content_references: [{ matched_text: marker, alt: '([BBC](https://bbc.com))' }] },
      }),
    ]);
    expect(parseChatgptConversation(json, URL_).messages[1]?.text).toBe(
      'It rained. ([BBC](https://bbc.com)) Also wind.',
    );
  });

  it('keeps the text of multimodal messages and drops images', () => {
    const json = conversation([
      {
        author: { role: 'user' },
        recipient: 'all',
        content: {
          content_type: 'multimodal_text',
          parts: [{ content_type: 'image_asset_pointer', asset_pointer: 'file-service://x' }, 'What is this?'],
        },
      },
      msg('assistant', 'A cat.'),
    ]);
    expect(parseChatgptConversation(json, URL_).messages.map((m) => m.text)).toEqual([
      'What is this?',
      'A cat.',
    ]);
  });

  it('shows the final version of a canvas once, where it was last changed', () => {
    const canvas = (recipient: string, input: unknown) => ({
      author: { role: 'assistant' },
      recipient,
      content: { content_type: 'code', text: JSON.stringify(input) },
    });
    const json = conversation([
      msg('user', 'Write a script'),
      canvas('canmore.create_textdoc', { name: 'hello', type: 'code/python', content: 'print("hi")\n' }),
      msg('assistant', 'Done.'),
      msg('user', 'Say bye'),
      canvas('canmore.update_textdoc', {
        updates: [{ pattern: 'hi', multiple: false, replacement: 'bye' }],
      }),
      msg('assistant', 'Updated.'),
    ]);
    const texts = parseChatgptConversation(json, URL_).messages.map((m) => m.text);
    expect(texts).toEqual([
      'Write a script',
      'Done.',
      'Say bye',
      '**Canvas: hello**\n\n```python\nprint("bye")\n```\n\nUpdated.',
    ]);
  });

  it('rejects a response without a mapping', () => {
    expect(() => parseChatgptConversation({ detail: 'Unauthorized' }, URL_)).toThrow();
  });
});
