// SPDX-License-Identifier: GPL-3.0-only
/**
 * Messages between Entropía and its companion extensions. Deliberately tiny
 * and temporary: Entropía answers only the extensions listed in COMPANION_IDS
 * and only with folders and chat identifiers, never with chat contents.
 */

/** Extension id of Entropía Bulk Download (fixed by the `key` in its manifest). */
export const BULK_DOWNLOAD_ID = 'hfogjhdlffkbngachekhdilkjmjkobif';
export const COMPANION_IDS: readonly string[] = [BULK_DOWNLOAD_ID];

/** Id of Entropía on the Chrome Web Store. */
export const ENTROPIA_STORE_ID = 'apkaiofappminddejeamejmdfemdcaco';

/** Companion -> Entropía: asks for the folders and the chats in them. */
export const GET_FOLDERS = 'entropia:get-folders';
/** Entropía -> companion: says which extension id Entropía has on this browser. */
export const HELLO = 'entropia:hello';

/** Entropía -> companion: is it there? Answered with { ok: true }. */
export const PING = 'entropia:ping';
/** Entropía -> companion: download this folder now (the person clicked it in Entropía). */
export const DOWNLOAD_FOLDER = 'entropia:download-folder';

/** Panel -> Entropía's background: is the companion installed? Answers a boolean. */
export const COMPANION_STATUS_MESSAGE = 'entropia:companion-status';
/** Panel -> Entropía's background: ask the companion to download a folder. */
export const COMPANION_DOWNLOAD_MESSAGE = 'entropia:companion-download';

export type FoldersReply = { ok: true; backup: string } | { ok: false };
