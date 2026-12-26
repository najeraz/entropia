// SPDX-License-Identifier: GPL-3.0-only
/**
 * Opens a new chat on Gemini, Copilot or Grok with the migration text in the
 * prompt box. Flow:
 *
 *   panel (content script) → service worker (handoff.ts) → migrate.html → destination tab
 *
 * - A content script can't ask for permissions and a service worker has no
 *   user gesture, so the service worker opens migrate.html, an extension
 *   page. There the first use of each destination shows one button that asks
 *   for that site's optional permission; later uses go straight through.
 * - The text goes through storage.session (memory only, cleared when the
 *   browser closes) and is deleted when the job ends.
 * - Nothing is sent: the person reviews the text and presses send.
 */
import { browser, storage } from '#imports';
import { type Destination, destinationById } from './destinations';
import { fillPrompt, showBanner } from './fill';

export interface FillReport {
  ok: boolean;
  log: string[];
}

export interface MigrateJob {
  dest: string;
  text: string;
}

export const migrateKey = (id: string) => `session:migrate:${id}` as const;

/** Service worker: stores the job and opens migrate.html. */
export async function openMigrationTab(dest: Destination, text: string): Promise<void> {
  const id = crypto.randomUUID();
  await storage.setItem<MigrateJob>(migrateKey(id), { dest: dest.id, text });
  await browser.tabs.create({ url: `${browser.runtime.getURL('/migrate.html')}#${id}` });
}

export async function readMigrationJob(id: string): Promise<MigrateJob | null> {
  if (!id) return null;
  const job = await storage.getItem<MigrateJob>(migrateKey(id));
  return job && destinationById(job.dest)?.origins?.length ? job : null;
}

export const dropMigrationJob = (id: string) => storage.removeItem(migrateKey(id));

/** What the extension APIs must offer; replaced by fakes in tests. */
export interface MigrateApi {
  hasPermission(origins: string[]): Promise<boolean>;
  requestPermission(origins: string[]): Promise<boolean>;
  openTab(url: string): Promise<number>;
  /** Runs fillPrompt in the tab; rejects while the page is not injectable. */
  fill(tabId: number, dest: Destination, text: string): Promise<FillReport>;
  sleep(ms: number): Promise<void>;
  /** Shows the report on the destination page (debug builds, and failures). */
  banner?(tabId: number, text: string): Promise<void>;
  debug?: boolean;
}

export type MigrateResult = 'filled' | 'needs-permission' | 'denied' | 'not-filled';

const FILL_TIMEOUT_MS = 20_000;
const INJECT_ATTEMPTS = 10;

/**
 * Runs a job. With `ask` false it never prompts: if the permission is
 * missing it answers 'needs-permission' so the page can show the button
 * (requesting needs a click). 'not-filled' leaves the destination tab open
 * so the person can paste the text, which the page offers to copy.
 */
export async function runMigration(
  job: MigrateJob,
  api: MigrateApi,
  ask: boolean,
  report: string[] = [],
): Promise<MigrateResult> {
  const dest = destinationById(job.dest);
  const origins = dest?.origins;
  if (!dest || !origins?.length) return 'not-filled';
  if (!(await api.hasPermission(origins))) {
    if (!ask) return 'needs-permission';
    if (!(await api.requestPermission(origins))) return 'denied';
  }
  const tabId = await api.openTab(dest.newChatUrl);
  for (let attempt = 0; attempt < INJECT_ATTEMPTS; attempt++) {
    try {
      const res = await api.fill(tabId, dest, job.text);
      report.push(`attempt ${attempt + 1}: ${res.ok ? 'ok' : 'box not filled'}`, ...res.log);
      await tryBanner(api, tabId, report, !res.ok);
      return res.ok ? 'filled' : 'not-filled';
    } catch (e) {
      // Tab still loading or redirecting (Copilot hops domains).
      report.push(`attempt ${attempt + 1} failed: ${e instanceof Error ? e.message : String(e)}`);
      await api.sleep(1000);
    }
  }
  await tryBanner(api, tabId, report, true);
  return 'not-filled';
}

async function tryBanner(api: MigrateApi, tabId: number, report: string[], failed: boolean) {
  if (!api.banner || !(failed || api.debug)) return;
  try {
    await api.banner(tabId, report.join('\n'));
  } catch {
    // The page may not be injectable; the migrate page still has the report.
  }
}

export const extensionApi: MigrateApi = {
  debug: !!import.meta.env.VITE_ENTROPIA_DEBUG,
  async banner(tabId, text) {
    await browser.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      func: showBanner,
      args: [`Entropía ${browser.runtime.getManifest().version}\n${text}`],
    });
  },
  hasPermission: (origins) => browser.permissions.contains({ origins }),
  requestPermission: (origins) => browser.permissions.request({ origins }),
  async openTab(url) {
    const tab = await browser.tabs.create({ url, active: true });
    if (tab.id === undefined) throw new Error('no tab id');
    return tab.id;
  },
  async fill(tabId, dest, text) {
    const [res] = await browser.scripting.executeScript({
      target: { tabId },
      // The page's own world, where the editors' paste handlers live.
      world: 'MAIN',
      func: fillPrompt,
      args: [dest.selectors ?? [], text, FILL_TIMEOUT_MS],
    });
    const result = res?.result as FillReport | undefined;
    // No result means the page went away while the script ran (Gemini
    // redirects right after loading, which kills the frame): inject again.
    if (!result) throw new Error('no result from the page (it navigated?)');
    return result;
  },
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
};
