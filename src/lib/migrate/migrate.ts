// SPDX-License-Identifier: GPL-3.0-only
/**
 * Builds the text that carries a chat into a new one. Pure functions.
 * "full" is the whole current branch; "recent" is the last messages that fit
 * in RECENT_TOKENS (the start is left out and the text says so).
 */
import type { Conversation, Message, Role } from '../conversation';
import { CHARS_PER_TOKEN } from '../long-chat';
import type { Destination } from './destinations';

export type Scope = 'full' | 'recent';

/** Budget of the "last messages" option: our own choice, well inside any destination. */
export const RECENT_TOKENS = 80_000;

export interface MigrationLabels {
  intro: (assistantName: string, title: string) => string;
  omitted: (count: number) => string;
  roles: Record<Role, string>;
}

export interface Transfer {
  text: string;
  /** Estimated tokens of `text`. */
  tokens: number;
  included: number;
  /** Messages of the current branch left out (start of the chat). */
  omitted: number;
}

export interface TransferOptions {
  full: Transfer;
  recent: Transfer;
  /** The full text fits in the destination. */
  fits: boolean;
}

export const estimateTokens = (chars: number) => Math.ceil(chars / CHARS_PER_TOKEN);

/** Messages of the branch the person is on. */
export const currentBranch = (conv: Conversation): Message[] =>
  conv.messages.filter((m) => m.current !== false);

export function buildTransfer(
  conv: Conversation,
  scope: Scope,
  labels: MigrationLabels,
  recentTokens = RECENT_TOKENS,
): Transfer {
  const all = currentBranch(conv);
  let start = 0;
  if (scope === 'recent') {
    let chars = 0;
    start = all.length;
    while (start > 0) {
      const next = all[start - 1]!.text.length + 20;
      // The last message always goes, however long.
      if (start < all.length && chars + next > recentTokens * CHARS_PER_TOKEN) break;
      chars += next;
      start--;
    }
    // Begin on something the person said, when there is one.
    while (start < all.length - 1 && all[start]!.role !== 'user') start++;
  }
  const picked = all.slice(start);
  const parts = [labels.intro(conv.assistantName, conv.title)];
  if (start > 0) parts.push(labels.omitted(start));
  for (const m of picked) parts.push(`## ${labels.roles[m.role]}\n\n${m.text}`);
  const text = parts.join('\n\n');
  return { text, tokens: estimateTokens(text.length), included: picked.length, omitted: start };
}

export function transferOptions(
  conv: Conversation,
  labels: MigrationLabels,
  dest: Pick<Destination, 'fitTokens'>,
): TransferOptions {
  const full = buildTransfer(conv, 'full', labels);
  const recent = buildTransfer(conv, 'recent', labels);
  return { full, recent, fits: full.tokens <= dest.fitTokens };
}
