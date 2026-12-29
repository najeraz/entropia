// SPDX-License-Identifier: GPL-3.0-only
/**
 * Messages between Entropía and its companion extensions. Deliberately tiny
 * and temporary. Entropía shows the interface and hands over the chats to
 * download; the companion obeys only Entropía and never gets chat contents
 * from it, only chat identifiers.
 */

/** Extension id of Entropía Bulk Download (fixed by the `key` in its manifest). */
export const BULK_DOWNLOAD_ID = 'hfogjhdlffkbngachekhdilkjmjkobif';
export const COMPANION_IDS: readonly string[] = [BULK_DOWNLOAD_ID];

/** Id of Entropía on the Chrome Web Store. */
export const ENTROPIA_STORE_ID = 'apkaiofappminddejeamejmdfemdcaco';

/** Entropía -> companion: says which extension id Entropía has on this browser. */
export const HELLO = 'entropia:hello';

/** Entropía -> companion: is it there? Answered with { ok: true }. */
export const PING = 'entropia:ping';
/** Entropía -> companion: an operation of the bulk download (see BulkRequest). */
export const BULK = 'entropia:bulk';

/** Panel -> Entropía's background: is the companion installed? Answers a boolean. */
export const COMPANION_STATUS_MESSAGE = 'entropia:companion-status';
/** Panel -> Entropía's background: relays a BulkRequest to the companion. */
export const COMPANION_BULK_MESSAGE = 'entropia:companion-bulk';

/** Most chats downloaded in one run. */
export const MAX_CHATS = 50;

export interface BulkEntry {
  platform: 'claude' | 'chatgpt';
  /** Chat id on the platform. */
  id: string;
  title: string;
  /** Subfolders below the chosen folder, for the path inside the zip. */
  dir: string[];
}

export type BulkRequest =
  | { op: 'status' }
  /** The person accepted the notice about the sites' terms. */
  | { op: 'accept' }
  | { op: 'start'; entries: BulkEntry[] }
  | { op: 'cancel' }
  /** Asks for the zip made so far. */
  | { op: 'zip' };

export interface BulkStatus {
  accepted: boolean;
  state: 'idle' | 'running' | 'done' | 'stopped' | 'cancelled';
  /** Chats the run will try to read. */
  total: number;
  /** Chats read so far. */
  done: number;
  /** Chats left out because the site is not open in a tab. */
  skipped: { title: string; site: string }[];
  /** Set when the run stopped because of an error. */
  error?: string;
  hasZip: boolean;
}

export type BulkZip = { ok: true; name: string; base64: string } | { ok: false };
