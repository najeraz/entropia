// SPDX-License-Identifier: GPL-3.0-only
/**
 * Esqueleto de la interfaz: un botón fijo que abre y cierra un panel flotante.
 * El layout definitivo (árbol de carpetas, drag & drop) se diseña aparte; esto
 * solo comprueba que Shadow DOM, Preact, almacenamiento, i18n y detección del
 * chat funcionan juntos.
 */
import { useEffect, useState } from 'preact/hooks';
import type { EntropiaData } from '@/lib/model';
import type { ChatTracker } from '@/lib/chat-tracker';
import { loadData, watchData } from '@/lib/storage';
import { childFolders } from '@/lib/tree';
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

export function App({ tracker }: { tracker: ChatTracker }) {
  const [open, setOpen] = useState(false);
  const chatId = useChatId(tracker);
  const data = useData();
  const folders = data ? childFolders(data, null) : [];

  return (
    <>
      {open && (
        <section class="panel" role="dialog" aria-label={t('extName')}>
          <header class="panel-header">
            <h1>{t('extName')}</h1>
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
            {data && folders.length === 0 && <p class="empty">{t('emptyFolders')}</p>}
            {folders.length > 0 && (
              <ul class="folders">
                {folders.map((f) => (
                  <li key={f.id}>{f.name}</li>
                ))}
              </ul>
            )}
          </div>
          <footer class="panel-footer">
            {chatId ? (
              <>
                {t('currentChat')} <code>{chatId}</code>
              </>
            ) : (
              t('noChatOpen')
            )}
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
