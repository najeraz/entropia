// SPDX-License-Identifier: GPL-3.0-only
import { DOWNLOAD_FOLDER, ENTROPIA_STORE_ID, HELLO, PING } from '../../../../src/lib/companion-protocol';
import { ENTROPIA_ID_KEY } from '../lib/entropia';

const pageUrl = (folderId?: string) =>
  browser.runtime.getURL('/bulk.html') + (folderId ? `?folder=${encodeURIComponent(folderId)}` : '');

/** The toolbar icon, or Entropía's "Download folder", opens the download page in a tab. */
export default defineBackground(() => {
  browser.action.onClicked.addListener(() => {
    void browser.tabs.create({ url: pageUrl() });
  });
  browser.runtime.onMessageExternal.addListener((msg: unknown, sender, sendResponse) => {
    const m = msg as { type?: unknown; folderId?: unknown } | null;
    if (!sender.id) return;
    if (m?.type === PING) {
      sendResponse({ ok: true });
      return;
    }
    // Entropía says hello with its own id, which an unpacked copy does not keep.
    if (m?.type === HELLO) {
      void browser.storage.local.set({ [ENTROPIA_ID_KEY]: sender.id });
      return;
    }
    if (m?.type === DOWNLOAD_FOLDER && typeof m.folderId === 'string') {
      const folderId = m.folderId;
      void browser.storage.local.get(ENTROPIA_ID_KEY).then(async (s) => {
        const known = s[ENTROPIA_ID_KEY];
        if (sender.id !== known && sender.id !== ENTROPIA_STORE_ID) return sendResponse({ ok: false });
        await browser.tabs.create({ url: pageUrl(folderId) });
        sendResponse({ ok: true });
      });
      return true;
    }
  });
});
