// SPDX-License-Identifier: GPL-3.0-only
import { parseClaudeConversation } from '../conversation';
import type { PlatformAdapter } from './types';

const CHAT_PATH = /^\/chat\/([0-9a-f-]{36})\/?$/i;
const ORIGIN = 'https://claude.ai';

async function getJson(path: string): Promise<unknown> {
  // Same session as the claude.ai tab: the cookie goes with the request.
  const res = await fetch(ORIGIN + path, { credentials: 'include' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/**
 * Active organization: claude.ai keeps it in the lastActiveOrg cookie. If it
 * is missing, fetch the organization list and use the first one.
 */
async function organizationId(): Promise<string> {
  const fromCookie = /(?:^|;\s*)lastActiveOrg=([^;]+)/.exec(document.cookie)?.[1];
  if (fromCookie) return decodeURIComponent(fromCookie);
  const orgs = await getJson('/api/organizations');
  const first = Array.isArray(orgs) ? (orgs[0] as { uuid?: unknown } | undefined) : undefined;
  if (typeof first?.uuid !== 'string') throw new Error('no organization');
  return first.uuid;
}

export const claude: PlatformAdapter = {
  id: 'claude',
  name: 'Claude',
  site: 'claude.ai',
  matches: ['https://claude.ai/*'],
  chatIdFromUrl(url) {
    if (url.hostname !== 'claude.ai') return null;
    return CHAT_PATH.exec(url.pathname)?.[1] ?? null;
  },
  chatUrl(externalId) {
    return `${ORIGIN}/chat/${externalId}`;
  },
  currentTitle(doc) {
    // claude.ai puts the chat title in <title> as "<title> - Claude".
    const t = doc.title.replace(/\s*[-–]\s*Claude\s*$/, '').trim();
    return t && t !== 'Claude' ? t : null;
  },
  async fetchConversation(externalId) {
    // Internal claude.ai API (the one its web app uses). If it changes,
    // export fails with a message and the rest of the panel keeps working.
    const org = encodeURIComponent(await organizationId());
    const id = encodeURIComponent(externalId);
    const json = await getJson(
      `/api/organizations/${org}/chat_conversations/${id}?tree=true&rendering_mode=messages&render_all_tools=true`,
    );
    const conv = parseClaudeConversation(json, this.chatUrl(externalId));
    const raw = json as { chat_messages?: unknown[] };
    console.info('[Entropia] export', {
      keys: Object.keys(raw ?? {}),
      received: raw.chat_messages?.length,
      exported: conv.messages.length,
      partial: conv.partial,
    });
    return conv;
  },
};
