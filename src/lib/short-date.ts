// SPDX-License-Identifier: GPL-3.0-only
import { browser } from '#imports';

/** The time when it is today, else day and month in the browser's language, with the year when it is not this one. */
export function shortDate(ms: number): string {
  const date = new Date(ms);
  if (date.toDateString() === new Date().toDateString())
    return date.toLocaleTimeString(browser.i18n.getUILanguage(), { hour: 'numeric', minute: '2-digit' });
  const year = date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric';
  return date.toLocaleDateString(browser.i18n.getUILanguage(), { day: 'numeric', month: 'short', year });
}
