// SPDX-License-Identifier: GPL-3.0-only
/** Panel side: is the Bulk Download companion installed, and ask it to download a folder. */
import { browser } from '#imports';
import { COMPANION_DOWNLOAD_MESSAGE, COMPANION_STATUS_MESSAGE } from './companion-protocol';

export async function companionInstalled(): Promise<boolean> {
  try {
    return (await browser.runtime.sendMessage({ type: COMPANION_STATUS_MESSAGE })) === true;
  } catch {
    return false;
  }
}

export async function downloadFolder(folderId: string): Promise<boolean> {
  try {
    return (await browser.runtime.sendMessage({ type: COMPANION_DOWNLOAD_MESSAGE, folderId })) === true;
  } catch {
    return false;
  }
}
