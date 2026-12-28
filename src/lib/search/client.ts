// SPDX-License-Identifier: GPL-3.0-only
/** Asks the background for something from the chat-copy database. */
import { browser } from '#imports';
import { STORE_MESSAGE, type StoreReply, type StoreRequest, type StoreResult } from './protocol';

export async function storeRequest<R extends StoreRequest>(req: R): Promise<StoreResult<R>> {
  const reply = (await browser.runtime.sendMessage({ type: STORE_MESSAGE, req })) as StoreReply<StoreResult<R>> | undefined;
  if (!reply?.ok) throw new Error(reply?.error ?? 'store unavailable');
  return reply.data;
}
