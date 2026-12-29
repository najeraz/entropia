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

export function chatFromBulk(msg: Partial<SaveChatMessage> | null | undefined, now: number): StoredChat | null {
  if (!msg || (msg.platform !== 'claude' && msg.platform !== 'chatgpt')) return null;
  if (typeof msg.id !== 'string' || !msg.id || typeof msg.title !== 'string') return null;
  const conv = msg.conversation;
  if (!conv || typeof conv.url !== 'string' || !Array.isArray(conv.messages)) return null;
  // A chat that came back cut short must not replace a copy as if it were whole.
  if (conv.partial) return null;
  const clean = cleanCopy(
    toStoredChat({ ...conv, title: typeof conv.title === 'string' ? conv.title : '' }, msg.platform, msg.id, msg.title, now),
  );
  return clean && clean.messages.length > 0 ? clean : null;
}
