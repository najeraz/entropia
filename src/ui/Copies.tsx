// SPDX-License-Identifier: GPL-3.0-only
/**
 * Copies of saved chats for searching inside them (KAN-46). Applies the rules
 * in lib/search/copies.ts: a chat put in a folder gets a copy (after the
 * person agreed once), a copy is refreshed when a click of the person already
 * reads the whole chat, and it is deleted when the chat leaves the folders.
 * Opening a chat never reads it.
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
  type CopyMode,
  copiesChangedItem,
  copyModeItem,
  diffChats,
  normalizeCopyMode,
  toStoredChat,
} from "@/lib/search/copies";
import { storeRequest } from "@/lib/search/client";
import { chatKey } from "@/lib/search/model";

/** Reads the chat from its platform and stores its copy. Failures are silent. */
export async function saveCopy(adapter: PlatformAdapter, externalId: string, title: string, force = false) {
  try {
    const conv = await adapter.fetchConversation(externalId);
    await storeRequest({
      op: "save",
      chat: toStoredChat(conv, adapter.id, externalId, title, Date.now()),
      ...(force ? {} : { unlessNewerThanMs: COPY_POLICY.duplicateWindowMs }),
    });
  } catch {
    /* nothing to do */
  }
}

/**
 * A click of the person has just read a whole chat (measure, export, continue
 * in a new chat): if the chat is in a folder and copies are on, keep that
 * reading as its copy. No extra request to the site.
 */
export async function keepCopyFromRead(adapter: PlatformAdapter, externalId: string, conv: Conversation) {
  try {
    if (normalizeCopyMode(await copyModeItem.getValue()) !== "on") return;
    const saved = findChat(await loadData(), adapter.id, externalId);
    if (!saved || conv.partial) return;
    await storeRequest({ op: "save", chat: toStoredChat(conv, adapter.id, externalId, saved.title, Date.now()) });
  } catch {
    /* nothing to do */
  }
}

export function useCopyMode(): [CopyMode | null, (m: CopyMode) => void] {
  const [mode, setMode] = useState<CopyMode | null>(null);
  useEffect(() => {
    copyModeItem.getValue().then((v) => setMode(normalizeCopyMode(v)));
    return copyModeItem.watch((v) => setMode(normalizeCopyMode(v)));
  }, []);
  return [mode, (m) => void copyModeItem.setValue(m)];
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

export function useCopies(
  adapter: PlatformAdapter,
  data: EntropiaData | null,
  chatId: string | null,
  /** False while the search feature is switched off: nothing is copied or asked. */
  enabled: boolean,
) {
  const [mode, setMode] = useCopyMode();
  const [asking, setAsking] = useState(false);
  const previous = useRef<EntropiaData | null>(null);
  // Chats that came in while the question was open: copied if the answer is yes.
  const waiting = useRef<{ externalId: string; title: string }[]>([]);

  // Chats added to or removed from the folders.
  useEffect(() => {
    if (!data || !enabled) return;
    const before = previous.current;
    previous.current = data;
    if (mode === null || mode === "off") return;
    const { added, removed } = diffChats(before, data);
    if (mode === "ask") {
      const mine = added.filter((c) => c.platform === adapter.id);
      if (added.length) setAsking(true);
      waiting.current.push(...mine.map((c) => ({ externalId: c.externalId, title: c.title })));
      return;
    }
    if (COPY_POLICY.deleteWhenUnfiled) {
      for (const c of removed) {
        void storeRequest({ op: "remove", platform: c.platform, externalId: c.externalId }).catch(() => {});
      }
    }
    for (const c of added) {
      if (c.platform === adapter.id) void saveCopy(adapter, c.externalId, c.title);
    }
  }, [data, mode, enabled]);

  // The open chat is saved: ask once if undecided. It is not read here.
  const open = data && chatId ? findChat(data, adapter.id, chatId) : undefined;
  useEffect(() => {
    if (enabled && open && mode === "ask") setAsking(true);
  }, [mode, open?.externalId, enabled]);

  const answer = (yes: boolean) => {
    setAsking(false);
    setMode(yes ? "on" : "off");
    if (!yes) return;
    const todo = [...waiting.current];
    if (open && !todo.some((w) => w.externalId === open.externalId)) todo.push({ externalId: open.externalId, title: open.title });
    for (const w of todo) void saveCopy(adapter, w.externalId, w.title);
    waiting.current = [];
  };
  return { mode, asking: asking && mode === "ask", answer };
}

/** The one-time question. */
export function CopyPrompt({ answer }: { answer: (yes: boolean) => void }) {
  return (
    <div class="copy-prompt" role="alertdialog" aria-label={t("copyHelpLabel")}>
      <p>{t("copyPromptText")}</p>
      <div class="copy-prompt-buttons">
        <button type="button" class="small primary" onClick={() => answer(true)}>
          {t("copyPromptYes")}
        </button>
        <button type="button" class="small" onClick={() => answer(false)}>
          {t("copyPromptNo")}
        </button>
      </div>
    </div>
  );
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
