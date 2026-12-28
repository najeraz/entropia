// SPDX-License-Identifier: GPL-3.0-only
/** Offscreen document: only exists to host the database worker (reason WORKERS). */
import SearchWorker from '@/lib/search/worker.ts?worker';
import { STORE_MESSAGE, type StoreEnvelope, type StoreReply } from '@/lib/search/protocol';

const worker = new SearchWorker();
const pending = new Map<number, (r: StoreReply) => void>();
let next = 1;
worker.onmessage = (e) => pending.get(e.data.id)?.(e.data);

browser.runtime.onMessage.addListener((msg: Partial<StoreEnvelope>, _sender, sendResponse) => {
  if (msg?.type !== STORE_MESSAGE || msg.target !== 'offscreen') return;
  const id = next++;
  pending.set(id, (r) => {
    pending.delete(id);
    sendResponse(r);
  });
  worker.postMessage({ id, req: msg.req });
  return true;
});
