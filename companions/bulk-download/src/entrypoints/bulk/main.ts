// SPDX-License-Identifier: GPL-3.0-only
import { browser } from '#imports';
import type { Conversation } from '../../../../../src/lib/conversation';
import { toMarkdown } from '../../../../../src/lib/export';
import type { EntropiaData } from '../../../../../src/lib/model';
import { loadFolders, ENTROPIA_ID_KEY } from '../../lib/entropia';
import { FETCH_CHAT, type FetchChatRequest, type FetchChatResponse } from '../../lib/messages';
import { MAX_CHATS, type PlanEntry, archivePaths, folderOptions, planFolder } from '../../lib/plan';
import { runBatch } from '../../lib/run';
import { makeZip } from '../../lib/zip';

const t = (key: string, subs?: string | string[]) => browser.i18n.getMessage(key as never, subs as never);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const SITES = { claude: 'claude.ai', chatgpt: 'chatgpt.com' } as const;
const ACCEPTED_KEY = 'noticeAccepted';

let data: EntropiaData | null = null;
/** Set when the page was opened from Entropía's "Download folder". */
const wantedFolder = new URLSearchParams(location.search).get('folder');
let accepted = false;
let cancelled = false;
let zip: { name: string; bytes: Uint8Array } | null = null;

function setText() {
  $('title').textContent = t('extName');
  $('notice-title').textContent = t('noticeTitle');
  $('notice-body').textContent = t('noticeBody', String(MAX_CHATS));
  $('accept-label').textContent = t('noticeAccept');
  $('continue').textContent = t('noticeContinue');
  $('retry').textContent = t('retry');
  $('folder-label').textContent = t('folderLabel');
  $('start').textContent = t('start');
  $('cancel').textContent = t('cancel');
  $('save').textContent = t('saveZip');
}

function showError(msg: string | null) {
  const e = $('error');
  e.hidden = msg === null;
  e.textContent = msg ?? '';
}

async function loadFromEntropia() {
  showError(null);
  $('retry').hidden = true;
  $('pick').hidden = true;
  const stored = await browser.storage.local.get(ENTROPIA_ID_KEY);
  const known = stored[ENTROPIA_ID_KEY];
  data = await loadFolders((id, msg) => browser.runtime.sendMessage(id, msg), typeof known === 'string' ? known : undefined);
  if (!data) {
    showError(t('loadError'));
    $('retry').hidden = false;
    return;
  }
  const options = folderOptions(data).filter((o) => o.count > 0);
  if (!options.length) return showError(t('noFolders'));
  const select = $<HTMLSelectElement>('folder');
  select.replaceChildren(
    ...options.map((o) => {
      const opt = document.createElement('option');
      opt.value = o.id;
      opt.textContent = t('folderOption', [o.label, String(o.count)]);
      return opt;
    }),
  );
  $('pick').hidden = false;
  if (wantedFolder && options.some((o) => o.id === wantedFolder)) {
    select.value = wantedFolder;
    updateSummary();
    // The person already clicked "Download folder" in Entropía, and accepted the notice earlier.
    if (accepted) void start();
    return;
  }
  updateSummary();
}

function entriesOfSelection(): PlanEntry[] {
  return data ? planFolder(data, $<HTMLSelectElement>('folder').value) : [];
}

function updateSummary() {
  const all = entriesOfSelection().length;
  $('summary').textContent =
    all > MAX_CHATS ? t('summaryCapped', [String(all), String(MAX_CHATS)]) : t('summary', String(all));
}

/** Tab of the site that is already open, to read through its session. */
async function tabFor(platform: 'claude' | 'chatgpt'): Promise<number> {
  const tabs = await browser.tabs.query({ url: `https://${SITES[platform]}/*` });
  const id = tabs.find((x) => x.id !== undefined)?.id;
  if (id === undefined) throw new Error(`no-tab:${platform}`);
  return id;
}

async function readChat(entry: PlanEntry): Promise<Conversation> {
  const platform = entry.chat.platform;
  const tabId = await tabFor(platform);
  const req: FetchChatRequest = { type: FETCH_CHAT, platform, id: entry.chat.externalId };
  const ask = () => browser.tabs.sendMessage(tabId, req) as Promise<FetchChatResponse | undefined>;
  let res: FetchChatResponse | undefined;
  try {
    res = await ask();
  } catch {
    // A tab opened before the extension was loaded has no reader yet: put it there.
    try {
      await browser.scripting.executeScript({ target: { tabId }, files: ['/content-scripts/page.js'] });
      res = await ask();
    } catch (e) {
      throw new Error(`no-reader:${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (!res || !res.ok) throw new Error(res && !res.ok ? res.error : 'no answer');
  return res.conversation;
}

async function start() {
  const entries = entriesOfSelection().slice(0, MAX_CHATS);
  if (!entries.length) return;
  cancelled = false;
  zip = null;
  $('pick').hidden = true;
  $('run').hidden = false;
  $('save').hidden = true;
  $('cancel').hidden = false;
  const bar = $<HTMLProgressElement>('bar');
  const status = $('status');
  const { got, end } = await runBatch({
    entries,
    fetchOne: readChat,
    isCancelled: () => cancelled,
    onProgress: (done, total) => {
      bar.max = total;
      bar.value = done;
      status.textContent = t('progress', [String(done), String(total)]);
    },
  });
  $('cancel').hidden = true;
  const date = new Date();
  const labelsFor = (c: Conversation) => ({
    roles: { user: t('roleUser'), assistant: c.assistantName },
    untitled: t('untitledChat'),
    source: t('exportSource', [c.url, date.toLocaleString(browser.i18n.getUILanguage(), { dateStyle: 'long', timeStyle: 'short' })]),
    branch: (n: number, total: number) => t('exportBranch', [String(n), String(total)]),
  });
  if (got.length) {
    const paths = archivePaths(
      got.map((g) => g.entry),
      got.map((g) => g.value.title),
      t('untitledChat'),
    );
    const files = got.map((g, i) => ({ path: paths[i] as string, text: toMarkdown(g.value, labelsFor(g.value)) }));
    zip = { name: `entropia-chats-${date.toISOString().slice(0, 10)}.zip`, bytes: makeZip(files, date) };
    $('save').hidden = false;
  }
  const n = String(got.length);
  if (end.reason === 'done') status.textContent = t('finished', n);
  else if (end.reason === 'cancelled') status.textContent = t('cancelled', n);
  else if (end.error.startsWith('no-tab:')) {
    const platform = end.error.slice(7) as keyof typeof SITES;
    status.textContent = t('needTab', SITES[platform]);
  } else status.textContent = t('stoppedError', [end.error, n]);
}

function save() {
  if (!zip) return;
  const url = URL.createObjectURL(new Blob([zip.bytes as BlobPart], { type: 'application/zip' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = zip.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function init() {
  setText();
  const stored = await browser.storage.local.get(ACCEPTED_KEY);
  const showTool = () => {
    $('notice').hidden = true;
    $('tool').hidden = false;
    void loadFromEntropia();
  };
  accepted = stored[ACCEPTED_KEY] === true;
  if (accepted) showTool();
  else $('notice').hidden = false;
  $<HTMLInputElement>('accept').addEventListener('change', (e) => {
    $<HTMLButtonElement>('continue').disabled = !(e.target as HTMLInputElement).checked;
  });
  $('continue').addEventListener('click', async () => {
    await browser.storage.local.set({ [ACCEPTED_KEY]: true });
    showTool(); // just accepted: choose and press start yourself
  });
  $('retry').addEventListener('click', () => void loadFromEntropia());
  $('folder').addEventListener('change', updateSummary);
  $('start').addEventListener('click', () => void start());
  $('cancel').addEventListener('click', () => {
    cancelled = true;
  });
  $('save').addEventListener('click', save);
}

void init();
