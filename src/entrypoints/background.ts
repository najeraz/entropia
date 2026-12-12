// SPDX-License-Identifier: GPL-3.0-only
/**
 * Service worker mínimo: deja inicializado el almacenamiento al instalar y
 * abre la página de impresión cuando el panel exporta un chat a PDF.
 */
import { dataItem } from '@/lib/storage';
import { PRINT_MESSAGE, type PrintRequest, openPrintTab } from '@/lib/print';

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(async ({ reason }) => {
    if (reason === 'install') {
      // Escribe el documento vacío para que exista desde el primer momento.
      await dataItem.setValue(await dataItem.getValue());
    }
  });

  browser.runtime.onMessage.addListener((msg: unknown, sender, sendResponse) => {
    const req = msg as Partial<PrintRequest> | undefined;
    if (req?.type !== PRINT_MESSAGE || !req.conversation) return;
    openPrintTab(req.conversation, sender.tab?.id).then(
      () => sendResponse({ ok: true }),
      (e: unknown) => sendResponse({ ok: false, error: String(e) }),
    );
    return true; // respuesta asíncrona
  });
});
