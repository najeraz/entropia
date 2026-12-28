// SPDX-License-Identifier: GPL-3.0-only
import { browser } from '#imports';

/** Day and month in the browser's language, with the year when it is not this one. */
export function shortDate(ms: number): string {
  const date = new Date(ms);
  const year = date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric';
  return date.toLocaleDateString(browser.i18n.getUILanguage(), { day: 'numeric', month: 'short', year });
}
