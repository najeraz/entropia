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

/**
 * Title of a chat in Gemini's side list, found by the chat's own id. The row
 * that is highlighted is not used: right after a click the highlight (and the
 * tab title) still belong to the previous chat, which would give the new one
 * the old name.
 */
function rowTitle(doc: Document, id: string): string | null {
  for (const a of doc.querySelectorAll<HTMLElement>(`a[href*="/app/${id}"]`)) {
    const el = a.querySelector('.conversation-title') ?? a;
    const text = el.textContent?.replace(/\s+/g, ' ').trim();
    if (text) return text;
  }
  return null;
}

/** Tab title when the chat last changed: it is stale until it changes. */
let seen: { id: string | null; tabTitle: string } = { id: null, tabTitle: '' };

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
  isChatLoaded: (doc) => doc.querySelector('user-query, model-response') !== null,
  chatIdFromUrl(url) {
    if (url.hostname !== 'gemini.google.com') return null;
    return CHAT_PATH.exec(url.pathname)?.[1] ?? null;
  },
  chatUrl(externalId) {
    return `${ORIGIN}/app/${externalId}`;
  },
  openUrl(savedUrl) {
    // With several Google accounts, chats live under /u/<n>/: a link without
    // it opens the chat in the first account, where it does not exist.
    const account = /^\/u\/\d+(?=\/)/.exec(location.pathname)?.[0];
    if (!account || location.hostname !== 'gemini.google.com') return savedUrl;
    try {
      const url = new URL(savedUrl);
      if (url.hostname !== 'gemini.google.com' || /^\/u\/\d+\//.test(url.pathname)) return savedUrl;
      url.pathname = account + url.pathname;
      return url.href;
    } catch {
      return savedUrl;
    }
  },
  currentTitle(doc) {
    const id = this.chatIdFromUrl(new URL(doc.location?.href ?? ORIGIN));
    if (!id) return null;
    const tab = doc.title.replace(/\s*[-–|]\s*(?:Google\s+)?Gemini\s*$/i, '').trim();
    if (seen.id !== id) seen = { id, tabTitle: doc.title };
    // The side list has the title of this very chat.
    const row = rowTitle(doc, id);
    if (row) return row;
    // Otherwise the tab title, but only once it has changed since the switch:
    // before that it is the previous chat's.
    if (doc.title !== seen.tabTitle && tab && !GENERIC.test(tab)) return tab;
    return null;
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
