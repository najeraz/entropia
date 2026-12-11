// SPDX-License-Identifier: GPL-3.0-only
/**
 * Panel flotante: árbol de carpetas y subcarpetas (crear, renombrar, borrar),
 * chats guardados en cada carpeta (abrir, quitar) y selector para poner el
 * chat abierto en una carpeta o sacarlo de ella. Layout provisional y
 * sencillo: el diseño definitivo se hace aparte. Sin arrastrar y soltar ni
 * búsqueda todavía.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ChatItem, EntropiaData, Folder, Id } from '@/lib/model';
import type { ChatTracker } from '@/lib/chat-tracker';
import type { PlatformAdapter } from '@/lib/platforms/types';
import { loadData, update, watchData } from '@/lib/storage';
import {
  assignChat,
  childFolders,
  createFolder,
  deleteFolder,
  findChat,
  flattenFolders,
  itemsIn,
  renameFolder,
  unassignChat,
  updateChatTitle,
} from '@/lib/tree';
import { t } from '@/lib/i18n';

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

/** Qué fila está editando el usuario ahora mismo (solo una a la vez). */
type Editing =
  | { kind: 'create'; parentId: Id | null }
  | { kind: 'rename'; id: Id }
  | { kind: 'delete'; id: Id }
  | null;

/** Campo de texto que guarda con Enter y cancela con Escape. */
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
          // Que claude.ai no reciba las teclas mientras se escribe aquí.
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

interface TreeProps {
  data: EntropiaData;
  chatId: string | null;
  editing: Editing;
  setEditing: (e: Editing) => void;
  collapsed: Set<Id>;
  toggle: (id: Id) => void;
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

  return (
    <li>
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
        <div class="row">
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
              {chats.map((c) => (
                <li key={c.id} class={c.externalId === p.chatId ? 'current' : undefined}>
                  <a href={c.url} title={c.title || c.url}>
                    {c.title || t('untitledChat')}
                  </a>
                  <button
                    type="button"
                    class="icon remove"
                    title={t('removeFromFolder')}
                    aria-label={t('removeFromFolder')}
                    onClick={() => update((d) => unassignChat(d, c.platform, c.externalId))}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </li>
  );
}

/** Pie del panel: chat abierto y en qué carpeta está. */
function CurrentChat({
  data,
  chatId,
  adapter,
}: {
  data: EntropiaData;
  chatId: string | null;
  adapter: PlatformAdapter;
}) {
  // claude.ai cambia <title> después de la URL; se relee cada segundo.
  const [pageTitle, setPageTitle] = useState(() => adapter.currentTitle(document));
  useEffect(() => {
    const timer = setInterval(() => setPageTitle(adapter.currentTitle(document)), 1000);
    return () => clearInterval(timer);
  }, [adapter]);
  const saved = chatId ? findChat(data, adapter.id, chatId) : undefined;
  // claude.ai pone o cambia el título después de crear el chat: se mantiene al
  // día el que está guardado para mostrarlo en el árbol.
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
    </>
  );
}

export function App({ tracker, adapter }: { tracker: ChatTracker; adapter: PlatformAdapter }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Editing>(null);
  const [collapsed, setCollapsed] = useState<Set<Id>>(new Set());
  const chatId = useChatId(tracker);
  const data = useData();
  const isEmpty = data !== null && Object.keys(data.folders).length === 0;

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
        <section class="panel" role="dialog" aria-label={t('extName')}>
          <header class="panel-header">
            <h1>{t('extName')}</h1>
            <button
              type="button"
              class="small"
              onClick={() => setEditing({ kind: 'create', parentId: null })}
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
          <div class="panel-body">
            {isEmpty && editing?.kind !== 'create' && <p class="empty">{t('emptyFolders')}</p>}
            {data && (
              <FolderList
                parentId={null}
                data={data}
                chatId={chatId}
                editing={editing}
                setEditing={setEditing}
                collapsed={collapsed}
                toggle={toggle}
              />
            )}
          </div>
          <footer class="panel-footer">
            {data && <CurrentChat data={data} chatId={chatId} adapter={adapter} />}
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
      >
        E
      </button>
    </>
  );
}
