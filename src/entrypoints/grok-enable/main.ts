// SPDX-License-Identifier: GPL-3.0-only
/**
 * Asks, with one click (the browser only allows asking from one), for the
 * optional permission to use Entropía on Grok, registers the panel there
 * and opens Grok.
 */
import { browser } from '#imports';
import { GROK_ORIGINS, ensureGrokScript } from '@/lib/grok-site';
import { t } from '@/lib/i18n';

const $ = (id: string) => document.getElementById(id) as HTMLElement;

document.documentElement.lang = browser.i18n.getUILanguage();
document.title = t('grokTitle');
$('title').textContent = t('grokTitle');
$('status').textContent = t('grokAsk');
const allow = $('allow') as HTMLButtonElement;
allow.textContent = t('grokAllow');
allow.onclick = async () => {
  const granted = await browser.permissions.request({ origins: GROK_ORIGINS });
  if (!granted) {
    $('status').textContent = t('grokDenied');
    return;
  }
  await ensureGrokScript();
  await browser.tabs.create({ url: 'https://grok.com/' });
  const tab = await browser.tabs.getCurrent();
  if (tab?.id !== undefined) await browser.tabs.remove(tab.id);
};
