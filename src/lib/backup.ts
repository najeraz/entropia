// SPDX-License-Identifier: GPL-3.0-only
/**
 * Backup of the user's folders and saved items as a JSON file. Export writes
 * the whole document; import validates the file and MERGES it into the
 * current data: nothing existing is overwritten or removed.
 */
import { type EntropiaData, type Folder, type Item, type PlatformId, SCHEMA_VERSION } from './model';
import type { StoredChat, StoredMessage } from './search/model';

export const BACKUP_FORMAT = 'entropia-backup';

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  exportedAt: string;
  data: EntropiaData;
  /** Copies of saved chats (the search database), in the extension's own format. Absent in older files. */
  copies?: StoredChat[];
}

export interface MergeResult {
  data: EntropiaData;
  addedFolders: number;
  addedItems: number;
  /** Incoming chats skipped because the same chat is already saved. */
  skippedItems: number;
}

export class BackupError extends Error {}

export function toBackupJson(data: EntropiaData, now = new Date(), copies: StoredChat[] = []): string {
  const file: BackupFile = { format: BACKUP_FORMAT, exportedAt: now.toISOString(), data, ...(copies.length ? { copies } : {}) };
  return JSON.stringify(file, null, 2);
}

export function backupFileName(now = new Date()): string {
  return `entropia-backup-${now.toISOString().slice(0, 10)}.json`;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === 'string';
const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const isHttp = (v: unknown): v is string => {
  if (!str(v)) return false;
  try {
    const p = new URL(v).protocol;
    return p === 'https:' || p === 'http:';
  } catch {
    return false;
  }
};

function cleanFolder(v: unknown): Folder | null {
  if (!isObj(v) || !str(v.id) || !v.id || !str(v.name)) return null;
  return {
    id: v.id,
    name: v.name.slice(0, 120),
    parentId: str(v.parentId) ? v.parentId : null,
    order: num(v.order),
    ...(str(v.color) ? { color: v.color.slice(0, 32) } : {}),
    createdAt: num(v.createdAt),
    updatedAt: num(v.updatedAt),
  };
}

function cleanItem(v: unknown): Item | null {
  if (!isObj(v) || !str(v.id) || !v.id || !str(v.title)) return null;
  const base = {
    id: v.id,
    folderId: str(v.folderId) ? v.folderId : null,
    order: num(v.order),
    title: v.title,
    createdAt: num(v.createdAt),
    updatedAt: num(v.updatedAt),
  };
  if (v.kind === 'chat') {
    if (!str(v.externalId) || !v.externalId || !isHttp(v.url)) return null;
    if (v.platform !== 'claude' && v.platform !== 'chatgpt' && v.platform !== 'gemini' && v.platform !== 'copilot' && v.platform !== 'grok') return null;
    return { ...base, kind: 'chat', platform: v.platform as PlatformId, externalId: v.externalId, url: v.url };
  }
  if (v.kind === 'link') return isHttp(v.url) ? { ...base, kind: 'link', url: v.url } : null;
  if (v.kind === 'note') return str(v.body) ? { ...base, kind: 'note', body: v.body } : null;
  return null;
}

/** Parses and validates a backup file. Invalid entries are dropped; a wrong file throws. */
export function parseBackup(text: string): EntropiaData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('not-json');
  }
  if (!isObj(raw) || raw.format !== BACKUP_FORMAT || !isObj(raw.data)) {
    throw new BackupError('not-backup');
  }
  const d = raw.data;
  if (typeof d.schemaVersion !== 'number' || d.schemaVersion > SCHEMA_VERSION) {
    throw new BackupError('newer-version');
  }
  if (!isObj(d.folders) || !isObj(d.items)) throw new BackupError('not-backup');
  const folders: Record<string, Folder> = {};
  for (const f of Object.values(d.folders)) {
    const c = cleanFolder(f);
    if (c) folders[c.id] = c;
  }
  const items: Record<string, Item> = {};
  for (const i of Object.values(d.items)) {
    const c = cleanItem(i);
    if (c) items[c.id] = c;
  }
  return { schemaVersion: SCHEMA_VERSION, folders, items };
}

/**
 * Adds what the backup has and the current data lacks. Existing folders and
 * items always win on an id clash; a chat already saved (same platform and
 * chat id) is skipped. References to folders that do not exist, or that would
 * make a loop, go to the top level / uncategorized.
 */
export function mergeBackup(current: EntropiaData, incoming: EntropiaData): MergeResult {
  const folders = { ...current.folders };
  const items = { ...current.items };
  let addedFolders = 0;
  let addedItems = 0;
  let skippedItems = 0;
  for (const f of Object.values(incoming.folders)) {
    if (folders[f.id]) continue;
    folders[f.id] = f;
    addedFolders++;
  }
  // Parents must exist and the chain must reach the top without a loop.
  for (const f of Object.values(incoming.folders)) {
    if (folders[f.id] !== f) continue;
    const seen = new Set<string>([f.id]);
    let p = f.parentId;
    let ok = true;
    while (p !== null) {
      const parent: Folder | undefined = folders[p];
      if (!parent || seen.has(p)) {
        ok = false;
        break;
      }
      seen.add(p);
      p = parent.parentId;
    }
    if (!ok) folders[f.id] = { ...f, parentId: null };
  }
  const saved = new Set(
    Object.values(items).flatMap((i) => (i.kind === 'chat' ? [`${i.platform}:${i.externalId}`] : [])),
  );
  for (const i of Object.values(incoming.items)) {
    if (items[i.id]) {
      skippedItems++; // the same item is already saved
      continue;
    }
    if (i.kind === 'chat') {
      const key = `${i.platform}:${i.externalId}`;
      if (saved.has(key)) {
        skippedItems++;
        continue;
      }
      saved.add(key);
    }
    items[i.id] = i.folderId && !folders[i.folderId] ? { ...i, folderId: null } : i;
    addedItems++;
  }
  return {
    data: { schemaVersion: SCHEMA_VERSION, folders, items },
    addedFolders,
    addedItems,
    skippedItems,
  };
}

export function cleanCopy(v: unknown): StoredChat | null {
  if (!isObj(v) || !str(v.externalId) || !v.externalId || !str(v.title) || !isHttp(v.url) || !Array.isArray(v.messages)) return null;
  if (v.platform !== 'claude' && v.platform !== 'chatgpt' && v.platform !== 'gemini' && v.platform !== 'copilot' && v.platform !== 'grok') return null;
  const messages: StoredMessage[] = [];
  for (const m of v.messages) {
    if (!isObj(m) || !str(m.text) || (m.role !== 'user' && m.role !== 'assistant')) continue;
    messages.push({ role: m.role, text: m.text, ...(str(m.createdAt) ? { createdAt: m.createdAt } : {}) });
  }
  return { platform: v.platform as PlatformId, externalId: v.externalId, title: v.title, url: v.url, savedAt: num(v.savedAt), messages };
}

/** The saved copies in a backup file; invalid entries are dropped, and a file without copies gives none. */
export function parseBackupCopies(text: string): StoredChat[] {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return [];
  }
  if (!isObj(raw) || raw.format !== BACKUP_FORMAT || !Array.isArray(raw.copies)) return [];
  return raw.copies.flatMap((c) => {
    const clean = cleanCopy(c);
    return clean ? [clean] : [];
  });
}
