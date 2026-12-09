// SPDX-License-Identifier: GPL-3.0-only
import type { PlatformAdapter } from './types';

const CHAT_PATH = /^\/chat\/([0-9a-f-]{36})\/?$/i;

export const claude: PlatformAdapter = {
  id: 'claude',
  matches: ['https://claude.ai/*'],
  chatIdFromUrl(url) {
    if (url.hostname !== 'claude.ai') return null;
    return CHAT_PATH.exec(url.pathname)?.[1] ?? null;
  },
  chatUrl(externalId) {
    return `https://claude.ai/chat/${externalId}`;
  },
  currentTitle(doc) {
    // claude.ai pone el título del chat en <title> como "<título> - Claude".
    const t = doc.title.replace(/\s*[-–]\s*Claude\s*$/, '').trim();
    return t && t !== 'Claude' ? t : null;
  },
};
