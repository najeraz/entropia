// SPDX-License-Identifier: GPL-3.0-only
/**
 * Floating panel: tree of folders and subfolders (create, rename, delete),
 * saved chats in each folder (open, remove) and a picker to put the open chat
 * in a folder or take it out. Chats and folders move by drag and drop (native
 * HTML5). Simple, provisional layout: the final design is done separately. A
 * search box at the top filters saved chats by title. The open chat or any
 * saved chat can be exported to Markdown (download) or PDF (the extension's
 * print page).
 *
 * The same panel serves every platform (claude.ai, chatgpt.com): folders are
 * shared and each chat carries its platform. Chats from another platform are
 * labeled with its name and open in a new tab.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ChatItem, EntropiaData, Folder, Id } from '@/lib/model';
import type { ChatTracker } from '@/lib/chat-tracker';
import type { PlatformAdapter } from '@/lib/platforms/types';
import { platforms } from '@/lib/platforms';
import { loadData, update, watchData } from '@/lib/storage';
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
  searchChats,
  unassignChat,
  updateChatTitle,
} from '@/lib/tree';
import { t } from '@/lib/i18n';
import { type ExportFormat, download, fileName, toMarkdown } from '@/lib/export';
import { exportLabels } from '@/lib/export-labels';
import { requestPrint } from '@/lib/print';
import iconSvg from '../../design/logo/icon/2d/icon.svg?raw';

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
  | { kind: 'create'; parentId: Id | null }
  | { kind: 'rename'; id: Id }
  | { kind: 'delete'; id: Id }
  /** Export menu open under a saved chat (item id). */
  | { kind: 'export'; id: Id }
  | null;

type ExportState = { status: 'idle' } | { status: 'busy' } | { status: 'error'; message: string };

interface Exporter {
  state: ExportState;
  /** Downloads the chat from the platform and exports it in the requested format. */
  run: (externalId: string, format: ExportFormat, fallbackTitle?: string) => Promise<void>;
}

function useExporter(adapter: PlatformAdapter): Exporter {
  const [state, setState] = useState<ExportState>({ status: 'idle' });
  return {
    state,
    run: async (externalId, format, fallbackTitle) => {
      if (state.status === 'busy') return;
      setState({ status: 'busy' });
      try {
        const fetched = await adapter.fetchConversation(externalId);
        const conv = { ...fetched, title: fetched.title || fallbackTitle || '' };
        if (format === 'markdown') {
          const labels = exportLabels(conv);
          download(fileName(conv.title || labels.untitled, 'md'), toMarkdown(conv, labels));
        } else {
          await requestPrint(conv);
        }
        setState({ status: 'idle' });
      } catch (e) {
        setState({ status: 'error', message: e instanceof Error ? e.message : String(e) });
      }
    },
  };
}

/** Markdown / PDF buttons. */
function ExportButtons({
  exporter,
  externalId,
  fallbackTitle,
  onDone,
}: {
  exporter: Exporter;
  externalId: string;
  fallbackTitle?: string;
  onDone?: () => void;
}) {
  const busy = exporter.state.status === 'busy';
  const go = (format: ExportFormat) =>
    exporter.run(externalId, format, fallbackTitle).then(() => onDone?.());
  return (
    <>
      <button type="button" class="small" disabled={busy} onClick={() => go('markdown')}>
        {t('exportMarkdown')}
      </button>
      <button type="button" class="small" disabled={busy} onClick={() => go('pdf')}>
        {t('exportPdf')}
      </button>
    </>
  );
}

/** Platform name for a chat that isn't from the current page. */
function PlatformBadge({ chat, adapter }: { chat: ChatItem; adapter: PlatformAdapter }) {
  if (chat.platform === adapter.id) return null;
  const name = platforms[chat.platform]?.name ?? chat.platform;
  return (
    <span class="badge" title={t('otherPlatformChat', name)}>
      {name}
    </span>
  );
}

/** Link to a saved chat: chats from another platform open in a new tab. */
function chatLinkProps(chat: ChatItem, adapter: PlatformAdapter) {
  return chat.platform === adapter.id ? {} : { target: '_blank', rel: 'noopener noreferrer' };
}

const isCurrent = (chat: ChatItem, adapter: PlatformAdapter, chatId: string | null) =>
  chat.platform === adapter.id && chat.externalId === chatId;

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
        placeholder={t('folderNamePlaceholder')}
        aria-label={t('folderNamePlaceholder')}
        maxLength={120}
        onInput={(e) => setValue(e.currentTarget.value)}
        onKeyDown={(e) => {
          // Keep the platform from receiving keystrokes while typing here.
          e.stopPropagation();
          if (e.key === 'Escape') onCancel();
        }}
      />
      <button type="submit" class="small">
        {t('save')}
      </button>
      <button type="button" class="small ghost" onClick={onCancel}>
        {t('cancel')}
      </button>
    </form>
  );
}

/**
 * Drag and drop state and handlers. The dragged thing is kept here rather
 * than in dataTransfer because the browser doesn't allow reading it during
 * dragover.
 */
interface Dnd {
  dragging: DragRef | null;
  /** Folder highlighted as drop target; null = top level; undefined = none. */
  over: Id | null | undefined;
  sourceProps: (ref: DragRef, label: string) => Record<string, unknown>;
  targetProps: (target: Id | null) => Record<string, unknown>;
  /** Clears the highlight (the pointer left the panel). */
  clearOver: () => void;
}

function useDnd(data: EntropiaData | null, onDropped: (target: Id | null) => void): Dnd {
  const [dragging, setDragging] = useState<DragRef | null>(null);
  const [over, setOver] = useState<Id | null | undefined>(undefined);
  const end = () => {
    setDragging(null);
    setOver(undefined);
  };
  return {
    dragging,
    over,
    clearOver: () => setOver(undefined),
    sourceProps: (ref, label) => ({
      draggable: true,
      onDragStart: (e: DragEvent) => {
        e.stopPropagation();
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', label);
        }
        // Changing the DOM inside dragstart can cancel the drag in Chrome.
        setTimeout(() => setDragging(ref), 0);
      },
      onDragEnd: end,
    }),
    targetProps: (target) => ({
      onDragOver: (e: DragEvent) => {
        if (!dragging) return;
        // The innermost target decides, even if it refuses: that way the outer
        // folder isn't highlighted while hovering over an invalid one.
        e.stopPropagation();
        if (data && canDrop(data, dragging, target)) {
          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
          setOver(target);
        } else {
          setOver(undefined);
        }
      },
      onDrop: (e: DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const ref = dragging;
        end();
        if (ref) update((d) => drop(d, ref, target)).then(() => onDropped(target));
      },
    }),
  };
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
}

function FolderList({ parentId, ...p }: TreeProps & { parentId: Id | null }) {
  const folders = childFolders(p.data, parentId);
  const creatingHere = p.editing?.kind === 'create' && p.editing.parentId === parentId;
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
  const isOpen = !p.collapsed.has(folder.id);
  const chats = itemsIn(data, folder.id).filter((i): i is ChatItem => i.kind === 'chat');
  const hasContent = chats.length > 0 || childFolders(data, folder.id).length > 0;
  const renaming = editing?.kind === 'rename' && editing.id === folder.id;
  const deleting = editing?.kind === 'delete' && editing.id === folder.id;
  const { dnd } = p;
  const isDragged = dnd.dragging?.kind === 'folder' && dnd.dragging.id === folder.id;
  const rowClass = ['row', dnd.over === folder.id && 'drop-target', isDragged && 'dragging']
    .filter(Boolean)
    .join(' ');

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
        <div class={rowClass} {...dnd.sourceProps({ kind: 'folder', id: folder.id }, folder.name)}>
          <button
            type="button"
            class="twisty"
            aria-label={isOpen ? t('collapse') : t('expand')}
            aria-expanded={isOpen}
            disabled={!hasContent}
            onClick={() => p.toggle(folder.id)}
          >
            {hasContent ? (isOpen ? '▾' : '▸') : '•'}
          </button>
          <span class="name" title={folder.name}>
            {folder.name}
          </span>
          <span class="actions">
            <button
              type="button"
              class="icon"
              title={t('newSubfolder')}
              aria-label={t('newSubfolder')}
              onClick={() => {
                if (!isOpen) p.toggle(folder.id);
                setEditing({ kind: 'create', parentId: folder.id });
              }}
            >
              +
            </button>
            <button
              type="button"
              class="icon"
              title={t('rename')}
              aria-label={t('rename')}
              onClick={() => setEditing({ kind: 'rename', id: folder.id })}
            >
              ✎
            </button>
            <button
              type="button"
              class="icon danger"
              title={t('delete')}
              aria-label={t('delete')}
              onClick={() => setEditing({ kind: 'delete', id: folder.id })}
            >
              🗑
            </button>
          </span>
        </div>
      )}
      {deleting && (
        <div class="confirm" role="alert">
          <p>{t('deleteConfirm', folder.name)}</p>
          <p class="hint">{t('deleteHint')}</p>
          <button
            type="button"
            class="small danger"
            onClick={async () => {
              await update((d) => deleteFolder(d, folder.id));
              setEditing(null);
            }}
          >
            {t('delete')}
          </button>
          <button type="button" class="small ghost" onClick={() => setEditing(null)}>
            {t('cancel')}
          </button>
        </div>
      )}
      {isOpen && (
        <>
          <FolderList parentId={folder.id} {...p} />
          {chats.length > 0 && (
            <ul class="chats">
              {chats.map((c) => [
                <li
                  key={c.id}
                  class={
                    [
                      isCurrent(c, p.adapter, p.chatId) && 'current',
                      dnd.dragging?.kind === 'item' && dnd.dragging.id === c.id && 'dragging',
                    ]
                      .filter(Boolean)
                      .join(' ') || undefined
                  }
                  {...dnd.sourceProps({ kind: 'item', id: c.id }, c.title || c.url)}
                >
                  <a
                    href={c.url}
                    title={c.title || c.url}
                    draggable={false}
                    {...chatLinkProps(c, p.adapter)}
                  >
                    {c.title || t('untitledChat')}
                  </a>
                  <PlatformBadge chat={c} adapter={p.adapter} />
                  <button
                    type="button"
                    class="icon chat-action"
                    // A chat can only be read from its own platform.
                    disabled={c.platform !== p.adapter.id}
                    title={
                      c.platform === p.adapter.id
                        ? t('exportChat')
                        : t('exportOnOtherPlatform', platforms[c.platform]?.name ?? c.platform)
                    }
                    aria-label={t('exportChat')}
                    aria-expanded={editing?.kind === 'export' && editing.id === c.id}
                    onClick={() =>
                      setEditing(
                        editing?.kind === 'export' && editing.id === c.id
                          ? null
                          : { kind: 'export', id: c.id },
                      )
                    }
                  >
                    ⤓
                  </button>
                  <button
                    type="button"
                    class="icon chat-action"
                    title={t('removeFromFolder')}
                    aria-label={t('removeFromFolder')}
                    onClick={() => update((d) => unassignChat(d, c.platform, c.externalId))}
                  >
                    ×
                  </button>
                </li>,
                editing?.kind === 'export' && editing.id === c.id && (
                  <li key={`${c.id}-export`} class="export-menu">
                    <span>{t('exportLabel')}</span>
                    <ExportButtons
                      exporter={p.exporter}
                      externalId={c.externalId}
                      fallbackTitle={c.title}
                      onDone={() => setEditing(null)}
                    />
                  </li>
                ),
              ])}
            </ul>
          )}
        </>
      )}
    </li>
  );
}

/** Search field. Escape clears it. */
function SearchBox({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  return (
    <div class="search">
      <input
        type="search"
        class="search-input"
        value={value}
        placeholder={t('searchPlaceholder')}
        aria-label={t('searchPlaceholder')}
        maxLength={200}
        onInput={(e) => onChange(e.currentTarget.value)}
        onKeyDown={(e) => {
          // Keep the platform from receiving keystrokes while typing here.
          e.stopPropagation();
          if (e.key === 'Escape') onChange('');
        }}
      />
      {value && (
        <button
          type="button"
          class="icon"
          title={t('clearSearch')}
          aria-label={t('clearSearch')}
          onClick={() => onChange('')}
        >
          ×
        </button>
      )}
    </div>
  );
}

/** Search results: flat list with each chat's folder path. */
function SearchResults({
  data,
  query,
  chatId,
  adapter,
}: {
  data: EntropiaData;
  query: string;
  chatId: string | null;
  adapter: PlatformAdapter;
}) {
  // Folders are shared: search chats from every platform.
  const results = searchChats(data, null, query);
  if (results.length === 0) return <p class="empty">{t('noResults')}</p>;
  return (
    <ul class="results" aria-label={t('searchResults')}>
      {results.map((c) => (
        <li key={c.id} class={isCurrent(c, adapter, chatId) ? 'current' : undefined}>
          <a href={c.url} title={c.title || c.url} {...chatLinkProps(c, adapter)}>
            <span class="result-title">
              {c.title || t('untitledChat')}
              <PlatformBadge chat={c} adapter={adapter} />
            </span>
            <span class="result-path">{folderPath(data, c.folderId).join(' / ')}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Panel footer: the open chat and which folder it is in. */
function CurrentChat({
  data,
  chatId,
  adapter,
  exporter,
}: {
  data: EntropiaData;
  chatId: string | null;
  adapter: PlatformAdapter;
  exporter: Exporter;
}) {
  // The platform changes <title> after the URL; re-read it every second.
  const [pageTitle, setPageTitle] = useState(() => adapter.currentTitle(document));
  useEffect(() => {
    const timer = setInterval(() => setPageTitle(adapter.currentTitle(document)), 1000);
    return () => clearInterval(timer);
  }, [adapter]);
  const saved = chatId ? findChat(data, adapter.id, chatId) : undefined;
  // The platform sets or changes the title after creating the chat: keep the
  // saved one up to date to show it in the tree.
  useEffect(() => {
    if (chatId && saved && pageTitle && saved.title !== pageTitle) {
      update((d) => updateChatTitle(d, adapter.id, chatId, pageTitle));
    }
  }, [chatId, saved?.title, pageTitle, adapter]);
  if (!chatId) return <>{t('noChatOpen')}</>;
  const title = pageTitle ?? (saved?.title || t('untitledChat'));
  const folders = flattenFolders(data);
  return (
    <>
      <div class="current-title" title={chatId}>
        {t('currentChat')} <strong>{title}</strong>
      </div>
      <label class="assign">
        {t('chatFolder')}
        <select
          value={saved?.folderId ?? ''}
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
                      title: adapter.currentTitle(document) ?? '',
                    },
                    folderId,
                  )[0],
            );
          }}
        >
          <option value="">{t('noFolder')}</option>
          {folders.map(({ folder, depth }) => (
            <option key={folder.id} value={folder.id}>
              {'  '.repeat(depth) + folder.name}
            </option>
          ))}
        </select>
      </label>
      <div class="export">
        <span>{t('exportLabel')}</span>
        <ExportButtons exporter={exporter} externalId={chatId} fallbackTitle={title} />
      </div>
    </>
  );
}

/** State of the last export: in progress or error. */
function ExportStatus({ state, adapter }: { state: ExportState; adapter: PlatformAdapter }) {
  if (state.status === 'busy') return <p class="export-status">{t('exporting')}</p>;
  if (state.status === 'error')
    return (
      <p class="export-status error" role="alert">
        {t('exportError', [state.message, adapter.site])}
      </p>
    );
  return null;
}

export function App({ tracker, adapter }: { tracker: ChatTracker; adapter: PlatformAdapter }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Editing>(null);
  const [collapsed, setCollapsed] = useState<Set<Id>>(new Set());
  const [query, setQuery] = useState('');
  const searching = query.trim() !== '';
  const chatId = useChatId(tracker);
  const data = useData();
  const exporter = useExporter(adapter);
  const isEmpty = data !== null && Object.keys(data.folders).length === 0;
  const hasChats = !!data && Object.values(data.items).some((i) => i.kind === 'chat');
  // Dropping into a collapsed folder expands it to show the result.
  const dnd = useDnd(data, (target) => {
    if (target !== null && collapsed.has(target)) toggle(target);
  });
  const draggedFolder = dnd.dragging?.kind === 'folder' ? data?.folders[dnd.dragging.id] : undefined;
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
          class="panel"
          role="dialog"
          aria-label={t('extName')}
          // The panel's drags must not reach the platform (its file drop zone).
          onDragEnter={(e) => e.stopPropagation()}
          onDragOver={(e) => e.stopPropagation()}
          onDragLeave={(e) => e.stopPropagation()}
          onDrop={(e) => e.stopPropagation()}
        >
          <header class="panel-header">
            <h1>{t('extName')}</h1>
            <button
              type="button"
              class="small"
              onClick={() => {
                setQuery('');
                setEditing({ kind: 'create', parentId: null });
              }}
            >
              + {t('newFolder')}
            </button>
            <button
              class="close"
              type="button"
              aria-label={t('closePanel')}
              title={t('closePanel')}
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </header>
          <div
            class="panel-body"
            {...dnd.targetProps(null)}
            onDragLeave={(e: DragEvent) => {
              const to = e.relatedTarget as Node | null;
              if (!to || !(e.currentTarget as Node).contains(to)) dnd.clearOver();
            }}
          >
            {(hasChats || searching) && <SearchBox value={query} onChange={setQuery} />}
            {data && searching && (
              <SearchResults data={data} query={query} chatId={chatId} adapter={adapter} />
            )}
            {!searching && isEmpty && editing?.kind !== 'create' && (
              <p class="empty">{t('emptyFolders')}</p>
            )}
            {data && !searching && (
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
              />
            )}
            {showRootZone && !searching && (
              <div class={dnd.over === null ? 'root-drop drop-target' : 'root-drop'}>
                {t('dropToTopLevel')}
              </div>
            )}
          </div>
          <footer class="panel-footer">
            {data && (
              <CurrentChat data={data} chatId={chatId} adapter={adapter} exporter={exporter} />
            )}
            <ExportStatus state={exporter.state} adapter={adapter} />
          </footer>
        </section>
      )}
      <button
        class="toggle"
        type="button"
        aria-expanded={open}
        aria-label={t('togglePanel')}
        title={t('togglePanel')}
        onClick={() => setOpen((o) => !o)}
        // Extension icon (inline SVG, no external resources).
        dangerouslySetInnerHTML={{ __html: iconSvg }}
      />
    </>
  );
}
