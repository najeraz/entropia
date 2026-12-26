// SPDX-License-Identifier: GPL-3.0-only
/**
 * Asks, with one click (the browser only allows asking from one), for the
 * optional permission to use Entropía on Gemini, registers the panel there
 * and opens Gemini.
 */
import { browser } from '#imports';
import { GEMINI_ORIGINS, ensureGeminiScript } from '@/lib/gemini-site';
import { t } from '@/lib/i18n';

const $ = (id: string) => document.getElementById(id) as HTMLElement;

document.documentElement.lang = browser.i18n.getUILanguage();
document.title = t('geminiTitle');
$('title').textContent = t('geminiTitle');
$('status').textContent = t('geminiAsk');
const allow = $('allow') as HTMLButtonElement;
allow.textContent = t('geminiAllow');
allow.onclick = async () => {
  const granted = await browser.permissions.request({ origins: GEMINI_ORIGINS });
  if (!granted) {
    $('status').textContent = t('geminiDenied');
    return;
  }
  await ensureGeminiScript();
  await browser.tabs.create({ url: 'https://gemini.google.com/app' });
  const tab = await browser.tabs.getCurrent();
  if (tab?.id !== undefined) await browser.tabs.remove(tab.id);
};
