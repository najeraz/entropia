// SPDX-License-Identifier: GPL-3.0-only
/**
 * Copies of saved chats for searching inside them (KAN-46). Applies the rules
 * in lib/search/copies.ts: a chat put in a folder gets a copy (after the
 * person agreed once), the copy is refreshed when the chat is opened, and it
 * is deleted when the chat leaves the folders.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import type { EntropiaData } from "@/lib/model";
import type { PlatformAdapter } from "@/lib/platforms/types";
import { findChat } from "@/lib/tree";
import { t } from "@/lib/i18n";
import {
  COPY_POLICY,
  type CopyMode,
  copyModeItem,
  diffChats,
  needsRefresh,
  normalizeCopyMode,
  toStoredChat,
} from "@/lib/search/copies";
import { storeRequest } from "@/lib/search/client";

/** Reads the chat from its platform and stores its copy. Failures are silent: the next open tries again. */
async function saveCopy(adapter: PlatformAdapter, externalId: string, title: string) {
  try {
    const conv = await adapter.fetchConversation(externalId);
    await storeRequest({
      op: "save",
      chat: toStoredChat(conv, adapter.id, externalId, title, Date.now()),
      unlessNewerThanMs: COPY_POLICY.duplicateWindowMs,
    });
  } catch {
    /* nothing to do */
  }
}

/** Platforms that can only be read from the page scroll it to load the chat, so they are not read on open. */
const canReadAnyChat = (adapter: PlatformAdapter) => !adapter.readsOpenChatOnly;

export function useCopyMode(): [CopyMode | null, (m: CopyMode) => void] {
  const [mode, setMode] = useState<CopyMode | null>(null);
  useEffect(() => {
    copyModeItem.getValue().then((v) => setMode(normalizeCopyMode(v)));
    return copyModeItem.watch((v) => setMode(normalizeCopyMode(v)));
  }, []);
  return [mode, (m) => void copyModeItem.setValue(m)];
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

  // The open chat is saved: ask once if undecided, and refresh its copy if it is old.
  const open = data && chatId ? findChat(data, adapter.id, chatId) : undefined;
  useEffect(() => {
    if (!enabled || !open || mode === null || mode === "off") return;
    if (mode === "ask") {
      setAsking(true);
      return;
    }
    if (!canReadAnyChat(adapter)) return;
    let live = true;
    storeRequest({ op: "savedAt", platform: adapter.id, externalId: open.externalId })
      .then(({ savedAt }) => {
        if (live && needsRefresh(savedAt, Date.now())) return saveCopy(adapter, open.externalId, open.title);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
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

/** Switch, numbers and actions for the copies, shown in the help window. */
export function CopySettings({
  adapter,
  data,
}: {
  adapter: PlatformAdapter;
  data: EntropiaData | null;
}) {
  const [mode, setMode] = useCopyMode();
  const [count, setCount] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [progress, setProgress] = useState<{ n: number; total: number } | "done" | null>(null);
  const refresh = () =>
    storeRequest({ op: "stats" })
      .then((s) => setCount(s.chats))
      .catch(() => setCount(null));
  useEffect(() => void refresh(), []);

  // Saved chats of this site that have no copy yet (not possible where chats can only be read from their page).
  const backfill = async () => {
    if (!data) return;
    const mine = Object.values(data.items).filter((i) => i.kind === "chat" && i.platform === adapter.id);
    let n = 0;
    setProgress({ n, total: mine.length });
    for (const c of mine) {
      if (c.kind !== "chat") continue;
      const { savedAt } = await storeRequest({ op: "savedAt", platform: adapter.id, externalId: c.externalId }).catch(() => ({ savedAt: null }));
      if (savedAt === null) {
        await saveCopy(adapter, c.externalId, c.title);
        await new Promise((r) => setTimeout(r, 400));
      }
      setProgress({ n: ++n, total: mine.length });
    }
    setProgress("done");
    void refresh();
  };

  const deleteAll = async () => {
    setConfirming(false);
    await storeRequest({ op: "clear" }).catch(() => {});
    void refresh();
  };

  return (
    <div class="copy-settings">
      <label class="feature">
        <input
          type="checkbox"
          role="switch"
          checked={mode === "on"}
          onChange={(e) => setMode(e.currentTarget.checked ? "on" : "off")}
        />
        <span class="feature-text">
          <strong>{t("copyHelpLabel")}</strong>
          <span class="hint">{t("copyHelpDesc")}</span>
        </span>
      </label>
      {count !== null && <p class="hint">{t("copyStats", String(count))}</p>}
      {mode === "on" && canReadAnyChat(adapter) && (
        <p>
          <button type="button" class="small" disabled={typeof progress === "object" && progress !== null} onClick={backfill}>
            {t("copyBackfill", adapter.site)}
          </button>
          {typeof progress === "object" && progress !== null && (
            <span class="hint"> {t("copyBackfillProgress", [String(progress.n), String(progress.total)])}</span>
          )}
          {progress === "done" && <span class="hint"> {t("copyBackfillDone")}</span>}
        </p>
      )}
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
