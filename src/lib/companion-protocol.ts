// SPDX-License-Identifier: GPL-3.0-only
/**
 * Messages between Entropía and its companion extensions. Deliberately tiny
 * and temporary. Entropía shows the interface and hands over the chats to
 * save; the companion obeys only Entropía and gets only chat identifiers. It
 * reads the chats and sends each one back to Entropía, which keeps it in its
 * searchable store of saved chats.
 */

/** Extension id of Entropía Bulk Download on the Chrome Web Store (assigned by the store). */
export const BULK_DOWNLOAD_STORE_ID = 'jhpbikgenbambpfmckabamnadojoiamo';
/** Extension id of the Bulk Download test builds (fixed by the `key` in their manifest). */
export const BULK_DOWNLOAD_TEST_ID = 'hfogjhdlffkbngachekhdilkjmjkobif';
/** The only extensions Entropía talks to or accepts chats from. */
export const COMPANION_IDS: readonly string[] = [BULK_DOWNLOAD_STORE_ID, BULK_DOWNLOAD_TEST_ID];

/** The first of `ids` whose extension answers the ping with `{ ok: true }`, or undefined if none is installed. */
export async function findCompanion(
  ids: readonly string[],
  ping: (id: string) => Promise<unknown>,
): Promise<string | undefined> {
  for (const id of ids) {
    const r = await ping(id).catch(() => undefined);
    if ((r as { ok?: boolean } | undefined)?.ok === true) return id;
  }
  return undefined;
}

/** Id of Entropía on the Chrome Web Store. */
export const ENTROPIA_STORE_ID = 'apkaiofappminddejeamejmdfemdcaco';

/** Entropía -> companion: says which extension id Entropía has on this browser. */
export const HELLO = 'entropia:hello';

/** Entropía -> companion: is it there? Answered with { ok: true }. */
export const PING = 'entropia:ping';
/** Entropía -> companion: an operation of the bulk download (see BulkRequest). */
export const BULK = 'entropia:bulk';

/** Companion -> Entropía: one chat it has read, to be kept in the store (see SaveChatMessage). */
export const SAVE_CHAT = 'bulk:save-chat';

/** Panel -> Entropía's background: is the companion installed? Answers a boolean. */
export const COMPANION_STATUS_MESSAGE = 'entropia:companion-status';
/** Panel -> Entropía's background: relays a BulkRequest to the companion. */
export const COMPANION_BULK_MESSAGE = 'entropia:companion-bulk';

/** Version of this conversation between the two extensions: both must speak the same one. */
export const PROTOCOL_VERSION = 3;

/** Which version of itself the companion says it is, so Entropía can tell the two do not match. */
export interface CompanionVersion {
  protocol: number;
  /** The extension's version and, in test deliveries, the build stamp. */
  label: string;
  build: string;
}

/** Most chats downloaded in one run. */
export const MAX_CHATS = 50;

export interface BulkEntry {
  platform: 'claude' | 'chatgpt';
  /** Chat id on the platform. */
  id: string;
  title: string;
}

export type BulkRequest =
  /** The state of the run of one site (each site has its own run). */
  | { op: 'status'; platform?: BulkEntry['platform'] }
  /** The person accepted the notice about the sites' terms. */
  | { op: 'accept'; platform?: BulkEntry['platform'] }
  | { op: 'start'; entries: BulkEntry[] }
  | { op: 'cancel'; platform?: BulkEntry['platform'] };

export interface BulkStatus {
  accepted: boolean;
  state: 'idle' | 'running' | 'done' | 'stopped' | 'cancelled';
  /** Chats the run will try to read. */
  total: number;
  /** Chats gone through so far (saved, or left out because that chat could not be kept). */
  done: number;
  /** Chats actually saved; when missing it is the same as `done`. */
  saved?: number;
  /** Chats left out because the site is not open in a tab. */
  skipped: { title: string; site: string }[];
  /** Chats that were not saved, each with the short reason. */
  left: { title: string; why: 'closed' | 'error' | 'notTried' | 'cancelled'; detail?: string }[];
  /** The chat being read and saved right now. */
  current?: { platform: BulkEntry['platform']; id: string };
  /** Set by the companion on every answer. */
  version?: CompanionVersion;
  /** The site whose chats the current or last run reads. */
  platform?: BulkEntry['platform'];
  /** Set when the run stopped because of an error. */
  error?: string;
}

/** Companion -> Entropía: a chat read from its site. Entropía checks it before keeping it. */
export interface SaveChatMessage {
  type: typeof SAVE_CHAT;
  platform: BulkEntry['platform'];
  id: string;
  title: string;
  conversation: import('./conversation').Conversation;
}

/** Raised when what the person accepted no longer covers what the tool does: they accept again once. */
export const NOTICE_VERSION = 2;

/**
 * Where "Get Bulk Download" leads: a page of Entropía's own site, by language. It explains the
 * companion and links to its store page. An empty address would hide the button.
 */
export const BULK_DOWNLOAD_PAGE: Record<'en' | 'es', string> = {
  en: 'https://entropia.javiernajera.com/bulk-download/',
  es: 'https://entropia.javiernajera.com/es/bulk-download/',
};

export function bulkDownloadPage(language: string): string {
  const lang = language.toLowerCase().startsWith('es') ? 'es' : 'en';
  return BULK_DOWNLOAD_PAGE[lang] || BULK_DOWNLOAD_PAGE.en;
}
