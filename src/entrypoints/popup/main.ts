// SPDX-License-Identifier: GPL-3.0-only
/**
 * Toolbar menu, the same everywhere, over a nebula: search of saved chats on
 * top; on a supported site, whether Entropía is active there (with "Pause
 * here") and the entry that saves the open chat; then the five sites. A site
 * opens in a new tab with its panel; the site of the current tab offers "Open
 * panel" instead, or says "You are here" when its panel is already open.
 * "Settings" turns each AI on or off and the animations on or off.
 */
import { browser } from '#imports';
import { t } from '@/lib/i18n';
import { type Nebula, type StillReason, startNebula } from '@/lib/nebula';
import { releaseUrl, siteUrl } from '@/lib/release-link';
import { SITES, animationsItem, isActive, needsPermission, pausedSitesItem, readAllowed, setSitesActive } from '@/lib/site-settings';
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

const REPO = 'https://github.com/najeraz/entropia';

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
  const manifestVersion = browser.runtime.getManifest().version;
  // Two links on one line: the name opens the website, in the person's language, and the version its release notes.
  for (const a of document.querySelectorAll<HTMLAnchorElement>('.vsite')) {
    a.href = siteUrl(browser.i18n.getUILanguage());
    a.textContent = t('extName');
  }
  for (const a of document.querySelectorAll<HTMLAnchorElement>('.vrel')) {
    a.href = releaseUrl(manifestVersion, !!__BUILD__);
    a.textContent = `v${manifestVersion}`;
  }

  // The nebula behind the menu. It looks after itself; the person only chooses whether it may move.
  const main = document.getElementById('main') as HTMLElement;
  const cfg = document.getElementById('cfg') as HTMLElement;
  let animated = await animationsItem.getValue();
  let still: StillReason = null;
  let drawNote: () => void = () => {};
  // The menu is drawn and usable first; the nebula starts after its first paint, so compiling its
  // shaders never holds the menu back, and it fades in when it is ready.
  let nebula: Nebula | null = null;
  const canvas = document.getElementById('nebula') as HTMLCanvasElement;
  const startBackdrop = () => {
    nebula = startNebula(canvas, {
      animated,
      onState: (why) => {
        still = why;
        drawNote();
      },
    });
    if (nebula) canvas.classList.add('on');
    else canvas.remove();
  };
  // With "Show animations" off nothing is drawn behind the menu, not even a still frame.
  const showBackdrop = (on: boolean) => {
    for (const el of document.querySelectorAll<HTMLElement>('#nebula, .dim')) el.style.display = on ? '' : 'none';
  };
  showBackdrop(animated);
  new ResizeObserver(() => nebula?.resize()).observe(document.body);

  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  let paused = await pausedSitesItem.getValue();
  let allowed = await readAllowed();
  const isOn = (site: Site) => isActive(site, paused, allowed);
  const missing = (site: Site) => needsPermission(site) && !allowed[site];
  const reload = async () => {
    paused = await pausedSitesItem.getValue();
    allowed = await readAllowed();
  };
  // The site of this tab. Whether its panel can be there depends on the pause and the permission.
  const site = siteOf(tab?.url);
  const here = tab?.id !== undefined && site ? { site, tabId: tab.id } : null;
  const live = here && isOn(here.site);
  const [hereOpen, openChat] = live
    ? await Promise.all([ask<boolean>(here.tabId, PANEL_STATUS_MESSAGE), ask<OpenChat>(here.tabId, OPEN_CHAT_MESSAGE)])
    : [false, null];
  const saveEntry = here && live && openChat ? saveChatRow(here.tabId, openChat) : null;
  const list = document.getElementById('sites') as HTMLElement;
  const showView = (v: 'main' | 'cfg') => {
    main.hidden = v !== 'main';
    cfg.hidden = v !== 'cfg';
    if (v === 'cfg') drawCfg();
    else input.focus();
  };
  const showSites = () => {
    const items: HTMLElement[] = [];
    if (here) items.push(statusRow(here.site, isOn(here.site), async () => {
      await setSitesActive([here.site], !isOn(here.site));
      await reload();
      showSites();
    }));
    if (saveEntry) items.push(saveEntry);
    items.push(heading(t('popupGoTo')));
    list.replaceChildren(...items);
    for (const s of SITES) {
      const name = PLATFORM_NAME[s];
      const on = isOn(s);
      if (here?.site === s && on) {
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
      // An AI that is off is dimmed and leads to Settings, where it is turned on.
      const li = row({
        label: name, icon: here?.site === s ? 'panel' : 'go', className: here?.site === s ? 'main' : undefined,
        // Without its permission the AI offers "Enable", which opens the page that asks for it.
        action: missing(s) ? t('popupEnable') : undefined,
        onClick: async () => {
          if (missing(s)) {
            await setSitesActive([s], true);
            window.close();
            return;
          }
          if (!on) return showView('cfg');
          await browser.runtime.sendMessage({ type: GO_SITE_MESSAGE, site: s });
          window.close();
        },
      });
      if (!on) li.classList.add('off');
      list.append(li);
    }
  };
  showSites();
  // Settings and Help are always the last entries, below the sites and the search results.
  document.getElementById('help')!.replaceChildren(
    row({ label: t('popupSettings'), icon: 'settings', className: 'quiet', onClick: () => showView('cfg') }),
    row({ label: t('popupHelp'), icon: 'help', className: 'quiet', onClick: () => openUrl(t('helpPageUrl')) }),
  );

  // ---- Settings: each AI on or off, and the animations ----
  const cfgList = document.getElementById('cfglist') as HTMLElement;
  let busy = false;
  const flip = async (sites: Site[], on: boolean) => {
    if (busy) return;
    busy = true;
    try {
      await setSitesActive(sites, on);
      await reload();
      showSites();
      drawCfg();
    } finally {
      busy = false;
    }
  };
  const switchRow = (label: string, on: boolean, toggle: () => void, lacking?: () => void): HTMLLIElement => {
    const li = document.createElement('li');
    if (!on) li.classList.add('off');
    const rw = document.createElement('div');
    rw.className = 'rw';
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'go';
    go.append(span('name', label));
    go.onclick = toggle;
    go.disabled = !!lacking;
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'sw';
    sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-checked', String(on));
    sw.setAttribute('aria-label', label);
    sw.onclick = toggle;
    sw.disabled = !!lacking;
    if (lacking) {
      // Without the site's permission the switch cannot be used: a button opens the page that asks for it.
      li.classList.add('lacking');
      const give = document.createElement('button');
      give.type = 'button';
      give.className = 'give';
      give.textContent = t('popupEnable');
      give.onclick = lacking;
      go.append(span('sub', t('popupNeedsPermission')));
      rw.append(go, give, sw);
    } else rw.append(go, span('stt', t(on ? 'popupOn' : 'popupOff')), sw);
    li.append(rw);
    return li;
  };
  const note = (text: string, className = 'cfgnote') => {
    const li = document.createElement('li');
    li.append(span(className, text));
    return li;
  };
  const animNote = (why: StillReason) =>
    t(
      why === 'user' ? 'popupAnimUser'
        : why === 'reduced-motion' ? 'popupAnimReduced'
          : why === 'slow' ? 'popupAnimSlow'
            : why === 'battery' ? 'popupAnimBattery'
              : why === 'no-gpu' ? 'popupAnimNoGpu'
                : 'popupAnimAuto',
    );
  function drawCfg() {
    const back = row({ label: t('popupSettings'), icon: 'back', className: 'back', onClick: () => showView('main') });
    const chips = document.createElement('li');
    chips.className = 'bulk';
    for (const [label, on] of [[t('popupAllOn'), true], [t('popupAllOff'), false]] as const) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = label;
      // Only the AIs that can be switched: those still lacking their permission are left alone.
      b.onclick = () => void flip(SITES.filter((s) => !missing(s)), on);
      chips.append(b);
    }
    const animNoteLi = note(animNote(still));
    drawNote = () => {
      const el = animNoteLi.firstElementChild;
      if (el) el.textContent = animNote(still);
    };
    const gh = document.createElement('li');
    const link = document.createElement('a');
    link.className = 'gh';
    link.href = REPO;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = t('popupOpenSource');
    gh.append(link);
    cfgList.replaceChildren(
      back,
      heading(t('popupActivateIn')),
      chips,
      // A site whose permission has not been given is neither on nor off: it says so, its switch is disabled and a button asks.
      ...SITES.map((s) => switchRow(PLATFORM_NAME[s], isOn(s), () => void flip([s], !isOn(s)), missing(s) ? () => void flip([s], true) : undefined)),
      note(t('popupOffNote')),
      ...(SITES.some(missing) ? [note(t('popupNeedsPermissionNote'))] : []),
      heading(t('popupAnimation')),
      switchRow(t('popupShowAnimations'), animated, async () => {
        animated = !animated;
        await animationsItem.setValue(animated);
        nebula?.setAnimated(animated);
        showBackdrop(animated);
        still = nebula ? nebula.why() : null;
        drawCfg();
      }),
      animNoteLi,
      gh,
    );
  }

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
  requestAnimationFrame(() => setTimeout(startBackdrop, 0));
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

/** Whether Entropía is active on the AI of this tab, with the button that pauses or activates it. */
function statusRow(site: Site, on: boolean, toggle: () => void): HTMLLIElement {
  const li = document.createElement('li');
  li.className = on ? 'status' : 'status off';
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'chip';
  chip.textContent = t(on ? 'popupPause' : 'popupActivate');
  chip.onclick = toggle;
  const dot = span('dot', '');
  li.append(dot, span('st', t(on ? 'popupActiveOn' : 'popupPausedOn', PLATFORM_NAME[site])), chip);
  return li;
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
