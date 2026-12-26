// SPDX-License-Identifier: GPL-3.0-only
/**
 * A saved chat that can only be read while it is open (Gemini) is exported in
 * two steps: the panel opens the chat, and once the page has reloaded it picks
 * the request up and exports. The request lives in this tab's sessionStorage,
 * serves exactly one chat once, and expires quickly so it can never fire later
 * or for another chat.
 */
import type { ExportFormat } from './export';

export interface PendingExport {
  platform: string;
  externalId: string;
  format: ExportFormat;
  title: string;
  at: number;
}

const KEY = 'entropia:pending-export';
/** How long a request stays valid, in ms. */
export const PENDING_TTL = 60_000;

export function savePending(p: Omit<PendingExport, 'at'>, now = Date.now(), store: Storage = sessionStorage): void {
  store.setItem(KEY, JSON.stringify({ ...p, at: now }));
}

/**
 * Returns the request when it is for this chat and still fresh. It is removed
 * either way, so it is served at most once.
 */
export function takePending(
  platform: string,
  externalId: string | null,
  now = Date.now(),
  store: Storage = sessionStorage,
): PendingExport | null {
  const raw = store.getItem(KEY);
  if (raw === null) return null;
  store.removeItem(KEY);
  try {
    const p = JSON.parse(raw) as PendingExport;
    const fresh = typeof p.at === 'number' && now - p.at >= 0 && now - p.at <= PENDING_TTL;
    const ok = p.platform === platform && p.externalId === externalId && (p.format === 'markdown' || p.format === 'pdf');
    return fresh && ok ? p : null;
  } catch {
    return null;
  }
}
