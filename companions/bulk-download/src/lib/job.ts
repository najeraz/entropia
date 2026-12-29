// SPDX-License-Identifier: GPL-3.0-only
/**
 * One bulk download: reads the chats one at a time, keeps the progress that
 * Entropía's panel asks for, and builds the zip of whatever was read.
 */
import { archivePaths } from '../../../../src/lib/bulk-plan';
import { runBatch } from '../../../../src/lib/bulk-run';
import { type BulkEntry, type BulkStatus, MAX_CHATS } from '../../../../src/lib/companion-protocol';
import type { Conversation } from '../../../../src/lib/conversation';
import { type ExportLabels, toMarkdown } from '../../../../src/lib/export';
import { makeZip } from './zip';

export interface JobDeps {
  /** True when a tab of the site is open, where the chats can be read. */
  hasTab: (platform: BulkEntry['platform']) => Promise<boolean>;
  read: (entry: BulkEntry) => Promise<Conversation>;
  labels: (conv: Conversation) => ExportLabels;
  sleep?: (ms: number) => Promise<void>;
  delayMs?: number;
  now?: () => Date;
}

const SITES = { claude: 'claude.ai', chatgpt: 'chatgpt.com' } as const;

export class Job {
  private status: BulkStatus = { accepted: false, state: 'idle', total: 0, done: 0, skipped: [], hasZip: false };
  private cancelled = false;
  private zip: { name: string; bytes: Uint8Array } | null = null;

  constructor(private deps: JobDeps) {}

  setAccepted(accepted: boolean) {
    this.status.accepted = accepted;
  }

  get current(): BulkStatus {
    return { ...this.status, skipped: [...this.status.skipped] };
  }

  get file() {
    return this.zip;
  }

  cancel() {
    this.cancelled = true;
  }

  /** Starts the run; resolves when it ends. Does nothing if one is running or the notice is not accepted. */
  async start(entries: BulkEntry[]): Promise<void> {
    if (this.status.state === 'running' || !this.status.accepted) return;
    const wanted = entries.slice(0, MAX_CHATS);
    this.cancelled = false;
    this.zip = null;
    this.status = { ...this.status, state: 'running', total: 0, done: 0, skipped: [], error: undefined, hasZip: false };
    // Chats of a site that is not open cannot be read: leave them out and say so.
    const open = new Map<string, boolean>();
    for (const p of new Set(wanted.map((e) => e.platform))) open.set(p, await this.deps.hasTab(p));
    const readable = wanted.filter((e) => open.get(e.platform));
    this.status.skipped = wanted.filter((e) => !open.get(e.platform)).map((e) => ({ title: e.title, site: SITES[e.platform] }));
    this.status.total = readable.length;
    const { got, end } = await runBatch({
      entries: readable,
      fetchOne: this.deps.read,
      isCancelled: () => this.cancelled,
      onProgress: (done) => {
        this.status.done = done;
      },
      sleep: this.deps.sleep,
      delayMs: this.deps.delayMs,
    });
    if (got.length) {
      const paths = archivePaths(
        got.map((g) => g.entry),
        got.map((g) => g.value.title),
        'chat',
      );
      this.zip = {
        name: `entropia-chats-${(this.deps.now?.() ?? new Date()).toISOString().slice(0, 10)}.zip`,
        bytes: makeZip(
          got.map((g, i) => ({ path: paths[i] as string, text: toMarkdown(g.value, this.deps.labels(g.value)) })),
          this.deps.now?.(),
        ),
      };
    }
    this.status.hasZip = !!this.zip;
    this.status.state = end.reason === 'done' ? 'done' : end.reason === 'cancelled' ? 'cancelled' : 'stopped';
    if (end.reason === 'error') this.status.error = end.error;
  }
}

export function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
