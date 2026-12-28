// SPDX-License-Identifier: GPL-3.0-only
/** Messages of the chat-search spike (KAN-44): page -> background -> offscreen -> worker. */
export const SPIKE_MESSAGE = 'entropia:spike';

export type SpikeRequest =
  | { op: 'info' }
  | { op: 'insert'; title: string; text: string }
  | { op: 'search'; query: string }
  | { op: 'bulk'; count: number };

export type SpikeReply = { ok: true; data: unknown } | { ok: false; error: string };
