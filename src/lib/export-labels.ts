// SPDX-License-Identifier: GPL-3.0-only
/** Textos traducidos que llevan los archivos exportados. */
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
    // El nombre del modelo es una marca: va tal cual, sin traducir.
    roles: { user: t('roleUser'), assistant: conv.assistantName },
    untitled: t('untitledChat'),
    source: t('exportSource', [conv.url, date]),
  };
}
