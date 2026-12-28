// SPDX-License-Identifier: GPL-3.0-only
/**
 * Toolbar menu, the same everywhere: search of saved chats on top, then
 * "Open panel" on Claude, ChatGPT and Gemini tabs, then a way to each site
 * (which also opens its panel once loaded).
 */
import { browser } from '#imports';
import { hasGemini } from '@/lib/gemini-site';
import { t } from '@/lib/i18n';
import { loadData } from '@/lib/storage';
import { searchChats } from '@/lib/tree';
import { storeRequest } from '@/lib/search/client';
import { chatKey } from '@/lib/search/model';
import { contentResults } from '@/lib/search/panel';
import { splitHighlight } from '@/lib/search/query';
import { GO_SITE_MESSAGE, OPEN_PANEL_MESSAGE, type Site, isGeminiUrl, isSupportedUrl } from '@/lib/toolbar';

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
  // The panel can be opened from here on a supported tab (not on Gemini before it is allowed).
  const panelTab =
    tab?.id !== undefined && isSupportedUrl(tab.url) && !(isGeminiUrl(tab.url) && !geminiAllowed) ? tab.id : null;
  const list = document.getElementById('sites') as HTMLElement;
  const showSites = () => {
    list.replaceChildren();
    if (panelTab !== null) {
      list.append(row(t('popupOpenPanel'), null, async () => {
        try {
          await browser.tabs.sendMessage(panelTab, { type: OPEN_PANEL_MESSAGE });
        } catch {
          // The page was open before an install or update: load it again.
          await browser.tabs.reload(panelTab);
        }
        window.close();
      }));
    }
    for (const site of SITES) {
      const needsEnable = site === 'gemini' && !geminiAllowed;
      list.append(row(needsEnable ? t('enableGemini') : t(LABEL[site]), null, async () => {
        if (needsEnable) return openUrl(browser.runtime.getURL('/gemini-enable.html'));
        await browser.runtime.sendMessage({ type: GO_SITE_MESSAGE, site });
        window.close();
      }));
    }
  };
  showSites();
  // Help is always the last entry, below the sites and the search results.
  document.getElementById('help')!.replaceChildren(
    row(t('popupHelp'), null, () => openUrl(t('helpPageUrl'))),
  );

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
  // Matches inside saved copies come a moment later than title matches.
  let run = 0;
  const render = () => {
    const q = input.value.trim();
    if (!q) {
      run++;
      return showSites();
    }
    const mine = ++run;
    const found = searchChats(data, null, q).slice(0, 5);
    const draw = (inside: ReturnType<typeof contentResults>) => {
      list.replaceChildren();
      if (!found.length && !inside.length) {
        const li = document.createElement('li');
        li.className = 'empty';
        li.textContent = t('popupNoChats');
        list.append(li);
        return;
      }
      for (const c of found) list.append(row(c.title, PLATFORM_NAME[c.platform], () => openUrl(c.url)));
      if (inside.length) {
        const h = document.createElement('li');
        h.className = 'heading';
        h.textContent = t('searchInside', String(inside.length));
        list.append(h);
        for (const r of inside) {
          list.append(row(r.chat.title, PLATFORM_NAME[r.chat.platform], () => openUrl(r.chat.url), r.snippet));
        }
      }
      active = 0;
      mark();
    };
    draw([]);
    storeRequest({ op: 'search', filter: { query: q, limit: 8 } })
      .then(({ hits }) => {
        if (mine !== run) return;
        const skip = new Set(found.map((c) => chatKey(c.platform, c.externalId)));
        draw(contentResults(data, hits, skip).slice(0, 4));
      })
      .catch(() => {});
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

function row(label: string, tag: string | null, onClick: () => void, snippet?: string): HTMLLIElement {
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
  if (snippet) {
    const sn = document.createElement('span');
    sn.className = 'snippet';
    for (const part of splitHighlight(snippet)) {
      if (part.match) {
        const m = document.createElement('mark');
        m.textContent = part.text;
        sn.append(m);
      } else sn.append(part.text);
    }
    b.classList.add('with-snippet');
    b.append(sn);
  }
  b.onclick = onClick;
  li.append(b);
  return li;
}

void main();
