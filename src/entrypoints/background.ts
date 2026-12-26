// SPDX-License-Identifier: GPL-3.0-only
/**
 * Minimal service worker: initializes storage on install and opens the
 * print page when the panel exports a chat to PDF.
 */
import { dataItem } from '@/lib/storage';
import { startHintItem, withStarterFolders } from '@/lib/starter';
import { TOGGLE_PANEL_MESSAGE, isSupportedUrl } from '@/lib/toolbar';
import { OPEN_MESSAGE, type OpenRequest, openMigration } from '@/lib/migrate/handoff';
import { PRINT_MESSAGE, type PrintRequest, openPrintTab } from '@/lib/print';

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(async ({ reason }) => {
    if (reason === 'install') {
      // Fresh install: write the document with the example folders (only if
      // nothing is saved) and turn the start hint on.
      const data = await dataItem.getValue();
      const seeded = withStarterFolders(data, browser.i18n.getMessage('starterFolder'), browser.i18n.getMessage('starterSubfolder'));
      await dataItem.setValue(seeded);
      if (seeded !== data) await startHintItem.setValue(true);
    }
  });

  // Toolbar icon: toggle the panel on the supported sites; anywhere else
  // there is no panel, so open claude.ai.
  browser.action.onClicked.addListener(async (tab) => {
    if (tab.id !== undefined && isSupportedUrl(tab.url)) {
      try {
        await browser.tabs.sendMessage(tab.id, { type: TOGGLE_PANEL_MESSAGE });
        return;
      } catch {
        // Content script not there yet (tab opened before install/update).
      }
      await browser.tabs.reload(tab.id);
      return;
    }
    await browser.tabs.create({ url: 'https://claude.ai/' });
  });

  browser.runtime.onMessage.addListener((msg: unknown, _sender, sendResponse) => {
    const open = msg as Partial<OpenRequest> | undefined;
    if (open?.type !== OPEN_MESSAGE) return;
    openMigration(open as OpenRequest).then(
      () => sendResponse({ ok: true }),
      (e: unknown) => sendResponse({ ok: false, error: String(e) }),
    );
    return true;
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
