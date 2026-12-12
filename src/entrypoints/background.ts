// SPDX-License-Identifier: GPL-3.0-only
/**
 * Minimal service worker: initializes storage on install and opens the
 * print page when the panel exports a chat to PDF.
 */
import { dataItem } from '@/lib/storage';
import { PRINT_MESSAGE, type PrintRequest, openPrintTab } from '@/lib/print';

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(async ({ reason }) => {
    if (reason === 'install') {
      // Write the empty document so it exists from the start.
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
    return true; // async response
  });
});
