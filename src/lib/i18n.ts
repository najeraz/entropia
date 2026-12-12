// SPDX-License-Identifier: GPL-3.0-only
/**
 * Textos de la interfaz. Viven en public/_locales/{es,en}/messages.json;
 * Chrome elige el idioma del navegador y cae a inglés si no hay traducción.
 */
import { browser } from '#imports';

export type MessageKey =
  | 'extName'
  | 'extDescription'
  | 'togglePanel'
  | 'closePanel'
  | 'emptyFolders'
  | 'currentChat'
  | 'noChatOpen'
  | 'uncategorized'
  | 'newFolder'
  | 'searchPlaceholder'
  | 'newSubfolder'
  | 'rename'
  | 'delete'
  | 'save'
  | 'cancel'
  | 'folderNamePlaceholder'
  | 'deleteConfirm'
  | 'deleteHint'
  | 'chatFolder'
  | 'expand'
  | 'collapse'
  | 'noFolder'
  | 'untitledChat'
  | 'removeFromFolder'
  | 'dropToTopLevel'
  | 'noResults'
  | 'clearSearch'
  | 'searchResults'
  | 'exportLabel'
  | 'exportChat'
  | 'exportMarkdown'
  | 'exportPdf'
  | 'exporting'
  | 'exportError'
  | 'roleUser'
  | 'exportSource'
  | 'printHint'
  | 'printAgain'
  | 'printMissing'
  | 'otherPlatformChat'
  | 'exportOnOtherPlatform';

export function t(key: MessageKey, substitutions?: string | string[]): string {
  return browser.i18n.getMessage(key as never, substitutions) || key;
}
