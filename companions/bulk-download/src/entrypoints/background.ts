// SPDX-License-Identifier: GPL-3.0-only
import {
  BULK,
  type BulkEntry,
  type BulkRequest,
  type BulkStatus,
  type CompanionVersion,
  PROTOCOL_VERSION,
  ENTROPIA_STORE_ID,
  HELLO,
  PING,
  SAVE_CHAT,
  NOTICE_VERSION,
  type SaveChatMessage,
} from '../../../../src/lib/companion-protocol';
import type { Conversation } from '../../../../src/lib/conversation';
import { ENTROPIA_ID_KEY } from '../lib/entropia';
import { Job, type SavedRun } from '../lib/job';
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
  const deps = {
    hasTab,
    read: readChat,
    save: async (entry: BulkEntry, conversation: Conversation) => {
      const entropiaId = ((await browser.storage.local.get(ENTROPIA_ID_KEY))[ENTROPIA_ID_KEY] as string | undefined) ?? ENTROPIA_STORE_ID;
      const msg: SaveChatMessage = { type: SAVE_CHAT, platform: entry.platform, id: entry.id, title: entry.title, conversation };
      const reply = (await browser.runtime.sendMessage(entropiaId, msg)) as { ok?: boolean; error?: string } | undefined;
      if (!reply?.ok) throw new Error(reply?.error ?? 'Entropía did not keep the chat');
    },
  };
  // One run per site, each on its own: the progress, the cancel and the end of one never touch the other.
  const sites = ['claude', 'chatgpt'] as const;
  const jobs = Object.fromEntries(
    sites.map((p) => [p, new Job({ ...deps, persist: (saved) => void browser.storage.session.set({ [`run:${p}`]: saved }) }, p)]),
  ) as Record<(typeof sites)[number], Job>;
  // The worker can be put to sleep or restarted in the middle of a run: what it left is read back, and a run it was in is reported as interrupted.
  const ready = browser.storage.session.get(sites.map((p) => `run:${p}`)).then((saved) => {
    for (const p of sites) jobs[p].restore(saved[`run:${p}`] as SavedRun | undefined);
  });
  const version: CompanionVersion = { protocol: PROTOCOL_VERSION, label: browser.runtime.getManifest().version, build: __BUILD__ };
  const answer = (job: Job): BulkStatus => ({ ...job.current, version });
  const jobFor = (p: unknown): Job => jobs[p === 'chatgpt' ? 'chatgpt' : 'claude'];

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
    // The answer comes after the id is stored, so a request sent right after it finds it.
    if (m?.type === HELLO) {
      void browser.storage.local.set({ [ENTROPIA_ID_KEY]: sender.id }).then(() => sendResponse({ ok: true }));
      return true;
    }
    if (m?.type !== BULK) return;
    void browser.storage.local.get([ENTROPIA_ID_KEY, ACCEPTED_KEY]).then(async (s) => {
      // Only Entropía may start or read a download.
      if (sender.id !== s[ENTROPIA_ID_KEY] && sender.id !== ENTROPIA_STORE_ID) return sendResponse({ ok: false });
      await ready;
      const accepted = s[ACCEPTED_KEY] === NOTICE_VERSION;
      for (const p of sites) jobs[p].setAccepted(accepted);
      const req = msg as { type: string } & BulkRequest;
      switch (req.op) {
        case 'accept':
          await browser.storage.local.set({ [ACCEPTED_KEY]: NOTICE_VERSION });
          for (const p of sites) jobs[p].setAccepted(true);
          return sendResponse(answer(jobFor(req.platform)));
        case 'start': {
          const wanted = Array.isArray(req.entries) ? req.entries.filter(validEntry) : [];
          // A start is for one site: the one of its first chat.
          const job = jobFor(wanted[0]?.platform);
          const site = wanted[0]?.platform;
          if (site) void job.start(wanted.filter((e) => e.platform === site));
          return sendResponse(answer(job));
        }
        case 'cancel':
          jobFor(req.platform).cancel();
          return sendResponse(answer(jobFor(req.platform)));
        default:
          return sendResponse(answer(jobFor((req as { platform?: unknown }).platform)));
      }
    });
    return true;
  });
});
