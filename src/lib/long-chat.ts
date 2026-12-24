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

/** Minimal part of Document the reader needs (easy to fake in tests). */
export interface MessageSource {
  querySelectorAll(selector: string): ArrayLike<{ textContent: string | null }>;
}

/**
 * Size of the chat from the messages in the page, or null when none are found
 * (not a chat page, or the site changed its markup): the light then turns gray.
 */
export function measureChat(doc: MessageSource, messageSelector: string): ChatSize | null {
  const nodes = Array.from(doc.querySelectorAll(messageSelector));
  if (nodes.length === 0) return null;
  const chars = nodes.reduce((sum, n) => sum + (n.textContent?.length ?? 0), 0);
  const tokens = Math.round(chars / CHARS_PER_TOKEN);
  return { messages: nodes.length, tokens, level: levelFor(tokens) };
}

/**
 * claude.ai drops messages that are off screen, so the count of what the page
 * holds goes up and down while scrolling. What was seen once was there, so the
 * highest estimate for the chat is kept (until the chat changes or a full read).
 */
export function keepHighest(prev: ChatSize | null, next: ChatSize | null): ChatSize | null {
  if (!prev) return next;
  if (!next) return prev;
  return next.tokens >= prev.tokens ? next : prev;
}

/** Result of reading the whole chat: the level comes from the current branch. */
export interface FullChatSize {
  branchTokens: number;
  totalTokens: number;
  messages: number;
  level: ChatSize['level'];
  /** The platform's response may not hold the whole chat. */
  incomplete: boolean;
}

const toTokens = (chars: number) => Math.round(chars / CHARS_PER_TOKEN);

/** Size from a downloaded conversation (see Conversation.size). */
export function measureConversation(conv: {
  size?: { total: { messages: number; chars: number }; branch: { messages: number; chars: number } };
  partial?: boolean;
}): FullChatSize | null {
  if (!conv.size || conv.size.total.messages === 0) return null;
  const branchTokens = toTokens(conv.size.branch.chars);
  return {
    branchTokens,
    totalTokens: toTokens(conv.size.total.chars),
    messages: conv.size.total.messages,
    level: levelFor(branchTokens),
    incomplete: !!conv.partial,
  };
}

/** 2_536 -> "2.5K", 84_300 -> "84K", 1_240_000 -> "1.2M". */
export function formatTokens(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`;
  if (tokens >= 10_000) return `${Math.round(tokens / 1000)}K`;
  if (tokens >= 1000) return `${(tokens / 1000).toFixed(1)}K`;
  return String(tokens);
}
