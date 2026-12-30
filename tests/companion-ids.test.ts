// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest';
import {
  BULK_DOWNLOAD_STORE_ID,
  BULK_DOWNLOAD_TEST_ID,
  COMPANION_IDS,
  findCompanion,
} from '../src/lib/companion-protocol';

describe('companion ids', () => {
  it('accept the store build and the test build, and nothing else', () => {
    expect(COMPANION_IDS).toEqual([BULK_DOWNLOAD_STORE_ID, BULK_DOWNLOAD_TEST_ID]);
    expect(COMPANION_IDS.includes('abcdefghijklmnopabcdefghijklmnop')).toBe(false);
  });

  it('finds the store build when it is installed', async () => {
    const answers = new Set([BULK_DOWNLOAD_STORE_ID]);
    const id = await findCompanion(COMPANION_IDS, async (i) => (answers.has(i) ? { ok: true } : Promise.reject(new Error('no'))));
    expect(id).toBe(BULK_DOWNLOAD_STORE_ID);
  });

  it('finds the test build when only that one is installed', async () => {
    const id = await findCompanion(COMPANION_IDS, async (i) => {
      if (i === BULK_DOWNLOAD_TEST_ID) return { ok: true };
      throw new Error('Could not establish connection');
    });
    expect(id).toBe(BULK_DOWNLOAD_TEST_ID);
  });

  it('finds none when nobody answers, or the answer is not ok', async () => {
    expect(await findCompanion(COMPANION_IDS, async () => undefined)).toBeUndefined();
    expect(await findCompanion(COMPANION_IDS, async () => ({ ok: false }))).toBeUndefined();
  });
});
