// SPDX-License-Identifier: GPL-3.0-only
/**
 * Copies of saved chats for searching inside them (KAN-46). Applies the rules
 * in lib/search/copies.ts: a chat gets a copy only when the person saves it,
 * the copy is refreshed when a click of theirs already reads the whole chat,
 * and it is deleted when the chat leaves the folders. Neither opening a chat
 * nor putting it in a folder reads it.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import type { EntropiaData } from "@/lib/model";
import type { PlatformAdapter } from "@/lib/platforms/types";
import { findChat } from "@/lib/tree";
import type { Conversation } from "@/lib/conversation";
import { loadData } from "@/lib/storage";
import { t } from "@/lib/i18n";
import {
  COPY_POLICY,
  copiesChangedItem,
  removedChats,
  toStoredChat,
} from "@/lib/search/copies";
import { storeRequest } from "@/lib/search/client";
import { chatKey } from "@/lib/search/model";

/** The person clicked "Save" or "Update": reads the chat from its platform and stores its copy. Says whether it worked. */
export async function saveCopy(adapter: PlatformAdapter, externalId: string, title: string): Promise<boolean> {
  try {
    const conv = await adapter.fetchConversation(externalId);
    await storeRequest({ op: "save", chat: toStoredChat(conv, adapter.id, externalId, title, Date.now()) });
    return true;
  } catch {
    return false;
  }
}

/**
 * A click of the person has just read a whole chat (measure, export, continue
 * in a new chat): if they had already saved it, that reading becomes its copy.
 * It never creates the first copy, and makes no extra request to the site.
 */
export async function keepCopyFromRead(adapter: PlatformAdapter, externalId: string, conv: Conversation) {
  try {
    if (conv.partial) return;
    const saved = findChat(await loadData(), adapter.id, externalId);
    if (!saved) return;
    const { savedAt } = await storeRequest({ op: "savedAt", platform: adapter.id, externalId });
    if (savedAt === null) return;
    await storeRequest({ op: "save", chat: toStoredChat(conv, adapter.id, externalId, saved.title, Date.now()) });
  } catch {
    /* nothing to do */
  }
}

/** When the copy of each chat was taken, by `chatKey`. */
export type CopyDates = Record<string, number>;

/** Looks the copies up while `active`, and again each time one is added or deleted. */
export function useCopyDates(active: boolean): CopyDates | null {
  const [dates, setDates] = useState<CopyDates | null>(null);
  useEffect(() => {
    if (!active) return;
    const load = () =>
      storeRequest({ op: "dates" })
        .then(({ copies }) => setDates(Object.fromEntries(copies.map((c) => [chatKey(c.platform, c.externalId), c.savedAt]))))
        .catch(() => {});
    void load();
    return copiesChangedItem.watch(() => void load());
  }, [active]);
  return dates;
}

/** Deletes the copy of each chat that leaves the folders. */
export function useCopyCleanup(
  data: EntropiaData | null,
  /** False while the search feature is switched off. */
  enabled: boolean,
) {
  const previous = useRef<EntropiaData | null>(null);
  useEffect(() => {
    if (!data || !enabled) return;
    const before = previous.current;
    previous.current = data;
    if (!COPY_POLICY.deleteWhenUnfiled) return;
    for (const c of removedChats(before, data)) {
      void storeRequest({ op: "remove", platform: c.platform, externalId: c.externalId }).catch(() => {});
    }
  }, [data, enabled]);
}

/** Numbers and the delete action for the copies, shown in the help window. */
export function CopySettings() {
  const [count, setCount] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const refresh = () =>
    storeRequest({ op: "stats" })
      .then((s) => setCount(s.chats))
      .catch(() => setCount(null));
  useEffect(() => void refresh(), []);

  const deleteAll = async () => {
    setConfirming(false);
    await storeRequest({ op: "clear" }).catch(() => {});
    void refresh();
  };

  return (
    <div class="copy-settings">
      {count !== null && <p class="hint">{t("copyStats", String(count))}</p>}
      {count !== null && count > 0 && (
        <p>
          {confirming ? (
            <>
              <span class="hint">{t("copyDeleteConfirm")} </span>
              <button type="button" class="small danger" onClick={deleteAll}>
                {t("delete")}
              </button>{" "}
              <button type="button" class="small" onClick={() => setConfirming(false)}>
                {t("cancel")}
              </button>
            </>
          ) : (
            <button type="button" class="small" onClick={() => setConfirming(true)}>
              {t("copyDelete")}
            </button>
          )}
        </p>
      )}
      <p class="hint">{t("copyUninstallNote")}</p>
    </div>
  );
}
