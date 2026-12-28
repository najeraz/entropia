// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import { BackupError, mergeBackup, parseBackup, parseBackupCopies, toBackupJson } from '@/lib/backup';
import type { StoredChat } from '@/lib/search/model';
import { emptyData } from '@/lib/model';
import { addItem, createFolder } from '@/lib/tree';

function sample() {
  let [d, f] = createFolder(emptyData(), 'Work');
  [d] = addItem(d, { kind: 'chat', platform: 'claude', externalId: 'c1', url: 'https://claude.ai/chat/c1', title: 'A', folderId: f.id });
  return d;
}

describe('backup', () => {
  it('round-trips through JSON', () => {
    const d = sample();
    expect(parseBackup(toBackupJson(d))).toEqual(d);
  });

  it('rejects files that are not backups', () => {
    expect(() => parseBackup('nope')).toThrow(BackupError);
    expect(() => parseBackup('{"a":1}')).toThrow(BackupError);
    const newer = JSON.stringify({ format: 'entropia-backup', data: { schemaVersion: 99, folders: {}, items: {} } });
    expect(() => parseBackup(newer)).toThrow('newer-version');
  });

  it('drops invalid entries and unsafe urls', () => {
    const d = sample();
    const raw = JSON.parse(toBackupJson(d));
    raw.data.items.bad = { id: 'bad', kind: 'link', url: 'javascript:alert(1)', title: 'x' };
    raw.data.folders.bad = { id: 5 };
    const parsed = parseBackup(JSON.stringify(raw));
    expect(parsed).toEqual(d);
  });

  it('merges without overwriting or duplicating', () => {
    const current = sample();
    const incoming = JSON.parse(JSON.stringify(current));
    const folderId = Object.keys(incoming.folders)[0]!;
    incoming.folders[folderId].name = 'Changed';
    incoming.folders.n = { id: 'n', name: 'New', parentId: 'ghost', order: 0, createdAt: 1, updatedAt: 1 };
    incoming.items.dup = { ...Object.values<any>(incoming.items)[0], id: 'dup' };
    incoming.items.x = { id: 'x', kind: 'note', body: 'b', title: 'N', folderId: 'ghost', order: 0, createdAt: 1, updatedAt: 1 };
    const r = mergeBackup(current, incoming);
    expect(r.data.folders[folderId]!.name).toBe('Work');
    expect(r.addedFolders).toBe(1);
    expect(r.data.folders.n!.parentId).toBeNull();
    expect(r.addedItems).toBe(1);
    // The item that is already there (same id) and the duplicate chat.
    expect(r.skippedItems).toBe(2);
    expect(r.data.items.x!.folderId).toBeNull();
    expect(r.data.items.dup).toBeUndefined();
  });

  it('breaks parent loops from the backup', () => {
    const incoming = emptyData();
    incoming.folders.a = { id: 'a', name: 'A', parentId: 'b', order: 0, createdAt: 0, updatedAt: 0 };
    incoming.folders.b = { id: 'b', name: 'B', parentId: 'a', order: 0, createdAt: 0, updatedAt: 0 };
    const r = mergeBackup(emptyData(), incoming);
    expect(r.data.folders.a!.parentId === null || r.data.folders.b!.parentId === null).toBe(true);
  });

  it('is a no-op when importing the same backup twice', () => {
    const d = sample();
    const r = mergeBackup(d, d);
    expect(r.addedFolders + r.addedItems).toBe(0);
    expect(r.data).toEqual(d);
  });
});

describe('backup of chat copies', () => {
  const copy: StoredChat = {
    platform: 'claude',
    externalId: 'c1',
    title: 'A',
    url: 'https://claude.ai/chat/c1',
    savedAt: 5,
    messages: [{ role: 'user', text: 'hola', createdAt: '2026-01-01T00:00:00Z' }, { role: 'assistant', text: 'qué tal' }],
  };

  it('writes the copies next to the folders and reads them back', () => {
    const d = sample();
    const json = toBackupJson(d, new Date(), [copy]);
    expect(parseBackupCopies(json)).toEqual([copy]);
    expect(parseBackup(json)).toEqual(d);
  });

  it('leaves the key out when there are no copies, and reads old files as having none', () => {
    expect(JSON.parse(toBackupJson(sample())).copies).toBeUndefined();
    expect(parseBackupCopies(toBackupJson(sample()))).toEqual([]);
    expect(parseBackupCopies('nope')).toEqual([]);
  });

  it('drops invalid copies, messages and unsafe urls', () => {
    const raw = JSON.parse(toBackupJson(sample(), new Date(), [copy]));
    raw.copies.push({ platform: 'claude', externalId: 'x', title: 't', url: 'javascript:alert(1)', savedAt: 1, messages: [] });
    raw.copies.push({ platform: 'other', externalId: 'y', title: 't', url: 'https://a.b', savedAt: 1, messages: [] });
    raw.copies.push({ ...copy, externalId: 'z', messages: [{ role: 'system', text: 'x' }, { role: 'user', text: 5 }, { role: 'user', text: 'ok' }] });
    const out = parseBackupCopies(JSON.stringify(raw));
    expect(out.map((c) => c.externalId)).toEqual(['c1', 'z']);
    expect(out[1]!.messages).toEqual([{ role: 'user', text: 'ok' }]);
  });
});
