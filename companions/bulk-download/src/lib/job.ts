// SPDX-License-Identifier: GPL-3.0-only
/**
 * One bulk save: reads the chats one at a time, hands each to Entropía and
 * keeps the progress that Entropía's panel asks for.
 */
import { runBatch } from '../../../../src/lib/bulk-run';
import { type BulkEntry, type BulkStatus, MAX_CHATS } from '../../../../src/lib/companion-protocol';
import type { Conversation } from '../../../../src/lib/conversation';

export interface JobDeps {
  /** True when a tab of the site is open, where the chats can be read. */
  hasTab: (platform: BulkEntry['platform']) => Promise<boolean>;
  read: (entry: BulkEntry) => Promise<Conversation>;
  /** Hands the chat read to Entropía, which keeps it. Throws when it was not kept. */
  save: (entry: BulkEntry, conv: Conversation) => Promise<void>;
  sleep?: (ms: number) => Promise<void>;
  delayMs?: number;
}

const SITES = { claude: 'claude.ai', chatgpt: 'chatgpt.com' } as const;

export class Job {
  private status: BulkStatus = { accepted: false, state: 'idle', total: 0, done: 0, skipped: [] };
  private cancelled = false;

  constructor(private deps: JobDeps) {}

  setAccepted(accepted: boolean) {
    this.status.accepted = accepted;
  }

  get current(): BulkStatus {
    return { ...this.status, skipped: [...this.status.skipped] };
  }

  cancel() {
    this.cancelled = true;
  }

  /** Starts the run; resolves when it ends. Does nothing if one is running or the notice is not accepted. */
  async start(entries: BulkEntry[]): Promise<void> {
    if (this.status.state === 'running' || !this.status.accepted) return;
    const wanted = entries.slice(0, MAX_CHATS);
    this.cancelled = false;
    this.status = { ...this.status, state: 'running', total: 0, done: 0, skipped: [], error: undefined, current: undefined };
    // Chats of a site that is not open cannot be read: leave them out and say so.
    const open = new Map<string, boolean>();
    for (const p of new Set(wanted.map((e) => e.platform))) open.set(p, await this.deps.hasTab(p));
    const readable = wanted.filter((e) => open.get(e.platform));
    this.status.skipped = wanted.filter((e) => !open.get(e.platform)).map((e) => ({ title: e.title, site: SITES[e.platform] }));
    this.status.total = readable.length;
    const { end } = await runBatch({
      entries: readable,
      // Read and keep each chat before the next one: a chat that cannot be kept stops the run.
      fetchOne: async (entry: BulkEntry) => {
        this.status.current = { platform: entry.platform, id: entry.id };
        await this.deps.save(entry, await this.deps.read(entry));
      },
      isCancelled: () => this.cancelled,
      onProgress: (done) => {
        this.status.done = done;
      },
      sleep: this.deps.sleep,
      delayMs: this.deps.delayMs,
    });
    this.status.current = undefined;
    this.status.state = end.reason === 'done' ? 'done' : end.reason === 'cancelled' ? 'cancelled' : 'stopped';
    if (end.reason === 'error') this.status.error = end.error;
  }
}
