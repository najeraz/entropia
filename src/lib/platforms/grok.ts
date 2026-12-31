// SPDX-License-Identifier: GPL-3.0-only
import { GROK_MESSAGE_SELECTOR, parseGrokPage } from '../grok-conversation';
import type { PlatformAdapter } from './types';

const ORIGIN = 'https://grok.com';
/** Chats are /c/<uuid>; /chat/<uuid> is the older form of the same address. */
const CHAT_PATH = /^\/(?:c|chat)\/([0-9a-f-]{8,})\/?$/i;
/** Title the tab carries when it has no chat title of its own. */
const GENERIC = /^grok$/i;

export const grok: PlatformAdapter = {
  id: 'grok',
  name: 'Grok',
  site: 'grok.com',
  matches: ['https://grok.com/*'],
  readsOpenChatOnly: true,
  isChatLoaded: (doc) => doc.querySelector(GROK_MESSAGE_SELECTOR) !== null,
  chatIdFromUrl(url) {
    if (url.hostname !== 'grok.com') return null;
    return CHAT_PATH.exec(url.pathname)?.[1] ?? null;
  },
  chatUrl(externalId) {
    return `${ORIGIN}/c/${externalId}`;
  },
  currentTitle(doc) {
    const id = this.chatIdFromUrl(new URL(doc.location?.href ?? ORIGIN));
    if (!id) return null;
    // Grok's tab carries the chat's title (its list rows are buttons with no id to match).
    const tab = doc.title.replace(/\s*[-–|]\s*Grok\s*$/i, '').trim();
    return tab && !GENERIC.test(tab) ? tab : null;
  },
  async fetchConversation(externalId) {
    // Grok has no readable API: the chat is read from the page.
    if (this.chatIdFromUrl(new URL(location.href)) !== externalId) {
      throw new Error('open the chat to read it');
    }
    return parseGrokPage(document, this.chatUrl(externalId), this.currentTitle(document) ?? '');
  },
};
