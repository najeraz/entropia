// SPDX-License-Identifier: GPL-3.0-only
/** Offscreen document: only exists to host the database worker (reason WORKERS). */
import { SPIKE_MESSAGE, type SpikeReply, type SpikeRequest } from '@/lib/search-spike/protocol';

import SpikeWorker from '@/lib/search-spike/worker.ts?worker';

const worker = new SpikeWorker();
const pending = new Map<number, (r: SpikeReply) => void>();
let next = 1;
worker.onmessage = (e) => pending.get(e.data.id)?.(e.data);

browser.runtime.onMessage.addListener((msg: { type?: string; target?: string; req?: SpikeRequest }, _sender, sendResponse) => {
  if (msg?.type !== SPIKE_MESSAGE || msg.target !== 'offscreen') return;
  const id = next++;
  pending.set(id, (r) => {
    pending.delete(id);
    sendResponse(r);
  });
  worker.postMessage({ id, req: msg.req });
  return true;
});
