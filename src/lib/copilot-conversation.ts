// SPDX-License-Identifier: GPL-3.0-only
/**
 * Turns the Copilot page (copilot.microsoft.com, copilot.com) into the shared
 * Conversation. Like Gemini, Copilot has no API a content script can use, so
 * the chat is read from the page. The markup is Copilot's own, not an API, and
 * was not verified on a signed-in session: see docs/features/copilot.md.
 */
import type { ChatCount, Conversation, Message, Role } from './conversation';
import { replyMarkdown } from './gemini-conversation';

/** Message elements, in page order. */
export const COPILOT_MESSAGE_SELECTOR = '[data-content="user-message"], [data-content="ai-message"]';

/** Text of a question: what the person typed. */
function userText(el: Element): string {
  return (el.textContent ?? '').replace(/\u00a0/g, ' ').trim();
}

export function parseCopilotPage(doc: Document, url: string, title: string): Conversation {
  const messages: Message[] = [];
  const total: ChatCount = { messages: 0, chars: 0 };
  for (const el of doc.querySelectorAll(COPILOT_MESSAGE_SELECTOR)) {
    const role: Role = el.getAttribute('data-content') === 'user-message' ? 'user' : 'assistant';
    const text = role === 'user' ? userText(el) : replyMarkdown(el);
    if (!text) continue;
    messages.push({ role, text });
    total.messages += 1;
    total.chars += text.length;
  }
  if (!messages.length) throw new Error('no messages on the page');
  return {
    title: title || messages.find((m) => m.role === 'user')?.text.slice(0, 80) || 'Copilot',
    url,
    assistantName: 'Copilot',
    messages,
    size: { total, branch: { ...total } },
    branchTail: messages.slice(-8).map(({ role, text }) => ({ role, text })),
  };
}
