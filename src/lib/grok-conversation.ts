// SPDX-License-Identifier: GPL-3.0-only
/**
 * Turns the Grok page (grok.com) into the shared Conversation.
 *
 * Like Gemini, Grok has no API a content script can rely on, so the chat is
 * read from the page. Markup (not an official API; read from a signed-in
 * Grok page in 2026-12, class names are hashed and not used): every turn is
 * an element with `data-testid="user-message"` or `"assistant-message"`. The
 * person's text is in `[data-bubble-text]`; Grok's reply is the child `div`
 * of the message that is not the "thinking" trace slot (`data-trace-slot`).
 */
import type { ChatCount, Conversation, Message, Role } from './conversation';
import { block2 } from './gemini-conversation';

/** Message elements, in page order. */
export const GROK_MESSAGE_SELECTOR = '[data-testid="user-message"], [data-testid="assistant-message"]';

function markdownOf(el: Element): string {
  return block2(el).replace(/\n{3,}/g, '\n\n').trim();
}

function replyText(el: Element): string {
  const body = [...el.children].find(
    (c) => c.tagName === 'DIV' && !c.hasAttribute('data-trace-slot') && c.textContent?.trim(),
  );
  return body ? markdownOf(body) : '';
}

function queryText(el: Element): string {
  const box = el.querySelector('[data-bubble-text]');
  if (!box) return '';
  return markdownOf(box) || (box.textContent ?? '').trim();
}

/** Converts the loaded page into a Conversation (a single branch). */
export function parseGrokPage(doc: Document, url: string, title: string): Conversation {
  const messages: Message[] = [];
  const total: ChatCount = { messages: 0, chars: 0 };
  for (const el of doc.querySelectorAll(GROK_MESSAGE_SELECTOR)) {
    const role: Role = el.getAttribute('data-testid') === 'user-message' ? 'user' : 'assistant';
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
