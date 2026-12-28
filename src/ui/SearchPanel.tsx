// SPDX-License-Identifier: GPL-3.0-only
/**
 * Search in the panel (KAN-47): title matches and, when copies are on,
 * matches inside the saved chats. Narrowed by platform and by folder. The
 * excerpts come from the local database; nothing is sent anywhere.
 */
import { useEffect, useMemo, useState } from "preact/hooks";
import type { EntropiaData } from "@/lib/model";
import type { PlatformAdapter } from "@/lib/platforms/types";
import { platforms } from "@/lib/platforms";
import { flattenFolders, folderPath } from "@/lib/tree";
import { t } from "@/lib/i18n";
import { chatKey, type SearchHit } from "@/lib/search/model";
import { storeRequest } from "@/lib/search/client";
import { splitHighlight } from "@/lib/search/query";
import { type Scope, contentResults, scopedKeys, titleMatches } from "@/lib/search/panel";
import { useCopyMode } from "./Copies";
import { PlatformBadge, chatHref, chatLinkProps, isCurrent } from "./chat-links";

const DEBOUNCE_MS = 200;

/** Folder picker that sits next to the search field. */
export function FolderScope({
  data,
  scope,
  onChange,
}: {
  data: EntropiaData;
  scope: Scope;
  onChange: (s: Scope) => void;
}) {
  return (
    <select
      class="search-folder"
      aria-label={t("searchFolderFilter")}
      value={scope.folderId ?? ""}
      onChange={(e) => onChange({ ...scope, folderId: e.currentTarget.value || null })}
    >
      <option value="">{t("searchAllFolders")}</option>
      {flattenFolders(data).map(({ folder, depth }) => (
        <option key={folder.id} value={folder.id}>
          {"\u00a0\u00a0".repeat(depth) + folder.name}
        </option>
      ))}
    </select>
  );
}

/** Platform chips: all, or one of them. */
function PlatformChips({ scope, onChange }: { scope: Scope; onChange: (s: Scope) => void }) {
  const chip = (platform: Scope["platform"], label: string) => (
    <button
      type="button"
      key={platform ?? "all"}
      class={scope.platform === platform ? "chip on" : "chip"}
      aria-pressed={scope.platform === platform}
      onClick={() => onChange({ ...scope, platform })}
    >
      {label}
    </button>
  );
  return (
    <div class="chips">
      {chip(null, t("searchAllPlatforms"))}
      {Object.values(platforms).map((p) => chip(p.id, p.name))}
    </div>
  );
}

/** Excerpt with the matching words marked. */
function Snippet({ text }: { text: string }) {
  return (
    <span class="result-snippet">
      {splitHighlight(text).map((p, i) => (p.match ? <mark key={i}>{p.text}</mark> : p.text))}
    </span>
  );
}

type Inside = { state: "idle" } | { state: "ok"; hits: SearchHit[] } | { state: "error" };

/** Matches inside the copies, for the current query and scope; waits a moment while typing. */
function useInside(data: EntropiaData, query: string, scope: Scope, enabled: boolean): Inside {
  const [inside, setInside] = useState<Inside>({ state: "idle" });
  // The folder filter depends on which chats are in which folder.
  const keys = useMemo(() => scopedKeys(data, scope), [data, scope.folderId, scope.platform]);
  const keysSig = keys ? keys.join("|") : "";
  useEffect(() => {
    if (!enabled) return setInside({ state: "idle" });
    let live = true;
    const timer = setTimeout(() => {
      storeRequest({ op: "search", filter: { query, ...(scope.platform ? { platforms: [scope.platform] } : {}), ...(keys ? { keys } : {}) } })
        .then(({ hits }) => live && setInside({ state: "ok", hits }))
        .catch(() => live && setInside({ state: "error" }));
    }, DEBOUNCE_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [enabled, query, scope.platform, keysSig]);
  return inside;
}

export function SearchResults({
  data,
  query,
  scope,
  onScope,
  chatId,
  adapter,
}: {
  data: EntropiaData;
  query: string;
  scope: Scope;
  onScope: (s: Scope) => void;
  chatId: string | null;
  adapter: PlatformAdapter;
}) {
  const [mode] = useCopyMode();
  const titles = titleMatches(data, query, scope);
  // Turning copies off only stops new copies: the ones already saved are still searched.
  const inside = useInside(data, query, scope, mode !== null);
  // With copies off, the hint is only needed while there are none to search.
  const [copyCount, setCopyCount] = useState<number | null>(null);
  useEffect(() => {
    if (mode === null || mode === "on") return;
    let live = true;
    storeRequest({ op: "stats" })
      .then((st) => live && setCopyCount(st.chats))
      .catch(() => live && setCopyCount(null));
    return () => {
      live = false;
    };
  }, [mode]);
  const content =
    inside.state === "ok"
      ? contentResults(data, inside.hits, new Set(titles.map((c) => chatKey(c.platform, c.externalId))))
      : [];

  const row = (c: (typeof titles)[number], snippet?: string) => (
    <li key={c.id} class={isCurrent(c, adapter, chatId) ? "current" : undefined}>
      <a href={chatHref(c, adapter)} title={c.title || c.url} {...chatLinkProps(c, adapter)}>
        <span class="result-title">
          {c.title || t("untitledChat")}
          <PlatformBadge chat={c} adapter={adapter} />
        </span>
        {snippet !== undefined && <Snippet text={snippet} />}
        <span class="result-path">
          {c.folderId === null ? t("noFolderShort") : folderPath(data, c.folderId).join(" / ")}
        </span>
      </a>
    </li>
  );

  return (
    <div class="search-results" aria-label={t("searchResults")}>
      <PlatformChips scope={scope} onChange={onScope} />
      {titles.length > 0 && (
        <section>
          <h3 class="result-heading">{t("searchTitles", String(titles.length))}</h3>
          <ul class="results">{titles.map((c) => row(c))}</ul>
        </section>
      )}
      {content.length > 0 && (
        <section>
          <h3 class="result-heading">{t("searchInside", String(content.length))}</h3>
          <ul class="results">{content.map((r) => row(r.chat, r.snippet))}</ul>
        </section>
      )}
      {titles.length === 0 && content.length === 0 && (
        <>
          <p class="empty">{t("noResults")}</p>
          <p class="hint">{t("searchOnlySaved")}</p>
        </>
      )}
      {mode !== null && mode !== "on" && copyCount === 0 && (
        <p class="hint">{t("searchCopiesOff")}</p>
      )}
      {inside.state === "error" && <p class="hint">{t("searchUnavailable")}</p>}
    </div>
  );
}
