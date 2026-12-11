// SPDX-License-Identifier: GPL-3.0-only
/**
 * Service worker mínimo. Por ahora solo deja inicializado el almacenamiento
 * al instalar; queda listo para lo que venga (menús, atajos, mensajes).
 */
import { dataItem } from '@/lib/storage';

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(async ({ reason }) => {
    if (reason === 'install') {
      // Escribe el documento vacío para que exista desde el primer momento.
      await dataItem.setValue(await dataItem.getValue());
    }
  });
});
