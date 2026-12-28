// SPDX-License-Identifier: GPL-3.0-only
/** Shared pieces for listing saved chats: where a chat comes from and how it opens. */
import type { ChatItem } from "@/lib/model";
import type { PlatformAdapter } from "@/lib/platforms/types";
import { platforms } from "@/lib/platforms";
import { t } from "@/lib/i18n";

/** Platform name for a chat that isn't from the current page. */
export function PlatformBadge({
  chat,
  adapter,
}: {
  chat: ChatItem;
  adapter: PlatformAdapter;
}) {
  if (chat.platform === adapter.id) return null;
  const name = platforms[chat.platform]?.name ?? chat.platform;
  return (
    <span class="badge" title={t("otherPlatformChat", name)}>
      {name}
    </span>
  );
}

/** Where a saved chat opens from this page. */
export const chatHref = (chat: ChatItem, adapter: PlatformAdapter) =>
  chat.platform === adapter.id && adapter.openUrl
    ? adapter.openUrl(chat.url)
    : chat.url;

/** Link to a saved chat: chats from another platform open in a new tab. */
export function chatLinkProps(chat: ChatItem, adapter: PlatformAdapter) {
  return chat.platform === adapter.id
    ? {}
    : { target: "_blank", rel: "noopener noreferrer" };
}

export const isCurrent = (
  chat: ChatItem,
  adapter: PlatformAdapter,
  chatId: string | null,
) => chat.platform === adapter.id && chat.externalId === chatId;
