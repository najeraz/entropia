// SPDX-License-Identifier: GPL-3.0-only
/** Translated strings of the text that carries a chat (the UI language). */
import { t } from '../i18n';
import type { MigrationLabels } from './migrate';

export function migrationLabels(assistantName: string): MigrationLabels {
  return {
    intro: (assistant, title) => t('migrateIntro', [assistant, title || t('untitledChat')]),
    omitted: (count) => t('migrateOmittedNote', String(count)),
    // The model name is a brand: not translated.
    roles: { user: t('roleUser'), assistant: assistantName },
  };
}
