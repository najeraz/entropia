// SPDX-License-Identifier: GPL-3.0-only
/**
 * Turns the Grok page (grok.com) into the shared Conversation.
 *
 * Like Gemini, Grok has no API a content script can rely on, so the chat is
 * read from the page. Markup (not an official API; NOT yet checked against a
 * signed-in session): every turn is an element whose id starts with
 * "response-"; the person's turns are right-aligned (`items-end`), Grok's
 * rendered Markdown lives in `.response-content-markdown`.
 */
import type { ChatCount, Conversation, Message, Role } from './conversation';
import { block2 } from './gemini-conversation';

/** Message elements, in page order. */
export const GROK_MESSAGE_SELECTOR = '[id^="response-"]';

function isUser(el: Element): boolean {
  return el.classList.contains('items-end') || el.querySelector('.items-end') === el.firstElementChild;
}

function replyText(el: Element): string {
  const root = el.querySelector('.response-content-markdown') ?? el.querySelector('.message-bubble') ?? el;
  return block2(root).replace(/\n{3,}/g, '\n\n').trim();
}

function queryText(el: Element): string {
  const box = el.querySelector('.message-bubble') ?? el;
  const lines = [...box.querySelectorAll('p')];
  if (lines.length) return lines.map((l) => (l.textContent ?? '').trim()).join('\n').trim();
  return (box.textContent ?? '').trim();
}

/** Converts the loaded page into a Conversation (a single branch). */
export function parseGrokPage(doc: Document, url: string, title: string): Conversation {
  const messages: Message[] = [];
  const total: ChatCount = { messages: 0, chars: 0 };
  for (const el of doc.querySelectorAll(GROK_MESSAGE_SELECTOR)) {
    const role: Role = isUser(el) ? 'user' : 'assistant';
    const text = role === 'user' ? queryText(el) : replyText(el);
    if (!text) continue;
    messages.push({ role, text });
    total.messages += 1;
    total.chars += text.length;
  }
  if (!messages.length) throw new Error('no messages on the page');
  return {
    title,
    url,
    assistantName: 'Grok',
    messages,
    size: { total, branch: { ...total } },
    branchTail: messages.slice(-8).map(({ role, text }) => ({ role, text })),
  };
}
