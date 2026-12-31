// SPDX-License-Identifier: GPL-3.0-only
import { COPILOT_MESSAGE_SELECTOR, parseCopilotPage } from '../copilot-conversation';
import type { PlatformAdapter } from './types';

const ORIGIN = 'https://copilot.com';
const HOSTS = new Set(['copilot.microsoft.com', 'copilot.com']);
/** Chats are /chat/conversation/<uuid> (seen on a real address; copilot.microsoft.com redirects to copilot.com). */
const CHAT_PATH = /^\/chat\/conversation\/([0-9a-f-]{8,})\/?$/i;
/** Title the tab carries when it has no chat title of its own. */
const GENERIC = /^(?:microsoft\s+)?copilot$/i;

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Copilot may load older turns only on scrolling up: go to the top until nothing new loads, then back. */
async function loadWholeChat(): Promise<void> {
  const first = document.querySelector(COPILOT_MESSAGE_SELECTOR);
  let scroller: HTMLElement | null = first?.parentElement ?? null;
  while (scroller && scroller.scrollHeight <= scroller.clientHeight + 1) scroller = scroller.parentElement;
  if (!scroller) return;
  const count = () => document.querySelectorAll(COPILOT_MESSAGE_SELECTOR).length;
  const fromBottom = scroller.scrollHeight - scroller.scrollTop;
  let last = -1;
  let stable = 0;
  for (let i = 0; i < 60 && stable < 3; i++) {
    scroller.scrollTop = 0;
    await pause(400);
    const n = count();
    stable = n === last ? stable + 1 : 0;
    last = n;
  }
  scroller.scrollTop = scroller.scrollHeight - fromBottom;
}

export const copilot: PlatformAdapter = {
  id: 'copilot',
  name: 'Copilot',
  site: 'copilot.microsoft.com',
  matches: ['https://copilot.microsoft.com/*', 'https://copilot.com/*'],
  readsOpenChatOnly: true,
  isChatLoaded: (doc) => doc.querySelector(COPILOT_MESSAGE_SELECTOR) !== null,
  chatIdFromUrl(url) {
    if (!HOSTS.has(url.hostname)) return null;
    return CHAT_PATH.exec(url.pathname)?.[1] ?? null;
  },
  chatUrl(externalId) {
    return `${ORIGIN}/chat/conversation/${externalId}`;
  },
  currentTitle(doc) {
    if (!this.chatIdFromUrl(new URL(doc.location?.href ?? ORIGIN))) return null;
    const tab = doc.title.replace(/\s*[-–|]\s*(?:Microsoft\s+)?Copilot\s*$/i, '').trim();
    return tab && !GENERIC.test(tab) ? tab : null;
  },
  async fetchConversation(externalId) {
    if (this.chatIdFromUrl(new URL(location.href)) !== externalId) {
      throw new Error('open the chat to read it');
    }
    await loadWholeChat();
    return parseCopilotPage(document, this.chatUrl(externalId), this.currentTitle(document) ?? '');
  },
};
