// SPDX-License-Identifier: GPL-3.0-only
/**
 * UI strings. They live in public/_locales/{es,en}/messages.json; Chrome
 * picks the browser's language and falls back to English when a translation
 * is missing.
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
  | 'exportBranch'
  | 'exportPartial'
  | 'exporting'
  | 'exportError'
  | 'roleUser'
  | 'exportSource'
  | 'printHint'
  | 'printAgain'
  | 'printMissing'
  | 'otherPlatformChat'
  | 'exportOnOtherPlatform'
  | 'backupExport'
  | 'backupImport'
  | 'importDone'
  | 'importInvalid'
  | 'importNewer'
  | 'longChatShort'
  | 'longChatMedium'
  | 'longChatLong'
  | 'longChatUnknown'
  | 'longChatPartial'
  | 'longChatPartialSuffix'
  | 'longChatReading'
  | 'longChatFull'
  | 'longChatAdviceMedium'
  | 'longChatAdviceLong'
  | 'longChatIncomplete'
  | 'longChatReadError';

export function t(key: MessageKey, substitutions?: string | string[]): string {
  return browser.i18n.getMessage(key as never, substitutions) || key;
}
