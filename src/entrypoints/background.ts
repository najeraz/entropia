// SPDX-License-Identifier: GPL-3.0-only
/**
 * Minimal service worker: initializes storage on install and opens the
 * print page when the panel exports a chat to PDF.
 */
import { dataItem } from '@/lib/storage';
import { COPILOT_OPEN_MESSAGE, COPILOT_STATUS_MESSAGE, dropCopilotScript, ensureCopilotScript, hasCopilot } from '@/lib/copilot-site';
import { GEMINI_OPEN_MESSAGE, GEMINI_STATUS_MESSAGE, dropGeminiScript, ensureGeminiScript, hasGemini } from '@/lib/gemini-site';
import { GROK_OPEN_MESSAGE, GROK_STATUS_MESSAGE, dropGrokScript, ensureGrokScript, hasGrok } from '@/lib/grok-site';
import { BRAND_ASSETS_MESSAGE, readBrandAssets } from '@/lib/brand-assets';
import { pausedSitesItem, sitesOfOrigins, withPaused } from '@/lib/site-settings';
import { snapshot, startHintItem, startSeedItem, withStarterFolders } from '@/lib/starter';
import { GO_SITE_MESSAGE, OPEN_PANEL_MESSAGE, SITE_URLS, type Site } from '@/lib/toolbar';
import { OPEN_MESSAGE, type OpenRequest, openMigration } from '@/lib/migrate/handoff';
import {
  BULK,
  findCompanion,
  COMPANION_BULK_MESSAGE,
  COMPANION_IDS,
  COMPANION_STATUS_MESSAGE,
  HELLO,
  PING,
  SAVE_CHAT,
} from '@/lib/companion-protocol';
import { registerStore, storeCall } from '@/lib/search/background';
import { bulkVerdict } from '@/lib/bulk-save';
import { PRINT_MESSAGE, type PrintRequest, openPrintTab } from '@/lib/print';

export default defineBackground(() => {
  registerStore();
  // Tells the companions which id Entropía has here (it differs for unpacked copies).
  const sayHello = () =>
    Promise.all(COMPANION_IDS.map((id) => browser.runtime.sendMessage(id, { type: HELLO }).catch(() => {})));
  // The companion installed here: the store build or a test build, whichever answers.
  const findInstalledCompanion = () => findCompanion(COMPANION_IDS, (id) => browser.runtime.sendMessage(id, { type: PING }));
  // Also every time the worker wakes up: reloading an unpacked copy does not always fire onInstalled.
  sayHello();
  // A chat read by the Bulk Download companion: kept in the store like a chat saved by hand.
  browser.runtime.onMessageExternal.addListener((msg: unknown, sender, sendResponse) => {
    if ((msg as { type?: string } | null)?.type !== SAVE_CHAT) return;
    if (!sender.id || !COMPANION_IDS.includes(sender.id)) return;
    const verdict = bulkVerdict(msg as Parameters<typeof bulkVerdict>[0], Date.now());
    if ('reject' in verdict) {
      // The reason is one word the companion understands: this chat is left out and the run goes on.
      sendResponse({ ok: false, error: verdict.reject });
      return;
    }
    const chat = verdict.chat;
    storeCall({ op: 'save', chat }).then(
      () => sendResponse({ ok: true }),
      (e: unknown) => sendResponse({ ok: false, error: String(e) }),
    );
    return true;
  });
  // Gemini is optional: its panel is registered once the site is allowed, and
  // again after an update or a restart in case the registration was lost.
  // A paused site keeps its permission but gets no registration: Entropía does nothing there.
  const unlessPaused = (site: Site, ensure: () => Promise<boolean>) => async () => {
    if ((await pausedSitesItem.getValue()).includes(site)) return false;
    return ensure().catch(() => false);
  };
  const syncGemini = unlessPaused('gemini', ensureGeminiScript);
  const syncCopilot = unlessPaused('copilot', ensureCopilotScript);
  const syncGrok = unlessPaused('grok', ensureGrokScript);
  browser.runtime.onStartup.addListener(syncGrok);
  browser.permissions.onAdded.addListener(syncGrok);
  browser.permissions.onRemoved.addListener(async () => {
    if (!(await hasGrok())) await dropGrokScript().catch(() => {});
  });
  browser.runtime.onStartup.addListener(syncGemini);
  browser.runtime.onStartup.addListener(syncCopilot);
  browser.permissions.onAdded.addListener(syncCopilot);
  browser.permissions.onRemoved.addListener(async () => {
    if (!(await hasCopilot())) await dropCopilotScript().catch(() => {});
  });
  browser.permissions.onAdded.addListener(syncGemini);
  browser.permissions.onRemoved.addListener(async () => {
    if (!(await hasGemini())) await dropGeminiScript().catch(() => {});
  });

  // A permission given by any route (the toolbar menu, a migration) means the person wants Entropía there: no longer paused.
  browser.permissions.onAdded.addListener(async ({ origins }) => {
    const back = sitesOfOrigins(origins);
    if (!back.length) return;
    await pausedSitesItem.setValue(back.reduce((list, s) => withPaused(list, s, false), await pausedSitesItem.getValue()));
    // The registration was skipped while the site was paused: do it now.
    for (const s of back) await ({ gemini: syncGemini, copilot: syncCopilot, grok: syncGrok } as Partial<Record<Site, () => Promise<boolean>>>)[s]?.();
  });

  browser.runtime.onInstalled.addListener(async ({ reason }) => {
    void syncGemini();
    void syncCopilot();
    void syncGrok();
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

  // From the toolbar menu: open a site in a new tab and, once it has loaded,
  // its panel (the content script may need a moment after the page is ready).
  const goToSite = async (site: Site) => {
    const tab = await browser.tabs.create({ url: SITE_URLS[site] });
    if (tab.id === undefined) return;
    const tabId = tab.id;
    const loaded = new Promise<void>((resolve) => {
      const done = (id: number, change: { status?: string }) => {
        if (id !== tabId || change.status !== 'complete') return;
        browser.tabs.onUpdated.removeListener(done);
        resolve();
      };
      browser.tabs.onUpdated.addListener(done);
      setTimeout(() => resolve(), 15000);
    });
    await loaded;
    for (let i = 0; i < 10; i++) {
      try {
        await browser.tabs.sendMessage(tabId, { type: OPEN_PANEL_MESSAGE });
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 500));
      }
    }
  };

  // The logo animation asks for its textures the first time it is about to run.
  browser.runtime.onMessage.addListener((msg: unknown, _sender, sendResponse) => {
    if ((msg as { type?: string } | undefined)?.type !== BRAND_ASSETS_MESSAGE) return;
    readBrandAssets().then(sendResponse, () => sendResponse(undefined));
    return true;
  });

  browser.runtime.onMessage.addListener((msg: unknown, _sender, sendResponse) => {
    const m = msg as { type?: string } | undefined;
    if (m?.type === COMPANION_STATUS_MESSAGE) {
      // Said again before each use: a companion removed and installed again has forgotten this id.
      sayHello().then(() => findInstalledCompanion()).then(
        (id) => sendResponse(id !== undefined),
        () => sendResponse(false),
      );
      return true;
    }
    const bulk = msg as { type?: string; request?: unknown } | undefined;
    if (bulk?.type === COMPANION_BULK_MESSAGE) {
      // The panel's request goes to the companion as it is; the companion validates it.
      sayHello().then(async () => {
        const id = await findInstalledCompanion();
        return id === undefined ? null : browser.runtime.sendMessage(id, { type: BULK, ...(bulk.request as object) });
      }).then(
        sendResponse,
        () => sendResponse(null),
      );
      return true;
    }
    if (m?.type === COPILOT_STATUS_MESSAGE) {
      hasCopilot().then(sendResponse, () => sendResponse(false));
      return true;
    }
    if (m?.type === COPILOT_OPEN_MESSAGE) {
      browser.tabs
        .create({ url: browser.runtime.getURL('/copilot-enable.html') })
        .then(() => sendResponse(true), () => sendResponse(false));
      return true;
    }
    if (m?.type === GEMINI_STATUS_MESSAGE) {
      hasGemini().then(sendResponse, () => sendResponse(false));
      return true;
    }
    if (m?.type === GROK_STATUS_MESSAGE) {
      hasGrok().then(sendResponse, () => sendResponse(false));
      return true;
    }
    if (m?.type === GROK_OPEN_MESSAGE) {
      browser.tabs
        .create({ url: browser.runtime.getURL('/grok-enable.html') })
        .then(() => sendResponse(true), () => sendResponse(false));
      return true;
    }
    const go = msg as { type?: string; site?: Site } | undefined;
    if (go?.type === GO_SITE_MESSAGE && go.site) {
      goToSite(go.site).then(() => sendResponse(true), () => sendResponse(false));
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
