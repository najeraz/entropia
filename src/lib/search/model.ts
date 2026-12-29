// SPDX-License-Identifier: GPL-3.0-only
/**
 * Own format for saved chat copies, independent of Claude, ChatGPT and Gemini:
 * whatever the platform sends is converted to this before it is stored, so the
 * stored data never depends on a site's structure.
 */
import type { PlatformId } from '../model';

export type StoredRole = 'user' | 'assistant';

export interface StoredMessage {
  role: StoredRole;
  text: string;
  /** ISO timestamp, when the platform gave one. */
  createdAt?: string;
}

export interface StoredChat {
  platform: PlatformId;
  /** The chat's id on its platform. */
  externalId: string;
  title: string;
  url: string;
  /** When this copy was taken (epoch ms). */
  savedAt: number;
  messages: StoredMessage[];
}

export interface SearchFilter {
  /** Text as the person typed it. */
  query: string;
  /** Only these platforms; absent or empty means all. */
  platforms?: PlatformId[];
  /** Only chats whose key (see `chatKey`) is in this list; absent means all. */
  keys?: string[];
  /** Most chats to return. */
  limit?: number;
}

export interface SearchHit {
  platform: PlatformId;
  externalId: string;
  title: string;
  url: string;
  /** Excerpt of the best matching message; matches are wrapped in HIGHLIGHT_START/END. */
  snippet: string;
}

export interface StoreStats {
  chats: number;
  messages: number;
}

export const HIGHLIGHT_START = '\u0001';
export const HIGHLIGHT_END = '\u0002';

export const chatKey = (platform: string, externalId: string) => `${platform}:${externalId}`;

/** When the copy of a chat was taken. */
export interface CopyDate {
  platform: PlatformId;
  externalId: string;
  savedAt: number;
}
