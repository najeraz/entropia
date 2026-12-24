// SPDX-License-Identifier: GPL-3.0-only
/** Translated strings included in exported files. */
import { browser } from '#imports';
import type { Conversation } from './conversation';
import type { ExportLabels } from './export';
import { t } from './i18n';

export function exportLabels(
  conv: Pick<Conversation, 'url' | 'assistantName'>,
  at = new Date(),
): ExportLabels {
  const date = at.toLocaleString(browser.i18n.getUILanguage(), {
    dateStyle: 'long',
    timeStyle: 'short',
  });
  return {
    // The model name is a brand: used as is, not translated.
    roles: { user: t('roleUser'), assistant: conv.assistantName },
    untitled: t('untitledChat'),
    source: t('exportSource', [conv.url, date]),
    branch: (n, total) => t('exportBranch', [String(n), String(total)]),
  };
}
