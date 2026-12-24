// SPDX-License-Identifier: GPL-3.0-only
/**
 * Last long-chat figure per chat, so a reload does not lose it. Only numbers
 * and hashes (see LiveState), never chat text; local storage only.
 */
import { storage } from '#imports';
import type { LiveState } from './long-chat-live';

type Store = Record<string, { state: LiveState; savedAt: number }>;

const item = storage.defineItem<Store>('local:longChat', { fallback: {} });
const MAX_CHATS = 100;

export async function loadLive(key: string): Promise<LiveState | null> {
  return (await item.getValue())[key]?.state ?? null;
}

export async function saveLive(key: string, state: LiveState | null): Promise<void> {
  const all = { ...(await item.getValue()) };
  if (state) all[key] = { state, savedAt: Date.now() };
  else delete all[key];
  const keep = Object.entries(all)
    .sort((a, b) => b[1].savedAt - a[1].savedAt)
    .slice(0, MAX_CHATS);
  await item.setValue(Object.fromEntries(keep));
}
