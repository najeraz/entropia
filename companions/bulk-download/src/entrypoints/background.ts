// SPDX-License-Identifier: GPL-3.0-only
import {
  BULK,
  type BulkEntry,
  type BulkRequest,
  type BulkZip,
  ENTROPIA_STORE_ID,
  HELLO,
  PING,
} from '../../../../src/lib/companion-protocol';
import { ENTROPIA_ID_KEY } from '../lib/entropia';
import { Job, toBase64 } from '../lib/job';
import { hasTab, readChat } from '../lib/tabs';

const ACCEPTED_KEY = 'noticeAccepted';

const validEntry = (e: BulkEntry): boolean =>
  !!e &&
  (e.platform === 'claude' || e.platform === 'chatgpt') &&
  typeof e.id === 'string' &&
  typeof e.title === 'string' &&
  Array.isArray(e.dir) &&
  e.dir.every((d) => typeof d === 'string');

/**
 * Does the downloads Entropía asks for. The panel of Entropía shows the notice,
 * the progress and the save button; this worker reads the chats and builds the zip.
 */
export default defineBackground(() => {
  const job = new Job({
    hasTab,
    read: readChat,
    labels: (c) => ({
      roles: { user: browser.i18n.getMessage('roleUser'), assistant: c.assistantName },
      untitled: browser.i18n.getMessage('untitledChat'),
      source: browser.i18n.getMessage('exportSource', [
        c.url,
        new Date().toLocaleString(browser.i18n.getUILanguage(), { dateStyle: 'long', timeStyle: 'short' }),
      ]),
      branch: (n, total) => browser.i18n.getMessage('exportBranch', [String(n), String(total)]),
    }),
  });

  // The toolbar icon explains where the feature is.
  browser.action.onClicked.addListener(() => {
    void browser.tabs.create({ url: browser.runtime.getURL('/bulk.html') });
  });

  browser.runtime.onMessageExternal.addListener((msg: unknown, sender, sendResponse) => {
    const m = msg as { type?: unknown } | null;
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
    if (m?.type !== BULK) return;
    void browser.storage.local.get([ENTROPIA_ID_KEY, ACCEPTED_KEY]).then(async (s) => {
      // Only Entropía may start or read a download.
      if (sender.id !== s[ENTROPIA_ID_KEY] && sender.id !== ENTROPIA_STORE_ID) return sendResponse({ ok: false });
      job.setAccepted(s[ACCEPTED_KEY] === true);
      const req = msg as { type: string } & BulkRequest;
      switch (req.op) {
        case 'accept':
          await browser.storage.local.set({ [ACCEPTED_KEY]: true });
          job.setAccepted(true);
          return sendResponse(job.current);
        case 'start':
          if (Array.isArray(req.entries)) void job.start(req.entries.filter(validEntry));
          return sendResponse(job.current);
        case 'cancel':
          job.cancel();
          return sendResponse(job.current);
        case 'zip': {
          const f = job.file;
          const reply: BulkZip = f ? { ok: true, name: f.name, base64: toBase64(f.bytes) } : { ok: false };
          return sendResponse(reply);
        }
        default:
          return sendResponse(job.current);
      }
    });
    return true;
  });
});
