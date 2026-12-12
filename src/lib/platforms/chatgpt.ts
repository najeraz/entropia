// SPDX-License-Identifier: GPL-3.0-only
import { parseChatgptConversation } from '../chatgpt-conversation';
import type { PlatformAdapter } from './types';

/**
 * Regular chats (/c/<id>), GPT chats (/g/g-xxx/c/<id>) and project chats
 * (/g/g-p-xxx/c/<id>). The id is a UUID; temporary chats have none.
 */
const CHAT_PATH = /^(?:\/g\/[^/]+)?\/c\/([0-9a-f-]{36})\/?$/i;
const ORIGIN = 'https://chatgpt.com';

async function getJson(path: string, headers: Record<string, string> = {}): Promise<unknown> {
  // Same session as the chatgpt.com tab: the cookie goes with the request.
  const res = await fetch(ORIGIN + path, { credentials: 'include', headers });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/**
 * The ChatGPT web app gets an access token from /api/auth/session and sends
 * it on every /backend-api call. It is requested on demand and never stored.
 */
async function accessToken(): Promise<string> {
  const session = (await getJson('/api/auth/session')) as { accessToken?: unknown } | null;
  if (typeof session?.accessToken !== 'string') throw new Error('not signed in');
  return session.accessToken;
}

/** Active workspace (Team/Enterprise), which ChatGPT keeps in the _account cookie. */
function workspaceId(): string | null {
  const v = /(?:^|;\s*)_account=([^;]+)/.exec(document.cookie)?.[1];
  const id = v ? decodeURIComponent(v) : '';
  return /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}

export const chatgpt: PlatformAdapter = {
  id: 'chatgpt',
  name: 'ChatGPT',
  site: 'chatgpt.com',
  matches: ['https://chatgpt.com/*'],
  chatIdFromUrl(url) {
    if (url.hostname !== 'chatgpt.com') return null;
    return CHAT_PATH.exec(url.pathname)?.[1] ?? null;
  },
  chatUrl(externalId) {
    // /c/<id> also opens GPT and project chats.
    return `${ORIGIN}/c/${externalId}`;
  },
  currentTitle(doc) {
    // chatgpt.com puts the chat title in <title>; with no chat, "ChatGPT".
    const t = doc.title.replace(/\s*[-–|]\s*ChatGPT\s*$/, '').trim();
    return t && t !== 'ChatGPT' ? t : null;
  },
  async fetchConversation(externalId) {
    // Internal chatgpt.com API (the one its web app uses). If it changes,
    // export fails with a message and the rest of the panel keeps working.
    const token = await accessToken();
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    const workspace = workspaceId();
    if (workspace) headers['ChatGPT-Account-Id'] = workspace;
    const json = await getJson(`/backend-api/conversation/${encodeURIComponent(externalId)}`, headers);
    return parseChatgptConversation(json, this.chatUrl(externalId));
  },
};
