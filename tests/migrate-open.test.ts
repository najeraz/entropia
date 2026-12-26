// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it, vi } from 'vitest';
import { DESTINATIONS, destinationById } from '@/lib/migrate/destinations';
import { type MigrateApi, runMigration } from '@/lib/migrate/open';

function fakeApi(over: Partial<MigrateApi> = {}): MigrateApi & { opened: string[] } {
  const opened: string[] = [];
  return {
    opened,
    hasPermission: async () => true,
    requestPermission: async () => true,
    openTab: async (url) => {
      opened.push(url);
      return 7;
    },
    fill: async () => ({ ok: true, log: [] }),
    sleep: async () => {},
    ...over,
  };
}

describe('destinations', () => {
  it('Gemini, Copilot and Grok are ready, scripted and ask only for https origins', () => {
    for (const id of ['gemini', 'copilot', 'grok']) {
      const d = destinationById(id)!;
      expect(d.ready).toBe(true);
      expect(d.newChatUrl.startsWith('https://')).toBe(true);
      expect(d.origins?.every((o) => o.startsWith('https://') && o.endsWith('/*'))).toBe(true);
      expect(d.selectors?.length).toBeGreaterThan(0);
    }
  });
  it('Claude and ChatGPT need no optional permission', () => {
    expect(destinationById('claude')!.origins).toBeUndefined();
    expect(destinationById('chatgpt')!.origins).toBeUndefined();
    expect(DESTINATIONS.map((d) => d.id)).toContain('grok');
  });
});

describe('report banner', () => {
  const job = { dest: 'gemini', text: 'hello' };
  it('shows on a failure, and on success only in debug builds', async () => {
    const banner = vi.fn(async () => {});
    await runMigration(job, fakeApi({ banner, fill: async () => ({ ok: false, log: ['x'] }) }), false);
    expect(banner).toHaveBeenCalledTimes(1);
    const quiet = vi.fn(async () => {});
    await runMigration(job, fakeApi({ banner: quiet }), false);
    expect(quiet).not.toHaveBeenCalled();
    const debug = vi.fn(async () => {});
    await runMigration(job, fakeApi({ banner: debug, debug: true }), false);
    expect(debug).toHaveBeenCalledTimes(1);
  });
  it('a banner that cannot be shown does not break the migration', async () => {
    const api = fakeApi({ debug: true, banner: async () => { throw new Error('no access'); } });
    expect(await runMigration(job, api, false)).toBe('filled');
  });
});

describe('runMigration', () => {
  const job = { dest: 'gemini', text: 'hello' };

  it('fills when the permission is already granted, without asking', async () => {
    const api = fakeApi({ requestPermission: vi.fn(async () => true) });
    expect(await runMigration(job, api, false)).toBe('filled');
    expect(api.opened).toEqual([destinationById('gemini')!.newChatUrl]);
    expect(api.requestPermission).not.toHaveBeenCalled();
  });

  it('does not open the site or ask until the person clicks', async () => {
    const api = fakeApi({ hasPermission: async () => false, requestPermission: vi.fn(async () => true) });
    expect(await runMigration(job, api, false)).toBe('needs-permission');
    expect(api.opened).toEqual([]);
    expect(api.requestPermission).not.toHaveBeenCalled();
  });

  it('asks on the click, then fills', async () => {
    const api = fakeApi({ hasPermission: async () => false });
    expect(await runMigration(job, api, true)).toBe('filled');
    expect(api.opened).toHaveLength(1);
  });

  it('a refused permission opens nothing', async () => {
    const api = fakeApi({ hasPermission: async () => false, requestPermission: async () => false });
    expect(await runMigration(job, api, true)).toBe('denied');
    expect(api.opened).toEqual([]);
  });

  it('retries while the tab is not injectable, then succeeds', async () => {
    let calls = 0;
    const api = fakeApi({
      fill: async () => {
        if (++calls < 3) throw new Error('Cannot access contents of the page');
        return { ok: true, log: [] };
      },
    });
    expect(await runMigration(job, api, false)).toBe('filled');
    expect(calls).toBe(3);
  });

  it('reports not-filled when the box never shows up or injection keeps failing', async () => {
    expect(await runMigration(job, fakeApi({ fill: async () => ({ ok: false, log: [] }) }), false)).toBe('not-filled');
    const failing = vi.fn(async () => {
      throw new Error('nope');
    });
    expect(await runMigration(job, fakeApi({ fill: failing }), false)).toBe('not-filled');
    expect(failing).toHaveBeenCalledTimes(10);
  });
});
