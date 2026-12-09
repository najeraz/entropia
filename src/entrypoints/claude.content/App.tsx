// SPDX-License-Identifier: GPL-3.0-only
/**
 * Placeholder de interfaz. El layout (panel lateral, árbol de carpetas,
 * drag & drop) se diseña aparte; esto solo comprueba que el Shadow DOM,
 * Preact, el almacenamiento y la detección del chat funcionan juntos.
 */
import { useEffect, useState } from 'preact/hooks';
import { claude } from '@/lib/platforms/claude';
import { loadData, watchData } from '@/lib/storage';
import { t } from '@/lib/i18n';

function useCurrentChatId() {
  const read = () => claude.chatIdFromUrl(new URL(location.href));
  const [id, setId] = useState(read);
  useEffect(() => {
    // claude.ai es una SPA: WXT emite este evento al cambiar de URL.
    const onChange = () => setId(read());
    window.addEventListener('wxt:locationchange', onChange);
    return () => window.removeEventListener('wxt:locationchange', onChange);
  }, []);
  return id;
}

export function App() {
  const chatId = useCurrentChatId();
  const [folderCount, setFolderCount] = useState(0);

  useEffect(() => {
    loadData().then((d) => setFolderCount(Object.keys(d.folders).length));
    return watchData((d) => setFolderCount(Object.keys(d.folders).length));
  }, []);

  return (
    <div class="entropia-placeholder" title={chatId ?? ''}>
      {t('extName')} · {t('uiPlaceholder', String(folderCount))}
    </div>
  );
}
