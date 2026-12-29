// SPDX-License-Identifier: GPL-3.0-only
/** The toolbar icon opens the download page in a tab. */
export default defineBackground(() => {
  browser.action.onClicked.addListener(() => {
    void browser.tabs.create({ url: browser.runtime.getURL('/bulk.html') });
  });
});
