// SPDX-License-Identifier: GPL-3.0-only
/**
 * Migration page: opens the destination chat with the text in the box. If
 * the destination's optional permission is missing it asks for it with one
 * button (the browser only allows asking from a click); if filling fails it
 * offers to copy the text so the person can paste it.
 */
import { browser } from '#imports';
import { destinationById } from '@/lib/migrate/destinations';
import { dropMigrationJob, extensionApi, readMigrationJob, runMigration, type MigrateJob } from '@/lib/migrate/open';
import { t } from '@/lib/i18n';

const $ = (id: string) => document.getElementById(id) as HTMLElement;

async function closeSelf() {
  const tab = await browser.tabs.getCurrent();
  if (tab?.id !== undefined) await browser.tabs.remove(tab.id);
}

function showCopy(job: MigrateJob) {
  const copy = $('copy') as HTMLButtonElement;
  copy.textContent = t('migrateCopy');
  copy.hidden = false;
  copy.onclick = async () => {
    await navigator.clipboard.writeText(job.text);
    copy.textContent = t('migrateCopied');
  };
}

/** What happened, for the person to copy and send when a site misbehaves. */
function showReport(report: string[], job: MigrateJob) {
  const el = $('report');
  el.textContent = `Entropía ${browser.runtime.getManifest().version} · ${job.dest} · ${job.text.length} chars\n${report.join('\n')}`;
}

async function main() {
  document.documentElement.lang = browser.i18n.getUILanguage();
  const id = location.hash.slice(1);
  const job = await readMigrationJob(id);
  if (!job) {
    $('status').textContent = t('migrateMissing');
    return;
  }
  const name = destinationById(job.dest)!.name;
  document.title = name;
  $('title').textContent = t('migrateTitle', name);

  const run = async (ask: boolean) => {
    $('allow').hidden = true;
    $('status').textContent = t('migrateOpening', name);
    const report: string[] = [];
    const result = await runMigration(job, extensionApi, ask, report);
    showReport(report, job);
    if (result === 'filled') {
      await dropMigrationJob(id);
      // Debug builds keep the page (and its report) open.
      if (import.meta.env.VITE_ENTROPIA_DEBUG) {
        $('status').textContent = 'filled (debug build: this page stays open)';
        ($('reportBox') as HTMLDetailsElement).open = true;
      } else await closeSelf();
      return;
    }
    ($('reportBox') as HTMLDetailsElement).open = true;
    if (result === 'needs-permission' || result === 'denied') {
      $('status').textContent = t(result === 'denied' ? 'migrateDenied' : 'migrateNeedsPermission', name);
      const allow = $('allow') as HTMLButtonElement;
      allow.textContent = t('migrateAllow', name);
      allow.hidden = false;
      allow.onclick = () => void run(true);
      showCopy(job);
      return;
    }
    $('status').textContent = t('migrateNotFilled', name);
    showCopy(job);
  };
  await run(false);
}

void main();
