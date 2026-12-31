// SPDX-License-Identifier: GPL-3.0-only
/**
 * Asks, with one click (the browser only allows asking from one), for the
 * optional permission to use Entropía on Copilot, registers the panel there
 * and opens Copilot.
 */
import { browser } from '#imports';
import { COPILOT_ORIGINS, ensureCopilotScript } from '@/lib/copilot-site';
import { t } from '@/lib/i18n';

const $ = (id: string) => document.getElementById(id) as HTMLElement;

document.documentElement.lang = browser.i18n.getUILanguage();
document.title = t('copilotTitle');
$('title').textContent = t('copilotTitle');
$('status').textContent = t('copilotAsk');
const allow = $('allow') as HTMLButtonElement;
allow.textContent = t('copilotAllow');
allow.onclick = async () => {
  const granted = await browser.permissions.request({ origins: COPILOT_ORIGINS });
  if (!granted) {
    $('status').textContent = t('copilotDenied');
    return;
  }
  await ensureCopilotScript();
  await browser.tabs.create({ url: 'https://copilot.microsoft.com/' });
  const tab = await browser.tabs.getCurrent();
  if (tab?.id !== undefined) await browser.tabs.remove(tab.id);
};
