// SPDX-License-Identifier: GPL-3.0-only
/**
 * "Update chats": the notice, progress and cancel of a bulk save. The Bulk
 * Download companion reads the chats and hands them to Entropía, which keeps
 * them in its store; this block only shows what happens, inside the panel.
 */
import { createPortal } from 'preact/compat';
import { useEffect, useRef, useState } from 'preact/hooks';
import { browser } from '#imports';
import { type BulkEntry, type BulkStatus, type CompanionVersion, MAX_CHATS, PROTOCOL_VERSION } from '@/lib/companion-protocol';
import { bulkAccept, bulkCancel, bulkStart, bulkStatus } from '@/lib/companion-status';
import { t } from '@/lib/i18n';
import { HelpFrame } from './Help';
import { LogoSpinner } from './LogoSpinner';

const ownVersion = () => {
  const label = `${browser.runtime.getManifest().version}${__BUILD__ ? ` (${__BUILD__})` : ''}`;
  return label;
};
const labelOf = (v: CompanionVersion) => `${v.label}${v.build ? ` (${v.build})` : ''}`;
/** Text about the two versions when they do not match (the companion of another delivery), or null when they do. */
function versionMismatch(v: CompanionVersion | undefined): string | null {
  if (v && v.protocol === PROTOCOL_VERSION && (!v.build || !__BUILD__ || v.build === __BUILD__)) return null;
  return t('bulkVersionMismatch', [ownVersion(), v ? labelOf(v) : '?']);
}

/** One full turn of the mark's animation, about. */
const MIN_MARK_MS = 5000;
/** A run whose count has not moved for this long is stopped: one chat may take 30 s and the pause is 3 s. */
const STALL_MS = 75_000;

const siteName = (p: BulkEntry['platform']) => (p === 'claude' ? 'Claude' : 'ChatGPT');
const sitesOf = (list: { site: string }[]) => [...new Set(list.map((x) => x.site))].join(', ');

/** A plain sentence for the error that stopped a chat, with no codes. */
export function plainError(error: string | undefined): string {
  if (error && /\b429\b|rate.?limit|too many requests/i.test(error)) return t('bulkErrRate');
  if (error && /\b40[13]\b|signed|sign in/i.test(error)) return t('bulkErrAuth');
  return t('bulkErrOther');
}

/** How it ended: one human sentence, and grey notes on what was left out and why. */
export function outcome(s: BulkStatus, tooMany: number, all = false, others: BulkEntry[] = []): { head: string; notes: string[] } {
  const notes: string[] = [];
  const saved = s.saved ?? s.done;
  // Chats left out because of a problem of their own (empty, cut short, gone), not because the run stopped.
  const failed = s.left.filter((l) => l.why === 'error' && /^(empty|incomplete|invalid)$|\b404\b/.test(l.detail ?? '')).length;
  let head = '';
  if (s.state === 'done' && s.total === 0) {
    head = t('bulkHeadNothing');
    if (s.skipped.length) notes.push(t('bulkNothing', [sitesOf(s.skipped)]));
  } else if (s.state === 'done') {
    head = saved === s.total ? t('bulkHeadDone', [String(saved)]) : t('bulkHeadPartial', [String(saved), String(s.total)]);
    if (failed) notes.push(t('bulkNoteFailed', [String(failed)]));
  } else if (s.state === 'cancelled') {
    head = t('bulkHeadCancelled', [String(saved)]);
    notes.push(t('bulkNoteCancelled'));
  } else if (s.state === 'stopped') {
    head = t('bulkHeadStopped', [String(saved), String(s.total)]);
    // Only a request to slow down is said to be about the account; any other stop is said plainly, with its own reason in the details.
    // The chat the run stopped at was tried (and failed): only the ones after it were not tried.
    const notTried = s.left.filter((l) => l.why === 'notTried').length;
    notes.push(t(plainError(s.error) === t('bulkErrRate') ? 'bulkNoteStopped' : 'bulkNoteStoppedOther', [String(notTried)]));
  }
  if (s.skipped.length && s.total > 0) notes.push(t('bulkNoteSkipped', [String(s.skipped.length), sitesOf(s.skipped)]));
  if (tooMany > 0) notes.push(t(all ? 'bulkTooManyAll' : 'bulkTooMany', [String(tooMany + MAX_CHATS), String(MAX_CHATS)]));
  if (others.length) notes.push(t('bulkNoteOther', [String(others.length), siteName(others[0]!.platform)]));
  return { head, notes };
}

export function BulkDownload({
  name,
  all = false,
  entries,
  others = [],
  onClose,
  onCurrent,
  headerSlot,
  noticeSlot,
  detailSlot,
  detail,
  onDetail,
  platform,
}: {
  name: string;
  /** All the folders at once: the messages talk about every folder, not one. */
  all?: boolean;
  /** The site the panel is on: every site has its own run. */
  platform: BulkEntry['platform'];
  entries: BulkEntry[];
  /** Chats of the run that belong to another site than the one the panel is on: not read, said apart. */
  others?: BulkEntry[];
  onClose: () => void;
  /** Where the spinner goes while it runs: next to the panel's name, so nothing is covered. */
  headerSlot: HTMLElement | null;
  /** Where the notices and the result go: a row of their own that pushes the content down. */
  noticeSlot: HTMLElement | null;
  /** Where the detail goes: the place the help window takes, instead of the panel's content. */
  detailSlot: HTMLElement | null;
  /** Whether the detail is open, kept by the panel so it can step aside, as it does for the help. */
  detail: boolean;
  onDetail: (open: boolean) => void;
  /** Tells which chat is being saved right now (null when none), to show it in the list. */
  onCurrent?: (chat: { platform: string; id: string } | null) => void;
}) {
  const [status, setStatus] = useState<BulkStatus | null>(null);
  const [missing, setMissing] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const started = useRef(false);
  // The mark stays up for one full turn of its animation, even for a short run, so it can be seen.
  const startedAt = useRef(0);
  const [holding, setHolding] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  /** Why the two extensions cannot work together (they are not the same version), or null. */
  const [mismatch, setMismatch] = useState<string | null>(null);

  const begin = async (s: BulkStatus) => {
    if (started.current || !entries.length) return;
    started.current = true;
    startedAt.current = Date.now();
    const r = await bulkStart(entries);
    if (!r) return setMissing(true);
    setStatus(r);
  };

  const load = () => {
    setMissing(false);
    setMismatch(null);
    setStatus(null);
    started.current = false;
    void bulkStatus(platform).then((s) => {
      if (!s) return setMissing(true);
      const other = versionMismatch(s.version);
      if (other) return setMismatch(other);
      // What a run left behind is not this panel's: only a run still going is taken up, any other starts from a clean slate.
      setStatus(s.state === 'running' ? s : { ...s, state: 'idle', total: 0, done: 0, skipped: [], left: [], error: undefined, current: undefined });
      if (s.accepted) void begin(s);
    });
  };
  useEffect(load, []);

  const cur = status?.state === 'running' ? status.current : undefined;
  useEffect(() => {
    onCurrent?.(cur ?? null);
  }, [cur?.platform, cur?.id]);
  useEffect(() => () => onCurrent?.(null), []);

  // While it runs, ask for the progress every second.
  const running = status?.state === 'running';
  const finished = !!status && status.state !== 'running' && status.state !== 'idle';
  // A run that ended too soon after it began (with something to read) keeps the mark and hides the result until the turn is complete.
  useEffect(() => {
    if (!finished || !status || status.state !== 'done' || status.total === 0 || !startedAt.current) return;
    const left = MIN_MARK_MS - (Date.now() - startedAt.current);
    if (left <= 0) return;
    setHolding(true);
    const id = setTimeout(() => setHolding(false), left);
    return () => {
      clearTimeout(id);
      setHolding(false);
    };
  }, [finished]);
  const busy = running || holding;
  useEffect(() => {
    if (!running) return;
    // Every second the panel asks how it goes; it does not wait for a message that says it ended.
    let silent = 0; // answers that did not come
    let full = 0; // times in a row it was told that everything was read but the run did not end
    let lastDone = -1;
    let lastChange = Date.now();
    const end = (why: string, state: BulkStatus['state']) =>
      setStatus((p) => (p && p.state === 'running' ? { ...p, state, current: undefined, error: state === 'done' ? undefined : why } : p));
    const id = setInterval(
      () =>
        void bulkStatus(platform).then((s) => {
          if (!s) {
            if (++silent >= 3) end('the extension did not answer', 'stopped');
            return;
          }
          silent = 0;
          setStatus(s);
          if (s.state !== 'running') return;
          if (s.done !== lastDone) [lastDone, lastChange] = [s.done, Date.now()];
          full = s.total > 0 && s.done >= s.total ? full + 1 : 0;
          // Everything was read and kept: the run is over, whatever the end message did.
          if (full >= 6) end('', 'done');
          // Nothing moved for longer than any single chat is allowed to take.
          else if (Date.now() - lastChange > STALL_MS) end('no progress', 'stopped');
        }),
      1000,
    );
    return () => clearInterval(id);
  }, [running]);

  const close = () => {
    if (running) void bulkCancel(platform);
    onClose();
  };

  let body: preact.ComponentChildren = null;
  if (mismatch || missing)
    body = (
      <>
        <p class="error">{mismatch ?? t('bulkNoCompanion')}</p>
        <button type="button" class="small" onClick={load}>
          {t('bulkRetry')}
        </button>
      </>
    );
  else if (!entries.length)
    body = (
      <>
        <p>{t(all ? 'bulkEmptyAll' : 'bulkEmpty')}</p>
        {others.length > 0 && <p class="hint">{t('bulkNoteOther', [String(others.length), siteName(others[0]!.platform)])}</p>}
      </>
    );
  else if (!status) body = <p>{t('bulkStarting')}</p>;
  else if (!status.accepted)
    body = (
      <>
        <p>
          <strong>{t('bulkNoticeTitle')}</strong>
        </p>
        <p>{t('bulkNoticeBody', String(MAX_CHATS))}</p>
        <label class="bulk-accept">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed((e.currentTarget as HTMLInputElement).checked)} />{' '}
          {t('bulkAccept')}
        </label>
        <button
          type="button"
          class="small"
          disabled={!agreed}
          onClick={async () => {
            const s = await bulkAccept(platform);
            if (s) {
              setStatus(s);
              void begin(s);
            }
          }}
        >
          {t('bulkContinue')}
        </button>
      </>
    );
  else
    body = (
      <>
        {busy ? null : (
          <>
            <div class="bulk-result">
              <LogoSpinner size={20} still />
              <div>
                <p class="bulk-headline">{outcome(status, entries.length - MAX_CHATS, all, others).head}</p>
                {outcome(status, entries.length - MAX_CHATS, all, others).notes.map((l) => (
                  <p key={l} class="hint">
                    {l}
                  </p>
                ))}
              </div>
            </div>
          </>
        )}
      </>
    );

  // The spinner is a button like the panel's "?": it opens or closes the detail. It sits in one line under the search.
  const indicator =
    busy && status ? (
      <button
        type="button"
        class="bulk-pill"
        aria-expanded={detail}
        aria-label={t('bulkProgress', [String(status.done), String(status.total)])}
        onClick={() => onDetail(!detail)}
      >
        <LogoSpinner size={16} />
        <span class="pill-text">
          {status.total > 0 ? t('bulkProgress', [String(status.done), String(status.total)]) : t('bulkStarting')}
        </span>
      </button>
    ) : null;

  const why = (l: BulkStatus['left'][number]) =>
    l.why === 'closed'
      ? t('bulkWhyClosed', l.detail ?? '')
      : l.why === 'error'
        ? l.detail === 'empty'
          ? t('bulkWhyEmpty')
          : l.detail === 'incomplete' || l.detail === 'invalid'
            ? t('bulkWhyIncomplete')
            : l.detail && /\b404\b/.test(l.detail)
              ? t('bulkWhyGone')
              : l.detail
                ? t('bulkWhyError', `${plainError(l.detail)} (${l.detail.slice(0, 90)})`)
                : t('bulkWhyError', plainError(undefined))
        : l.why === 'notTried'
          ? t('bulkWhyNotTried')
          : t('bulkWhyCancelled');

  // The window of details: while it runs and, if it is still open, when it ends.
  const detailCard =
    status && detail && status.state !== 'idle' ? (
      <HelpFrame label={t('bulkTitle', name)} onBack={running ? () => onDetail(false) : close}>
        <h2>{t('bulkTitle', name)}</h2>
        {busy ? (
          <>
            <progress max={Math.max(status.total, 1)} value={status.done} />
            <p>{t('bulkProgress', [String(status.done), String(status.total)])}</p>
            <p class="hint">{t('bulkSlow')}</p>
            <p class="hint">{t('bulkVersions', [ownVersion(), status.version ? labelOf(status.version) : '?'])}</p>
            <button
              type="button"
              class="small cancel-run"
              disabled={cancelling}
              onClick={() => {
                setCancelling(true);
                void bulkCancel(platform).then((s) => s && setStatus(s));
              }}
            >
              {cancelling ? (
                <>
                  <LogoSpinner size={14} /> {t('bulkCancelling')}
                </>
              ) : (
                t('cancel')
              )}
            </button>
          </>
        ) : (
          <>
            <p class="bulk-headline">{outcome(status, entries.length - MAX_CHATS, all, others).head}</p>
            {outcome(status, entries.length - MAX_CHATS, all, others).notes.map((l) => (
              <p key={l} class="hint">
                {l}
              </p>
            ))}
          </>
        )}
        {status.left.length > 0 && (
          <>
            <h2>{t('bulkLeftTitle')}</h2>
            <ul class="bulk-left">
              {status.left.map((l, i) => (
                <li key={i}>
                  <span class="left-title">{l.title || '—'}</span>
                  <span class="hint">{why(l)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </HelpFrame>
    ) : null;

  // Between accepting and the first answer there is nothing to say yet: no box that would appear and vanish.
  const starting = entries.length > 0 && !!status && status.accepted && status.state === 'idle';
  const notice = (detail && status && status.state !== 'idle') || busy || starting || (!body && !missing)
      ? null
      : (
        <div class="bulk" role="region" aria-label={t('downloadFolder')}>
          {!finished && (
            <div class="bulk-head">
              <strong>{t('bulkTitle', name)}</strong>
              <button type="button" class="icon" aria-label={t('closePanel')} onClick={close}>
                ×
              </button>
            </div>
          )}
          {body}
          {finished && (
            <div class="bulk-actions">
              {status.left.length > 0 && (
                <button type="button" class="small ghost" onClick={() => onDetail(true)}>
                  {t('bulkDetails')}
                </button>
              )}
              <button type="button" class="small" onClick={close}>
                {t('bulkClose')}
              </button>
            </div>
          )}
        </div>
      );

  return (
    <>
      {headerSlot && indicator && createPortal(indicator, headerSlot)}
      {noticeSlot && notice && createPortal(notice, noticeSlot)}
      {detailSlot && detailCard && createPortal(detailCard, detailSlot)}
    </>
  );
}
