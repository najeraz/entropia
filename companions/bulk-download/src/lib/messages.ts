// SPDX-License-Identifier: GPL-3.0-only
/** Message from the download page to the content script that reads one chat. */
export const FETCH_CHAT = 'bulk-download:fetch-chat';

export interface FetchChatRequest {
  type: typeof FETCH_CHAT;
  platform: 'claude' | 'chatgpt';
  id: string;
}

export type FetchChatResponse =
  | { ok: true; conversation: import('../../../../src/lib/conversation').Conversation }
  | { ok: false; error: string };
