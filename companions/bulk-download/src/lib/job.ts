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
  /** Longest wait for one chat to be read and kept; past it the chat counts as failed. */
  timeoutMs?: number;
  /** Called whenever the state changes, so a restart of the worker can tell what was going on. */
  persist?: (saved: SavedRun) => void;
}

/** What is kept of a run, so that a restarted worker does not forget it. */
export interface SavedRun {
  status: BulkStatus;
  /** Titles of the chats not yet saved. */
  pending: string[];
}

/**
 * A problem with one chat, not with the site: it is empty, came back cut short, is not a chat Entropía
 * keeps, or no longer exists. That chat is left out with its reason and the run goes on.
 */
export const isChatProblem = (message: string) => /^(empty|incomplete|invalid)$/.test(message) || /\b404\b/.test(message);

/** This many chats in a row with a problem of their own stop the run: something else is wrong. */
export const CHAT_PROBLEM_STREAK = 3;

/** A chat that has not answered after this long is marked as failed. */
export const READ_TIMEOUT_MS = 30_000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = setTimeout(() => reject(new Error(`no answer after ${Math.round(ms / 1000)} s`)), ms);
    p.then(
      (v) => (clearTimeout(id), resolve(v)),
      (e) => (clearTimeout(id), reject(e)),
    );
  });
}

const SITES = { claude: 'claude.ai', chatgpt: 'chatgpt.com' } as const;

export class Job {
  private status: BulkStatus = { accepted: false, state: 'idle', total: 0, done: 0, skipped: [], left: [] };
  private cancelled = false;
  private pending: string[] = [];
  private saved = 0;
  private streak = 0;
  /** Lets a cancel cut short a chat that is taking long to answer. */
  private abort?: () => void;

  /** Takes back what a previous worker left: a run it was in the middle of ended there. */
  restore(saved: SavedRun | undefined) {
    if (!saved) return;
    const s = saved.status;
    this.status = { ...s, skipped: [...s.skipped], left: [...s.left], accepted: this.status.accepted };
    if (s.state !== 'running') return;
    this.status.state = 'stopped';
    this.status.current = undefined;
    this.status.error = 'the extension restarted while it was running';
    this.status.left = [...s.left, ...saved.pending.map((title, i) => (i === 0 ? { title, why: 'error' as const, detail: this.status.error } : { title, why: 'notTried' as const }))];
  }

  private save() {
    this.deps.persist?.({ status: this.current, pending: [...this.pending] });
  }

  constructor(
    private deps: JobDeps,
    private platform?: BulkEntry['platform'],
  ) {}

  setAccepted(accepted: boolean) {
    this.status.accepted = accepted;
  }

  get current(): BulkStatus {
    return { ...this.status, skipped: [...this.status.skipped], left: [...this.status.left] };
  }

  cancel() {
    this.cancelled = true;
    this.abort?.();
  }

  /** Starts the run; resolves when it ends. Does nothing if one is running or the notice is not accepted. */
  async start(entries: BulkEntry[]): Promise<void> {
    if (this.status.state === 'running' || !this.status.accepted) return;
    const wanted = entries.slice(0, MAX_CHATS);
    this.cancelled = false;
    this.status = { ...this.status, state: 'running', platform: this.platform ?? wanted[0]?.platform, total: 0, done: 0, skipped: [], left: [], error: undefined, current: undefined };
    // Chats of a site that is not open cannot be read: leave them out and say so.
    const open = new Map<string, boolean>();
    for (const p of new Set(wanted.map((e) => e.platform))) open.set(p, await this.deps.hasTab(p));
    const readable = wanted.filter((e) => open.get(e.platform));
    this.status.skipped = wanted.filter((e) => !open.get(e.platform)).map((e) => ({ title: e.title, site: SITES[e.platform] }));
    this.status.left = wanted.filter((e) => !open.get(e.platform)).map((e) => ({ title: e.title, why: 'closed' as const, detail: SITES[e.platform] }));
    this.status.total = readable.length;
    this.saved = 0;
    this.streak = 0;
    this.status.saved = 0;
    this.pending = readable.map((e) => e.title);
    this.save();
    const { end } = await runBatch({
      entries: readable,
      // Read and keep each chat before the next one: a chat that cannot be kept stops the run.
      fetchOne: async (entry: BulkEntry) => {
        this.status.current = { platform: entry.platform, id: entry.id };
        const limit = this.deps.timeoutMs ?? READ_TIMEOUT_MS;
        try {
          const cut = new Promise<never>((_, reject) => (this.abort = () => reject(new Error('cancelled'))));
          const conv = await Promise.race([withTimeout(this.deps.read(entry), limit), cut]);
          // Cancelled while reading: the chat is dropped, never kept half way.
          if (this.cancelled) throw new Error('cancelled');
          await Promise.race([withTimeout(this.deps.save(entry, conv), limit), cut]);
          this.saved++;
          this.streak = 0;
          this.status.saved = this.saved;
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          // A chat with a problem of its own is left out and the run goes on; any other problem (or a streak of them) stops it.
          if (this.cancelled || !isChatProblem(message) || ++this.streak >= CHAT_PROBLEM_STREAK) throw e;
          this.status.left.push({ title: entry.title, why: 'error', detail: message });
        }
      },
      isCancelled: () => this.cancelled,
      onProgress: (done) => {
        this.status.done = done;
        this.pending = readable.slice(done).map((e) => e.title);
        this.save();
      },
      sleep: this.deps.sleep,
      delayMs: this.deps.delayMs,
    });
    this.status.current = undefined;
    // What was not saved, with the reason: the chat the error hit, the ones after it, or all of them if cancelled.
    const rest = readable.slice(end.reason === 'done' ? readable.length : this.status.done);
    this.status.left = [
      ...this.status.left,
      ...rest.map((e, i) =>
        end.reason === 'cancelled'
          ? { title: e.title, why: 'cancelled' as const }
          : i === 0
            ? { title: e.title, why: 'error' as const, detail: end.reason === 'error' ? end.error : undefined }
            : { title: e.title, why: 'notTried' as const },
      ),
    ];
    this.status.state = end.reason === 'done' ? 'done' : end.reason === 'cancelled' ? 'cancelled' : 'stopped';
    if (end.reason === 'error') this.status.error = end.error;
    this.pending = [];
    this.save();
  }
}
