// SPDX-License-Identifier: GPL-3.0-only
/**
 * Opened when the extension is installed (and by its toolbar icon): the notice
 * about the sites' terms, accepted once and before any download, and where to
 * find the feature.
 */
import { browser } from '#imports';
import { MAX_CHATS, NOTICE_VERSION } from '../../../../../src/lib/companion-protocol';

const t = (key: string, subs?: string) => browser.i18n.getMessage(key as never, subs as never);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const ACCEPTED_KEY = 'noticeAccepted';

$('title').textContent = t('extName');
$('notice-title').textContent = t('noticeTitle');
$('notice-body').textContent = t('noticeBody', String(MAX_CHATS));
$('accept-label').textContent = t('noticeAccept');
$('continue').textContent = t('noticeContinue');
$('ready-title').textContent = `✓ ${t('readyTitle')}`;
$('ready-reload').textContent = t('readyReload');
$('ready-body').textContent = t('aboutBody');
$<HTMLAnchorElement>('ready-link').textContent = `${t('readyLink')} →`;
$<HTMLAnchorElement>('ready-link').href = t('readyUrl');
const version = document.createElement('p');
version.className = 'hint';
version.textContent = `Bulk Download ${browser.runtime.getManifest().version}${__BUILD__ ? ` (${__BUILD__})` : ''}`;
document.body.append(version);

const showReady = () => {
  $('notice').hidden = true;
  $('ready').hidden = false;
};

void browser.storage.local.get(ACCEPTED_KEY).then((s) => {
  if (s[ACCEPTED_KEY] === NOTICE_VERSION) showReady();
});
$<HTMLInputElement>('accept').addEventListener('change', (e) => {
  $<HTMLButtonElement>('continue').disabled = !(e.target as HTMLInputElement).checked;
});
$('continue').addEventListener('click', async () => {
  await browser.storage.local.set({ [ACCEPTED_KEY]: NOTICE_VERSION });
  showReady();
});

