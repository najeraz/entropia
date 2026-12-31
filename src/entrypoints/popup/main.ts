// SPDX-License-Identifier: GPL-3.0-only
/**
 * Toolbar menu, the same everywhere: search of saved chats on top, the entry
 * that saves the chat of the current tab if there is one, then the three sites. A site opens in a new tab with its panel; the site of the
 * current tab offers "Open panel" instead, or says "You are here" when its
 * panel is already open.
 */
import { browser } from '#imports';
import { hasCopilot } from '@/lib/copilot-site';
import { hasGemini } from '@/lib/gemini-site';
import { hasGrok } from '@/lib/grok-site';
import { t } from '@/lib/i18n';
import { shortDate } from '@/lib/short-date';
import { loadData } from '@/lib/storage';
import { searchChats } from '@/lib/tree';
import { storeRequest } from '@/lib/search/client';
import { chatKey } from '@/lib/search/model';
import { contentResults } from '@/lib/search/panel';
import { splitHighlight } from '@/lib/search/query';
import { type MenuIcon, menuIconSvg } from '@/lib/menu-icons';
import {
  GO_SITE_MESSAGE,
  OPEN_CHAT_MESSAGE,
  OPEN_PANEL_MESSAGE,
  type OpenChat,
  PANEL_STATUS_MESSAGE,
  SAVE_OPEN_CHAT_MESSAGE,
  type Site,
  siteOf,
} from '@/lib/toolbar';

const SITES: Site[] = ['claude', 'chatgpt', 'gemini', 'copilot', 'grok'];

const PLATFORM_NAME: Record<Site, string> = { claude: 'Claude', chatgpt: 'ChatGPT', gemini: 'Gemini', copilot: 'Copilot', grok: 'Grok' };

/** Asks the page of a tab. Null when it does not answer in time (for example, it was open before an update). */
async function ask<T>(tabId: number, type: string): Promise<T | null> {
  const late = new Promise<null>((resolve) => setTimeout(() => resolve(null), 300));
  const asked = browser.tabs.sendMessage(tabId, { type }).then((r) => (r ?? null) as T | null, () => null);
  return Promise.race([asked, late]);
}

async function openUrl(url: string) {
  await browser.tabs.create({ url });
  window.close();
}

async function main() {
  document.documentElement.lang = browser.i18n.getUILanguage();
  const input = document.getElementById('q') as HTMLInputElement;
  input.placeholder = t('popupSearch');
  input.setAttribute('aria-label', t('popupSearch'));
  input.focus();
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  const geminiAllowed = await hasGemini().catch(() => false);
  const copilotAllowed = await hasCopilot().catch(() => false);
  const grokAllowed = await hasGrok().catch(() => false);
  // The site of this tab (Gemini, Copilot and Grok count only once allowed: before that they have no panel).
  const site = siteOf(tab?.url);
  const here = tab?.id !== undefined && site && (site !== 'gemini' || geminiAllowed) && (site !== 'copilot' || copilotAllowed) && (site !== 'grok' || grokAllowed) ? { site, tabId: tab.id } : null;
  const [hereOpen, openChat] = here
    ? await Promise.all([ask<boolean>(here.tabId, PANEL_STATUS_MESSAGE), ask<OpenChat>(here.tabId, OPEN_CHAT_MESSAGE)])
    : [false, null];
  const saveEntry = here && openChat ? saveChatRow(here.tabId, openChat) : null;
  const list = document.getElementById('sites') as HTMLElement;
  const showSites = () => {
    list.replaceChildren(...(saveEntry ? [saveEntry] : []), heading(t('popupGoTo')));
    for (const site of SITES) {
      const name = PLATFORM_NAME[site];
      if (here?.site === site) {
        list.append(hereOpen ? hereRow(name) : row({
          label: name, icon: 'panel', action: t('popupOpenPanel'), className: 'main', onClick: async () => {
            try {
              await browser.tabs.sendMessage(here.tabId, { type: OPEN_PANEL_MESSAGE });
            } catch {
              // The page was open before an install or update: load it again.
              await browser.tabs.reload(here.tabId);
            }
            window.close();
          },
        }));
        continue;
      }
      const needsEnable = (site === 'gemini' && !geminiAllowed) || (site === 'copilot' && !copilotAllowed) || (site === 'grok' && !grokAllowed);
      list.append(row({
        label: name, icon: 'go', action: needsEnable ? t('popupEnable') : undefined, onClick: async () => {
          if (needsEnable) return openUrl(browser.runtime.getURL(site === 'copilot' ? '/copilot-enable.html' : site === 'grok' ? '/grok-enable.html' : '/gemini-enable.html'));
          await browser.runtime.sendMessage({ type: GO_SITE_MESSAGE, site });
          window.close();
        },
      }));
    }
  };
  showSites();
  // Help is always the last entry, below the sites and the search results.
  document.getElementById('help')!.replaceChildren(
    row({ label: t('popupHelp'), icon: 'help', onClick: () => openUrl(t('helpPageUrl')) }),
  );

  const data = await loadData();
  const hasChats = Object.values(data.items).some((i) => i.kind === 'chat');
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
        li.textContent = t(hasChats ? 'popupNoChats' : 'popupNothingSaved');
        list.append(li);
        return;
      }
      for (const c of found) {
        list.append(row({ label: c.title, tag: PLATFORM_NAME[c.platform], onClick: () => openUrl(c.url) }));
      }
      if (inside.length) {
        list.append(heading(t('searchInside', String(inside.length))));
        for (const r of inside) {
          list.append(row({
            label: r.chat.title, tag: PLATFORM_NAME[r.chat.platform], snippet: r.snippet, onClick: () => openUrl(r.chat.url),
          }));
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
  if (input.value) render(); // typed before the menu was ready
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

/** Title of a section of the menu. */
function heading(text: string): HTMLLIElement {
  const li = document.createElement('li');
  li.className = 'heading';
  li.textContent = text;
  return li;
}

function span(className: string, text: string): HTMLSpanElement {
  const el = document.createElement('span');
  el.className = className;
  el.textContent = text;
  return el;
}

function iconOf(icon: MenuIcon): HTMLSpanElement {
  const el = span('icon', '');
  el.innerHTML = menuIconSvg(icon); // constant markup, see menu-icons.ts
  return el;
}

/** The current site while its panel is open: nothing to do there, so it is not a button. */
function hereRow(label: string): HTMLLIElement {
  const li = document.createElement('li');
  li.className = 'here';
  li.append(iconOf('panel'), span('name', label), span('ai', t('popupHere')));
  return li;
}

/** Saves the chat of this tab for searching, or updates it. The menu stays open to show the date. */
function saveChatRow(tabId: number, chat: OpenChat): HTMLLIElement {
  const li = document.createElement('li');
  const draw = (savedAt: number | null, busy: boolean) => {
    const entry = row({
      label: t(savedAt !== null ? 'copyUpdateChat' : 'copySaveOpenChat'),
      icon: 'saved',
      tag: savedAt !== null ? shortDate(savedAt) : undefined,
      disabled: busy || !chat.filed,
      onClick: async () => {
        draw(savedAt, true);
        await browser.tabs.sendMessage(tabId, { type: SAVE_OPEN_CHAT_MESSAGE }).catch(() => {});
        await refresh();
      },
    });
    li.replaceChildren(...entry.childNodes);
    if (!chat.filed) li.append(span('note', t('copyFileFirst')));
  };
  const refresh = () =>
    storeRequest({ op: 'savedAt', platform: chat.platform, externalId: chat.externalId })
      .then(({ savedAt }) => draw(savedAt, false))
      .catch(() => draw(null, false));
  draw(null, true);
  if (chat.filed) void refresh();
  return li;
}

interface Row {
  label: string;
  icon?: MenuIcon;
  /** Muted text on the right: the AI of a search result. */
  tag?: string;
  /** Accent text on the right: what the row does. */
  action?: string;
  snippet?: string;
  className?: string;
  disabled?: boolean;
  onClick: () => void;
}

function row({ label, icon, tag, action, snippet, className, disabled, onClick }: Row): HTMLLIElement {
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.type = 'button';
  b.disabled = !!disabled;
  if (className) b.classList.add(className);
  if (icon) b.append(iconOf(icon));
  b.append(span('name', label));
  if (tag) b.append(span('ai', tag));
  if (action) b.append(span('action', action));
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
