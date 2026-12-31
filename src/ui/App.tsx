// SPDX-License-Identifier: GPL-3.0-only
/**
 * Floating panel: tree of folders and subfolders (create, rename, delete),
 * saved chats in each folder (open, remove) and a picker to put the open chat
 * in a folder or take it out. Chats and folders move by drag and drop (native
 * HTML5). Simple, provisional layout: the final design is done separately. A
 * search box at the top finds saved chats by title and by their text (when
 * copies are saved). The open chat or any
 * saved chat can be exported to Markdown (download) or PDF (the extension's
 * print page).
 *
 * The same panel serves every platform (claude.ai, chatgpt.com): folders are
 * shared and each chat carries its platform. Chats from another platform are
 * labeled with its name and open in a new tab.
 */
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { type PendingExport, savePending, takePending } from "../lib/pending-export";
import type { ChatItem, EntropiaData, Folder, Id } from "@/lib/model";
import type { ChatRef } from "@/lib/tree";
import type { ChatTracker } from "@/lib/chat-tracker";
import type { PlatformAdapter } from "@/lib/platforms/types";
import { platforms } from "@/lib/platforms";
import { browser } from "#imports";
import { COPILOT_OPEN_MESSAGE, COPILOT_STATUS_MESSAGE } from "@/lib/copilot-site";
import { GEMINI_OPEN_MESSAGE, GEMINI_STATUS_MESSAGE } from "@/lib/gemini-site";
import { GROK_OPEN_MESSAGE, GROK_STATUS_MESSAGE } from "@/lib/grok-site";
import { loadData, update, watchData } from "@/lib/storage";
import {
  type DragRef,
  assignChat,
  canDrop,
  childFolders,
  createFolder,
  deleteFolder,
  drop,
  findChat,
  flattenFolders,
  folderPath,
  itemsIn,
  renameFolder,
  unassignChat,
  updateChatTitle,
} from "@/lib/tree";
import { t } from "@/lib/i18n";
import {
  type ExportFormat,
  download,
  fileName,
  toMarkdown,
} from "@/lib/export";
import { bulkAllEntries, bulkEntries } from "@/lib/bulk-plan";
import { companionInstalled } from "@/lib/companion-status";
import { bulkDownloadPage } from "@/lib/companion-protocol";
import { BulkDownload } from "./BulkDownload";
import { LogoSpinner } from "./LogoSpinner";
import { exportLabels } from "@/lib/export-labels";
import { requestPrint } from "@/lib/print";
import { type ChatLevel, type ChatSize, formatTokens } from "@/lib/long-chat";
import {
  type LiveState,
  type Seen,
  accumulate,
  advance,
  readPage,
  sizeOf,
  stateFromConversation,
  stateFromPage,
} from "@/lib/long-chat-live";
import { loadLive, saveLive } from "@/lib/long-chat-store";
import { type OpenChat, onOpenChat, onOpenPanel, onPanelStatus } from "@/lib/toolbar";
import { shortDate } from "@/lib/short-date";
import { type MenuIcon, menuIconSvg } from "@/lib/menu-icons";
import { panelExpandedItem, panelOpenItem, panelWidthItem, onlyThisSiteItem } from "@/lib/panel-state";
import { chatsOfSite } from "@/lib/site-filter";
import { clampPanelWidth, pushAmount, pushPage } from "@/lib/page-push";
import { startHintApplies, startHintItem, startSeedItem } from "@/lib/starter";
import {
  BackupError,
  backupFileName,
  mergeBackup,
  parseBackup,
  parseBackupCopies,
  toBackupJson,
} from "@/lib/backup";
import {
  chatFromLink,
  dropEffectFor,
  firstUri,
  GROK_DRAG_TYPE,
  hasLink,
  titleFromLinkText,
} from "@/lib/native-drag";
import { MigrateButton } from "./Migrate";
import { watchSiteTheme } from "@/lib/site-theme";
import { HelpWindow, useFeatures } from "./Help";
import type { Features } from "@/lib/features";
import { ArrivalNotice, useArrival } from "./MigrationArrival";
import { chatKey } from "@/lib/search/model";
import { exportAllCopies, importAllCopies } from "@/lib/search/transfer";
import { storeRequest } from "@/lib/search/client";
import { type CopyDates, keepCopyFromRead, saveCopy, useCopyCleanup, useCopyDates } from "./Copies";
import { PlatformBadge, chatHref, chatLinkProps, isCurrent } from "./chat-links";
import { FolderScope, SearchResults } from "./SearchPanel";
import { type Scope, emptyScope } from "@/lib/search/panel";
import iconSvg from "../../design/logo/icon/2d/icon.svg?raw";

function useChatId(tracker: ChatTracker) {
  const [id, setId] = useState(tracker.current);
  useEffect(() => tracker.subscribe(setId), [tracker]);
  return id;
}

function useData() {
  const [data, setData] = useState<EntropiaData | null>(null);
  useEffect(() => {
    loadData().then(setData);
    return watchData(setData);
  }, []);
  return data;
}

/** Which row the user is editing right now (only one at a time). */
type Editing =
  | { kind: "create"; parentId: Id | null }
  | { kind: "rename"; id: Id }
  | { kind: "delete"; id: Id }
  | null;

type ExportState =
  | { status: "idle" }
  | { status: "opening" }
  | { status: "busy" }
  | { status: "partial" }
  | { status: "error"; message: string };

interface Exporter {
  state: ExportState;
  /** Downloads the chat from the platform and exports it in the requested format. */
  run: (
    externalId: string,
    format: ExportFormat,
    fallbackTitle?: string,
    savedUrl?: string,
  ) => Promise<void>;
  /** Exports a chat this page has already opened (see `pending-export`). */
  runPending: (p: PendingExport) => Promise<void>;
}

function useExporter(adapter: PlatformAdapter): Exporter {
  const [state, setState] = useState<ExportState>({ status: "idle" });
  const read = async (
    externalId: string,
    format: ExportFormat,
    fallbackTitle?: string,
  ) => {
    setState({ status: "busy" });
    try {
      const fetched = await adapter.fetchConversation(externalId);
      void keepCopyFromRead(adapter, externalId, fetched);
      const conv = {
        ...fetched,
        title: fetched.title || fallbackTitle || "",
      };
      if (format === "markdown") {
        const labels = exportLabels(conv);
        download(
          fileName(conv.title || labels.untitled, "md"),
          toMarkdown(conv, labels),
        );
      } else {
        await requestPrint(conv);
      }
      setState(conv.partial ? { status: "partial" } : { status: "idle" });
    } catch (e) {
      setState({
        status: "error",
        message: e instanceof Error ? e.message : String(e),
      });
    }
  };
  return {
    state,
    run: async (externalId, format, fallbackTitle, savedUrl) => {
      if (state.status === "busy" || state.status === "opening") return;
      const open = adapter.chatIdFromUrl(new URL(location.href));
      if (adapter.readsOpenChatOnly && open !== externalId) {
        // The chat can only be read while it is open: open it, and the page
        // that loads picks the request up once.
        setState({ status: "opening" });
        savePending({
          platform: adapter.id,
          externalId,
          format,
          title: fallbackTitle ?? "",
        });
        location.href = adapter.openUrl?.(savedUrl ?? adapter.chatUrl(externalId)) ?? adapter.chatUrl(externalId);
        return;
      }
      await read(externalId, format, fallbackTitle);
    },
    runPending: async (p) => {
      setState({ status: "opening" });
      // Wait for the chat to show up on the page (up to 20 s).
      for (let i = 0; i < 40; i++) {
        if (!adapter.isChatLoaded || adapter.isChatLoaded(document)) {
          await read(p.externalId, p.format, p.title);
          return;
        }
        await new Promise((r) => setTimeout(r, 500));
      }
      setState({ status: "error", message: "the chat did not load" });
    },
  };
}

/** Markdown / PDF buttons. */
function ExportMenu({
  exporter,
  externalId,
  fallbackTitle,
}: {
  exporter: Exporter;
  externalId: string;
  fallbackTitle?: string;
}) {
  const busy =
    exporter.state.status === "busy" || exporter.state.status === "opening";
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (!e.composedPath().includes(root.current as EventTarget)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("keydown", key, true);
    };
  }, [open]);
  const go = (format: ExportFormat) => {
    setOpen(false);
    void exporter.run(externalId, format, fallbackTitle);
  };
  return (
    <div class="foot-menu-wrap" ref={root}>
      <button
        type="button"
        class="foot-button"
        disabled={busy}
        title={t("exportChat")}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <MenuGlyph icon="import" />
        {t("exportShort")}
      </button>
      {open && (
        <div class="more-menu foot-menu" role="menu">
          <button type="button" role="menuitem" class="menu-item" onClick={() => go("markdown")}>
            <span class="menu-label">{t("exportMarkdown")}</span>
          </button>
          <button type="button" role="menuitem" class="menu-item" onClick={() => go("pdf")}>
            <span class="menu-label">{t("exportPdf")}</span>
          </button>
        </div>
      )}
    </div>
  );
}

/** Saves the open chat for searching, or updates its copy. Only chats in a folder can be saved. */
function SaveChatButton({
  filed,
  savedAt,
  onSave,
}: {
  filed: boolean;
  savedAt: number | null | undefined;
  onSave: () => Promise<boolean>;
}) {
  const [busy, setBusy] = useState(false);
  const saved = savedAt != null;
  return (
    <button
      type="button"
      class="foot-button"
      disabled={!filed || busy}
      title={!filed ? t("copyFileFirst") : saved ? t("copyUpdateChat") : t("copySaveOpenChat")}
      onClick={async () => {
        setBusy(true);
        try {
          await onSave();
        } finally {
          setBusy(false);
        }
      }}
    >
      <MenuGlyph icon="saved" />
      {t(saved ? "footerUpdate" : "footerSave")}
    </button>
  );
}

/** Text field that saves on Enter and cancels on Escape. */
function NameInput({
  initial,
  onSave,
  onCancel,
}: {
  initial: string;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  const save = () => (value.trim() ? onSave(value) : onCancel());
  return (
    <form
      class="name-form"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <input
        ref={ref}
        class="name-input"
        type="text"
        value={value}
        placeholder={t("folderNamePlaceholder")}
        aria-label={t("folderNamePlaceholder")}
        maxLength={120}
        onInput={(e) => setValue(e.currentTarget.value)}
        onKeyDown={(e) => {
          // Keep the platform from receiving keystrokes while typing here.
          e.stopPropagation();
          if (e.key === "Escape") onCancel();
        }}
      />
      <button type="submit" class="small">
        {t("save")}
      </button>
      <button type="button" class="small ghost" onClick={onCancel}>
        {t("cancel")}
      </button>
    </form>
  );
}

/**
 * Pseudo-target for the "+ New folder" button: dropping a chat there creates a
 * folder holding it. Never a real folder id.
 */
const NEW_FOLDER = "@new-folder";

/**
 * Drag and drop state and handlers. The dragged reference lives here, not in
 * dataTransfer, because the browser does not let dragover read it. Chats
 * dragged from the site's own chat list are accepted too: they are recognised
 * by the link's href (see useSiteChatDrag).
 */
interface Dnd {
  dragging: DragRef | null;
  /** Highlighted drop target; null = top level; undefined = none. */
  over: Id | null | undefined;
  sourceProps: (ref: DragRef, label: string) => Record<string, unknown>;
  targetProps: (target: Id | null) => Record<string, unknown>;
  /** Drag and drop handlers of the "+ New folder" button. */
  newFolderProps: Record<string, unknown>;
  /** Clears the highlight (the pointer left the panel). */
  clearOver: () => void;
  /** Starts or ends a drag that did not start in the panel. */
  setExternal: (ref: DragRef | null) => void;
  /** Pointer drag: highlights the folder under the pointer if it accepts `ref`. */
  hoverAt: (target: Id | null | undefined, ref: DragRef) => void;
  /** Pointer drag: drops `ref` on `target` and ends the drag. */
  dropOn: (ref: DragRef, target: Id | null | undefined) => void;
}

/** Chat carried in dataTransfer (e.g. a link dragged in from another window). */
function chatFromTransfer(dt: DataTransfer | null): DragRef | null {
  if (!dt) return null;
  const grokId = dt.getData(GROK_DRAG_TYPE);
  if (/^[0-9a-f-]{8,}$/i.test(grokId))
    return {
      kind: "chat",
      chat: {
        platform: "grok",
        externalId: grokId,
        url: platforms.grok.chatUrl(grokId),
        title: grokRowTitle,
      },
    };
  const href =
    firstUri(dt.getData("text/uri-list")) ?? dt.getData("text/plain").trim();
  if (!href) return null;
  const html = dt.getData("text/html");
  const text = html
    ? (new DOMParser().parseFromString(html, "text/html").body.textContent ??
      "")
    : "";
  const chat = chatFromLink(href, text, location.href);
  return chat ? { kind: "chat", chat } : null;
}

function useDnd(
  data: EntropiaData | null,
  /** `created`: the target is a folder made by the drop (to name it). */
  onDropped: (target: Id | null, created: boolean) => void,
): Dnd {
  const [dragging, setDragging] = useState<DragRef | null>(null);
  const [over, setOver] = useState<Id | null | undefined>(undefined);
  const end = () => {
    setDragging(null);
    setOver(undefined);
  };
  const accepts = (
    ref: DragRef,
    target: Id | null | undefined,
  ): target is Id | null =>
    target !== undefined &&
    !!data &&
    (target === NEW_FOLDER
      ? ref.kind === "chat" || ref.kind === "item"
      : canDrop(data, ref, target));
  /** Applies the drop; on the new-folder button it makes the folder first. */
  const run = (ref: DragRef, target: Id | null) => {
    let created: Id | null = null;
    return update((d) => {
      if (target !== NEW_FOLDER) return drop(d, ref, target);
      const [withFolder, folder] = createFolder(d, t("newFolder"), null);
      created = folder.id;
      return drop(withFolder, ref, folder.id);
    }).then(() => onDropped(created ?? target, created !== null));
  };
  return {
    dragging,
    over,
    clearOver: () => setOver(undefined),
    setExternal: (ref) => (ref ? setDragging(ref) : end()),
    hoverAt: (target, ref) =>
      setOver(accepts(ref, target) ? target : undefined),
    dropOn: (ref, target) => {
      end();
      if (accepts(ref, target)) run(ref, target);
    },
    sourceProps: (ref, label) => ({
      draggable: true,
      onDragStart: (e: DragEvent) => {
        e.stopPropagation();
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", label);
        }
        // Changing the DOM inside dragstart can cancel the drag in Chrome.
        setTimeout(() => setDragging(ref), 0);
      },
      onDragEnd: end,
    }),
    newFolderProps: {
      "data-drop-new": "",
      onDragOver: (e: DragEvent) => {
        const dt = e.dataTransfer;
        const unknownLink = !dragging && !!dt && hasLink([...dt.types]);
        if (dragging ? !accepts(dragging, NEW_FOLDER) : !unknownLink) return;
        e.preventDefault();
        e.stopPropagation();
        if (dt) {
          const internal = dragging?.kind === "item";
          dt.dropEffect = internal ? "move" : dropEffectFor(dt.effectAllowed);
        }
        setOver(NEW_FOLDER);
      },
      onDragLeave: () => setOver((o) => (o === NEW_FOLDER ? undefined : o)),
      onDrop: (e: DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const ref = dragging ?? chatFromTransfer(e.dataTransfer);
        end();
        if (ref && accepts(ref, NEW_FOLDER)) run(ref, NEW_FOLDER);
      },
    },
    targetProps: (target) => ({
      // Lets the pointer drag find the folder under the pointer.
      "data-drop-folder": target ?? "",
      onDragOver: (e: DragEvent) => {
        const dt = e.dataTransfer;
        // With no known drag it may be a link from another window: accept it
        // on any folder and check it on drop.
        const unknownLink = !dragging && !!dt && hasLink([...dt.types]);
        if (!dragging && !unknownLink) return;
        // The innermost target decides, even when it refuses, so the outer
        // folder is not highlighted while passing over one that does not fit.
        e.stopPropagation();
        const ok = dragging
          ? !!data && canDrop(data, dragging, target)
          : target !== null && !!data?.folders[target];
        if (ok) {
          e.preventDefault();
          if (dt) {
            const internal =
              dragging?.kind === "folder" || dragging?.kind === "item";
            dt.dropEffect = internal ? "move" : dropEffectFor(dt.effectAllowed);
          }
          setOver(target);
        } else {
          setOver(undefined);
        }
      },
      onDrop: (e: DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const ref = dragging ?? chatFromTransfer(e.dataTransfer);
        end();
        if (ref) run(ref, target);
      },
    }),
  };
}

/** Title of the Grok list row being dragged (the drag data has only the id). */
let grokRowTitle = "";

/** Minimum movement (px) before pressing a link counts as a drag. */
const DRAG_THRESHOLD = 6;

/** Is this node part of Entropía's own UI? */
const isOwnUi = (n: EventTarget) =>
  n instanceof Element && n.localName === "entropia-root";

/**
 * Chat link where a gesture started: an <a> in the event path, or else a chat
 * link inside the element that started it. The second case covers sites that
 * make the whole row draggable (claude.ai's list item) rather than the link.
 */
function chatInEvent(
  e: Event,
): { chat: ChatRef; link: HTMLAnchorElement } | null {
  const path = e.composedPath();
  if (path.some(isOwnUi)) return null;
  const fromLink = (link: HTMLAnchorElement) => {
    const text =
      link.innerText || link.title || link.getAttribute("aria-label") || "";
    const chat = chatFromLink(link.href, text, location.href);
    return chat ? { chat, link } : null;
  };
  const a = path.find(
    (n): n is HTMLAnchorElement => n instanceof HTMLAnchorElement && !!n.href,
  );
  if (a) return fromLink(a);
  if (!(e.target instanceof Element)) return null;
  for (const link of e.target.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    const found = fromLink(link);
    if (found) return found;
  }
  return null;
}

/**
 * Drags that start on a chat link of the site (sidebar, recents, project
 * lists) and end on a folder of the panel. Two paths, because sites differ:
 *
 * - Pointer drag: chatgpt.com marks its links draggable="false" and sorts
 *   with pointer events, so there is no HTML5 drag at all. After a few pixels
 *   of movement a label with the chat title follows the pointer, the folder
 *   under it is highlighted, and releasing drops the chat there.
 * - Native HTML5 drag: claude.ai makes its rows draggable. Once that drag
 *   starts, Chrome sends pointercancel and the pointer drag stops, so the
 *   chat is handed to useDnd and the panel's HTML5 drop handles it.
 *
 * Only listens: the site's own events are never cancelled, except the click
 * right after a pointer drop, so the dragged chat does not open.
 */
function useSiteChatDrag(
  dnd: Dnd,
  /** Any element of the panel's shadow root, to reach the drop targets. */
  anchor: { current: Element | null },
  openPanel: () => void,
  /** Receives the site's link being dragged, so its row is never hidden. */
  source: { current: Element | null },
) {
  const latest = useRef(dnd);
  latest.current = dnd;
  useEffect(() => {
    let start: { x: number; y: number; chat: ChatRef; id: number } | null =
      null;
    let pointerRef: DragRef | null = null;
    let pointerTarget: Id | null | undefined;
    let native = false;

    const resetPointer = () => {
      start = null;
      if (pointerRef) document.documentElement.style.removeProperty("cursor");
      pointerRef = null;
      pointerTarget = undefined;
    };
    const shadow = () => {
      const root = anchor.current?.getRootNode();
      return root instanceof ShadowRoot ? root : null;
    };
    const inside = (el: Element | null | undefined, x: number, y: number) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return (
        r.width > 0 &&
        x >= r.left &&
        x <= r.right &&
        y >= r.top &&
        y <= r.bottom
      );
    };
    /**
     * Folder of the panel under the point, by geometry rather than hit
     * testing: claude.ai covers the whole page with its own invisible layer
     * while dragging (data-drag-chrome), so elementFromPoint never reaches
     * the panel. Targets come in document order, so the last one that
     * contains the point is the innermost folder.
     */
    const folderAt = (x: number, y: number): Id | null | undefined => {
      const root = shadow();
      if (!root) return undefined;
      const insideHere = (el: Element | null) => inside(el, x, y);
      if (insideHere(root.querySelector("[data-drop-new]"))) return NEW_FOLDER;
      if (insideHere(root.querySelector("button.toggle"))) {
        openPanel();
        return undefined;
      }
      // Folders scrolled out of the list still have boxes outside it.
      if (!insideHere(root.querySelector(".panel-body"))) return undefined;
      let hit: Element | null = null;
      for (const el of root.querySelectorAll("[data-drop-folder]"))
        if (insideHere(el)) hit = el;
      if (!hit) return undefined;
      return hit.getAttribute("data-drop-folder") || null;
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)
        return;
      if (!e.isPrimary || e.pointerType === "touch") return;
      const found = chatInEvent(e);
      if (!found) return;
      start = { x: e.clientX, y: e.clientY, chat: found.chat, id: e.pointerId };
      source.current = found.link;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id || native) return;
      if (!pointerRef) {
        if (
          Math.hypot(e.clientX - start.x, e.clientY - start.y) < DRAG_THRESHOLD
        )
          return;
        pointerRef = { kind: "chat", chat: start.chat };
        latest.current.setExternal(pointerRef);
        document.documentElement.style.setProperty("cursor", "grabbing");
      }
      window.getSelection()?.removeAllRanges();
      pointerTarget = folderAt(e.clientX, e.clientY);
      latest.current.hoverAt(pointerTarget, pointerRef);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      const ref = pointerRef;
      const target = folderAt(e.clientX, e.clientY) ?? pointerTarget;
      resetPointer();
      if (!ref) return;
      latest.current.dropOn(ref, target);
      // The click that follows the release must not open the dragged chat.
      const stop = (ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      window.addEventListener("click", stop, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", stop, true), 0);
    };
    const onPointerCancel = () => {
      // Also sent when a native drag starts: that path keeps the reference.
      if (pointerRef && !native) latest.current.setExternal(null);
      resetPointer();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && pointerRef) {
        latest.current.setExternal(null);
        resetPointer();
      }
    };
    const onDragStart = (e: DragEvent) => {
      // Grok's rows are buttons with no link and Grok stops this event: only
      // note the row's title now; the chat id is read when it is dropped.
      if (location.hostname === "grok.com") {
        const path = e.composedPath();
        const row = path.find((n): n is HTMLButtonElement => n instanceof HTMLButtonElement);
        if (row && !path.some(isOwnUi)) grokRowTitle = titleFromLinkText(row.innerText);
      }
      const found = chatInEvent(e);
      if (!found) return;
      const { chat } = found;
      source.current = found.link;
      // Decide once the site has handled the event: drag libraries cancel the
      // native drag to run their own, and then the pointer drag carries on.
      // (Changing the DOM inside dragstart can also cancel the drag in Chrome.)
      setTimeout(() => {
        if (e.defaultPrevented) return;
        native = true;
        resetPointer();
        latest.current.setExternal({ kind: "chat", chat });
      }, 0);
    };
    const onDragEnd = () => {
      if (!native) return;
      native = false;
      if (latest.current.dragging?.kind === "chat")
        latest.current.setExternal(null);
    };

    const listeners: [string, (e: never) => void][] = [
      ["pointerdown", onPointerDown],
      ["pointermove", onPointerMove],
      ["pointerup", onPointerUp],
      ["pointercancel", onPointerCancel],
      ["keydown", onKeyDown],
      ["dragstart", onDragStart],
      ["dragend", onDragEnd],
    ];
    for (const [type, fn] of listeners)
      window.addEventListener(type, fn as EventListener, true);
    return () => {
      for (const [type, fn] of listeners)
        window.removeEventListener(type, fn as EventListener, true);
    };
  }, []);
}

interface TreeProps {
  data: EntropiaData;
  chatId: string | null;
  editing: Editing;
  setEditing: (e: Editing) => void;
  collapsed: Set<Id>;
  toggle: (id: Id) => void;
  dnd: Dnd;
  exporter: Exporter;
  adapter: PlatformAdapter;
  features: Features;
  /** "Download folder": starts a bulk download of this folder. */
  onBulk: (folderId: Id) => void;
  /** Key of the chat the bulk save is on right now, shown with a spinner in place of its mark. */
  bulkCurrent: string | null;
  /** Null while the copies are not known, or with search switched off. */
  copyDates: CopyDates | null;
  /** Show only the chats of the site the panel is on (folders always stay). */
  onlyThisSite: boolean;
}

function FolderList({ parentId, ...p }: TreeProps & { parentId: Id | null }) {
  const folders = childFolders(p.data, parentId);
  const creatingHere =
    p.editing?.kind === "create" && p.editing.parentId === parentId;
  if (folders.length === 0 && !creatingHere) return null;
  return (
    <ul class="tree">
      {folders.map((f) => (
        <FolderNode key={f.id} folder={f} {...p} />
      ))}
      {creatingHere && (
        <li>
          <NameInput
            initial=""
            onSave={async (name) => {
              await update((d) => createFolder(d, name, parentId)[0]);
              p.setEditing(null);
            }}
            onCancel={() => p.setEditing(null)}
          />
        </li>
      )}
    </ul>
  );
}

function FolderNode({ folder, ...p }: TreeProps & { folder: Folder }) {
  const { data, editing, setEditing } = p;
  // The download action only exists while the Bulk Download companion is installed.
  const [hasCompanion, setHasCompanion] = useState(false);
  const checkCompanion = () => void companionInstalled().then(setHasCompanion);
  const isOpen = !p.collapsed.has(folder.id);
  const chats = chatsOfSite(
    itemsIn(data, folder.id).filter((i): i is ChatItem => i.kind === "chat"),
    p.adapter.id,
    p.onlyThisSite,
  );
  const hasContent =
    chats.length > 0 || childFolders(data, folder.id).length > 0;
  const renaming = editing?.kind === "rename" && editing.id === folder.id;
  const deleting = editing?.kind === "delete" && editing.id === folder.id;
  const { dnd } = p;
  const isDragged =
    dnd.dragging?.kind === "folder" && dnd.dragging.id === folder.id;
  const preview =
    dnd.dragging?.kind === "chat" && dnd.over === folder.id
      ? dnd.dragging.chat
      : null;
  const rowClass = [
    "row",
    dnd.over === folder.id && "drop-target",
    // Folders that accept what is being dragged light up their marker.
    dnd.dragging && canDrop(data, dnd.dragging, folder.id) && "can-drop",
    isDragged && "dragging",
  ]
    .filter(Boolean)
    .join(" ");

  /** Entries of a saved chat's "⋯" menu. */
  const chatEntries = (c: ChatItem): MenuEntry[] => {
    const remove: MenuEntry[] = [
      "separator",
      {
        label: t("removeFromFolder"),
        icon: "folderRemove",
        onSelect: () => update((d) => unassignChat(d, c.platform, c.externalId)),
      },
    ];
    const site = platforms[c.platform]?.name ?? c.platform;
    // A chat can only be read from its own site: offer the way there instead of dead entries.
    if (c.platform !== p.adapter.id) {
      return [
        {
          label: t("openOnSite", site),
          icon: "go",
          note: p.features.search && p.features.export ? t("openOnSiteNote") : undefined,
          onSelect: () => void window.open(chatHref(c, p.adapter), "_blank", "noopener"),
        },
        ...remove,
      ];
    }
    const entries: MenuEntry[] = [];
    if (p.features.search) {
      const savedAt = p.copyDates?.[chatKey(c.platform, c.externalId)];
      // Only the open chat can be read on a site that reads it from the page.
      const closed = !!p.adapter.readsOpenChatOnly && p.chatId !== c.externalId;
      entries.push(
        { title: t("menuSearch") },
        {
          label: savedAt != null ? t("copyUpdateChat") : t("copySaveChat"),
          icon: "saved",
          detail: savedAt != null ? shortDate(savedAt) : undefined,
          disabled: closed,
          note: closed ? t("copyOpenFirst", site) : undefined,
          onSelect: () => void saveCopy(p.adapter, c.externalId, c.title),
        },
      );
    }
    if (p.features.export) {
      const { status } = p.exporter.state;
      const run = (format: ExportFormat): MenuAction => ({
        label: t(format === "pdf" ? "exportPdf" : "exportMarkdown"),
        icon: "file",
        disabled: status === "busy" || status === "opening",
        onSelect: () => void p.exporter.run(c.externalId, format, c.title, c.url),
      });
      entries.push({ title: t("chatMenuExport") }, run("markdown"), run("pdf"));
    }
    // Nothing above it to be separated from when both features are off.
    return entries.length ? [...entries, ...remove] : remove.slice(1);
  };

  return (
    <li {...dnd.targetProps(folder.id)}>
      {renaming ? (
        <NameInput
          initial={folder.name}
          onSave={async (name) => {
            await update((d) => renameFolder(d, folder.id, name));
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <div
          class={rowClass}
          {...dnd.sourceProps({ kind: "folder", id: folder.id }, folder.name)}
        >
          <button
            type="button"
            class="twisty"
            aria-label={isOpen ? t("collapse") : t("expand")}
            aria-expanded={isOpen}
            disabled={!hasContent}
            onClick={() => p.toggle(folder.id)}
          >
            {hasContent ? (isOpen ? "▾" : "▸") : "•"}
          </button>
          <span class="name" title={folder.name}>
            {folder.name}
          </span>
          <span class="actions">
            <RowMenu
              onOpen={checkCompanion}
              entries={[
                { title: t("menuFolders") },
                {
                  label: t("newSubfolder"),
                  icon: "folderAdd",
                  onSelect: () => {
                    if (!isOpen) p.toggle(folder.id);
                    setEditing({ kind: "create", parentId: folder.id });
                  },
                },
                {
                  label: t("rename"),
                  icon: "rename",
                  onSelect: () => setEditing({ kind: "rename", id: folder.id }),
                },
                // Same section and icon as "Update this chat" in a chat's menu.
                ...(hasCompanion && hasContent
                  ? [
                      { title: t("menuSearch") },
                      { label: t("downloadFolder"), icon: "saved" as const, onSelect: () => p.onBulk(folder.id) },
                    ]
                  : []),
                "separator",
                {
                  label: t("deleteFolder"),
                  icon: "trash",
                  danger: true,
                  onSelect: () => setEditing({ kind: "delete", id: folder.id }),
                },
              ]}
            />
          </span>
        </div>
      )}
      {deleting && (
        <div class="confirm" role="alert">
          <p>{t("deleteConfirm", folder.name)}</p>
          <p class="hint">{t("deleteHint")}</p>
          <button
            type="button"
            class="small danger"
            onClick={async () => {
              await update((d) => deleteFolder(d, folder.id));
              setEditing(null);
            }}
          >
            {t("delete")}
          </button>
          <button
            type="button"
            class="small ghost"
            onClick={() => setEditing(null)}
          >
            {t("cancel")}
          </button>
        </div>
      )}
      {isOpen && (
        <>
          <FolderList parentId={folder.id} {...p} />
          {(chats.length > 0 || preview) && (
            <ul class="chats">
              {chats.map((c) => (
                <li
                  key={c.id}
                  class={
                    [
                      isCurrent(c, p.adapter, p.chatId) && "current",
                      dnd.dragging?.kind === "item" &&
                        dnd.dragging.id === c.id &&
                        "dragging",
                    ]
                      .filter(Boolean)
                      .join(" ") || undefined
                  }
                  {...dnd.sourceProps(
                    { kind: "item", id: c.id },
                    c.title || c.url,
                  )}
                >
                  <a
                    href={chatHref(c, p.adapter)}
                    title={c.title || c.url}
                    draggable={false}
                    {...chatLinkProps(c, p.adapter)}
                  >
                    {c.title || t("untitledChat")}
                  </a>
                  <PlatformBadge chat={c} adapter={p.adapter} />
                  {p.bulkCurrent === chatKey(c.platform, c.externalId) ? (
                    <span class="copy-mark" role="img" aria-label={t("bulkSlow")} title={t("bulkSlow")}>
                      <LogoSpinner size={14} />
                    </span>
                  ) : p.copyDates && (
                    c.platform === p.adapter.id && !(p.adapter.readsOpenChatOnly && p.chatId !== c.externalId) ? (
                      <CopyMarkButton
                        adapter={p.adapter}
                        chat={c}
                        saved={p.copyDates[chatKey(c.platform, c.externalId)] != null}
                      />
                    ) : (
                      p.copyDates[chatKey(c.platform, c.externalId)] != null && (
                        <span class="copy-mark" role="img" aria-label={t("copyMark")} title={t("copyMark")}>
                          <MenuGlyph icon="saved" />
                        </span>
                      )
                    )
                  )}
                  <RowMenu entries={chatEntries(c)} />
                </li>
              ))}
              {preview && (
                // Where a chat dragged from the site will land, before it is dropped.
                <li class="drop-preview" aria-hidden="true">
                  <span>{preview.title || t("untitledChat")}</span>
                </li>
              )}
            </ul>
          )}
        </>
      )}
    </li>
  );
}

/** The mark of a chat: lit when it has a copy, faint when it has none; pressing it saves or updates that one chat (a single read). */
function CopyMarkButton({ adapter, chat, saved }: { adapter: PlatformAdapter; chat: ChatItem; saved: boolean }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed">("idle");
  useEffect(() => {
    if (state !== "done" && state !== "failed") return;
    const timer = setTimeout(() => setState("idle"), state === "done" ? 2000 : 5000);
    return () => clearTimeout(timer);
  }, [state]);
  const label = state === "failed" ? t("copyFailed") : state === "done" ? t("copyUpdated") : t(saved ? "copyMarkUpdate" : "copySaveChat");
  return (
    <button
      type="button"
      class={`copy-mark copy-mark-button${state === "failed" ? " failed" : ""}${saved ? "" : " unsaved"}`}
      aria-label={label}
      title={label}
      disabled={state === "busy"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (state === "busy") return;
        setState("busy");
        void saveCopy(adapter, chat.externalId, chat.title).then((ok) => setState(ok ? "done" : "failed"));
      }}
    >
      {state === "busy" ? <LogoSpinner size={14} /> : state === "done" ? <span aria-hidden="true">✓</span> : state === "failed" ? <span aria-hidden="true">!</span> : <MenuGlyph icon="saved" />}
    </button>
  );
}

/** One entry of a "⋯" menu. */
interface MenuAction {
  label: string;
  icon: MenuIcon;
  onSelect: () => void;
  disabled?: boolean;
  /** Muted text at the end of the row. */
  detail?: string;
  /** Muted text under the row. */
  note?: string;
  danger?: boolean;
}

/** An action, the title of a section, or a line that sets apart what follows. */
type MenuEntry = MenuAction | { title: string } | "separator";

/**
 * "⋯" menu of a folder or a saved chat. The menu is fixed to the viewport so
 * the scrolling tree can neither clip nor squash it.
 */
function RowMenu({ entries, onOpen }: { entries: MenuEntry[]; /** Called when the menu opens. */ onOpen?: () => void }) {
  const [pos, setPos] = useState<{
    right: number;
    top?: number;
    bottom?: number;
  } | null>(null);
  const root = useRef<HTMLSpanElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const open = pos !== null;
  // Below the button if it fits, else above it, else as low as the window allows.
  useLayoutEffect(() => {
    const el = menu.current;
    const button = root.current;
    if (!open || !el || !button) return;
    const height = el.offsetHeight;
    const r = button.getBoundingClientRect();
    const right = window.innerWidth - r.right;
    if (r.bottom + 2 + height <= window.innerHeight) return;
    setPos(
      r.top - 2 - height >= 0
        ? { right, bottom: window.innerHeight - r.top + 2 }
        : { right, top: Math.max(4, window.innerHeight - height - 4) },
    );
  }, [open]);
  // Layout effect: the listeners are live as soon as the menu is on screen.
  useLayoutEffect(() => {
    if (!open) return;
    const close = () => setPos(null);
    const away = (e: Event) => {
      if (!e.composedPath().includes(root.current as EventTarget)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close();
    };
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", key, true);
    // The menu is anchored to the row: let go of it when anything scrolls.
    document.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);
  const toggle = (e: MouseEvent) => {
    if (open) return setPos(null);
    onOpen?.();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setPos({ right: window.innerWidth - r.right, top: r.bottom + 2 });
  };
  return (
    <span class="chat-menu-wrap" ref={root}>
      <button
        type="button"
        class="icon chat-action"
        title={t("chatActions")}
        aria-label={t("chatActions")}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      >
        ⋯
      </button>
      {pos && (
        <div class="chat-menu" role="menu" style={pos} ref={menu}>
          {entries.map((e, i) => {
            if (e === "separator") return <div key={i} class="menu-line" role="separator" />;
            if ("title" in e) return <div key={i} class="menu-title">{e.title}</div>;
            return [
              <button
                key={i}
                type="button"
                role="menuitem"
                class={e.danger ? "menu-item danger-item" : "menu-item"}
                disabled={e.disabled}
                onClick={() => {
                  setPos(null);
                  e.onSelect();
                }}
              >
                <MenuGlyph icon={e.icon} />
                <span class="menu-label">{e.label}</span>
                {e.detail && <small>{e.detail}</small>}
              </button>,
              e.note && (
                <p key={`${i}-note`} class="menu-note">
                  {e.note}
                </p>
              ),
            ];
          })}
        </div>
      )}
    </span>
  );
}

/** Search field. Escape clears it. */
function SearchBox({
  value,
  onChange,
  trailing,
}: {
  value: string;
  onChange: (q: string) => void;
  trailing?: ComponentChildren;
}) {
  return (
    <div class="search">
      <input
        type="search"
        class="search-input"
        value={value}
        placeholder={t("searchPlaceholder")}
        aria-label={t("searchPlaceholder")}
        maxLength={200}
        onInput={(e) => onChange(e.currentTarget.value)}
        onKeyDown={(e) => {
          // Keep the platform from receiving keystrokes while typing here.
          e.stopPropagation();
          if (e.key === "Escape") onChange("");
        }}
      />
      {value && (
        <button
          type="button"
          class="icon"
          title={t("clearSearch")}
          aria-label={t("clearSearch")}
          onClick={() => onChange("")}
        >
          ×
        </button>
      )}
      {trailing}
    </div>
  );
}

/** Panel footer: the open chat and which folder it is in. */
function CurrentChat({
  data,
  chatId,
  adapter,
  exporter,
  startedHere,
  features,
  savedAt,
  onSave,
}: {
  data: EntropiaData;
  chatId: string | null;
  adapter: PlatformAdapter;
  exporter: Exporter;
  startedHere: boolean;
  features: Features;
  /** When the open chat was last saved for searching; null if it was not, undefined while unknown. */
  savedAt: number | null | undefined;
  onSave: () => Promise<boolean>;
}) {
  // The platform changes <title> after the URL; re-read it every second.
  // Kept with the chat it was read for: for a moment after a switch the state
  // still holds the previous chat's title, which must not be written on the new one.
  const [read, setRead] = useState(() => ({
    chatId,
    title: adapter.currentTitle(document),
  }));
  useEffect(() => {
    const timer = setInterval(
      () => setRead({ chatId, title: adapter.currentTitle(document) }),
      1000,
    );
    return () => clearInterval(timer);
  }, [adapter, chatId]);
  const pageTitle = read.chatId === chatId ? read.title : null;
  const saved = chatId ? findChat(data, adapter.id, chatId) : undefined;
  // The platform sets or changes the title after creating the chat: keep the
  // saved one up to date to show it in the tree.
  useEffect(() => {
    if (chatId && saved && pageTitle && saved.title !== pageTitle) {
      update((d) => updateChatTitle(d, adapter.id, chatId, pageTitle));
    }
  }, [chatId, saved?.title, pageTitle, adapter]);
  const [level, setLevel] = useState<ChatLevel>("gray");
  if (!chatId) return <>{t("noChatOpen")}</>;
  const title = pageTitle ?? (saved?.title || t("untitledChat"));
  const folders = flattenFolders(data);
  return (
    <>
      <div class="foot-row foot-head">
        <strong class="foot-chat current-title" title={chatId}>
          {title}
        </strong>
        <label class="folder-chip assign" title={t("chatFolder")}>
          <select
            aria-label={t("chatFolder")}
            value={saved?.folderId ?? ""}
            disabled={folders.length === 0}
            onChange={async (e) => {
              const folderId = e.currentTarget.value || null;
              await update((d) =>
                folderId === null
                  ? unassignChat(d, adapter.id, chatId)
                  : assignChat(
                      d,
                      {
                        platform: adapter.id,
                        externalId: chatId,
                        url: adapter.chatUrl(chatId),
                        title: adapter.currentTitle(document) ?? "",
                      },
                      folderId,
                    )[0],
              );
            }}
          >
            <option value="">{t("noFolder")}</option>
            {folders.map(({ folder, depth }) => (
              <option key={folder.id} value={folder.id}>
                {"  ".repeat(depth) + folder.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {(features.search || features.export) && (
        <div class="foot-actions">
          {features.search && <SaveChatButton filed={!!saved} savedAt={savedAt} onSave={onSave} />}
          {features.export && (
            <ExportMenu exporter={exporter} externalId={chatId} fallbackTitle={title} />
          )}
        </div>
      )}
      {/* The size light (only where it can be measured: Claude) and the way to carry on in a new chat. */}
      {((features.longChat && adapter.messageSelector) || features.migrate) && (
        <div class="foot-row foot-last">
          {features.longChat && adapter.messageSelector && (
            <LongChatLight
              adapter={adapter}
              chatId={chatId}
              startedHere={startedHere}
              onLevel={setLevel}
            />
          )}
          {features.migrate && (
            <MigrateButton
              adapter={adapter}
              chatId={chatId}
              title={title}
              level={level}
            />
          )}
        </div>
      )}
    </>
  );
}

/**
 * Long-chat light. The page only holds the messages Claude has loaded, so what
 * it shows by itself is a minimum: below the yellow threshold the light is
 * gray (unknown), above it that colour is already true. A click reads the
 * whole chat once, the same way export does (never automatically). From then
 * on the figure grows with the messages that appear on the page (see
 * long-chat-live.ts), so it needs no more requests. The colour comes from the
 * branch the person is on; both figures are shown.
 */
/** Build with VITE_ENTROPIA_DEBUG=1 to show which check ran (numbers only, no chat text). */
const DEBUG = import.meta.env.VITE_ENTROPIA_DEBUG === "1";

type FullRead = { status: "idle" } | { status: "busy" } | { status: "error" };

function LongChatLight({
  adapter,
  chatId,
  startedHere,
  onLevel,
}: {
  adapter: PlatformAdapter;
  chatId: string;
  /** The chat was created in this tab (came from a blank page): everything was seen. */
  startedHere: boolean;
  /** Tells the parent the colour shown (the migrate button leans on it). */
  onLevel?: (level: ChatLevel) => void;
}) {
  const selector = adapter.messageSelector;
  const key = `${adapter.id}:${chatId}`;
  const [size, setSize] = useState<ChatSize | null>(null);
  const [live, setLiveState] = useState<LiveState | null>(null);
  const [read, setRead] = useState<FullRead>({ status: "idle" });
  const [note, setNote] = useState<
    "none" | "restored" | "changed" | "incomplete" | "copy"
  >("none");
  const [copyDate, setCopyDate] = useState("");
  const [debug, setDebug] = useState("");
  const seen = useRef<Seen>(new Map());
  const lengths = useRef<number[]>([]);
  const liveRef = useRef<LiveState | null>(null);
  const checkedStart = useRef(false);
  const setLive = (state: LiveState | null) => {
    liveRef.current = state;
    setLiveState(state);
    void saveLive(key, state);
  };

  useEffect(() => {
    // A new chat starts over (nothing from the previous one carries across).
    seen.current = new Map();
    lengths.current = [];
    checkedStart.current = false;
    liveRef.current = null;
    setLiveState(null);
    setSize(null);
    setRead({ status: "idle" });
    setNote("none");
    let alive = true;
    loadLive(key).then(async (saved) => {
      if (!alive || liveRef.current) return;
      if (saved) {
        liveRef.current = saved;
        setLiveState(saved);
        setNote("restored");
        return;
      }
      // No earlier reading: a saved copy of the chat gives the size without reading the site.
      const { chat } = await storeRequest({ op: "get", platform: adapter.id, externalId: chatId }).catch(() => ({ chat: null }));
      if (!alive || liveRef.current || !chat || chat.messages.length === 0) return;
      const chars = chat.messages.reduce((n, m) => n + m.text.length, 0);
      const count = { messages: chat.messages.length, chars };
      const state = stateFromConversation({
        size: { total: count, branch: count },
        branchTail: chat.messages.slice(-8),
        messages: chat.messages,
      });
      if (!state) return;
      liveRef.current = state;
      setLiveState(state);
      setCopyDate(new Date(chat.savedAt).toLocaleDateString());
      setNote("copy");
    });
    if (!selector) return;
    const poll = () => {
      const page = readPage(document, selector, lengths.current);
      lengths.current = page.map((m) => m.text.length);
      setSize(accumulate(seen.current, page));
      const current = liveRef.current;
      if (!current) {
        // A chat watched from its first message: what the page holds is all of it.
        if (startedHere && !checkedStart.current && page.length > 0) {
          // More than two messages at first sight: not a chat we saw begin.
          if (page.length > 2) checkedStart.current = true;
          else {
            // Wait until something has settled (a message that stopped changing).
            const state = stateFromPage(page);
            if (state) {
              checkedStart.current = true;
              setLive(state);
            }
          }
        }
        return;
      }
      const step = advance(current, page);
      if (DEBUG) setDebug(step.info);
      if (step.status === "conflict") {
        setLive(null);
        setNote("changed");
      } else {
        if (step.status === "ok")
          setNote((n) => (n === "restored" ? "none" : n));
        if (step.state !== current) setLive(step.state);
      }
    };
    poll();
    const timer = setInterval(poll, 3000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [adapter, chatId]);

  const readAll = async () => {
    if (read.status === "busy") return;
    setRead({ status: "busy" });
    try {
      const conv = await adapter.fetchConversation(chatId);
      void keepCopyFromRead(adapter, chatId, conv);
      const state = stateFromConversation(conv);
      if (!state) throw new Error("empty");
      setLive(state);
      setNote(conv.partial ? "incomplete" : "none");
      setRead({ status: "idle" });
    } catch {
      setRead({ status: "error" });
    }
  };

  const full = live ? sizeOf(live) : null;
  let level: ChatLevel = size?.level ?? "gray";
  let text: string;
  if (read.status === "busy") {
    text = t("longChatReading");
  } else if (read.status === "error") {
    level = "gray";
    text = t("longChatReadError");
  } else if (full) {
    level = full.level;
    const advice =
      full.level === "yellow"
        ? ` ${t("longChatAdviceMedium")}`
        : full.level === "red"
          ? ` ${t("longChatAdviceLong")}`
          : "";
    text =
      t("longChatFull", [
        formatTokens(full.branchTokens),
        formatTokens(full.totalTokens),
        String(full.messages),
      ]) +
      advice +
      (note === "incomplete" ? ` ${t("longChatIncomplete")}` : "") +
      (note === "restored" ? ` ${t("longChatRestored")}` : "") +
      (note === "copy" ? ` ${t("longChatFromCopy", copyDate)}` : "") +
      (live?.otherBranch ? ` ${t("longChatOtherBranch")}` : "");
  } else if (!size) {
    text = note === "changed" ? t("longChatChanged") : t("longChatUnknown");
  } else if (size.level === "green") {
    // What the page holds is only a lower bound: never claim "short".
    level = "gray";
    text = note === "changed" ? t("longChatChanged") : t("longChatPartial");
  } else {
    text =
      t(
        size.level === "yellow" ? "longChatMedium" : "longChatLong",
        formatTokens(size.tokens),
      ) + ` ${t("longChatPartialSuffix")}`;
  }
  useEffect(() => onLevel?.(level), [level]);
  // What the person sees: the light and one word. The tooltip says what the
  // light means and what a click does; the figures (`text`) only show in the
  // debugging build (and in data-detail, which the tests read).
  const busy = read.status === "busy";
  const word = busy
    ? "…"
    : t(
        level === "green"
          ? "lightWordGreen"
          : level === "yellow"
            ? "lightWordYellow"
            : level === "red"
              ? "lightWordRed"
              : "lightWordGray",
      );
  let tip: string;
  if (busy) tip = t("longChatReading");
  else if (read.status === "error") tip = t("longChatReadError");
  else if (level === "gray")
    tip = note === "changed" ? t("longChatChanged") : t("lightTipGray");
  else {
    tip = t(
      level === "green"
        ? "lightTipGreen"
        : level === "yellow"
          ? "lightTipYellow"
          : "lightTipRed",
    );
    if (!full) tip += ` ${t("longChatPartialSuffix")}`;
    if (full && note === "incomplete") tip += ` ${t("longChatIncomplete")}`;
    if (full && note === "restored") tip += ` ${t("longChatRestored")}`;
    if (full && live?.otherBranch) tip += ` ${t("longChatOtherBranch")}`;
  }
  return (
    <button
      type="button"
      class={level === "gray" ? "long-chat idle" : "long-chat"}
      title={DEBUG ? text : tip}
      data-detail={text}
      disabled={!selector || busy}
      onClick={readAll}
    >
      <span class={`light light-${level}`} aria-hidden="true" />
      <span class="long-chat-text">
        {DEBUG ? text : word}
        {DEBUG && <small class="debug-line"> [debug: {debug}]</small>}
      </span>
    </button>
  );
}

/** State of the last export: in progress or error. */
function ExportStatus({
  state,
  adapter,
}: {
  state: ExportState;
  adapter: PlatformAdapter;
}) {
  if (state.status === "opening")
    return <p class="export-status">{t("exportOpening")}</p>;
  if (state.status === "busy")
    return <p class="export-status">{t("exporting")}</p>;
  if (state.status === "partial")
    return <p class="export-status">{t("exportPartial")}</p>;
  if (state.status === "error")
    return (
      <p class="export-status error" role="alert">
        {t("exportError", [state.message, adapter.site])}
      </p>
    );
  return null;
}

/** Titled group of entries of the panel's "⋯" menu. */
function MenuSection({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <div class="menu-section" role="group" aria-label={title}>
      <div class="menu-title" aria-hidden="true">
        {title}
      </div>
      {children}
    </div>
  );
}

function MenuGlyph({ icon }: { icon: MenuIcon }) {
  return <span class="menu-glyph" dangerouslySetInnerHTML={{ __html: menuIconSvg(icon) }} />;
}

/**
 * Export / import the folders as a JSON file. Import only adds, never overwrites.
 * Export is hidden only when there is nothing to save (no folders and no chats);
 * import is always there so a backup can be restored into an empty install.
 */
function BackupControls({
  hasContent,
  chatCount,
  copiesReady,
  otherCount,
  openChat,
  copies,
  onBulkAll,
  siteName,
  onlyThisSite,
  setOnlyThisSite,
  onHelp,
}: {
  /** Opens the help window of the panel. */
  onHelp: () => void;
  /** Name of the site the panel is on, for the "only chats of …" switch. */
  siteName: string;
  onlyThisSite: boolean;
  setOnlyThisSite: (on: boolean) => void;
  hasContent: boolean;
  /** Chats saved in folders: the total for the count of copies. */
  chatCount: number;
  /** How many of them have a copy, or null while it is not known. */
  copiesReady: number | null;
  /** Chats in folders that belong to other sites than this one. */
  otherCount: number;
  /** The chat on the page, or null when none is open. */
  openChat: { filed: boolean; savedAt?: number; save: () => Promise<boolean> } | null;
  /** "Update all chats": starts a bulk save of every chat in the folders (null when there are none). */
  onBulkAll: (() => void) | null;
  /** Show the entries for the copies of chats (search inside chats). */
  copies: boolean;
}) {
  const [geminiOff, setGeminiOff] = useState(false);
  useEffect(() => {
    if (location.hostname === "gemini.google.com") return;
    browser.runtime
      .sendMessage({ type: GEMINI_STATUS_MESSAGE })
      .then((on) => setGeminiOff(on === false))
      .catch(() => {});
  }, []);
  const [copilotOff, setCopilotOff] = useState(false);
  useEffect(() => {
    if (location.hostname === "copilot.microsoft.com" || location.hostname === "copilot.com") return;
    browser.runtime
      .sendMessage({ type: COPILOT_STATUS_MESSAGE })
      .then((on) => setCopilotOff(on === false))
      .catch(() => {});
  }, []);
  const [grokOff, setGrokOff] = useState(false);
  useEffect(() => {
    if (location.hostname === "grok.com") return;
    browser.runtime
      .sendMessage({ type: GROK_STATUS_MESSAGE })
      .then((on) => setGrokOff(on === false))
      .catch(() => {});
  }, []);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  // The import result is a toast: it closes itself (errors stay longer) or on click.
  useEffect(() => {
    if (!msg) return;
    const timer = setTimeout(() => setMsg(null), msg.error ? 10000 : 4000);
    return () => clearTimeout(timer);
  }, [msg]);
  const exportJson = async () => {
    const data = await loadData();
    // The copies of saved chats travel in the same file; without them the file still works.
    const copies = await exportAllCopies().catch(() => []);
    download(backupFileName(), toBackupJson(data, new Date(), copies), "application/json");
    setMsg(null);
  };
  const importFile = async (file: File) => {
    try {
      const text = await file.text();
      const incoming = parseBackup(text);
      let result: ReturnType<typeof mergeBackup> | undefined;
      await update((d) => (result = mergeBackup(d, incoming)).data);
      const r = result!;
      const copies = parseBackupCopies(text);
      const restored = copies.length
        ? await importAllCopies(copies).then((c) => c.added + c.updated).catch(() => 0)
        : 0;
      const folders =
        r.addedFolders === 0 && r.addedItems === 0
          ? restored > 0
            ? ""
            : t("importNothing")
          : t("importDone", [
              String(r.addedFolders),
              String(r.addedItems),
              String(r.skippedItems),
            ]);
      setMsg({
        text: [folders, restored > 0 ? t("importCopies", String(restored)) : ""]
          .filter(Boolean)
          .join(" "),
        error: false,
      });
    } catch (e) {
      const key =
        e instanceof BackupError && e.message === "newer-version"
          ? "importNewer"
          : "importInvalid";
      setMsg({ text: t(key), error: true });
    }
  };
  const [menuOpen, setMenuOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  // A check mark beside the date for a moment after a successful save.
  const [justSaved, setJustSaved] = useState(false);
  useEffect(() => {
    if (!justSaved) return;
    const timer = setTimeout(() => setJustSaved(false), 3000);
    return () => clearTimeout(timer);
  }, [justSaved]);
  // The bulk action only exists while the Bulk Download companion is installed; without it, a way to get it.
  const [hasCompanion, setHasCompanion] = useState(false);
  const getBulkUrl = bulkDownloadPage(browser.i18n.getUILanguage());
  useEffect(() => {
    if (menuOpen) void companionInstalled().then(setHasCompanion);
  }, [menuOpen]);
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  // A short panel sits near the bottom of the window: open upwards when the menu would not fit below.
  useLayoutEffect(() => {
    const el = menu.current;
    if (!menuOpen || !el) return;
    el.classList.remove("up");
    el.classList.toggle("up", el.getBoundingClientRect().bottom > window.innerHeight);
  }, [menuOpen, copiesReady]);
  // Close the menu on Escape or a click anywhere else (inside the shadow DOM).
  useEffect(() => {
    if (!menuOpen) return;
    const away = (e: Event) => {
      if (!e.composedPath().includes(root.current as EventTarget))
        setMenuOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("keydown", key, true);
    };
  }, [menuOpen]);
  return (
    <div class="backup">
      <div class="more-wrap" ref={root}>
        <button
          type="button"
          class="icon more-button"
          aria-label={t("moreActions")}
          title={t("moreActions")}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
        >
          ⋯
        </button>
        {menuOpen && (
          <div class="more-menu" role="menu" ref={menu}>
            <MenuSection title={t("menuFolders")}>
              {hasContent && (
                <button
                  type="button"
                  role="menuitem"
                  class="menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    void exportJson();
                  }}
                >
                  <MenuGlyph icon="export" />
                  <span class="menu-label">{t("backupExport")}</span>
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                class="menu-item"
                onClick={() => {
                  setMenuOpen(false);
                  input.current?.click();
                }}
              >
                <MenuGlyph icon="import" />
                <span class="menu-label">{t("backupImport")}</span>
              </button>
              {(otherCount > 0 || onlyThisSite) && (
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={onlyThisSite}
                  class="menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    setOnlyThisSite(!onlyThisSite);
                  }}
                >
                  <MenuGlyph icon="panel" />
                  <span class="menu-label">{t("onlyThisSite", [siteName])}</span>
                  <small>{onlyThisSite ? "✓" : ""}</small>
                </button>
              )}
            </MenuSection>
            {copies && (
              <MenuSection title={t("menuSearch")}>
                {/* The menu stays open so the date of the new copy is seen. */}
                {openChat && (
                  <button
                    type="button"
                    role="menuitem"
                    class="menu-item"
                    disabled={!openChat.filed || saving}
                    onClick={() => {
                      setSaving(true);
                      void openChat
                        .save()
                        .then((ok) => {
                          setJustSaved(ok);
                          setMsg({ text: t(ok ? "copyUpdated" : "copyFailed"), error: !ok });
                        })
                        .finally(() => setSaving(false));
                    }}
                  >
                    <MenuGlyph icon="saved" />
                    <span class="menu-label">
                      {t(openChat.savedAt != null ? "copyUpdateChat" : "copySaveOpenChat")}
                    </span>
                    {openChat.savedAt != null && (
                      <small>{justSaved ? "✓ " : ""}{shortDate(openChat.savedAt)}</small>
                    )}
                  </button>
                )}
                {!hasCompanion && getBulkUrl && (
                  <button
                    type="button"
                    role="menuitem"
                    class="menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      window.open(getBulkUrl, "_blank", "noopener");
                    }}
                  >
                    <MenuGlyph icon="go" />
                    <span class="menu-label">{t("getBulk")}</span>
                  </button>
                )}
                {onBulkAll && hasCompanion && (
                  <button
                    type="button"
                    role="menuitem"
                    class="menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onBulkAll();
                    }}
                  >
                    <MenuGlyph icon="saved" />
                    <span class="menu-label">{t("downloadAll")}</span>
                  </button>
                )}
                {openChat && !openChat.filed && <p class="menu-note">{t("copyFileFirst")}</p>}
                {otherCount > 0 && <p class="menu-note">{t("copiesOther", [String(otherCount)])}</p>}
                {copiesReady !== null && chatCount > 0 && (
                  <p class="menu-note">
                    {t("copiesReady", [String(copiesReady), String(chatCount)])}
                  </p>
                )}
              </MenuSection>
            )}
            {(geminiOff || copilotOff || grokOff) && (
              <MenuSection title={t("menuSites")}>
                {grokOff && (
                  <button
                    type="button"
                    role="menuitem"
                    class="menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      void browser.runtime.sendMessage({ type: GROK_OPEN_MESSAGE });
                    }}
                  >
                    <MenuGlyph icon="go" />
                    <span class="menu-label">{t("enableGrok")}</span>
                  </button>
                )}
                {geminiOff && (
                <button
                  type="button"
                  role="menuitem"
                  class="menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    void browser.runtime.sendMessage({ type: GEMINI_OPEN_MESSAGE });
                  }}
                >
                  <MenuGlyph icon="go" />
                  <span class="menu-label">{t("enableGemini")}</span>
                </button>
                )}
                {copilotOff && (
                <button
                  type="button"
                  role="menuitem"
                  class="menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    void browser.runtime.sendMessage({ type: COPILOT_OPEN_MESSAGE });
                  }}
                >
                  <MenuGlyph icon="go" />
                  <span class="menu-label">{t("enableCopilot")}</span>
                </button>
                )}
              </MenuSection>
            )}
            <div class="menu-line" role="separator" />
            <button
              type="button"
              role="menuitem"
              class="menu-item"
              onClick={() => {
                setMenuOpen(false);
                onHelp();
              }}
            >
              <MenuGlyph icon="help" />
              <span class="menu-label">{t("popupHelp")}</span>
            </button>
          </div>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (f) void importFile(f);
        }}
      />
      {msg && (
        <div
          class={msg.error ? "toast error" : "toast"}
          role={msg.error ? "alert" : "status"}
          onClick={() => setMsg(null)}
        >
          {msg.text}
        </div>
      )}
    </div>
  );
}

/** Largest height (px) of a site's drag preview: about one sidebar row. */
const PREVIEW_MAX_HEIGHT = 120;

/**
 * Elements the site uses to draw its own drag preview of a chat titled
 * `title`, found by shape rather than by the sites' class names: a small box
 * showing the title inside a position: fixed layer (chatgpt.com adds one to
 * <body>; claude.ai draws it inside a full-page fixed layer). The row being
 * dragged (`source`) and anything holding it, such as the sidebar, are skipped.
 */
export function siteDragPreviews(
  title: string,
  source: Element | null,
): HTMLElement[] {
  if (!title) return [];
  const found: HTMLElement[] = [];
  const small = (el: Element) => {
    const r = el.getBoundingClientRect();
    return r.height > 0 && r.height <= PREVIEW_MAX_HEIGHT;
  };
  const skip = (el: Element) =>
    el.localName === "entropia-root" ||
    (!!source && (el === source || el.contains(source)));
  const collect = (el: Element) => {
    if (skip(el) || !el.textContent?.includes(title)) return;
    if (small(el) && el instanceof HTMLElement) found.push(el);
    else for (const child of el.children) collect(child);
  };
  for (const el of document.body.querySelectorAll("*")) {
    if (skip(el) || getComputedStyle(el).position !== "fixed") continue;
    if (found.some((f) => f.contains(el) || el.contains(f))) continue;
    collect(el);
  }
  return found;
}

export function App({
  tracker,
  adapter,
}: {
  tracker: ChatTracker;
  adapter: PlatformAdapter;
}) {
  const [open, setOpenState] = useState(false);
  // Remember the panel state across pages and reloads.
  const userChoice = useRef(false);
  const setOpen = (next: boolean | ((o: boolean) => boolean)) => {
    userChoice.current = true;
    setOpenState((o) => {
      const v = typeof next === "function" ? next(o) : next;
      if (v !== o) void panelOpenItem.setValue(v);
      return v;
    });
  };
  useEffect(() => {
    panelOpenItem.getValue().then((v) => {
      if (!userChoice.current) setOpenState(v);
    });
  }, []);
  const [bulk, setBulk] = useState<{ id: Id } | "all" | null>(null);
  const [bulkCurrent, setBulkCurrent] = useState<string | null>(null);
  // Pressing update again, with the last result still open, starts a new run: a new count makes the block start over.
  const [bulkRun, setBulkRun] = useState(0);
  const startBulk = (what: { id: Id } | "all") => {
    setBulkRun((n) => n + 1);
    setBulk(what);
  };
  const [bulkHeader, setBulkHeader] = useState<HTMLElement | null>(null);
  const [bulkNotice, setBulkNotice] = useState<HTMLElement | null>(null);
  const [bulkDetailSlot, setBulkDetailSlot] = useState<HTMLElement | null>(null);
  const [bulkDetail, setBulkDetail] = useState(false);
  const detailShown = bulkDetail && !!bulk;
  const [expanded, setExpandedState] = useState(false);
  useEffect(() => {
    panelExpandedItem.getValue().then(setExpandedState);
    return panelExpandedItem.watch(setExpandedState);
  }, []);
  // Open and expanded: the page gives up the right side, so the site and the
  // panel sit side by side (on a narrow window the panel stays on top instead).
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);
  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const [savedWidth, setSavedWidth] = useState(460);
  useEffect(() => {
    panelWidthItem.getValue().then(setSavedWidth);
    return panelWidthItem.watch(setSavedWidth);
  }, []);
  // While the edge is being dragged the width is live; it is saved on release.
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const panelWidth = clampPanelWidth(dragWidth ?? savedWidth, windowWidth);
  const startResize = (e: PointerEvent) => {
    e.preventDefault();
    const handle = e.currentTarget as HTMLElement;
    handle.setPointerCapture(e.pointerId);
    let frame = 0;
    let last = panelWidth;
    const move = (ev: PointerEvent) => {
      last = clampPanelWidth(window.innerWidth - ev.clientX, window.innerWidth);
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          setDragWidth(last);
        });
      }
    };
    const end = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      cancelAnimationFrame(frame);
      setDragWidth(null);
      setSavedWidth(last);
      void panelWidthItem.setValue(last);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  };
  const room = open && expanded ? pushAmount(windowWidth, panelWidth) : 0;
  useEffect(() => {
    if (room === 0) return;
    return pushPage(document, room);
  }, [room]);
  const [editing, setEditing] = useState<Editing>(null);
  const [collapsed, setCollapsed] = useState<Set<Id>>(new Set());
  const [query, setQueryState] = useState("");
  const [scope, setScope] = useState<Scope>(emptyScope);
  // Clearing the search also clears the platform and folder filters.
  const setQuery = (q: string) => {
    setQueryState(q);
    if (q.trim() === "") setScope(emptyScope);
  };
  const [onlyThisSite, setOnlyThisSiteState] = useState(false);
  useEffect(() => {
    onlyThisSiteItem.getValue().then(setOnlyThisSiteState);
    return onlyThisSiteItem.watch(setOnlyThisSiteState);
  }, []);
  // The panel takes the theme of the page it sits on.
  const [siteDark, setSiteDark] = useState(true);
  useEffect(() => watchSiteTheme(setSiteDark), []);
  const [features, setFeatureOn] = useFeatures();
  const [helpOpen, setHelpOpen] = useState(false);
  const searching = features.search && query.trim() !== "";
  const chatId = useChatId(tracker);
  // A chat that appeared after a blank page was created in this tab.
  const lastChatId = useRef<string | null>(chatId);
  const startedHere = useRef(false);
  if (lastChatId.current !== chatId) {
    startedHere.current = lastChatId.current === null && chatId !== null;
    lastChatId.current = chatId;
  }
  const data = useData();
  useCopyCleanup(data, features.search);
  const knownDates = useCopyDates(open && features.search);
  const copyDates = features.search ? knownDates : null;
  const bulkSaved = new Set(Object.entries(copyDates ?? {}).filter(([, d]) => d != null).map(([k]) => k));
  const openSaved = data && chatId ? findChat(data, adapter.id, chatId) : undefined;
  const openChat: OpenChat | null =
    data && chatId ? { platform: adapter.id, externalId: chatId, filed: !!openSaved } : null;
  const openSavedAt = chatId ? copyDates?.[chatKey(adapter.id, chatId)] : undefined;
  const saveOpenChat = async () => {
    return !openSaved || (await saveCopy(adapter, openSaved.externalId, openSaved.title));
  };
  const savedChats = data ? Object.values(data.items).filter((i) => i.kind === "chat") : [];
  const hiddenCount = savedChats.filter((c) => c.platform !== adapter.id).length;
  const exporter = useExporter(adapter);
  // An export that was waiting for this chat to open (Gemini): run it once.
  const pendingChecked = useRef(false);
  useEffect(() => {
    if (pendingChecked.current) return;
    pendingChecked.current = true;
    const p = takePending(adapter.id, chatId);
    if (p) void exporter.runPending(p);
  }, []);
  // A chat carried over from another site: fill its message box, open the panel.
  const [arrival, copyArrival, dismissArrival] = useArrival(
    adapter,
    chatId,
    () => setOpen(true),
  );
  const isEmpty = data !== null && Object.keys(data.folders).length === 0;
  // Start hint: only while the data is exactly what the install wrote; any
  // change (save, import, create, rename, delete, move) removes it for good.
  const [startHint, setStartHint] = useState(false);
  const [startSeed, setStartSeed] = useState<string | null | undefined>(
    undefined,
  );
  useEffect(() => {
    startHintItem.getValue().then(setStartHint);
    startSeedItem.getValue().then(setStartSeed);
    return startHintItem.watch((v) => setStartHint(!!v));
  }, []);
  const hintApplies =
    data !== null && startSeed !== undefined && startHintApplies(data, startSeed);
  useEffect(() => {
    if (startHint && data !== null && startSeed !== undefined && !hintApplies)
      void startHintItem.setValue(false);
  }, [startHint, hintApplies, data === null, startSeed]);
  const hasChats =
    !!data && Object.values(data.items).some((i) => i.kind === "chat");
  // The run reads only the chats of the site the panel is on; the others are said apart.
  const bulkAllWanted = !bulk || !data ? [] : bulk === "all" ? bulkAllEntries(data, bulkSaved) : bulkEntries(data, bulk.id);
  const bulkMine = bulkAllWanted.filter((e) => e.platform === adapter.id);
  const bulkOthers = bulkAllWanted.filter((e) => e.platform !== adapter.id);
  // Dropping into a collapsed folder expands it to show the result.
  const dnd = useDnd(data, (target, created) => {
    if (created && target !== null) {
      // Name the new folder right away; leaving it empty keeps the temporary name.
      setQuery("");
      setHelpOpen(false);
      setEditing({ kind: "rename", id: target });
    } else if (target !== null && collapsed.has(target)) toggle(target);
  });
  useEffect(() => onOpenPanel(() => setOpen(true)), []);
  // The toolbar menu asks, so it does not offer to open an open panel.
  useEffect(() => onPanelStatus(() => open), [open]);
  // It also saves the open chat for searching, with the panel open or closed.
  useEffect(
    () => onOpenChat(() => (features.search ? openChat : null), async () => void (await saveOpenChat())),
    [features.search, data, chatId],
  );
  const toggleButton = useRef<HTMLButtonElement>(null);
  const dragSource = useRef<Element | null>(null);
  useSiteChatDrag(dnd, toggleButton, () => setOpen(true), dragSource);
  // While a chat from the site is dragged and not over a folder, the site's own
  // drag preview stays on top of the panel (see .site-drag). Over a folder the
  // panel comes back on top so the preview row in that folder is visible.
  const siteDrag = dnd.dragging?.kind === "chat" && dnd.over === undefined;
  // Over a folder the preview row already shows where the chat lands, so the
  // site's own drag preview is hidden (see siteDragPreviews).
  const draggedTitle =
    dnd.dragging?.kind === "chat" ? dnd.dragging.chat.title : "";
  const overFolder = dnd.dragging?.kind === "chat" && dnd.over !== undefined;
  useEffect(() => {
    if (!overFolder) return;
    // opacity, unlike visibility, cannot be undone by a child of the layer.
    const hidden = siteDragPreviews(draggedTitle, dragSource.current).map(
      (el) => {
        const before = el.style.opacity;
        el.style.opacity = "0";
        return () => (el.style.opacity = before);
      },
    );
    return () => hidden.forEach((restore) => restore());
  }, [overFolder, draggedTitle]);
  const draggedFolder =
    dnd.dragging?.kind === "folder"
      ? data?.folders[dnd.dragging.id]
      : undefined;
  const showRootZone = !!draggedFolder && draggedFolder.parentId !== null;

  const toggle = (id: Id) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <>
      {open && (
        <section
          class={["panel", !siteDark && "theme-light", siteDrag && "site-drag", expanded && "expanded"]
            .filter(Boolean)
            .join(" ")}
          role="dialog"
          aria-label={t("extName")}
          style={expanded ? { width: `min(${panelWidth}px, 100vw)` } : undefined}
          // The panel's drags must not reach the platform (its file drop zone).
          onDragEnter={(e) => e.stopPropagation()}
          onDragOver={(e) => e.stopPropagation()}
          onDragLeave={(e) => e.stopPropagation()}
          onDrop={(e) => e.stopPropagation()}
        >
          {expanded && (
            <div
              class="resize-handle"
              role="separator"
              aria-orientation="vertical"
              aria-label={t("resizePanel")}
              title={t("resizePanel")}
              onPointerDown={startResize}
              onDblClick={() => void panelWidthItem.setValue(460)}
            />
          )}
          <div class="panel-top">
          <header class="panel-header">
            <h1>
              <button type="button" class="brand" aria-label={t("extName")}>
                {t("extName")}
              </button>
            </h1>
            <button
              type="button"
              class={[
                "small",
                // A chat is being dragged: this button takes it into a new folder.
                (dnd.dragging?.kind === "chat" ||
                  dnd.dragging?.kind === "item") &&
                  "drop-hint",
                dnd.over === NEW_FOLDER && "drop-target",
              ]
                .filter(Boolean)
                .join(" ")}
              {...dnd.newFolderProps}
              onClick={() => {
                setQuery("");
                setHelpOpen(false);
                setEditing({ kind: "create", parentId: null });
              }}
            >
              <span class="plus">+</span> <span class="new-label">{t("newFolder")}</span>
            </button>
            <span class="header-spacer" />
            <button
              type="button"
              class="icon expand-button"
              aria-label={expanded ? t("shrinkPanel") : t("expandPanel")}
              aria-pressed={expanded}
              title={expanded ? t("shrinkPanel") : t("expandPanel")}
              onClick={() => void panelExpandedItem.setValue(!expanded)}
            >
              {expanded ? "⇥" : "⇤"}
            </button>
            {features.backup && (
              <BackupControls
                copies={features.search}
                chatCount={savedChats.filter((c) => c.platform === adapter.id).length}
                otherCount={savedChats.filter((c) => c.platform !== adapter.id).length}
                siteName={adapter.name}
                onlyThisSite={onlyThisSite}
                setOnlyThisSite={(on) => void onlyThisSiteItem.setValue(on)}
                onHelp={() => {
                  setEditing(null);
                  setBulkDetail(false);
                  setHelpOpen((h) => !h);
                }}
                copiesReady={copyDates && savedChats.filter((c) => c.platform === adapter.id && copyDates[chatKey(c.platform, c.externalId)] != null).length}
                openChat={openChat && { ...openChat, savedAt: openSavedAt, save: saveOpenChat }}
                onBulkAll={hasChats ? () => startBulk("all") : null}
                hasContent={
                  !!data &&
                  (Object.keys(data.folders).length > 0 ||
                    Object.keys(data.items).length > 0)
                }
              />
            )}
            <button
              class="close"
              type="button"
              aria-label={t("closePanel")}
              title={t("closePanel")}
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </header>
          {!(helpOpen || detailShown) && features.search && (
            <div class="panel-search">
              <SearchBox
                value={query}
                onChange={setQuery}
                trailing={
                  searching && data ? (
                    <FolderScope data={data} scope={scope} onChange={setScope} />
                  ) : undefined
                }
              />
            </div>
          )}
          <span class="bulk-slot" ref={setBulkHeader} />
          </div>
          <div
            class="panel-body"
            {...dnd.targetProps(null)}
            onDragLeave={(e: DragEvent) => {
              const to = e.relatedTarget as Node | null;
              if (!to || !(e.currentTarget as Node).contains(to))
                dnd.clearOver();
            }}
          >
            {helpOpen && (
              <HelpWindow
                features={features}
                onToggle={setFeatureOn}
                onBack={() => setHelpOpen(false)}
                adapter={adapter}
                data={data}
              />
            )}
            <div class="bulk-detail-slot" ref={setBulkDetailSlot} />
            <div class="bulk-notice-slot" ref={setBulkNotice} />
            {bulk && data && (bulk === "all" || data.folders[bulk.id]) && (
              <BulkDownload
                onCurrent={(c) => setBulkCurrent(c ? chatKey(c.platform as ChatItem["platform"], c.id) : null)}
                platform={adapter.id as "claude" | "chatgpt"}
                headerSlot={bulkHeader}
                noticeSlot={bulkNotice}
                detailSlot={bulkDetailSlot}
                detail={bulkDetail}
                onDetail={(open) => {
                  setBulkDetail(open);
                  if (open) setHelpOpen(false);
                }}
                key={`${bulkRun}-${bulk === "all" ? "all" : bulk.id}`}
                all={bulk === "all"}
                name={bulk === "all" ? t("bulkAllName") : data.folders[bulk.id]!.name}
                entries={bulkMine}
                others={bulkOthers}
                onClose={() => {
                  setBulk(null);
                  setBulkDetail(false);
                }}
              />
            )}
            {!(helpOpen || detailShown) && data && searching && (
              <SearchResults
                data={data}
                query={query}
                scope={scope}
                onScope={setScope}
                chatId={chatId}
                adapter={adapter}
              />
            )}
            {!(helpOpen || detailShown) &&
              !searching &&
              isEmpty &&
              editing?.kind !== "create" && (
                <p class="empty">{t("emptyFolders")}</p>
              )}
            {!(helpOpen || detailShown) && data && !searching && (
              <FolderList
                parentId={null}
                data={data}
                chatId={chatId}
                editing={editing}
                setEditing={setEditing}
                collapsed={collapsed}
                toggle={toggle}
                dnd={dnd}
                exporter={exporter}
                adapter={adapter}
                features={features}
                onBulk={(id) => startBulk({ id })}
                bulkCurrent={bulkCurrent}
                copyDates={copyDates}
                onlyThisSite={onlyThisSite}
              />
            )}
            {!(helpOpen || detailShown) && !searching && onlyThisSite && hiddenCount > 0 && (
              <p class="hidden-note">
                {t("hiddenChats", [String(hiddenCount)])}{" "}
                <button type="button" class="link" onClick={() => void onlyThisSiteItem.setValue(false)}>
                  {t("showAllChats")}
                </button>
              </p>
            )}
            {!(helpOpen || detailShown) && startHint && hintApplies && !searching && (
              <p
                class={
                  dnd.dragging?.kind === "chat"
                    ? "start-hint dimmed"
                    : "start-hint"
                }
              >
                {t("startHint")}
              </p>
            )}
            {!(helpOpen || detailShown) && showRootZone && !searching && (
              <div
                class={
                  dnd.over === null ? "root-drop drop-target" : "root-drop"
                }
              >
                {t("dropToTopLevel")}
              </div>
            )}
          </div>
          {!(helpOpen || detailShown) && (
            <footer class="panel-footer">
              {data && (
                <CurrentChat
                  data={data}
                  chatId={chatId}
                  adapter={adapter}
                  exporter={exporter}
                  startedHere={startedHere.current}
                  features={features}
                  savedAt={features.search ? openSavedAt : undefined}
                  onSave={saveOpenChat}
                />
              )}
              <ExportStatus state={exporter.state} adapter={adapter} />
              <ArrivalNotice
                state={arrival}
                copy={copyArrival}
                dismiss={dismissArrival}
              />
            </footer>
          )}
        </section>
      )}
      <button
        ref={toggleButton}
        class={["toggle", siteDrag && "site-drag", open && expanded && "behind-panel"]
          .filter(Boolean)
          .join(" ")}
        type="button"
        aria-expanded={open}
        aria-label={t("togglePanel")}
        title={t("togglePanel")}
        onClick={() => setOpen((o) => !o)}
        // Hovering the button with a dragged chat opens the panel to drop it.
        onDragEnter={(e: DragEvent) => {
          const dt = e.dataTransfer;
          if (dnd.dragging?.kind === "chat" || (dt && hasLink([...dt.types])))
            setOpen(true);
        }}
        // Extension icon (inline SVG, no external resources).
        dangerouslySetInnerHTML={{ __html: iconSvg }}
      />
    </>
  );
}
