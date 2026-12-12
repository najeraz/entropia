// SPDX-License-Identifier: GPL-3.0-only
/** Textos traducidos que llevan los archivos exportados. */
import { browser } from '#imports';
import type { ExportLabels } from './export';
import { t } from './i18n';

export function exportLabels(url: string, at = new Date()): ExportLabels {
  const date = at.toLocaleString(browser.i18n.getUILanguage(), {
    dateStyle: 'long',
    timeStyle: 'short',
  });
  return {
    roles: { user: t('roleUser'), assistant: t('roleAssistant') },
    untitled: t('untitledChat'),
    source: t('exportSource', [url, date]),
  };
}
