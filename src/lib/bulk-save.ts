// SPDX-License-Identifier: GPL-3.0-only
/**
 * A chat the Bulk Download companion has read: checked and turned into the
 * extension's own stored format before it goes into the chat store. The
 * companion is not trusted with the shape of the data.
 */
import { cleanCopy } from './backup';
import { type SaveChatMessage } from './companion-protocol';
import { toStoredChat } from './search/copies';
import type { StoredChat } from './search/model';

/** Why a chat from the companion was not kept: it came back cut short, it has no messages, or it is not a chat. */
export type BulkReject = 'incomplete' | 'empty' | 'invalid';

export function bulkVerdict(msg: Partial<SaveChatMessage> | null | undefined, now: number): { chat: StoredChat } | { reject: BulkReject } {
  if (!msg || (msg.platform !== 'claude' && msg.platform !== 'chatgpt')) return { reject: 'invalid' };
  if (typeof msg.id !== 'string' || !msg.id || typeof msg.title !== 'string') return { reject: 'invalid' };
  const conv = msg.conversation;
  if (!conv || typeof conv.url !== 'string' || !Array.isArray(conv.messages)) return { reject: 'invalid' };
  // A chat that came back cut short must not replace a copy as if it were whole.
  if (conv.partial) return { reject: 'incomplete' };
  const clean = cleanCopy(
    toStoredChat({ ...conv, title: typeof conv.title === 'string' ? conv.title : '' }, msg.platform, msg.id, msg.title, now),
  );
  if (!clean) return { reject: 'invalid' };
  return clean.messages.length > 0 ? { chat: clean } : { reject: 'empty' };
}

export function chatFromBulk(msg: Partial<SaveChatMessage> | null | undefined, now: number): StoredChat | null {
  const v = bulkVerdict(msg, now);
  return 'chat' in v ? v.chat : null;
}
