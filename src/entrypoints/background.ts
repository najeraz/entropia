// SPDX-License-Identifier: GPL-3.0-only
/**
 * Minimal service worker: initializes storage on install and opens the
 * print page when the panel exports a chat to PDF.
 */
import { dataItem } from '@/lib/storage';
import { GEMINI_OPEN_MESSAGE, GEMINI_STATUS_MESSAGE, dropGeminiScript, ensureGeminiScript, hasGemini } from '@/lib/gemini-site';
import { snapshot, startHintItem, startSeedItem, withStarterFolders } from '@/lib/starter';
import { TOGGLE_PANEL_MESSAGE, isGeminiUrl, isSupportedUrl } from '@/lib/toolbar';
import { OPEN_MESSAGE, type OpenRequest, openMigration } from '@/lib/migrate/handoff';
import { registerSearchSpike } from '@/lib/search-spike/background';
import { PRINT_MESSAGE, type PrintRequest, openPrintTab } from '@/lib/print';

export default defineBackground(() => {
  registerSearchSpike();
  // Gemini is optional: its panel is registered once the site is allowed, and
  // again after an update or a restart in case the registration was lost.
  const syncGemini = () => ensureGeminiScript().catch(() => false);
  browser.runtime.onStartup.addListener(syncGemini);
  browser.permissions.onAdded.addListener(syncGemini);
  browser.permissions.onRemoved.addListener(async () => {
    if (!(await hasGemini())) await dropGeminiScript().catch(() => {});
  });

  browser.runtime.onInstalled.addListener(async ({ reason }) => {
    void syncGemini();
    if (reason === 'install') {
      // Fresh install: write the document with the example folders (only if
      // nothing is saved) and turn the start hint on.
      const data = await dataItem.getValue();
      const seeded = withStarterFolders(data, browser.i18n.getMessage('starterFolder'), browser.i18n.getMessage('starterSubfolder'));
      await dataItem.setValue(seeded);
      if (seeded !== data) {
        await startSeedItem.setValue(snapshot(seeded));
        await startHintItem.setValue(true);
      }
    }
  });

  // The toolbar icon has a popup (a menu to open Claude, ChatGPT or Gemini)
  // for pages without a panel. On the supported sites the popup is switched
  // off for that tab so the click toggles the panel; Chrome forgets a tab's
  // setting when it navigates, hence it is set again on every load. If the
  // popup still opens there, it toggles the panel itself (see popup/main.ts).
  const sync = (tabId: number | undefined, url: string | undefined) => {
    if (!isSupportedUrl(url)) return;
    if (tabId !== undefined) void browser.action.setPopup({ tabId, popup: '' });
  };
  browser.tabs.onUpdated.addListener((id, change, tab) => {
    if (change.status === 'loading' || change.status === 'complete' || change.url) sync(id, tab.url);
  });
  browser.tabs.onActivated.addListener(({ tabId }) => {
    browser.tabs.get(tabId).then((t) => sync(tabId, t.url), () => {});
  });

  // Toolbar click, reached only where the popup is off (a supported site).
  browser.action.onClicked.addListener(async (tab) => {
    // Gemini not allowed yet: the toolbar click is the place to ask.
    if (tab.id !== undefined && isGeminiUrl(tab.url) && !(await ensureGeminiScript())) {
      await browser.tabs.create({ url: browser.runtime.getURL('/gemini-enable.html') });
      return;
    }
    if (tab.id !== undefined && isSupportedUrl(tab.url)) {
      try {
        await browser.tabs.sendMessage(tab.id, { type: TOGGLE_PANEL_MESSAGE });
        return;
      } catch {
        // Content script not there yet (tab opened before install/update).
      }
      await browser.tabs.reload(tab.id);
    }
  });

  browser.runtime.onMessage.addListener((msg: unknown, _sender, sendResponse) => {
    const m = msg as { type?: string } | undefined;
    if (m?.type === GEMINI_STATUS_MESSAGE) {
      hasGemini().then(sendResponse, () => sendResponse(false));
      return true;
    }
    if (m?.type === GEMINI_OPEN_MESSAGE) {
      browser.tabs
        .create({ url: browser.runtime.getURL('/gemini-enable.html') })
        .then(() => sendResponse(true), () => sendResponse(false));
      return true;
    }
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
