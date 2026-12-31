// SPDX-License-Identifier: GPL-3.0-only
import type { ChatItem, PlatformId } from './model';

/** The chats to list in a folder: all of them, or only those of the site the panel is on. */
export const chatsOfSite = (chats: ChatItem[], site: PlatformId, only: boolean): ChatItem[] =>
  only ? chats.filter((c) => c.platform === site) : chats;
