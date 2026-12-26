// SPDX-License-Identifier: GPL-3.0-only
/**
 * Toolbar popup, shown on pages without a panel: opens Claude, ChatGPT or
 * Gemini, the last one used first. If it opens on a supported tab whose panel
 * has not loaded yet, it just toggles the panel as a plain click does.
 */
import { browser } from '#imports';
import { hasGemini } from '@/lib/gemini-site';
import { t } from '@/lib/i18n';
import { SITE_URLS, type Site, TOGGLE_PANEL_MESSAGE, isGeminiUrl, isSupportedUrl, lastSiteItem, orderSites } from '@/lib/toolbar';

const LABEL: Record<Site, 'openClaude' | 'openChatgpt' | 'openGemini'> = {
  claude: 'openClaude',
  chatgpt: 'openChatgpt',
  gemini: 'openGemini',
};

async function openUrl(url: string) {
  await browser.tabs.create({ url });
  window.close();
}

async function main() {
  document.documentElement.lang = browser.i18n.getUILanguage();
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  const geminiAllowed = await hasGemini().catch(() => false);
  // On Gemini without permission the menu below offers to enable it.
  if (tab?.id !== undefined && isSupportedUrl(tab.url) && !(isGeminiUrl(tab.url) && !geminiAllowed)) {
    try {
      await browser.tabs.sendMessage(tab.id, { type: TOGGLE_PANEL_MESSAGE });
    } catch {
      await browser.tabs.reload(tab.id);
    }
    window.close();
    return;
  }
  const last = await lastSiteItem.getValue();
  const list = document.getElementById('sites') as HTMLElement;
  for (const site of orderSites(last)) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    const needsEnable = site === 'gemini' && !geminiAllowed;
    const name = document.createElement('span');
    name.textContent = needsEnable ? t('enableGemini') : t(LABEL[site]);
    b.append(name);
    if (site === last && !needsEnable) {
      const tag = document.createElement('span');
      tag.className = 'last';
      tag.textContent = t('lastUsed');
      b.append(tag);
    }
    b.onclick = () => openUrl(needsEnable ? browser.runtime.getURL('/gemini-enable.html') : SITE_URLS[site]);
    li.append(b);
    list.append(li);
  }
}

void main();
