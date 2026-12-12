// SPDX-License-Identifier: GPL-3.0-only
import { parseChatgptConversation } from '../chatgpt-conversation';
import type { PlatformAdapter } from './types';

/**
 * Chats normales (/c/<id>), de un GPT (/g/g-xxx/c/<id>) y de un proyecto
 * (/g/g-p-xxx/c/<id>). El id es un UUID; los chats temporales no tienen.
 */
const CHAT_PATH = /^(?:\/g\/[^/]+)?\/c\/([0-9a-f-]{36})\/?$/i;
const ORIGIN = 'https://chatgpt.com';

async function getJson(path: string, headers: Record<string, string> = {}): Promise<unknown> {
  // Misma sesión que la pestaña de chatgpt.com: la cookie va con la petición.
  const res = await fetch(ORIGIN + path, { credentials: 'include', headers });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/**
 * La web de ChatGPT pide un token de acceso a /api/auth/session y lo manda en
 * cada llamada a /backend-api. Se pide en el momento y no se guarda.
 */
async function accessToken(): Promise<string> {
  const session = (await getJson('/api/auth/session')) as { accessToken?: unknown } | null;
  if (typeof session?.accessToken !== 'string') throw new Error('not signed in');
  return session.accessToken;
}

/** Espacio de trabajo (Team/Enterprise) activo, que ChatGPT guarda en la cookie _account. */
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
    // /c/<id> abre también los chats de un GPT o de un proyecto.
    return `${ORIGIN}/c/${externalId}`;
  },
  currentTitle(doc) {
    // chatgpt.com pone el título del chat en <title>; sin chat, "ChatGPT".
    const t = doc.title.replace(/\s*[-–|]\s*ChatGPT\s*$/, '').trim();
    return t && t !== 'ChatGPT' ? t : null;
  },
  async fetchConversation(externalId) {
    // API interna de chatgpt.com (la misma que usa su web). Si cambia, la
    // exportación falla con un mensaje y el resto del panel sigue igual.
    const token = await accessToken();
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    const workspace = workspaceId();
    if (workspace) headers['ChatGPT-Account-Id'] = workspace;
    const json = await getJson(`/backend-api/conversation/${encodeURIComponent(externalId)}`, headers);
    return parseChatgptConversation(json, this.chatUrl(externalId));
  },
};
