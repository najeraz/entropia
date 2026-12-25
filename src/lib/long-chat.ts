// SPDX-License-Identifier: GPL-3.0-only
/**
 * Long-chat light. Estimates how big the open chat is from the text the page
 * already shows (no requests to the site) and turns it into a level:
 *
 * - tokens ~= characters / 3.5 (about 4 in English, fewer in Spanish and code)
 * - green below 100K, yellow from 100K, red from 200K
 *
 * The thresholds are our own choice: every message resends the whole history,
 * so long chats use up the plan faster, and past a point Claude summarizes the
 * old messages. Expect an error of 30-40% either way.
 */
export const CHARS_PER_TOKEN = 3.5;
export const YELLOW_TOKENS = 100_000;
export const RED_TOKENS = 200_000;

export type ChatLevel = 'green' | 'yellow' | 'red' | 'gray';

export interface ChatSize {
  messages: number;
  tokens: number;
  level: Exclude<ChatLevel, 'gray'>;
}

export function levelFor(tokens: number): ChatSize['level'] {
  if (tokens >= RED_TOKENS) return 'red';
  if (tokens >= YELLOW_TOKENS) return 'yellow';
  return 'green';
}

/** 2_536 -> "2.5K", 84_300 -> "84K", 1_240_000 -> "1.2M". */
export function formatTokens(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`;
  if (tokens >= 10_000) return `${Math.round(tokens / 1000)}K`;
  if (tokens >= 1000) return `${(tokens / 1000).toFixed(1)}K`;
  return String(tokens);
}
