// SPDX-License-Identifier: GPL-3.0-only
/**
 * Toolbar popup, shown on pages without a panel: opens Claude, ChatGPT or
 * Gemini, in a fixed order. If it opens on a supported tab whose panel
 * has not loaded yet, it just toggles the panel as a plain click does.
 */
import { browser } from '#imports';
import { hasGemini } from '@/lib/gemini-site';
import { t } from '@/lib/i18n';
import { loadData } from '@/lib/storage';
import { searchChats } from '@/lib/tree';
import { SITE_URLS, type Site, TOGGLE_PANEL_MESSAGE, isGeminiUrl, isSupportedUrl, } from '@/lib/toolbar';

const SITES: Site[] = ['claude', 'chatgpt', 'gemini'];

const PLATFORM_NAME: Record<Site, string> = { claude: 'Claude', chatgpt: 'ChatGPT', gemini: 'Gemini' };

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
  const list = document.getElementById('sites') as HTMLElement;
  const showSites = () => {
    list.replaceChildren();
    for (const site of SITES) {
      const needsEnable = site === 'gemini' && !geminiAllowed;
      list.append(row(needsEnable ? t('enableGemini') : t(LABEL[site]), null, () =>
        openUrl(needsEnable ? browser.runtime.getURL('/gemini-enable.html') : SITE_URLS[site]),
      ));
    }
  };
  showSites();

  // The search box only appears once something is saved.
  const data = await loadData();
  if (!Object.values(data.items).some((i) => i.kind === 'chat')) return;
  const input = document.getElementById('q') as HTMLInputElement;
  input.placeholder = t('popupSearch');
  (document.getElementById('search') as HTMLElement).hidden = false;
  input.focus();
  let active = 0;
  const mark = () => {
    list.querySelectorAll('button').forEach((b, i) => b.classList.toggle('active', i === active));
  };
  const render = () => {
    const q = input.value.trim();
    if (!q) return showSites();
    const found = searchChats(data, null, q).slice(0, 5);
    list.replaceChildren();
    if (!found.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = t('popupNoChats');
      list.append(li);
      return;
    }
    for (const c of found) list.append(row(c.title, PLATFORM_NAME[c.platform], () => openUrl(c.url)));
    active = 0;
    mark();
  };
  input.oninput = render;
  input.onkeydown = (e) => {
    const buttons = list.querySelectorAll('button');
    if (!input.value.trim() || !buttons.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : buttons.length - 1)) % buttons.length;
      mark();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      (buttons[active] as HTMLElement | undefined)?.click();
    }
  };
}

function row(label: string, tag: string | null, onClick: () => void): HTMLLIElement {
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.type = 'button';
  const name = document.createElement('span');
  name.className = 'name';
  name.textContent = label;
  b.append(name);
  if (tag) {
    const ai = document.createElement('span');
    ai.className = 'ai';
    ai.textContent = tag;
    b.append(ai);
  }
  b.onclick = onClick;
  li.append(b);
  return li;
}

void main();
