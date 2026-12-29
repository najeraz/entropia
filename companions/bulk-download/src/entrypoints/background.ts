// SPDX-License-Identifier: GPL-3.0-only
import {
  BULK,
  type BulkEntry,
  type BulkRequest,
  ENTROPIA_STORE_ID,
  HELLO,
  PING,
  SAVE_CHAT,
  NOTICE_VERSION,
  type SaveChatMessage,
} from '../../../../src/lib/companion-protocol';
import { ENTROPIA_ID_KEY } from '../lib/entropia';
import { Job } from '../lib/job';
import { hasTab, readChat } from '../lib/tabs';

const ACCEPTED_KEY = 'noticeAccepted';

const validEntry = (e: BulkEntry): boolean =>
  !!e &&
  (e.platform === 'claude' || e.platform === 'chatgpt') &&
  typeof e.id === 'string' &&
  typeof e.title === 'string';

/**
 * Does the bulk saves Entropía asks for. The panel of Entropía shows the notice
 * and the progress; this worker reads the chats and hands each one to Entropía.
 */
export default defineBackground(() => {
  const job = new Job({
    hasTab,
    read: readChat,
    save: async (entry, conversation) => {
      const entropiaId = ((await browser.storage.local.get(ENTROPIA_ID_KEY))[ENTROPIA_ID_KEY] as string | undefined) ?? ENTROPIA_STORE_ID;
      const msg: SaveChatMessage = { type: SAVE_CHAT, platform: entry.platform, id: entry.id, title: entry.title, conversation };
      const reply = (await browser.runtime.sendMessage(entropiaId, msg)) as { ok?: boolean; error?: string } | undefined;
      if (!reply?.ok) throw new Error(reply?.error ?? 'Entropía did not keep the chat');
    },
  });

  // Right after the install the notice about the sites' terms is shown, so it is
  // read and accepted before any download. After an update it is shown again only
  // when what the person accepted no longer covers what the tool does. The toolbar
  // icon opens the page whenever they want it.
  browser.runtime.onInstalled.addListener(({ reason }) => {
    void (async () => {
      if (reason === 'update' && (await browser.storage.local.get(ACCEPTED_KEY))[ACCEPTED_KEY] === NOTICE_VERSION) return;
      if (reason === 'install' || reason === 'update') void browser.tabs.create({ url: browser.runtime.getURL('/bulk.html') });
    })();
  });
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
      job.setAccepted(s[ACCEPTED_KEY] === NOTICE_VERSION);
      const req = msg as { type: string } & BulkRequest;
      switch (req.op) {
        case 'accept':
          await browser.storage.local.set({ [ACCEPTED_KEY]: NOTICE_VERSION });
          job.setAccepted(true);
          return sendResponse(job.current);
        case 'start':
          if (Array.isArray(req.entries)) void job.start(req.entries.filter(validEntry));
          return sendResponse(job.current);
        case 'cancel':
          job.cancel();
          return sendResponse(job.current);
        default:
          return sendResponse(job.current);
      }
    });
    return true;
  });
});
