// SPDX-License-Identifier: GPL-3.0-only
/**
 * Panel flotante: árbol de carpetas y subcarpetas (crear, renombrar, borrar),
 * chats guardados en cada carpeta (abrir, quitar) y selector para poner el
 * chat abierto en una carpeta o sacarlo de ella. Chats y carpetas se mueven
 * arrastrando y soltando (HTML5 nativo); también se pueden soltar en una carpeta
 * los chats arrastrados desde la lista propia del sitio. Layout provisional y sencillo: el
 * diseño definitivo se hace aparte. Un buscador arriba filtra los chats
 * guardados por título. El chat abierto o cualquier chat guardado se exporta a
 * Markdown (descarga) o a PDF (página de impresión de la extensión).
 *
 * El mismo panel sirve para todas las plataformas (claude.ai, chatgpt.com):
 * las carpetas son compartidas y cada chat lleva su plataforma. Los chats de
 * otra plataforma se marcan con su nombre y se abren en otra pestaña.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ChatItem, EntropiaData, Folder, Id } from '@/lib/model';
import type { ChatRef } from '@/lib/tree';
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
import { chatFromLink, dropEffectFor, firstUri, hasLink } from '@/lib/native-drag';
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

/** Qué fila está editando el usuario ahora mismo (solo una a la vez). */
type Editing =
  | { kind: 'create'; parentId: Id | null }
  | { kind: 'rename'; id: Id }
  | { kind: 'delete'; id: Id }
  /** Menú de exportación abierto bajo un chat guardado (id del item). */
  | { kind: 'export'; id: Id }
  | null;

type ExportState = { status: 'idle' } | { status: 'busy' } | { status: 'error'; message: string };

interface Exporter {
  state: ExportState;
  /** Descarga el chat de la plataforma y lo exporta en el formato pedido. */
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

/** Botones Markdown / PDF. */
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

/** Nombre de la plataforma de un chat que no es de la página actual. */
function PlatformBadge({ chat, adapter }: { chat: ChatItem; adapter: PlatformAdapter }) {
  if (chat.platform === adapter.id) return null;
  const name = platforms[chat.platform]?.name ?? chat.platform;
  return (
    <span class="badge" title={t('otherPlatformChat', name)}>
      {name}
    </span>
  );
}

/** Enlace a un chat guardado: los de otra plataforma se abren en otra pestaña. */
function chatLinkProps(chat: ChatItem, adapter: PlatformAdapter) {
  return chat.platform === adapter.id ? {} : { target: '_blank', rel: 'noopener noreferrer' };
}

const isCurrent = (chat: ChatItem, adapter: PlatformAdapter, chatId: string | null) =>
  chat.platform === adapter.id && chat.externalId === chatId;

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
          // Que la plataforma no reciba las teclas mientras se escribe aquí.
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
 * Estado y manejadores de arrastrar y soltar. Lo arrastrado se guarda aquí y
 * no en dataTransfer porque durante dragover el navegador no deja leerlo.
 * También acepta chats arrastrados desde la lista propia del sitio: se
 * reconocen por el href del enlace (ver useNativeChatDrag).
 */
interface Dnd {
  dragging: DragRef | null;
  /** Carpeta resaltada como destino; null = nivel superior; undefined = ninguna. */
  over: Id | null | undefined;
  sourceProps: (ref: DragRef, label: string) => Record<string, unknown>;
  targetProps: (target: Id | null) => Record<string, unknown>;
  /** Quita el resaltado (el puntero salió del panel). */
  clearOver: () => void;
  /** Empieza o termina un arrastre que no nació en el panel. */
  setExternal: (ref: DragRef | null) => void;
  /** Para el arrastre con puntero: resalta la carpeta bajo el puntero si acepta. */
  hoverAt: (target: Id | null | undefined) => void;
  /** Para el arrastre con puntero: suelta lo arrastrado en la carpeta resaltada. */
  dropHere: () => void;
}

/** Chat que viene en el dataTransfer (p. ej. un enlace arrastrado desde otra ventana). */
function chatFromTransfer(dt: DataTransfer | null): DragRef | null {
  if (!dt) return null;
  const href = firstUri(dt.getData('text/uri-list')) ?? dt.getData('text/plain').trim();
  if (!href) return null;
  const html = dt.getData('text/html');
  const text = html
    ? (new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '')
    : '';
  const chat = chatFromLink(href, text, location.href);
  return chat ? { kind: 'chat', chat } : null;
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
    setExternal: (ref) => (ref ? setDragging(ref) : end()),
    hoverAt: (target) =>
      setOver(
        target !== undefined && dragging && data && canDrop(data, dragging, target)
          ? target
          : undefined,
      ),
    dropHere: () => {
      const ref = dragging;
      const target = over;
      end();
      if (ref && target !== undefined && data && canDrop(data, ref, target))
        update((d) => drop(d, ref, target)).then(() => onDropped(target));
    },
    sourceProps: (ref, label) => ({
      draggable: true,
      onDragStart: (e: DragEvent) => {
        e.stopPropagation();
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', label);
        }
        // Cambiar el DOM dentro de dragstart puede cancelar el arrastre en Chrome.
        setTimeout(() => setDragging(ref), 0);
      },
      onDragEnd: end,
    }),
    targetProps: (target) => ({
      // Para encontrar la carpeta bajo el puntero en el arrastre con puntero.
      'data-drop-folder': target ?? '',
      onDragOver: (e: DragEvent) => {
        const dt = e.dataTransfer;
        // Sin arrastre conocido puede ser un enlace de otra ventana: se acepta
        // en cualquier carpeta y se comprueba al soltar.
        const unknownLink = !dragging && !!dt && hasLink([...dt.types]);
        if (!dragging && !unknownLink) return;
        // El destino más interno decide, aunque no acepte: así no se resalta
        // la carpeta de fuera al pasar por una que no vale.
        e.stopPropagation();
        const ok = dragging
          ? !!data && canDrop(data, dragging, target)
          : target !== null && !!data?.folders[target];
        if (ok) {
          e.preventDefault();
          if (dt) {
            const internal = dragging?.kind === 'folder' || dragging?.kind === 'item';
            dt.dropEffect = internal ? 'move' : dropEffectFor(dt.effectAllowed);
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
        if (ref) update((d) => drop(d, ref, target)).then(() => onDropped(target));
      },
    }),
  };
}

/**
 * Escucha en la página los arrastres que empiezan en un enlace a un chat (la
 * barra lateral del sitio, su lista de recientes...). Solo usa el href y el
 * texto visible del enlace, nunca selectores del sitio. Los arrastres que
 * nacen dentro del panel ya los maneja useDnd.
 */
/** Movimiento mínimo (px) antes de que pulsar un enlace cuente como arrastre. */
const DRAG_THRESHOLD = 6;

/**
 * Los sitios marcan sus enlaces de la barra lateral como draggable="false"
 * (ChatGPT, Claude) y ordenan con eventos de puntero, así que no hay arrastre
 * HTML5 que escuchar. Esto hace un arrastre propio con eventos de puntero:
 * al pulsar un enlace a un chat y moverlo, aparece una etiqueta con su título
 * que sigue al puntero; al soltarla sobre una carpeta del panel se guarda ahí.
 * Solo escucha: nunca cancela los eventos del sitio, salvo el clic que sigue
 * a un arrastre (para que no abra el chat).
 */
function usePointerChatDrag(
  dnd: Dnd,
  ghost: { current: HTMLDivElement | null },
  shadowHost: () => ShadowRoot | null,
  openPanel: () => void,
) {
  const latest = useRef(dnd);
  latest.current = dnd;
  useEffect(() => {
    let start: { x: number; y: number; chat: ChatRef; id: number } | null = null;
    let active = false;

    const reset = () => {
      start = null;
      if (active) {
        active = false;
        if (ghost.current) ghost.current.hidden = true;
        document.documentElement.style.removeProperty('cursor');
      }
    };
    const folderAt = (x: number, y: number): Id | null | undefined => {
      const root = shadowHost();
      const el = root?.elementFromPoint(x, y);
      if (!el || !root?.host.contains(document.elementFromPoint(x, y))) return undefined;
      if (el.closest('button.toggle')) {
        openPanel();
        return undefined;
      }
      const f = el.closest('[data-drop-folder]');
      if (!f) return undefined;
      const id = f.getAttribute('data-drop-folder');
      return id ? id : null;
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      if (!e.isPrimary || e.pointerType === 'touch') return;
      const path = e.composedPath();
      if (path.some((n) => n instanceof Element && n.localName === 'entropia-root')) return;
      const a = path.find(
        (n): n is HTMLAnchorElement => n instanceof HTMLAnchorElement && !!n.href,
      );
      if (!a) return;
      const text = a.innerText || a.title || a.getAttribute('aria-label') || '';
      const chat = chatFromLink(a.href, text, location.href);
      if (chat) start = { x: e.clientX, y: e.clientY, chat, id: e.pointerId };
    };
    const onMove = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      if (!active) {
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < DRAG_THRESHOLD) return;
        active = true;
        latest.current.setExternal({ kind: 'chat', chat: start.chat });
        if (ghost.current) {
          ghost.current.textContent = start.chat.title || t('untitledChat');
          ghost.current.hidden = false;
        }
        document.documentElement.style.setProperty('cursor', 'grabbing');
      }
      window.getSelection()?.removeAllRanges();
      if (ghost.current)
        ghost.current.style.transform = `translate(${e.clientX + 12}px, ${e.clientY + 12}px)`;
      latest.current.hoverAt(folderAt(e.clientX, e.clientY));
    };
    const onUp = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      const wasActive = active;
      reset();
      if (!wasActive) return;
      latest.current.dropHere();
      // El clic que sigue a soltar no debe abrir el chat arrastrado.
      const stop = (ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      window.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', stop, true), 0);
    };
    const onCancel = () => {
      // pointercancel también llega si empieza un arrastre HTML5 nativo: ese
      // camino (useNativeChatDrag) sigue solo.
      if (active) latest.current.setExternal(null);
      reset();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && active) onCancel();
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerup', onUp, true);
    document.addEventListener('pointercancel', onCancel, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('pointerup', onUp, true);
      document.removeEventListener('pointercancel', onCancel, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, []);
}

function useNativeChatDrag(dnd: Dnd) {
  const latest = useRef(dnd);
  latest.current = dnd;
  useEffect(() => {
    const onDragStart = (e: DragEvent) => {
      const path = e.composedPath();
      if (path.some((n) => n instanceof Element && n.localName === 'entropia-root')) return;
      const a = path.find(
        (n): n is HTMLAnchorElement => n instanceof HTMLAnchorElement && !!n.href,
      );
      if (!a) return;
      const text = a.innerText || a.title || a.getAttribute('aria-label') || '';
      const chat = chatFromLink(a.href, text, location.href);
      if (!chat) return;
      // Cambiar el DOM dentro de dragstart puede cancelar el arrastre en Chrome.
      setTimeout(() => latest.current.setExternal({ kind: 'chat', chat }), 0);
    };
    const onDragEnd = () => {
      if (latest.current.dragging?.kind === 'chat') latest.current.setExternal(null);
    };
    document.addEventListener('dragstart', onDragStart, true);
    document.addEventListener('dragend', onDragEnd, true);
    return () => {
      document.removeEventListener('dragstart', onDragStart, true);
      document.removeEventListener('dragend', onDragEnd, true);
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
                    // Solo se puede leer un chat desde su propia plataforma.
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

/** Campo de búsqueda. Escape lo vacía. */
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
          // Que la plataforma no reciba las teclas mientras se escribe aquí.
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

/** Resultados de la búsqueda: lista plana con la ruta de carpetas de cada chat. */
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
  // Las carpetas son compartidas: se busca en los chats de todas las plataformas.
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

/** Pie del panel: chat abierto y en qué carpeta está. */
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
  // La plataforma cambia <title> después de la URL; se relee cada segundo.
  const [pageTitle, setPageTitle] = useState(() => adapter.currentTitle(document));
  useEffect(() => {
    const timer = setInterval(() => setPageTitle(adapter.currentTitle(document)), 1000);
    return () => clearInterval(timer);
  }, [adapter]);
  const saved = chatId ? findChat(data, adapter.id, chatId) : undefined;
  // La plataforma pone o cambia el título después de crear el chat: se mantiene al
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
      <div class="export">
        <span>{t('exportLabel')}</span>
        <ExportButtons exporter={exporter} externalId={chatId} fallbackTitle={title} />
      </div>
    </>
  );
}

/** Estado de la última exportación: en curso o error. */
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
  // Al soltar dentro de una carpeta cerrada se abre para ver el resultado.
  const dnd = useDnd(data, (target) => {
    if (target !== null && collapsed.has(target)) toggle(target);
  });
  useNativeChatDrag(dnd);
  const ghost = useRef<HTMLDivElement>(null);
  usePointerChatDrag(
    dnd,
    ghost,
    () => (ghost.current?.getRootNode() as ShadowRoot | undefined) ?? null,
    () => setOpen(true),
  );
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
          // Los arrastres del panel no deben llegar a la plataforma (su zona para soltar archivos).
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
        // Pasar un chat arrastrado por encima del botón abre el panel para soltarlo.
        onDragEnter={(e: DragEvent) => {
          const dt = e.dataTransfer;
          if (dnd.dragging?.kind === 'chat' || (dt && hasLink([...dt.types]))) setOpen(true);
        }}
        // Icono de la extensión (SVG propio, sin recursos externos).
        dangerouslySetInnerHTML={{ __html: iconSvg }}
      />
      <div ref={ghost} class="drag-ghost" hidden aria-hidden="true" />
    </>
  );
}
