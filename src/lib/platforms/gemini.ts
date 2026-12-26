// SPDX-License-Identifier: GPL-3.0-only
import { parseGeminiPage } from '../gemini-conversation';
import type { PlatformAdapter } from './types';

const ORIGIN = 'https://gemini.google.com';
/**
 * Chats are /app/<id>, with an account prefix when several Google accounts
 * are signed in (/u/1/app/<id>), or /gem/<gem>/<id> inside a Gem.
 */
const CHAT_PATH = /^(?:\/u\/\d+)?(?:\/app|\/gem\/[^/]+)\/([0-9a-f]{8,})\/?$/i;

/** Title the tab carries when it has no chat title of its own. */
const GENERIC = /^(?:google\s+)?gemini$/i;

/** Row of the open chat in Gemini's side list. */
const SELECTED_ROW = [
  '[data-test-id="conversation"].selected .conversation-title',
  'conversations-list .selected .conversation-title',
  '[data-test-id="conversation"][aria-current="page"] .conversation-title',
].join(', ');

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Gemini only loads older turns as the chat is scrolled up. Scrolls to the
 * top until nothing new appears, then puts the view back where it was. It
 * only moves the page's own scroll: it makes no requests of its own.
 */
async function loadWholeChat(): Promise<void> {
  const scroller =
    document.querySelector<HTMLElement>('infinite-scroller') ??
    document.querySelector<HTMLElement>('#chat-history');
  if (!scroller) return;
  const count = () => document.querySelectorAll('user-query, model-response').length;
  const back = scroller.scrollTop;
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
  scroller.scrollTop = Math.max(back, scroller.scrollHeight - fromBottom);
}

export const gemini: PlatformAdapter = {
  id: 'gemini',
  name: 'Gemini',
  site: 'gemini.google.com',
  matches: ['https://gemini.google.com/*'],
  readsOpenChatOnly: true,
  chatIdFromUrl(url) {
    if (url.hostname !== 'gemini.google.com') return null;
    return CHAT_PATH.exec(url.pathname)?.[1] ?? null;
  },
  chatUrl(externalId) {
    return `${ORIGIN}/app/${externalId}`;
  },
  currentTitle(doc) {
    // The tab title is often just "Google Gemini": then the open chat's row
    // in the side list has the title.
    const t = doc.title.replace(/\s*[-–|]\s*(?:Google\s+)?Gemini\s*$/i, '').trim();
    if (t && !GENERIC.test(t)) return t;
    const row = doc.querySelector(SELECTED_ROW)?.textContent?.replace(/\s+/g, ' ').trim();
    return row || null;
  },
  async fetchConversation(externalId) {
    // Gemini has no readable API: the chat is read from the page.
    if (this.chatIdFromUrl(new URL(location.href)) !== externalId) {
      throw new Error('open the chat to read it');
    }
    await loadWholeChat();
    return parseGeminiPage(document, this.chatUrl(externalId), this.currentTitle(document) ?? '');
  },
};
