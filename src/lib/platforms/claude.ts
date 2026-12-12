// SPDX-License-Identifier: GPL-3.0-only
import { parseClaudeConversation } from '../conversation';
import type { PlatformAdapter } from './types';

const CHAT_PATH = /^\/chat\/([0-9a-f-]{36})\/?$/i;
const ORIGIN = 'https://claude.ai';

async function getJson(path: string): Promise<unknown> {
  // Misma sesión que la pestaña de claude.ai: la cookie va con la petición.
  const res = await fetch(ORIGIN + path, { credentials: 'include' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/**
 * Organización activa: claude.ai la guarda en la cookie lastActiveOrg. Si no
 * está, se pide la lista de organizaciones y se usa la primera.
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
    // claude.ai pone el título del chat en <title> como "<título> - Claude".
    const t = doc.title.replace(/\s*[-–]\s*Claude\s*$/, '').trim();
    return t && t !== 'Claude' ? t : null;
  },
  async fetchConversation(externalId) {
    // API interna de claude.ai (la misma que usa su web). Si cambia, la
    // exportación falla con un mensaje y el resto del panel sigue igual.
    const org = encodeURIComponent(await organizationId());
    const id = encodeURIComponent(externalId);
    const json = await getJson(
      `/api/organizations/${org}/chat_conversations/${id}?tree=true&rendering_mode=messages&render_all_tools=true`,
    );
    return parseClaudeConversation(json, this.chatUrl(externalId));
  },
};
