// SPDX-License-Identifier: GPL-3.0-only
import { beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { emptyData } from '@/lib/model';
import { loadData, saveData, update, watchData } from '@/lib/storage';
import { addItem, createFolder } from '@/lib/tree';

beforeEach(() => fakeBrowser.reset());

it('returns an empty, versioned model when nothing is stored', async () => {
  expect(await loadData()).toEqual(emptyData());
});

it('persists data in storage.local under the entropia key', async () => {
  await update((d) => createFolder(d, 'Trabajo')[0]);
  const raw = await fakeBrowser.storage.local.get('entropia');
  expect(Object.values((raw.entropia as any).folders)).toHaveLength(1);
});

it('round-trips folders and items of every kind', async () => {
  let d = emptyData();
  const [d1, f] = createFolder(d, 'Trabajo');
  d = d1;
  [d] = addItem(d, { kind: 'chat', platform: 'claude', externalId: 'c1', url: 'u', title: 'Chat', folderId: f.id });
  [d] = addItem(d, { kind: 'link', url: 'https://example.com', title: 'Doc', folderId: f.id });
  [d] = addItem(d, { kind: 'note', body: 'texto', title: 'Nota', folderId: null });
  await saveData(d);
  expect(await loadData()).toEqual(d);
});

it('notifies watchers when the data changes', async () => {
  const seen: number[] = [];
  const stop = watchData((d) => seen.push(Object.keys(d.folders).length));
  await update((d) => createFolder(d, 'A')[0]);
  stop();
  await update((d) => createFolder(d, 'B')[0]);
  expect(seen).toEqual([1]);
});
