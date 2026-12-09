// SPDX-License-Identifier: GPL-3.0-only
import { beforeEach, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { loadData, update } from '@/lib/storage';
import { createFolder } from '@/lib/tree';

beforeEach(() => fakeBrowser.reset());

it('persists data in storage.local', async () => {
  expect(Object.keys((await loadData()).folders)).toHaveLength(0);
  await update((d) => createFolder(d, 'Trabajo')[0]);
  const raw = await fakeBrowser.storage.local.get('entropia');
  expect(Object.values((raw.entropia as any).folders)).toHaveLength(1);
});
