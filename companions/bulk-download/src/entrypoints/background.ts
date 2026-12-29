// SPDX-License-Identifier: GPL-3.0-only
import { ENTROPIA_ID_KEY } from '../lib/entropia';
import { HELLO } from '../../../../src/lib/companion-protocol';

/** The toolbar icon opens the download page in a tab. */
export default defineBackground(() => {
  browser.action.onClicked.addListener(() => {
    void browser.tabs.create({ url: browser.runtime.getURL('/bulk.html') });
  });
  // Entropía says hello with its own id, which an unpacked copy does not keep.
  browser.runtime.onMessageExternal.addListener((msg: unknown, sender) => {
    if ((msg as { type?: unknown } | null)?.type === HELLO && sender.id) {
      void browser.storage.local.set({ [ENTROPIA_ID_KEY]: sender.id });
    }
  });
});
